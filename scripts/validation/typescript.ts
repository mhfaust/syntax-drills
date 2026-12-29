import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { checkExample } from './javascript';
import type { ContentFile, LanguageValidator } from './validator';
import { parseJs } from '@/languages/javascript/syntax';
import {
  createTypeChecker,
  parseTs,
  toJs,
  type TypeChecker,
} from '@/languages/typescript/compiler';
import { gradeTs } from '@/languages/typescript/harness';
import { withAny } from '@/languages/typescript/syntax';
import { loadTsPack } from '@/languages/typescript/tsContent';
import {
  instantiateTs,
  renderTraps,
  type TsPayload,
  type TsTemplateSpec,
} from '@/languages/typescript/tsTemplate';

/*
 * TypeScript's side of the content checks: the grader the browser uses, on Node's engine.
 *
 * Every solution must need TypeScript, since JavaScript has a language of its own here. Its checks
 * must also notice when each type in it is replaced with `any`.
 *
 * Overviews: each ```ts block is a program that must compile. `// → text` works as in
 * JavaScript's. A line ending in `// error` must have a type error, and isn't run.
 * ```ts form blocks show the shape of the syntax with placeholder names, so they are only parsed.
 */

const ERROR = /\/\/ error$/;

export async function typescriptValidator(
  root: string,
  files: ContentFile[],
): Promise<LanguageValidator> {
  const checkTypes = createTypeChecker(readLibs(root));
  const grade = (payload: unknown, code: string) => gradeTs(checkTypes, payload as TsPayload, code);
  return {
    content: loadTsPack(files),
    runtime: {
      instantiate: async (template, seed, scaffold) => instantiateTs(template, seed, scaffold),
      grade: (exercise, code) => grade(exercise.payload, code),
    },
    /* Not a bare `{{` or `}}`, which nested objects and blocks can have. */
    leftoverMarkup: /\{\{\s*[A-Za-z_]|[«»]/,
    /* A function's data can be only in the calls that test it, which the learner doesn't see. */
    isGenerated: (template) => {
      const { prompt, setup } = template.spec as TsTemplateSpec;
      return `${prompt}${setup}`.includes('{{');
    },
    traps: renderTraps,
    async checkExercise({ payload, referenceCode }) {
      const problems: string[] = [];
      if (isJavaScript(referenceCode)) {
        problems.push('the solution is plain JavaScript, so it belongs in that language');
      }
      const loose = withAny(referenceCode, parseTs(referenceCode));
      if ((await grade(payload, loose)).outcome === 'pass') {
        problems.push(`passes with \`any\` for every type, so add to \`rejects\`:\n${loose}`);
      }
      return problems;
    },
    overviewFences: '```ts or ```ts form',
    async checkOverviewBlock(info, code) {
      const [language, mode = 'run'] = info.split(/\s+/);
      if (language !== 'ts') {
        return null;
      }
      const [broken] = checkTypes(code).syntax;
      if (broken) {
        return [`doesn't parse: ${broken.message}`];
      }
      return mode === 'form' ? [] : checkTsExample(checkTypes, code);
    },
  };
}

function readLibs(root: string): Map<string, string> {
  const folder = path.join(root, 'node_modules/typescript-js/lib');
  return new Map(
    readdirSync(folder)
      .filter((name) => /^lib\..*\.d\.ts$/.test(name))
      .map((name) => [name, readFileSync(path.join(folder, name), 'utf8')]),
  );
}

function isJavaScript(code: string): boolean {
  try {
    parseJs(code);
    return true;
  } catch {
    return false;
  }
}

async function checkTsExample(checkTypes: TypeChecker, code: string): Promise<string[]> {
  const lines = code.split('\n');
  const wrong = new Map<number, string>();
  for (const { start, message } of checkTypes(code).types()) {
    wrong.set(code.slice(0, start).split('\n').length - 1, message);
  }
  const problems = lines.flatMap((line, i) => {
    const error = wrong.get(i);
    if (ERROR.test(line) === (error !== undefined)) {
      return [];
    }
    return [`line ${i + 1}: ${error ?? 'should have a type error, but has none'}`];
  });
  if (problems.length > 0) {
    return problems;
  }
  const runnable = lines.map((line) => (ERROR.test(line) ? '' : line)).join('\n');
  return checkExample(toJs(runnable).js);
}
