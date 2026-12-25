import type { GradeResult } from '@/core/ports/language';
import { brief } from '@/languages/javascript/jsValues';

/* Turns parser and engine errors into explanations. */

export type Problem = Pick<GradeResult, 'errorClass' | 'message' | 'line'>;

export const TOO_LONG: Problem = {
  errorClass: 'js.too-long',
  message: 'Your code took too long, so it was stopped. Look for a loop that never ends.',
};

export const NEVER_SETTLES: Problem = {
  errorClass: 'js.never-settles',
  message: 'Your code is still waiting for something. Look for a promise that never resolves.',
};

/** What acorn adds to a SyntaxError. */
type ParseError = SyntaxError & { pos: number; loc: { line: number } };

export const isParseError = (error: unknown): error is ParseError =>
  error instanceof SyntaxError && 'pos' in error;

/** Explains why code can't be parsed. `offset` is how many lines come before the learner's. */
export function explainSyntaxError(error: ParseError, code: string, offset = 0): Problem {
  const text = error.message.replace(/ \(\d+:\d+\)$/, '');
  const line = error.loc.line - offset;
  const rest = code.slice(error.pos);
  const problem = (errorClass: string, message: string): Problem => ({
    errorClass: `js.${errorClass}`,
    message,
    line,
  });
  const redeclared = /^Identifier '(.+)' has already been declared$/.exec(text)?.[1];
  if (redeclared !== undefined) {
    return problem(
      'already-declared',
      `\`${redeclared}\` is already declared. To change it, leave out \`const\` or \`let\`.`,
    );
  }
  if (text === 'Unterminated string constant') {
    return problem('unclosed-quote', `A ${rest[0]} is opened here and never closed.`);
  }
  if (text === 'Unterminated template') {
    return problem('unclosed-quote', 'A ` is opened here and never closed.');
  }
  if (text.startsWith("Cannot use keyword 'await'")) {
    return problem('await-outside-async', '`await` only works inside an `async` function.');
  }
  if (text.startsWith('Missing initializer in const')) {
    return problem('const-without-value', '`const` needs a value straight away: `const x = ...`.');
  }
  if (text.startsWith('Shorthand property assignments')) {
    return problem(
      'equals-in-object',
      'Inside an object, write `name: value`, not `name = value`.',
    );
  }
  if (text === 'Assigning to rvalue') {
    return problem('bad-assignment', "The left side of this can't be assigned to.");
  }
  if (text === 'Unexpected token') {
    if (rest.trim() === '') {
      /* The end doesn't say where the missing part belongs. */
      return {
        errorClass: 'js.unfinished',
        message: 'The code ends too early. Look for a missing `}`, `)` or `]`.',
      };
    }
    const token = /^(?:[\w$]+|=>|[=!]==?|&&|\|\||\?\?|\.\.\.|[^\s])/.exec(rest)?.[0];
    return problem('syntax', `\`${token}\` doesn't belong here. Is something missing before it?`);
  }
  return problem('syntax', `${text}.`);
}

/**
 * Explains an error that was thrown while running. Browsers word their messages differently, so
 * this mostly goes by the kind of error.
 */
export function explainError(thrown: unknown): Problem {
  if (!(thrown instanceof Error)) {
    return { errorClass: 'js.uncaught', message: `Your code threw ${brief(thrown)}.` };
  }
  const text = `${thrown.name}: ${thrown.message}`;
  const problem = (errorClass: string, hint: string): Problem => ({
    errorClass: `js.${errorClass}`,
    message: `${text}\n\n${hint}`,
  });
  if (thrown instanceof ReferenceError) {
    return /before initialization|uninitialized/.test(thrown.message) ?
        problem('used-too-early', 'It is used above the line that declares it.')
      : problem(
          'not-defined',
          'Check the spelling, and that it is declared with `const` or `let`.',
        );
  }
  if (thrown instanceof RangeError && /call stack|recursion/i.test(thrown.message)) {
    return problem('endless-recursion', 'A function keeps calling itself and never stops.');
  }
  if (thrown instanceof TypeError) {
    if (/constant variable|readonly property|assignment to const/i.test(thrown.message)) {
      return problem(
        'changed-const',
        "A `const` can't be given a new value. Declare it with `let`.",
      );
    }
    if (/is not a function/.test(thrown.message)) {
      return problem('not-a-function', 'Check the name, and what it is called on.');
    }
    if (/undefined|null/.test(thrown.message)) {
      return problem('undefined-value', 'Something here is `undefined` or `null`.');
    }
    return { errorClass: 'js.type-error', message: text };
  }
  return { errorClass: 'js.uncaught', message: text };
}
