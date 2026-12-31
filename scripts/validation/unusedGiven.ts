import type { Exercise } from '@/core/model/content';

/*
 * Finds code shown as given that the learner has no use for, such as a function that only the
 * checks call. It works on text, so it does for every language.
 */

const KEYWORD_NAME = /\b(?:class|interface|enum|record|type|function|def)\s+(\w+)/;
/** The last word before the first `=`, `(`, `:` or `;`, as in `List<String> names = ...`. */
const PLAIN_NAME = /^(?:[^=(:;]*\s)?(\w+)\s*[=(:;]/;

/** Top-level pieces of code: each unindented line, with the lines that continue it. */
function pieces(code: string): string[] {
  const found: string[] = [];
  for (const line of code.split('\n')) {
    if (found.length === 0 || /^[^\s)\]}]/.test(line)) {
      found.push(line);
    } else {
      found[found.length - 1] += `\n${line}`;
    }
  }
  return found;
}

function declaredName(piece: string): string | undefined {
  const [header = ''] = piece.split('\n');
  return (KEYWORD_NAME.exec(header) ?? PLAIN_NAME.exec(header))?.[1];
}

/** Names the given code declares that neither the prompt, the solution, nor given code they use mentions. */
export function unusedGiven({
  prompt,
  setup,
  referenceCode,
}: Pick<Exercise, 'prompt' | 'setup' | 'referenceCode'>): string[] {
  let used = `${prompt}\n${referenceCode}`;
  let left = pieces(setup).flatMap((code) => {
    const name = declaredName(code);
    return name === undefined ? [] : [{ name, code }];
  });
  for (;;) {
    const words = new Set(used.match(/\w+/g));
    const next = left.filter(({ name }) => words.has(name));
    if (next.length === 0) {
      return left.map(({ name }) => name);
    }
    used += next.map(({ code }) => `\n${code}`).join('');
    left = left.filter((piece) => !next.includes(piece));
  }
}
