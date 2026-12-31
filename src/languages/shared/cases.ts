import type { TextFile } from '@/core/model/content';

/*
 * For languages that run an answer in several situations: the one shown, then hidden ones with
 * other values or files.
 */

/** One situation to run an answer in. */
export type Case = { setup: string; files: readonly TextFile[]; calls: string[] };

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const capitalize = (text: string) => text[0]!.toUpperCase() + text.slice(1);

const indent = (text: string) => text.replace(/^/gm, '  ');

/** Says what text should be and what it is. */
export function compareText(should: string, expected: string, actual: string): string {
  /* A missing or extra line break at the end would otherwise look the same. */
  const onlyBreaks = expected.trimEnd() === actual.trimEnd();
  const show = (text: string) =>
    text === '' ? '  (nothing)'
    : onlyBreaks ? indent(text.replaceAll('\n', '⏎\n').trimEnd())
    : indent(text.replace(/\n$/, ''));
  return `${capitalize(should)}:\n${show(expected)}\n\nYours gives:\n${show(actual)}`;
}

/** Says how two sets of files differ, or null if they don't. */
export function compareFiles(
  expected: readonly TextFile[],
  actual: readonly TextFile[],
): string | null {
  const got = new Map(actual.map(({ name, text }) => [name, text]));
  for (const { name, text } of expected) {
    const yours = got.get(name);
    if (yours === undefined) {
      return `There should be a file \`${name}\`, but there isn't.`;
    }
    if (yours !== text) {
      return compareText(`\`${name}\` should contain`, text, yours);
    }
  }
  const extra = actual.find(({ name }) => !expected.some((file) => file.name === name));
  return extra === undefined ? null : `There shouldn't be a file \`${extra.name}\`, but there is.`;
}

/** Explains a problem that only a hidden case has. */
export const inHiddenCase = (message: string | undefined, shown: Case, given: Case) =>
  `This works with the data shown, but not with ${difference(shown, given)}\n\n${message ?? ''}`;

/** What is different about a hidden case. */
function difference(shown: Case, given: Case): string {
  if (given.setup !== shown.setup) {
    return `this:\n${indent(given.setup)}`;
  }
  if (!same(given.files, shown.files)) {
    const files = given.files.map(({ name, text }) => `${name}:\n${indent(text.trimEnd())}`);
    return `these files:\n${indent(files.join('\n'))}`;
  }
  return 'other values.';
}
