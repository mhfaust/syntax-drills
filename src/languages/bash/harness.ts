import { Bash, InMemoryFs } from 'just-bash/browser';
import type { TextFile } from '@/core/model/content';
import type { GradeResult } from '@/core/ports/language';
import type { BashCase, BashPayload } from '@/languages/bash/bashTemplate';
import {
  explainError,
  explainSyntaxError,
  TOO_LONG,
  type Problem,
} from '@/languages/bash/problems';
import { buildScript, readResults, type Run, type Variable } from '@/languages/bash/script';

/*
 * Grades Bash by running the learner's code and the solution in just-bash, each in a new shell
 * with files of its own. Runs in a Web Worker in the browser, and directly in Node.
 *
 * The code runs once with the data shown, then with the hidden data, which has the cases a wrong
 * answer gets away with, such as names with spaces.
 */

const HOME = '/work';
/** Where the script records its results, out of the learner's sight. */
const RESULTS = '/.results';
/** Plenty for a drill, and an endless loop reaches it in well under a second. */
const MAX_STEPS = 5000;
const LIMIT_REACHED = /executionLimits\./;

type Shell = { fs: InMemoryFs; exec(script: string): ReturnType<Bash['exec']> };

function createShell(files: readonly TextFile[]): Shell {
  const fs = new InMemoryFs({
    [`${RESULTS}/.keep`]: '',
    [`${HOME}/.keep`]: '',
    ...Object.fromEntries(files.map(({ name, text }) => [`${HOME}/${name}`, text])),
  });
  const bash = new Bash({
    fs,
    cwd: HOME,
    env: { HOME, LC_ALL: 'C' },
    sleep: async () => {},
    executionLimits: { maxLoopIterations: MAX_STEPS, maxCommandCount: MAX_STEPS },
  });
  /* Not trimmed, so here-documents keep their indentation. */
  return { fs, exec: (script) => bash.exec(script, { rawScript: true }) };
}

/** Runs code in one of an exercise's cases. */
export async function runInBash(given: BashCase, vars: string[], code: string): Promise<Run> {
  const { fs, exec } = createShell(given.files);
  const { stdout, stderr } = await exec(buildScript(given, vars, code, RESULTS));
  const read = async (path: string) => ((await fs.exists(path)) ? fs.readFile(path) : null);
  const files: TextFile[] = [];
  for (const path of fs.getAllPaths().sort()) {
    const name = path.slice(HOME.length + 1);
    if (path.startsWith(`${HOME}/`) && name !== '.keep' && (await fs.stat(path)).isFile) {
      files.push({ name, text: await fs.readFile(path) });
    }
  }
  const results = await readResults(vars, given.calls, (name) => read(`${RESULTS}/${name}`));
  return { stdout, stderr, files, ...results };
}

/** What stops the code from being parsed, or null. Runs none of it. */
export async function findSyntaxError(code: string): Promise<Problem | null> {
  /* The whole script is parsed before its first line runs, and that line ends it. */
  const { stderr } = await createShell([]).exec(`exit\n${code}\n`);
  return stderr === '' ? null : explainSyntaxError(stderr, code, 1);
}

export async function gradeBash(payload: BashPayload, code: string): Promise<GradeResult> {
  if (/(?<!\w)___(?!\w)/.test(code)) {
    return {
      outcome: 'fail',
      errorClass: 'bash.blank-left',
      message: 'There is still a ___ to replace.',
      idiomFlags: [],
    };
  }
  const syntax = await findSyntaxError(code);
  if (syntax !== null) {
    return { outcome: 'syntax-error', ...syntax, idiomFlags: [] };
  }
  const [shown, ...hidden] = payload.cases as [BashCase, ...BashCase[]];
  for (const given of [shown, ...hidden]) {
    const expected = await runInBash(given, payload.check.vars, payload.solution);
    if (!expected.finished || (expected.stderr !== '' && !payload.check.stderr)) {
      throw new Error(`The solution doesn't run: ${expected.stderr}`);
    }
    const actual = await runInBash(given, payload.check.vars, code);
    const problem = findProblem(payload, given, code, expected, actual);
    if (problem !== null) {
      const message =
        given === shown ?
          problem.message
        : `This works with the data shown, but not with ${difference(shown, given)}\n\n${problem.message}`;
      return { ...problem, message, idiomFlags: [] };
    }
  }
  return { outcome: 'pass', idiomFlags: [] };
}

function findProblem(
  { check }: BashPayload,
  { calls }: BashCase,
  code: string,
  expected: Run,
  actual: Run,
): (Problem & Pick<GradeResult, 'outcome'>) | null {
  if (LIMIT_REACHED.test(actual.stderr)) {
    return { outcome: 'timeout', ...TOO_LONG };
  }
  const wrong = (errorClass: string, message: string) => ({
    outcome: 'fail' as const,
    errorClass: `bash.${errorClass}`,
    message,
  });
  if (check.stderr && actual.stderr !== expected.stderr) {
    return wrong(
      'wrong-error-output',
      compare('standard error should get', expected.stderr, actual.stderr),
    );
  }
  if (!check.stderr && actual.stderr !== '') {
    return { outcome: 'runtime-error', ...explainError(actual.stderr, code) };
  }
  if (check.stdout && actual.stdout !== expected.stdout) {
    return wrong('wrong-output', compare('it should print', expected.stdout, actual.stdout));
  }
  if (!actual.finished) {
    return wrong(
      'stopped-early',
      'Your code ended the script, so nothing after it could run. Look for an `exit`, or a here-document without its closing word.',
    );
  }
  for (const name of check.vars) {
    const [want, got] = [expected.vars[name]!, actual.vars[name]!];
    if (!same(want, got)) {
      return wrong(
        'wrong-variable',
        `\`${name}\` should be ${showVariable(want)}, but it's ${showVariable(got)}.`,
      );
    }
  }
  for (const [i, call] of calls.entries()) {
    const [want, got] = [expected.calls[i]!, actual.calls[i]!];
    if (want.stdout !== got.stdout) {
      return wrong('wrong-output', compare(`\`${call}\` should print`, want.stdout, got.stdout));
    }
    if (want.succeeded !== got.succeeded) {
      const [should, does] = want.succeeded ? ['succeed', 'fails'] : ['fail', 'succeeds'];
      return wrong('wrong-status', `\`${call}\` should ${should}, but it ${does}.`);
    }
  }
  if (check.files && !same(expected.files, actual.files)) {
    return wrong('wrong-files', compareFiles(expected.files, actual.files));
  }
  return null;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const capitalize = (text: string) => text[0]!.toUpperCase() + text.slice(1);

const indent = (text: string) => text.replace(/^/gm, '  ');

function compare(should: string, expected: string, actual: string): string {
  /* A missing or extra line break at the end would otherwise look the same. */
  const onlyBreaks = expected.trimEnd() === actual.trimEnd();
  const show = (text: string) =>
    text === '' ? '  (nothing)'
    : onlyBreaks ? indent(text.replaceAll('\n', '⏎\n').trimEnd())
    : indent(text.replace(/\n$/, ''));
  return `${capitalize(should)}:\n${show(expected)}\n\nYours gives:\n${show(actual)}`;
}

function compareFiles(expected: readonly TextFile[], actual: readonly TextFile[]): string {
  const got = new Map(actual.map(({ name, text }) => [name, text]));
  for (const { name, text } of expected) {
    const yours = got.get(name);
    if (yours === undefined) {
      return `There should be a file \`${name}\`, but there isn't.`;
    }
    if (yours !== text) {
      return compare(`\`${name}\` should contain`, text, yours);
    }
  }
  const extra = actual.find(({ name }) => !expected.some((file) => file.name === name));
  return `There shouldn't be a file \`${extra?.name}\`, but there is.`;
}

function showVariable({ keys, values }: Variable): string {
  if (keys.length === 0) {
    return 'not set';
  }
  const quoted = values.map((value) => `"${value}"`);
  if (same(keys, ['0'])) {
    return quoted[0]!;
  }
  /* Only show the keys if they aren't simply 0, 1, 2. */
  const plain = keys.every((key, i) => key === String(i));
  return `(${quoted.map((value, i) => (plain ? value : `[${keys[i]}]=${value}`)).join(' ')})`;
}

/** What is different about a hidden case. */
function difference(shown: BashCase, given: BashCase): string {
  if (given.setup !== shown.setup) {
    return `this:\n${indent(given.setup)}`;
  }
  if (!same(given.files, shown.files)) {
    const files = given.files.map(({ name, text }) => `${name}:\n${indent(text.trimEnd())}`);
    return `these files:\n${indent(files.join('\n'))}`;
  }
  return 'other values.';
}
