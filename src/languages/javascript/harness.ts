import type { Program } from 'acorn';
import type { GradeResult } from '@/core/ports/language';
import type { JsPayload } from '@/languages/javascript/jsTemplate';
import { brief, isBuffer, same } from '@/languages/javascript/jsValues';
import {
  explainError,
  explainSyntaxError,
  isParseError,
  NEVER_SETTLES,
  type Problem,
} from '@/languages/javascript/problems';
import { joinCode, linesBefore, runJs, type Run } from '@/languages/javascript/run';
import {
  constructs,
  declaredNames,
  describeConstruct,
  findIdiomFlags,
  parseJs,
} from '@/languages/javascript/syntax';

/*
 * Grades JavaScript by running the learner's code and the solution, and comparing what they
 * give. Runs in a Web Worker in the browser, and directly in Node.
 */

export type Failure = Problem & Pick<GradeResult, 'outcome'>;

/** What running an answer needs, without the checks on how it's written. */
export type RunChecks = Omit<JsPayload, 'require'>;

/** Whether a blank from the fill level is still there. */
export const hasBlank = (code: string) => /(?<![\w$])___(?![\w$])/.test(code);

export const BLANK_LEFT = 'There is still a ___ to replace.';

const wrong = (errorClass: string, message: string): Failure => ({
  outcome: 'fail',
  errorClass: `js.${errorClass}`,
  message,
});

export async function gradeJs(payload: JsPayload, code: string): Promise<GradeResult> {
  if (hasBlank(code)) {
    return { ...wrong('blank-left', BLANK_LEFT), idiomFlags: [] };
  }
  const parsed = parseAnswer(payload.setup, code);
  if ('outcome' in parsed) {
    return { ...parsed, idiomFlags: [] };
  }
  if (parsed.own.body.some(({ type }) => /^(?:Im|Ex)port/.test(type))) {
    const message = '`import` and `export` are not needed here, and do not work.';
    return { ...wrong('module', message), idiomFlags: [] };
  }
  const problem = await findProblem(payload, code, parsed);
  return problem === null ?
      { outcome: 'pass', idiomFlags: findIdiomFlags(parsed.own) }
    : { ...problem, idiomFlags: [] };
}

export type Parsed = {
  own: Program;
  /** Everything declared by the setup or the learner. */
  names: Set<string>;
};

/** Reads code that runs after its setup, or says why it can't be read. */
export function parseAnswer(setup: string, code: string): Parsed | Failure {
  let own: Program | null = null;
  try {
    own = parseJs(code);
    /* Together with the setup too, to find a name declared twice. */
    const names = declaredNames(parseJs(joinCode(setup, code)));
    return { own, names };
  } catch (error) {
    if (!isParseError(error)) {
      throw error;
    }
    const [source, offset] = own ? [joinCode(setup, code), linesBefore(setup)] : [code, 0];
    return { outcome: 'syntax-error', ...explainSyntaxError(error, source, offset) };
  }
}

async function findProblem(
  { require, ...checks }: JsPayload,
  code: string,
  { own, names }: Parsed,
): Promise<Failure | null> {
  return (await compareRuns(checks, code, names)) ?? findUnused(require, constructs(own));
}

/** The first construct that the prompt asks for and the code doesn't use. */
export function findUnused(require: string[], used: ReadonlySet<string>): Failure | null {
  const unused = require.find((construct) => !used.has(construct));
  return unused === undefined ? null : (
      wrong('missing-construct', `This one asks you to use ${describeConstruct(unused)}.`)
    );
}

/**
 * Runs the code and the solution, and compares them. `names` is everything the code can use.
 * `run` is for code that needs more than plain JavaScript.
 */
export async function compareRuns(
  { setup, solution, vars, calls, stdout }: RunChecks,
  code: string,
  names: ReadonlySet<string>,
  run = (answer: string, expressions: string[]): Promise<Run> => runJs(setup, answer, expressions),
): Promise<Failure | null> {
  const checks = [...vars, ...calls];
  const expected = await run(solution, checks);
  if (expected.error || expected.waiting) {
    throw new Error(`The solution doesn't run: ${String(expected.error?.thrown ?? 'no end')}`);
  }

  /* Reading a name that isn't there would stop the calls after it. */
  const missing = vars.find((name) => !names.has(name));
  const actual = await run(code, missing === undefined ? checks : []);
  if (actual.waiting) {
    return { outcome: 'timeout', ...NEVER_SETTLES };
  }
  if (actual.error) {
    const { thrown, line } = actual.error;
    const { message, ...problem } = explainError(thrown);
    /* Only a call can throw once some values are in, or when there are no variables. */
    const call = line === undefined ? checks[actual.values.length] : undefined;
    return {
      outcome: 'runtime-error',
      ...problem,
      message: call === undefined ? message : `While checking \`${call}\`: ${message}`,
      ...(line === undefined ? {} : { line }),
    };
  }
  if (missing !== undefined) {
    return wrong('missing-variable', `Declare \`${missing}\`, and store your answer in it.`);
  }

  for (const [i, check] of checks.entries()) {
    const [want, got] = [expected.values[i], actual.values[i]];
    if (!same(want, got)) {
      const verbs = i < vars.length ? ['be', 'is'] : ['give', 'gives'];
      return wrong(
        'wrong-result',
        `\`${check}\` should ${verbs[0]} ${brief(want)}, but it ${verbs[1]} ${brief(got)}.${hintFor(want, got)}`,
      );
    }
  }
  if (stdout && expected.stdout !== actual.stdout) {
    return wrong(
      'wrong-output',
      `Expected this output:\n${expected.stdout || '(nothing)'}\nYour code printed:\n${actual.stdout || '(nothing)'}`,
    );
  }
  return null;
}

function hintFor(want: unknown, got: unknown): string {
  if (got instanceof Promise && !(want instanceof Promise)) {
    return '\n\nPut `await` before a promise to get its value.';
  }
  if (isBuffer(got) && typeof want === 'string') {
    return "\n\nTo read a file as text, pass `'utf8'` too.";
  }
  return '';
}
