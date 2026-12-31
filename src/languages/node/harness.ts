import type { GradeResult } from '@/core/ports/language';
import {
  BLANK_LEFT,
  compareRuns,
  findUnused,
  hasBlank,
  parseAnswer,
  type Failure,
  type Parsed,
} from '@/languages/javascript/harness';
import { constructs } from '@/languages/javascript/syntax';
import { findImportProblem } from '@/languages/node/imports';
import type { NodeCase, NodePayload } from '@/languages/node/nodeTemplate';
import { runNode, type NodeRun } from '@/languages/node/run';
import { createSystem } from '@/languages/node/system';
import { compareFiles, inHiddenCase } from '@/languages/shared/cases';
import { codeBefore } from '@/languages/shared/renderTemplate';

/*
 * Grades Node programs the way JavaScript is graded, with Node's modules to import and files to
 * work with. The code runs with the data shown, then with the hidden data. Runs in a Web Worker
 * in the browser, and directly in Node.
 */

export async function gradeNode(payload: NodePayload, code: string): Promise<GradeResult> {
  return { ...((await findProblem(payload, code)) ?? { outcome: 'pass' }), idiomFlags: [] };
}

async function findProblem(payload: NodePayload, code: string): Promise<Failure | null> {
  if (hasBlank(code)) {
    return { outcome: 'fail', errorClass: 'node.blank-left', message: BLANK_LEFT };
  }
  const [shown, ...hidden] = payload.cases as [NodeCase, ...NodeCase[]];
  const parsed = parseAnswer(codeBefore(shown), code);
  if ('outcome' in parsed) {
    return parsed.errorClass === 'js.already-declared' ? explainRepeat(parsed, code) : parsed;
  }
  const badImport = findImportProblem(parsed.own, createSystem([]).modules);
  if (badImport !== null) {
    return { outcome: 'runtime-error', ...badImport };
  }
  for (const given of [shown, ...hidden]) {
    const problem = await compareCase(payload, given, code, parsed);
    if (problem !== null) {
      return given === shown ? problem : (
          { ...problem, message: inHiddenCase(problem.message, shown, given) }
        );
    }
  }
  return findUnused(payload.require, withFunctions(constructs(parsed.own)));
}

async function compareCase(
  { solution, vars, stdout, files, exitCode }: NodePayload,
  given: NodeCase,
  code: string,
  { names }: Parsed,
): Promise<Failure | null> {
  /* The solution runs first, then the answer. */
  const runs: NodeRun[] = [];
  const problem = await compareRuns(
    { setup: codeBefore(given), solution, vars, calls: given.calls, stdout },
    code,
    names,
    async (answer, expressions) => {
      const run = await runNode(given, answer, expressions);
      runs.push(run);
      return run;
    },
  );
  if (problem !== null) {
    return problem;
  }
  const [expected, actual] = runs as [NodeRun, NodeRun];
  const message =
    files ?
      (compareFiles(expected.files, actual.files) ??
      compareFolders(expected.folders, actual.folders))
    : null;
  if (message !== null) {
    return { outcome: 'fail', errorClass: 'node.wrong-files', message };
  }
  return exitCode && expected.exitCode !== actual.exitCode ?
      {
        outcome: 'fail',
        errorClass: 'node.wrong-exit-code',
        message: `The exit code should be ${expected.exitCode}, but it is ${actual.exitCode}.`,
      }
    : null;
}

function compareFolders(expected: string[], actual: string[]): string | null {
  const missing = expected.find((name) => !actual.includes(name));
  if (missing !== undefined) {
    return `There should be a folder \`${missing}\`, but there isn't.`;
  }
  const extra = actual.find((name) => !expected.includes(name));
  return extra === undefined ? null : `There shouldn't be a folder \`${extra}\`, but there is.`;
}

/** The usual advice, to leave out `const`, doesn't fit an import. */
function explainRepeat(problem: Failure, code: string): Failure {
  const isImport = /^\s*import\b/.test(code.split('\n')[(problem.line ?? 0) - 1] ?? '');
  return isImport ?
      {
        ...problem,
        errorClass: 'node.already-imported',
        message: 'This is already imported or declared, so leave the import out.',
      }
    : problem;
}

/** Adds 'function:join', which both `path.join()` and an imported `join()` count as. */
const withFunctions = (used: ReadonlySet<string>) =>
  new Set([...used, ...[...used].map((name) => name.replace(/^(?:method|call):/, 'function:'))]);
