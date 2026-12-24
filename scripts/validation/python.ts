import { readFileSync } from 'node:fs';
import path from 'node:path';
import { loadPyodide } from 'pyodide';
import type { ContentFile, LanguageValidator } from './validator';
import { HARNESS_MODULES, installHarness, type HarnessSources } from '@/languages/python/harness';
import { instantiatePython } from '@/languages/python/instantiatePython';
import { loadPythonPack, type PythonTemplateSpec } from '@/languages/python/pythonContent';

/*
 * Python's side of the content checks, in the same Pyodide the browser uses.
 *
 * Overviews: ```python blocks run top to bottom in a fresh namespace, and a top-level line
 * ending in `# → value` must evaluate to that repr (or, for print(...), print exactly that).
 * ```python form blocks show the shape of the syntax with placeholder names, so they are
 * only compiled.
 */

const CHECK_EXAMPLE = String.raw`
import ast, contextlib, io, json

def check_example(source, mode):
    if mode == "form":
        compile(source, "<form>", "exec")
        return "[]"
    lines = source.split("\n")
    tree = ast.parse(source)
    namespace = {"__name__": "__card__"}
    problems, checked = [], set()
    for stmt in tree.body:
        last = lines[stmt.end_lineno - 1]
        expected = last.split("# → ", 1)[1].strip() if "# → " in last else None
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            if expected is not None and isinstance(stmt, ast.Expr):
                checked.add(stmt.end_lineno)
                value = eval(compile(ast.Expression(stmt.value), "<card>", "eval"), namespace)
                call = stmt.value
                printed = isinstance(call, ast.Call) and isinstance(call.func, ast.Name) and call.func.id == "print"
                actual = out.getvalue().rstrip("\n") if printed else repr(value)
                if actual != expected:
                    problems.append(f"line {stmt.end_lineno}: shows {expected} but gives {actual}")
            else:
                exec(compile(ast.Module(body=[stmt], type_ignores=[]), "<card>", "exec"), namespace)
    for number, line in enumerate(lines, 1):
        if "# → " in line and number not in checked:
            problems.append(f"line {number}: '# →' is only checked after a top-level expression")
    return json.dumps(problems)
`;

export async function pythonValidator(
  root: string,
  files: ContentFile[],
): Promise<LanguageValidator> {
  const sources = Object.fromEntries(
    HARNESS_MODULES.map((name) => [
      name,
      readFileSync(path.join(root, `src/languages/python/harness/${name}.py`), 'utf8'),
    ]),
  ) as HarnessSources;
  const pyodide = await loadPyodide();
  const harness = installHarness(pyodide, sources);
  pyodide.runPython(CHECK_EXAMPLE);
  const checkExample = pyodide.globals.get('check_example') as (
    source: string,
    mode: string,
  ) => string;

  return {
    content: loadPythonPack(files),
    runtime: {
      instantiate: (template, seed, scaffold) =>
        instantiatePython(template, seed, scaffold, async (...args) =>
          harness.instantiate(...args),
        ),
      grade: async (exercise, code) => harness.grade(exercise.payload, code),
    },
    leftoverMarkup: /\{\{|\}\}|<<|>>/,
    isGenerated: (template) => {
      const { data, generate } = template.spec as PythonTemplateSpec;
      return data !== undefined || generate.trim() !== '';
    },
    overviewFences: '```python or ```python form',
    async checkOverviewBlock(info, code) {
      const [language, mode = 'run'] = info.split(/\s+/);
      return language === 'python' ? (JSON.parse(checkExample(code, mode)) as string[]) : null;
    },
  };
}
