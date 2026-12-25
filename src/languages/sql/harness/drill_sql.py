"""Grades SQL queries in SQLite. The JavaScript side calls grade_json.

It takes and returns JSON strings, so the boundary with Pyodide stays simple. The same module
runs in the browser worker and in Node.

A query runs on the rows the learner sees, then with the hidden rows added. Each time it runs
again with every table's rows inserted in reverse. That exposes an answer that depends on the
order rows are stored in, which SQL doesn't promise: a missing ORDER BY, a LIMIT without one, or
a column that is neither grouped nor aggregated.

An exercise with `changes` is about INSERT, UPDATE or DELETE. It is graded the same way, but by the
rows left in every table afterwards, not by what the statement returns.
"""

import contextlib
import json
import math
import re
import sqlite3
import time

# For all the runs of one submission together.
TIME_LIMIT_SECONDS = 1
# How often SQLite checks the time, in virtual machine instructions.
PROGRESS_INTERVAL = 10_000
MAX_ROWS = 1000
# The longest text or blob a query may build, in bytes.
MAX_VALUE_LENGTH = 1_000_000

READ_ONLY = {
    sqlite3.SQLITE_SELECT,
    sqlite3.SQLITE_READ,
    sqlite3.SQLITE_FUNCTION,
    sqlite3.SQLITE_RECURSIVE,
}
WRITES = {sqlite3.SQLITE_INSERT, sqlite3.SQLITE_UPDATE, sqlite3.SQLITE_DELETE}


class _NotAQuery(Exception):
    """The code ran but isn't something that returns rows, or is empty."""


class _NotAChange(Exception):
    """The code can't change a table, or is empty."""


class _TooManyRows(Exception):
    pass


def grade_json(request_json):
    request = json.loads(request_json)
    return json.dumps(grade(request["payload"], request["code"]))


def grade(payload, code):
    tables, ordered, changes = payload["tables"], payload["ordered"], payload["changes"]
    run = _run_change if changes else _run
    deadline = time.monotonic() + TIME_LIMIT_SECONDS

    for hidden in (False, True):
        expected = _reference(tables, hidden, payload["solution"], ordered, changes)
        for backwards in (False, True):
            try:
                actual = run(tables, hidden, backwards, code, deadline)
            except _NotAChange:
                return _result("fail", "sql.no-change", "Change a table, with INSERT, UPDATE or DELETE.")
            except _NotAQuery:
                return _result("fail", "sql.no-query", "Write a query that starts with SELECT.")
            except _TooManyRows:
                does = "leaves a table with" if changes else "returns"
                return _result("fail", "sql.too-many-rows", f"Your query {does} more than {MAX_ROWS} rows.")
            except (sqlite3.Error, ValueError) as error:
                return _error_result(error, code, tables, changes)
            if changes:
                problem = _compare_tables(tables, hidden, expected, actual)
            else:
                problem = _compare(expected, actual, ordered, payload["columnNames"])
            if problem is None:
                continue
            error_class, message, *table = problem
            wanted, got = (expected[table[0]], actual[table[0]]) if table else (expected, actual)
            if backwards:
                error_class, message = _order_problem(error_class)
            if hidden:
                message = f"Right for the rows shown, but not with these added:\n{_added_rows(tables)}\n{message}"
            return {
                **_result("fail", error_class, message),
                "comparison": {"expected": _without_solution(_shown(wanted)), "actual": _shown(got)},
            }
    # Last, so a wrong answer is told what is wrong with its rows first.
    for keyword in payload["require"]:
        if not re.search(rf"\b{keyword}\b", _without_text(code), re.IGNORECASE):
            return _result("fail", "sql.missing-construct", f"The rows are right, but this one asks you to use `{keyword}`.")
    return _result("pass")


def _without_text(code):
    """The code without its strings, quoted names and comments."""
    return re.sub(r"'[^']*'|\"[^\"]*\"|--[^\n]*|/\*.*?\*/", " ", code, flags=re.DOTALL)


# ---------------------------------------------------------------- run


def _reference(tables, hidden, solution, ordered, changes):
    """The solution's answer. A solution that depends on stored order can't grade anything."""
    deadline = time.monotonic() + TIME_LIMIT_SECONDS
    try:
        run = _run_change if changes else _run
        forwards, backwards = (run(tables, hidden, b, solution, deadline) for b in (False, True))
    except Exception as error:
        raise RuntimeError(f"reference solution failed: {error!r}") from error
    if changes:
        same = all(_same_rows(forwards[name][1], backwards[name][1], False) for name in forwards)
        if all(_same_rows(_rows(t, hidden), forwards[t["name"]][1], False) for t in tables):
            raise RuntimeError("the reference solution doesn't change any table")
    else:
        same = _same_rows(forwards[1], backwards[1], ordered)
    if not same:
        raise RuntimeError("the reference solution's answer depends on the order rows are stored in")
    return forwards


def _run(tables, hidden, backwards, code, deadline):
    """Runs one query in a new database. Returns its column names and rows."""
    with _database(tables, hidden, backwards, deadline) as db:
        db.set_authorizer(lambda action, *_: sqlite3.SQLITE_OK if action in READ_ONLY else sqlite3.SQLITE_DENY)
        cursor = db.execute(code)
        if cursor.description is None:
            raise _NotAQuery
        return _fetch(cursor)


def _run_change(tables, hidden, backwards, code, deadline):
    """Runs one INSERT, UPDATE or DELETE in a new database. Returns every table's columns and rows."""
    names = {table["name"] for table in tables}
    writes = False

    def authorize(action, target, *_):
        nonlocal writes
        if action in WRITES and target in names:
            writes = True
            return sqlite3.SQLITE_OK
        return sqlite3.SQLITE_OK if action in READ_ONLY else sqlite3.SQLITE_DENY

    with _database(tables, hidden, backwards, deadline) as db:
        db.set_authorizer(authorize)
        # Closed, because RETURNING gives rows that nothing reads. The change is already made.
        db.execute(code).close()
        if not writes:
            raise _NotAChange
        return {name: _fetch(db.execute(f'SELECT * FROM "{name}"')) for name in names}


def _fetch(cursor):
    rows = cursor.fetchmany(MAX_ROWS + 1)
    if len(rows) > MAX_ROWS:
        raise _TooManyRows
    return [column[0] for column in cursor.description], rows


@contextlib.contextmanager
def _database(tables, hidden, backwards, deadline):
    """A new database with the tables in it. The caller sets an authorizer before running any code."""
    db = sqlite3.connect(":memory:", isolation_level=None)
    try:
        for table in tables:
            _create(db, table, hidden, backwards)
        # Standard SQL tells `a` from `A` in LIKE, but SQLite doesn't by default.
        db.execute("PRAGMA case_sensitive_like = ON")
        # Otherwise SQLite reads "Austin" as text when no column has that name.
        db.setconfig(sqlite3.SQLITE_DBCONFIG_DQS_DML, False)
        db.setlimit(sqlite3.SQLITE_LIMIT_LENGTH, MAX_VALUE_LENGTH)
        db.set_progress_handler(lambda: time.monotonic() > deadline, PROGRESS_INTERVAL)
        yield db
    finally:
        db.close()


def _create(db, table, hidden, backwards):
    # No PRIMARY KEY: SQLite would then store rows by id, whatever order they're inserted in.
    columns = ", ".join(f'"{c["name"]}" {c["type"].upper()}' for c in table["columns"])
    db.execute(f'CREATE TABLE "{table["name"]}" ({columns})')
    rows = _rows(table, hidden)
    marks = ", ".join("?" for _ in table["columns"])
    db.executemany(f'INSERT INTO "{table["name"]}" VALUES ({marks})', rows[::-1] if backwards else rows)


def _rows(table, hidden):
    return table["rows"] + (table["hiddenRows"] if hidden else [])


# ---------------------------------------------------------------- compare


def _compare_tables(tables, hidden, expected, actual):
    """The first table that is wrong after a change, as (error class, message, table name), or None."""
    for table in tables:
        name = table["name"]
        before, wanted, got = _rows(table, hidden), expected[name][1], actual[name][1]
        if _same_rows(wanted, got, ordered=False):
            continue
        if _same_rows(before, wanted, ordered=False):
            message = f"`{name}` shouldn't change, but yours changes it."
        elif _same_rows(before, got, ordered=False):
            message = f"`{name}` should change, but yours leaves it as it was."
        elif len(wanted) != len(got):
            message = f"`{name}` should end up with {_count(len(wanted), 'row')}, but yours has {len(got)}."
        else:
            message = f"`{name}` ends up with the right number of rows, but not the right values."
        return "sql.wrong-table", message, name
    return None


def _compare(expected, actual, ordered, column_names):
    """What's wrong, as (error class, message), or None."""
    (names, rows), (actual_names, actual_rows) = expected, actual
    if len(names) != len(actual_names):
        return "sql.wrong-columns", f"The answer has {_count(len(names), 'column')}, but yours has {len(actual_names)}."
    if column_names and [n.lower() for n in names] != [n.lower() for n in actual_names]:
        wanted = ", ".join(f"`{n}`" for n in names)
        return "sql.wrong-column-names", f"Name the {'column' if len(names) == 1 else 'columns'} {wanted}."
    if _same_rows(rows, actual_rows, ordered):
        return None
    if ordered and _same_rows(rows, actual_rows, ordered=False):
        return "sql.wrong-order", "These are the right rows, but in the wrong order."
    if len(rows) != len(actual_rows):
        return "sql.wrong-rows", f"The answer has {_count(len(rows), 'row')}, but yours has {len(actual_rows)}."
    return "sql.wrong-rows", "Your query returns the right number of rows, but not the right values."


def _order_problem(error_class):
    """For an answer that was right until the rows were stored in reverse."""
    if error_class == "sql.wrong-order":
        return error_class, "The order is only right because of how the rows happen to be stored. Check your ORDER BY."
    return (
        "sql.depends-on-storage",
        "The answer changes with the order the rows are stored in. Check that every selected column "
        "is in GROUP BY or inside an aggregate, and that any LIMIT comes with an ORDER BY.",
    )


def _same_rows(expected, actual, ordered):
    if len(expected) != len(actual):
        return False
    if not ordered:
        expected, actual = sorted(expected, key=_sort_key), sorted(actual, key=_sort_key)
    return all(
        len(e) == len(a) and all(_same_cell(x, y) for x, y in zip(e, a)) for e, a in zip(expected, actual)
    )


def _same_cell(expected, actual):
    numbers = (int, float)
    if isinstance(expected, numbers) and isinstance(actual, numbers):
        return math.isclose(expected, actual, rel_tol=1e-9, abs_tol=1e-9)
    return type(expected) is type(actual) and expected == actual


def _sort_key(row):
    """Puts mixed types in one order. Rounded, so tiny differences in a sum don't reorder rows."""
    return [
        (0, 0) if cell is None
        else (1, round(cell, 6)) if isinstance(cell, (int, float))
        else (2, cell) if isinstance(cell, str)
        else (3, cell)
        for cell in row
    ]


# ---------------------------------------------------------------- report


def _error_result(error, code, tables, changes=False):
    text = str(error)
    if getattr(error, "sqlite_errorname", None) == "SQLITE_INTERRUPT":
        return _result("timeout", "sql.timeout", "Your query took too long, so it was stopped.")
    if getattr(error, "sqlite_errorname", None) == "SQLITE_AUTH":
        if changes:
            return _result("runtime-error", "sql.not-allowed", "Only INSERT, UPDATE and DELETE work here.")
        return _result("runtime-error", "sql.read-only", "Only queries that read data work here. Start with SELECT.")
    if "one statement at a time" in text:
        return _result("syntax-error", "sql.several-statements", "Write one query, with nothing after the `;`.")
    if text == "incomplete input":
        return _result("syntax-error", "sql.incomplete", "The query stops too early. Something is missing at the end.")
    if match := re.fullmatch(r'near "(.+)": syntax error', text, re.DOTALL):
        near = match[1]
        return _result("syntax-error", "sql.syntax", f"The mistake is at `{near}` or just before it.", _line(near, code))
    if match := re.fullmatch(r'unrecognized token: "(.+)"', text, re.DOTALL):
        token = match[1]
        if token[0] in "'\"":
            return _result("syntax-error", "sql.unclosed-quote", f"A {token[0]} is never closed.", _line(token, code))
        return _result("syntax-error", "sql.syntax", f"SQL can't read `{token}`.", _line(token, code))
    if match := re.fullmatch(r"no such column: (.+)", text, re.DOTALL):
        name = match[1]
        message = f"There is no column `{name}` here."
        if f'"{name}"' in code:
            message += f" If it's text, use single quotes: `'{name}'`."
        return _result("runtime-error", "sql.unknown-column", message, _line(name, code))
    if match := re.fullmatch(r"table (.+) has no column named (.+)", text, re.DOTALL):
        message = f"`{match[1]}` has no column `{match[2]}`."
        return _result("runtime-error", "sql.unknown-column", message, _line(match[2], code))
    if match := re.fullmatch(r"no such table: (.+)", text, re.DOTALL):
        known = ", ".join(f"`{t['name']}`" for t in tables)
        message = f"There is no table `{match[1]}`." + (f" You have {known}." if known else "")
        return _result("runtime-error", "sql.unknown-table", message, _line(match[1], code))
    if match := re.fullmatch(r"ambiguous column name: (.+)", text, re.DOTALL):
        message = f"More than one table has a column `{match[1]}`. Put the table's name and a dot before it."
        return _result("runtime-error", "sql.ambiguous-column", message, _line(match[1], code))
    if match := re.match(r"misuse of aggregate(?: function|:) (\w+)", text):
        message = f"`{match[1]}` can't be used here. To filter on an aggregate, use HAVING, not WHERE."
        return _result("runtime-error", "sql.misused-aggregate", message)
    if match := re.match(r"misuse of window function (\w+)", text):
        message = f"`{match[1]}` can't be used here. Work it out in a subquery or WITH, then filter on it outside."
        return _result("runtime-error", "sql.misused-window", message)
    if match := re.fullmatch(r"no such function: (.+)", text, re.DOTALL):
        message = f"There is no function `{match[1]}`."
        return _result("runtime-error", "sql.unknown-function", message, _line(match[1], code))
    return _result("runtime-error", "sql.error", text[:1].upper() + text[1:] + ("" if text.endswith(".") else "."))


def _line(text, code):
    """SQLite's errors have no position. If the text they name appears once, it must be there."""
    pattern = r"(?<!\w)" + re.escape(text) + r"(?!\w)"
    found = list(re.finditer(pattern, code, re.IGNORECASE))
    return code.count("\n", 0, found[0].start()) + 1 if len(found) == 1 else None


def _added_rows(tables):
    return "\n".join(
        f"{table['name']}: {', '.join(_row_text(row) for row in table['hiddenRows'])}"
        for table in tables
        if table["hiddenRows"]
    )


def _row_text(row):
    return "(" + ", ".join(map(_literal, row)) + ")"


def _literal(cell):
    if cell is None:
        return "NULL"
    if isinstance(cell, str):
        return "'" + cell.replace("'", "''") + "'"
    return str(cell)


def _shown(result):
    names, rows = result
    return {"columns": names, "rows": [[_json_cell(cell) for cell in row] for row in rows]}


def _without_solution(shown):
    """A column without a name is headed by its code, such as COUNT(*), which is the answer."""
    columns = [name if re.fullmatch(r"\w+", name) else "(calculated)" for name in shown["columns"]]
    return {**shown, "columns": columns}


def _json_cell(cell):
    """JSON has no bytes or infinity, which a learner's query can still return."""
    if isinstance(cell, bytes) or (isinstance(cell, float) and not math.isfinite(cell)):
        return str(cell)
    return cell


def _count(n, noun):
    return f"{n} {noun}" if n == 1 else f"{n} {noun}s"


def _result(outcome, error_class=None, message=None, line=None):
    result = {"outcome": outcome, "idiomFlags": []}
    if error_class:
        result["errorClass"] = error_class
    if message:
        result["message"] = message
    if line:
        result["line"] = line
    return result
