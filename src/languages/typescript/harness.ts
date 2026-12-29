import type { GradeResult } from '@/core/ports/language';
import { BLANK_LEFT, compareRuns, hasBlank, type Failure } from '@/languages/javascript/harness';
import { declaredNames, parseJs } from '@/languages/javascript/syntax';
import { parseTs, toJs, type TypeChecker, type TypeProblem } from '@/languages/typescript/compiler';
import {
  asMarkdown,
  explainSyntaxError,
  explainTypeError,
  undeclaredName,
} from '@/languages/typescript/problems';
import {
  constructs,
  describeConstruct,
  findIdiomFlags,
  usesModules,
} from '@/languages/typescript/syntax';
import type { TsPayload } from '@/languages/typescript/tsTemplate';

/*
 * Grades TypeScript in two steps: what its types allow and turn down, then what it does when it
 * runs, which is JavaScript's grading. Runs in a Web Worker in the browser, and directly in Node.
 */

const wrong = (errorClass: string, message: string): Failure => ({
  outcome: 'fail',
  errorClass: `ts.${errorClass}`,
  message,
});

export async function gradeTs(
  checkTypes: TypeChecker,
  payload: TsPayload,
  code: string,
): Promise<GradeResult> {
  const problem = await findProblem(checkTypes, payload, code);
  return problem === null ?
      { outcome: 'pass', idiomFlags: findIdiomFlags(parseTs(code)) }
    : { ...problem, idiomFlags: [] };
}

async function findProblem(
  checkTypes: TypeChecker,
  payload: TsPayload,
  code: string,
): Promise<Failure | null> {
  if (hasBlank(code)) {
    return wrong('blank-left', BLANK_LEFT);
  }
  const file = parseTs(code);
  if (usesModules(file)) {
    return wrong('module', '`import` and `export` are not needed here, and do not work.');
  }
  const problem =
    findTypeProblem(checkTypes, payload, code) ?? (await findRunProblem(payload, code));
  if (problem !== null) {
    return problem;
  }
  const used = constructs(file);
  const unused = payload.require.find((construct) => !used.has(construct));
  return unused === undefined ? null : (
      wrong('missing-construct', `This one asks you to use ${describeConstruct(unused)}.`)
    );
}

/** One piece of the program that gets checked, and where it is in it. */
type Piece = { shown: string; start: number; end: number };

function findTypeProblem(
  checkTypes: TypeChecker,
  { setup, accepts, rejects, calls }: TsPayload,
  code: string,
): Failure | null {
  const lineAt = (position: number) => code.slice(0, position).split('\n').length;

  /* By itself first, or a missing bracket would be blamed on what comes after. */
  const [broken] = checkTypes(code).syntax;
  if (broken) {
    const problem = explainSyntaxError(broken, code);
    const line = problem.errorClass === 'ts.unfinished' ? {} : { line: lineAt(broken.start) };
    return { outcome: 'syntax-error', ...problem, ...line };
  }

  let program = '';
  const add = (before: string, shown: string, after: string): Piece => {
    program += before;
    const start = program.length;
    program += shown;
    const piece = { shown, start, end: program.length };
    program += after;
    return piece;
  };
  add('', setup, '\n;');
  const own = add('', code, '\n;');
  /*
   * Each in a function, so they can declare the same names, and what one assigns doesn't tell the
   * compiler more about a variable in the next.
   */
  const separate = (check: string) => add('(async () => { ', check, '\n});\n');
  const allowed = [
    ...accepts.map(separate),
    ...calls.map((check) => add('(async () => (', check, '\n));\n')),
  ];
  const refused = rejects.map(separate);

  const { syntax, types } = checkTypes(program);
  if (syntax.length > 0) {
    throw new Error(`The checks don't parse: ${syntax[0]!.message}`);
  }
  const errors = types();
  const errorIn = ({ start, end }: Piece) =>
    errors.find((error) => error.start >= start && error.start <= end);

  const checks = [...allowed, ...refused];
  const mistake = errorIn(own) ?? errors.find(({ start }) => start < own.start);
  if (mistake) {
    const inCode = mistake.start >= own.start;
    return {
      outcome: 'compile-error',
      ...explainTypeError(mistake),
      ...(inCode ? { line: lineAt(mistake.start - own.start) } : {}),
    };
  }
  /* Looked for first, since a missing name makes every `rejects` an error too. */
  for (const check of checks) {
    const name = missingName(errorIn(check));
    if (name !== null) {
      return wrong('missing-name', `Declare \`${name}\`, spelled exactly like that.`);
    }
  }
  for (const check of allowed) {
    const error = errorIn(check);
    if (error) {
      return wrong(
        'too-strict',
        `Your types should allow \`${check.shown}\`, but they give this error:\n${asMarkdown(error.message)}`,
      );
    }
  }
  const missed = refused.find((check) => errorIn(check) === undefined);
  return missed === undefined ? null : (
      wrong('too-loose', `Your types allow \`${missed.shown}\`, which should be an error.`)
    );
}

const missingName = (error: TypeProblem | undefined) =>
  error === undefined ? null : undeclaredName(error);

async function findRunProblem(
  { setup, solution, vars, calls, stdout }: TsPayload,
  code: string,
): Promise<Failure | null> {
  const [before, own] = [toJs(setup), toJs(code)];
  const problem = await compareRuns(
    { setup: before.js, solution: toJs(solution).js, vars, calls, stdout },
    own.js,
    declaredNames(parseJs(`${before.js}\n;${own.js}`)),
  );
  if (problem?.line === undefined) {
    return problem;
  }
  const { line, ...rest } = problem;
  const written = own.sourceLine(line);
  return written === undefined ? rest : { ...rest, line: written };
}
