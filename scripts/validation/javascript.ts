import type { ContentFile, LanguageValidator } from './validator';
import { gradeJs } from '@/languages/javascript/harness';
import { loadJsPack } from '@/languages/javascript/jsContent';
import {
  instantiateJs,
  renderTraps,
  type JsPayload,
  type JsTemplateSpec,
} from '@/languages/javascript/jsTemplate';
import { show } from '@/languages/javascript/jsValues';
import { runJs, type Run } from '@/languages/javascript/run';
import { parseJs, type AnyNode } from '@/languages/javascript/syntax';

/*
 * JavaScript's side of the content checks: the grader the browser uses, on Node's engine.
 *
 * Overviews: each ```js block is a program of its own. `// → text` at the end of a top-level
 * statement shows a value:
 *   const n = xs.length;  // → 3    the variable
 *   xs.length;            // → 3    the expression
 * After any other statement, or on lines below it, it shows a line that was printed. Every
 * printed line must be shown.
 * ```js form blocks show the shape of the syntax with placeholder names, so they are only parsed.
 */

const SHOWN = /\/\/ →(?: (.*))?$/;

export async function javascriptValidator(
  _root: string,
  files: ContentFile[],
): Promise<LanguageValidator> {
  return {
    content: loadJsPack(files),
    runtime: {
      instantiate: async (template, seed, scaffold) => instantiateJs(template, seed, scaffold),
      grade: (exercise, code) => gradeJs(exercise.payload as JsPayload, code),
    },
    /* Not a bare `{{` or `}}`, which nested objects and blocks can have. */
    leftoverMarkup: /\{\{\s*[A-Za-z_]|[«»]/,
    /* A function's data can be only in the calls that test it, which the learner doesn't see. */
    isGenerated: (template) => {
      const { prompt, setup } = template.spec as JsTemplateSpec;
      return `${prompt}${setup}`.includes('{{');
    },
    traps: renderTraps,
    overviewFences: '```js or ```js form',
    async checkOverviewBlock(info, code) {
      const [language, mode = 'run'] = info.split(/\s+/);
      if (language !== 'js') {
        return null;
      }
      try {
        parseJs(code);
      } catch (error) {
        return [`doesn't parse: ${String(error)}`];
      }
      return mode === 'form' ? [] : checkExample(code);
    },
  };
}

/** What to evaluate to get a statement's value, or null if it's run for what it prints. */
function valueOf(statement: AnyNode, code: string): string | null {
  if (statement.type === 'VariableDeclaration') {
    const [{ id }] = statement.declarations as [{ id: AnyNode }];
    return id.type === 'Identifier' ? (id.name as string) : null;
  }
  if (statement.type !== 'ExpressionStatement') {
    return null;
  }
  const { start, end } = statement.expression as AnyNode;
  const text = code.slice(start, end);
  return text.startsWith('console.') ? null : text;
}

/**
 * The code, with a call to `$record` after each top-level statement, which gets its value, or
 * only the values `// →` shows.
 */
export function instrument(code: string, onlyShown = false): string {
  const lines = code.split('\n');
  let program = '';
  for (const [index, statement] of (parseJs(code).body as unknown as AnyNode[]).entries()) {
    const value = valueOf(statement, code);
    const isExpression = statement.type === 'ExpressionStatement';
    /* An expression is only evaluated once, since it may change something. */
    const isHidden = onlyShown && !SHOWN.test(lines[statement.loc!.end.line - 1]!);
    program +=
      value !== null && isExpression && !isHidden ?
        ''
      : `${code.slice(statement.start, statement.end)}\n`;
    program += `;$record(${index}, ${value === null || isHidden ? 'null' : `[(${value})]`});\n`;
  }
  return program;
}

type RunProgram = (program: string, extra: Record<string, unknown>) => Promise<Run>;

/** Problems with an example's `// →` marks, or in running it. */
export async function checkExample(
  code: string,
  run: RunProgram = (program, extra) => runJs('', program, [], extra),
): Promise<string[]> {
  const problems: string[] = [];
  const lines = code.split('\n');
  const statements = parseJs(code).body as unknown as AnyNode[];
  let printed = '';
  const record = (index: number, value: [unknown] | null, print: string) => {
    const statement = statements[index]!;
    const first = statement.loc!.end.line - 1;
    const next = statements[index + 1]?.loc!.start.line ?? lines.length + 1;
    const shown = lines.slice(first, Math.max(first + 1, next - 1)).flatMap((line) => {
      const match = SHOWN.exec(line);
      return match ? [match[1] ?? ''] : [];
    });
    const gives = value !== null && shown.length > 0 ? [show(value[0])] : [];
    gives.push(...print.split('\n').slice(0, -1));
    if (shown.join('\n') !== gives.join('\n')) {
      problems.push(
        `line ${first + 1}: shows ${JSON.stringify(shown)} but gives ${JSON.stringify(gives)}`,
      );
    }
  };
  const console = {
    log: (...values: unknown[]) => {
      printed += `${values.map((v) => (typeof v === 'string' ? v : show(v))).join(' ')}\n`;
    },
  };
  const $record = (index: number, value: [unknown] | null) => {
    record(index, value, printed);
    printed = '';
  };
  const { error, waiting } = await run(instrument(code), { console, $record });
  if (error || waiting) {
    problems.push(`doesn't run: ${String(error?.thrown ?? 'never ends')}`);
  }
  if (printed !== '') {
    problems.push(`prints after it ends: ${printed}`);
  }
  const marks = lines.filter((line) => line.includes('// →')).length;
  const inside = statements.flatMap((s) => lines.slice(s.loc!.start.line - 1, s.loc!.end.line - 1));
  if (marks > 0 && inside.some((line) => line.includes('// →'))) {
    problems.push("'// →' is only checked after a top-level statement, not inside one");
  }
  return problems;
}
