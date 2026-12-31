import { format, inspect } from 'node:util';
import { checkExample, instrument } from './javascript';
import { INSPECT, runInRealNode } from './realNode';
import type { ContentFile, LanguageValidator } from './validator';
import { parseJs } from '@/languages/javascript/syntax';
import { gradeNode } from '@/languages/node/harness';
import { loadNodePack } from '@/languages/node/nodeContent';
import {
  instantiateNode,
  renderTraps,
  type NodePayload,
  type NodeTemplateSpec,
} from '@/languages/node/nodeTemplate';
import { runNode, type Given } from '@/languages/node/run';

/*
 * Node's side of the content checks, with the stand-ins the browser uses. Every solution and
 * example also runs in the Node that runs this script, and must do the same there.
 *
 * Overviews: ```js blocks work as in JavaScript (see javascript.ts), each in an empty folder.
 */

const EMPTY: Given = { setup: '', testCode: '', files: [] };

export async function nodeValidator(
  _root: string,
  files: ContentFile[],
): Promise<LanguageValidator> {
  return {
    content: loadNodePack(files),
    runtime: {
      instantiate: async (template, seed, scaffold) => instantiateNode(template, seed, scaffold),
      grade: (exercise, code) => gradeNode(exercise.payload as NodePayload, code),
    },
    /* Not a bare `{{` or `}}`, which nested objects and blocks can have. */
    leftoverMarkup: /\{\{\s*[A-Za-z_]|[«»]/,
    /* A function's data can be only in the calls that test it, which the learner doesn't see. */
    isGenerated: (template) => {
      const { prompt, setup } = template.spec as NodeTemplateSpec;
      return `${prompt}${setup}`.includes('{{');
    },
    traps: renderTraps,
    async checkExercise(exercise) {
      const { cases, solution, vars } = exercise.payload as NodePayload;
      const problems = await Promise.all(
        cases.map((given) => compareWithNode(given, solution, [...vars, ...given.calls])),
      );
      return problems.flat();
    },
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
      if (mode === 'form') {
        return [];
      }
      /* Printing each value it shows compares those too. */
      const setup = 'const $record = (index, value) => console.log(index, value);';
      return [
        ...(await checkExample(code, (program, extra) => runNode(EMPTY, program, [], extra))),
        ...(await compareWithNode({ ...EMPTY, setup }, instrument(code, true), [])),
      ];
    },
  };
}

/** How the real Node differs from the stand-ins for this code, if at all. */
export async function compareWithNode(
  given: Given,
  code: string,
  expressions: string[],
): Promise<string[]> {
  let stdout = '';
  /* Formatted as Node does, not as the learner sees it. */
  const log = (...values: unknown[]) => {
    stdout += `${format(...values)}\n`;
  };
  const [run, { stderr, ...real }] = await Promise.all([
    runNode(given, code, expressions, { console: { log } }),
    runInRealNode(given, code, expressions),
  ]);
  if (run.error || run.waiting) {
    return [`doesn't run: ${String(run.error?.thrown ?? 'never ends')}`];
  }
  const { files, folders, exitCode } = run;
  const values = run.values.map((value) => inspect([value], INSPECT));
  const [a, b] = [
    JSON.stringify({ stdout, values, files, folders, exitCode }),
    JSON.stringify(real),
  ];
  return a === b && stderr === '' ?
      []
    : [`Node ${process.version} does something else:\n${b}\n${stderr}Stand-ins:\n${a}`];
}
