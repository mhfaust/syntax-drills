import type { Problem } from '@/languages/javascript/problems';
import type { TypeProblem } from '@/languages/typescript/compiler';

/* Adds explanations to the compiler's errors. Its own words stay, since editors show them too. */

/** Can't find a name, without and with a suggestion. */
const UNKNOWN_NAME = new Set([2304, 2552]);

/** The name an error says isn't declared, or null if it's about something else. */
export const undeclaredName = ({ code, message }: TypeProblem): string | null =>
  UNKNOWN_NAME.has(code) ? (/'([^']+)'/.exec(message)?.[1] ?? null) : null;

type Hint = { errorClass: string; hint: string };

const HINTS: { codes: number[]; hint: Hint }[] = [
  {
    codes: [7005, 7006, 7019, 7031, 7034],
    hint: { errorClass: 'missing-type', hint: 'Give it a type: `name: string`.' },
  },
  {
    codes: [2564],
    hint: {
      errorClass: 'field-not-set',
      hint: 'Give it a value where it is declared, or in the constructor.',
    },
  },
  {
    codes: [7053],
    hint: {
      errorClass: 'unknown-key',
      hint: 'Allow only the names it has, or say that it can have any with `Record`.',
    },
  },
  {
    codes: [2304, 2552],
    hint: {
      errorClass: 'not-defined',
      hint: 'Check the spelling. A type parameter has to be declared too, as in `f<T>(...)`.',
    },
  },
  {
    codes: [2531, 2532, 2533, 18047, 18048, 18049],
    hint: { errorClass: 'possibly-missing', hint: 'Check for that first, such as with `if`.' },
  },
  { codes: [18046, 2571], hint: { errorClass: 'unknown', hint: 'Find out what it is first.' } },
  {
    codes: [2355, 2366],
    hint: { errorClass: 'missing-return', hint: 'Every way through the function must return.' },
  },
  {
    codes: [2300, 2451, 2393],
    hint: { errorClass: 'already-declared', hint: 'Pick one place to declare it.' },
  },
  {
    codes: [2693],
    hint: { errorClass: 'type-as-value', hint: 'Types are gone when the code runs.' },
  },
  {
    codes: [2314],
    hint: {
      errorClass: 'missing-type-argument',
      hint: 'Write it in angle brackets: `Box<string>`.',
    },
  },
];

/** Names in quotes become code, unless they contain a backtick themselves. */
export const asMarkdown = (message: string): string =>
  message.includes('`') ? message : message.replace(/(?<!\w)'([^'\n]+)'(?!\w)/g, '`$1`');

export function explainTypeError(error: TypeProblem): Problem {
  const message = asMarkdown(error.message);
  const found = HINTS.find(({ codes }) => codes.includes(error.code))?.hint;
  if (found) {
    return { errorClass: `ts.${found.errorClass}`, message: `${message}\n\n${found.hint}` };
  }
  /* A second line names the type in a union that doesn't have the property. */
  if (error.code === 2339 && message.includes('\n')) {
    return {
      errorClass: 'ts.not-narrowed',
      message: `${message}\n\nCheck which type it is first, such as with \`typeof\`, \`in\` or \`instanceof\`.`,
    };
  }
  return { errorClass: error.code === 2322 ? 'ts.not-assignable' : 'ts.type-error', message };
}

const UNCLOSED_QUOTE = 1002;

export function explainSyntaxError({ code, message, start }: TypeProblem, source: string): Problem {
  if (code === UNCLOSED_QUOTE) {
    return { errorClass: 'ts.unclosed-quote', message: 'A quote is opened here and never closed.' };
  }
  if (source.slice(start).trim() === '') {
    /* The end doesn't say where the missing part belongs. */
    return {
      errorClass: 'ts.unfinished',
      message: 'The code ends too early. Look for a missing `}`, `)`, `]` or closing quote.',
    };
  }
  return { errorClass: 'ts.syntax', message: asMarkdown(message) };
}
