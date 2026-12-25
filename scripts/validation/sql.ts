import { readFileSync } from 'node:fs';
import path from 'node:path';
import { loadPyodide } from 'pyodide';
import type { ContentFile, LanguageValidator } from './validator';
import type { MarkdownBlock } from '@/app/reference/parseMarkdown';
import type { Cell, Table } from '@/core/model/content';
import { installSqlHarness } from '@/languages/sql/harness';
import { loadSqlPack } from '@/languages/sql/sqlContent';
import { instantiateSql, renderTraps, type SqlPayload } from '@/languages/sql/sqlTemplate';

/*
 * SQL's side of the content checks, in the same Pyodide and SQLite the browser uses.
 *
 * Overviews: a Markdown table right after a paragraph with only its name, such as `orders`, can
 * be queried by the card's examples. NULL is a missing value. A ```sql block holds one or more
 * queries separated by blank lines, and each runs on those tables. The rows it returns go in
 * comments after it, and must all be there, in order:
 *   SELECT name, city FROM customers;
 *   -- → Ana | Oslo
 *   -- → Ben | NULL
 * or `-- → (no rows)`. To show what an INSERT, UPDATE or DELETE does, put a query on the line after
 * it, with no blank line between them. Every example starts from the tables on the card.
 * ```sql form blocks show the shape of the syntax with placeholder names, so
 * they are only parsed.
 */

const CHECK_EXAMPLE = String.raw`
import json, math, re, time
import drill_sql

ARROW = "-- → "
NO_ROWS = "(no rows)"
CHANGE = re.compile(r"\s*(insert|update|delete)\b", re.IGNORECASE)

def check_example(tables_json, source, mode):
    tables = json.loads(tables_json)
    chunks = [chunk.strip("\n") for chunk in re.split(r"\n\s*\n", source) if chunk.strip()]
    check = _check_form if mode == "form" else _check_query
    return json.dumps([problem for chunk in chunks for problem in check(tables, chunk)])

def _run(tables, query, backwards=False):
    if CHANGE.match(query):
        return _run_after_change(tables, query, backwards)
    return drill_sql._run(tables, False, backwards, query, time.monotonic() + drill_sql.TIME_LIMIT_SECONDS)[1]

def _run_after_change(tables, code, backwards):
    change, _, query = code.partition(";\n")
    if not query.strip():
        raise ValueError("a change needs a query on the next line, to show what it did")
    deadline = time.monotonic() + drill_sql.TIME_LIMIT_SECONDS
    with drill_sql._database(tables, False, backwards, deadline) as db:
        before = db.total_changes
        db.execute(change).close()
        if db.total_changes == before:
            raise ValueError("the change matches no rows")
        return drill_sql._fetch(db.execute(query))[1]

def _check_form(tables, query):
    try:
        drill_sql._run([], False, False, query, time.monotonic() + drill_sql.TIME_LIMIT_SECONDS)
    except drill_sql._NotAQuery:
        return [f"not a query: {query}"]
    except Exception as error:
        result = drill_sql._error_result(error, query, [])
        # Unknown names are fine in a form; anything the parser rejects isn't.
        if result["outcome"] == "syntax-error":
            return [f"doesn't parse: {result['message']}"]
    return []

def _check_query(tables, chunk):
    lines = chunk.split("\n")
    first = next((i for i, line in enumerate(lines) if line.startswith(ARROW)), len(lines))
    query, shown = "\n".join(lines[:first]), lines[first:]
    if "→" in query or not all(line.startswith(ARROW) for line in shown):
        return [f"'{ARROW.strip()}' lines must come together after the query, each on a line of its own"]
    try:
        rows, stored_backwards = _run(tables, query), _run(tables, query, backwards=True)
    except drill_sql._NotAQuery:
        return [f"not a query: {query}"]
    except Exception as error:
        return [drill_sql._error_result(error, query, tables)["message"]]
    problems = []
    if not drill_sql._same_rows(rows, stored_backwards, _is_ordered(query)):
        problems.append("the result depends on the order rows are stored in")
    if shown:
        expected = [line[len(ARROW):].strip() for line in shown]
        actual = [" | ".join(map(_text, row)) for row in rows] or [NO_ROWS]
        if len(expected) != len(actual) or not all(map(_matches, expected, rows or [None])):
            problems.append(f"shows {'; '.join(expected)} but gives {'; '.join(actual)}")
    return problems

def _is_ordered(query):
    """Whether the query as a whole has an ORDER BY, not only something in parentheses."""
    text = re.sub(r"'[^']*'|--.*", "", query)
    while (inner := re.sub(r"\([^()]*\)", "", text)) != text:
        text = inner
    return re.search(r"\border\s+by\b", text, re.IGNORECASE) is not None

def _matches(shown, row):
    if row is None:
        return shown == NO_ROWS
    cells = [cell.strip() for cell in shown.split("|")]
    return len(cells) == len(row) and all(map(_same_cell, cells, row))

def _same_cell(shown, cell):
    if isinstance(cell, (int, float)):
        # 20 and 20.0 are both fine for a decimal.
        try:
            return math.isclose(float(shown), cell, rel_tol=1e-9, abs_tol=1e-9)
        except ValueError:
            return False
    return shown == _text(cell)

def _text(cell):
    return "NULL" if cell is None else str(cell)
`;

export async function sqlValidator(root: string, files: ContentFile[]): Promise<LanguageValidator> {
  const pyodide = await loadPyodide();
  const harness = installSqlHarness(
    pyodide,
    readFileSync(path.join(root, 'src/languages/sql/harness/drill_sql.py'), 'utf8'),
  );
  pyodide.runPython(CHECK_EXAMPLE);
  const checkExample = pyodide.globals.get('check_example') as (
    tables: string,
    source: string,
    mode: string,
  ) => string;

  return {
    content: loadSqlPack(files),
    runtime: {
      instantiate: async (template, seed, scaffold) => instantiateSql(template, seed, scaffold),
      grade: async (exercise, code) => harness.grade(exercise.payload as SqlPayload, code),
    },
    leftoverMarkup: /\{\{|\}\}|[«»]/,
    isGenerated: () => true,
    traps: renderTraps,
    overviewFences: '```sql or ```sql form',
    async checkOverviewBlock(info, code, card) {
      const [language, mode = 'run'] = info.split(/\s+/);
      if (language !== 'sql') {
        return null;
      }
      return JSON.parse(checkExample(JSON.stringify(cardTables(card)), code, mode)) as string[];
    },
  };
}

/** The tables on a card that have a name, and so can be queried. */
function cardTables(card: readonly MarkdownBlock[]): Table[] {
  return card.flatMap((block, i) => {
    const before = card[i - 1];
    const name = before?.kind === 'paragraph' && /^`(\w+)`:?$/.exec(before.text)?.[1];
    return block.kind === 'table' && name ? [toTable(name, block)] : [];
  });
}

const INTEGER = /^-?\d+$/;
const NUMBER = /^-?\d+(\.\d+)?$/;

function toTable(name: string, { header, rows }: Extract<MarkdownBlock, { kind: 'table' }>): Table {
  const columns = header.map((column, i) => {
    const values = rows.map((row) => row[i]!).filter((text) => text !== 'NULL');
    const all = (pattern: RegExp) => values.every((text) => pattern.test(text));
    return {
      name: column,
      type:
        all(INTEGER) ? ('integer' as const)
        : all(NUMBER) ? ('real' as const)
        : ('text' as const),
    };
  });
  const cell = (text: string, i: number): Cell =>
    text === 'NULL' ? null
    : columns[i]!.type === 'text' ? text
    : Number(text);
  return { name, columns, rows: rows.map((row) => row.map(cell)) };
}
