import { show } from '@/languages/javascript/jsValues';

/*
 * Runs JavaScript with the browser's own engine, or Node's. Each run is a function of its own,
 * so nothing it declares is left behind.
 */

const FILE = 'your-code.js';
/** The lines of the wrapper before the setup. */
const WRAPPER_LINES = 1;
/** For code that waits, such as on a promise. A loop that never ends blocks this timer too. */
const MAX_WAIT_MS = 1000;

export type Run = {
  /** Everything passed to console.log, one line each. */
  stdout: string;
  /** What each expression gave, up to the one that threw. */
  values: unknown[];
  /** What the code, or the expression after the last value, threw. */
  error?: { thrown: unknown; line?: number };
  /** Whether it was still waiting when time ran out. */
  waiting: boolean;
};

type Thunk = () => Promise<[unknown]>;
type Compiled = (...globals: unknown[]) => () => Promise<Thunk[]>;

/** How many lines there are before the learner's code when it's parsed after its setup. */
export const linesBefore = (setup: string) => setup.split('\n').length;

/** Puts code after its setup. The semicolon stops the two from joining into one statement. */
export const joinCode = (setup: string, code: string) => `${setup}\n;${code}`;

/**
 * Runs the setup and the code, then evaluates the expressions where they can see everything both
 * declare. `extra` is more names the code can use, and `isBusy` whether something other than a
 * timer still has to finish before the expressions are evaluated.
 */
export async function runJs(
  setup: string,
  code: string,
  expressions: readonly string[] = [],
  extra: Record<string, unknown> = {},
  isBusy: () => boolean = () => false,
): Promise<Run> {
  const run: Run = { stdout: '', values: [], waiting: false };
  const fail = (thrown: unknown) => {
    run.error ??= { thrown, line: findLine(thrown, setup, code) };
  };
  const timers = new Set<unknown>();
  const globals: Record<string, unknown> = {
    console: createConsole((line) => {
      run.stdout += `${line}\n`;
    }),
    /* Counted, so the run can wait for them, and an error in one is caught. */
    setTimeout: (callback: (...args: unknown[]) => void, ms?: number, ...args: unknown[]) => {
      const timer: unknown = setTimeout(() => {
        try {
          callback(...args);
        } catch (error) {
          fail(error);
        }
        timers.delete(timer);
      }, ms);
      timers.add(timer);
      return timer;
    },
    clearTimeout: (timer: unknown) => {
      clearTimeout(timer as number);
      timers.delete(timer);
    },
    ...extra,
  };

  const finish = async () => {
    try {
      const thunks = await compile(
        Object.keys(globals),
        setup,
        code,
        expressions,
      )(...Object.values(globals))();
      do {
        await nextTask();
      } while ((timers.size > 0 || isBusy()) && !run.waiting);
      for (const thunk of run.error ? [] : thunks) {
        run.values.push((await thunk())[0]);
      }
    } catch (error) {
      fail(error);
    }
  };
  let limit: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    finish(),
    new Promise<void>((resolve) => {
      limit = setTimeout(() => {
        run.waiting = true;
        resolve();
      }, MAX_WAIT_MS);
    }),
  ]);
  clearTimeout(limit);
  return run;
}

const nextTask = () => new Promise((resolve) => setTimeout(resolve));

function compile(
  names: string[],
  setup: string,
  code: string,
  expressions: readonly string[],
): Compiled {
  /* In an array, since a promise by itself would be waited for, which hides a missing await. */
  const thunks = expressions.map((expression) => `async () => [(${expression}\n)]`);
  const source = `(${names.join(', ')}) => { 'use strict'; return async () => {
${joinCode(setup, code)}
;return [${thunks.join(', ')}];
}; }
//# sourceURL=${FILE}`;
  /* Indirect, so the code sees only global names, not the ones in this file. */
  // oxlint-disable-next-line no-eval
  return (0, eval)(source) as Compiled;
}

function createConsole(print: (line: string) => void) {
  const log = (...values: unknown[]) => print(values.map(printed).join(' '));
  return { log, info: log, warn: log, error: log, debug: log };
}

const printed = (value: unknown) => (typeof value === 'string' ? value : show(value));

/** The learner's line an error came from, by the first place its stack mentions their code. */
function findLine(thrown: unknown, setup: string, code: string): number | undefined {
  const stack = thrown instanceof Error ? (thrown.stack ?? '') : '';
  const before = WRAPPER_LINES + linesBefore(setup);
  return [...stack.matchAll(new RegExp(`${FILE}:(\\d+)`, 'g'))]
    .map((match) => Number(match[1]) - before)
    .find((line) => line >= 1 && line <= code.split('\n').length);
}
