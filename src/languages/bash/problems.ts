import type { GradeResult } from '@/core/ports/language';

/* Turns the interpreter's error messages into explanations. */

export type Problem = Pick<GradeResult, 'errorClass' | 'message' | 'line'>;

export const TOO_LONG: Problem = {
  errorClass: 'bash.too-long',
  message: 'Your code took too long, so it was stopped. Look for a loop that never ends.',
};

/** just-bash's names for what it expected or found, as they are typed. */
const TOKENS: Record<string, string> = {
  THEN: 'then',
  FI: 'fi',
  DO: 'do',
  DONE: 'done',
  ESAC: 'esac',
  IN: 'in',
  LBRACE: '{',
  RBRACE: '}',
  LPAREN: '(',
  RPAREN: ')',
  DBRACK_END: ']]',
  DPAREN_END: '))',
  SEMICOLON: ';',
  DSEMI: ';;',
  PIPE: '|',
  AND_AND: '&&',
  OR_OR: '||',
};
const token = (name: string) =>
  name in TOKENS ? `\`${TOKENS[name]}\``
  : name === 'EOF' ? 'the end of the code'
  : name === 'NEWLINE' ? 'the end of the line'
  : 'something else';

/** Explains a message about code that can't be parsed. `offset` is how many lines came before it. */
export function explainSyntaxError(stderr: string, code: string, offset: number): Problem {
  const text = stderr.trim().replace(/^bash: (syntax error: )?/, '');
  const position = /^(?:Parse error at |line )(\d+)(?::\d+)?: (.*)$/s.exec(text);
  const detail = position?.[2] ?? text;
  const lineCount = code.trimEnd().split('\n').length;
  const reported = Number(position?.[1] ?? 0) - offset;
  const at = reported >= 1 && reported <= lineCount ? { line: reported } : {};

  const unclosed = /looking for matching [`'](.+)'$/.exec(detail)?.[1];
  if (unclosed === '"' || unclosed === "'") {
    return {
      errorClass: 'bash.unclosed-quote',
      message: `A ${unclosed} is opened here and never closed.`,
      ...at,
    };
  }
  if (unclosed !== undefined) {
    return { errorClass: 'bash.unclosed', message: `A closing \`${unclosed}\` is missing.`, ...at };
  }
  const [, expected, found] = /^Expected (\w+), got (\w+)/.exec(detail) ?? [];
  if (expected !== undefined && found !== undefined && expected in TOKENS) {
    /* At the end of the code, the line doesn't say where the missing word belongs. */
    return {
      errorClass: 'bash.missing-word',
      message: `Expected ${token(expected)}, but found ${token(found)}.`,
      ...(found === 'EOF' ? {} : at),
    };
  }
  const unexpected = /unexpected token `(.+)'$/s.exec(detail)?.[1]?.trim();
  return {
    errorClass: 'bash.syntax',
    message: unexpected ? `\`${unexpected}\` doesn't belong here.` : detail,
    ...at,
  };
}

/** Explains an error message from code that ran. */
export function explainError(stderr: string, code: string): Problem {
  const text = stderr.trim().replace(/^bash: /gm, '');
  const unknown = /^(.+): command not found$/m.exec(text)?.[1];
  if (unknown !== undefined) {
    if (/^\[\[?./.test(unknown)) {
      return {
        errorClass: 'bash.space-after-bracket',
        message: `${text}\n\nPut a space after \`[\` or \`[[\`, and before the closing one.`,
        ...lineWith(code, unknown),
      };
    }
    const spaced = code
      .split('\n')
      .find((line) => /(?:^|[;&|]|\bdo|\bthen)\s*\w+(?: +=| ?= +)\S/.test(line));
    if (spaced !== undefined && spaced.includes(unknown)) {
      return {
        errorClass: 'bash.spaces-around-equals',
        message: `${text}\n\nSetting a variable takes no spaces around \`=\`.`,
        ...lineWith(code, spaced),
      };
    }
    return { errorClass: 'bash.command-not-found', message: text, ...lineWith(code, unknown) };
  }
  if (/too many arguments|(?:unary|binary) operator expected/.test(text)) {
    return {
      errorClass: 'bash.unquoted-variable',
      message: `${text}\n\nWithout quotes, a value inside \`[ ]\` is split at spaces, or vanishes if it's empty. Write "$name" with quotes, or use \`[[ ]]\`.`,
    };
  }
  return { errorClass: 'bash.error', message: text };
}

function lineWith(code: string, text: string): { line?: number } {
  const index = code.split('\n').findIndex((line) => line.includes(text));
  return index === -1 ? {} : { line: index + 1 };
}
