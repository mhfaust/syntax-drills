import type { Value } from '@/languages/shared/values';

/** Writes a value as Bash. Text is always quoted, and a list is an array: `("a" "b c")`. */
export function bashLiteral(value: Value): string {
  if (typeof value === 'string') {
    /* `!` is only special at an interactive prompt, but learners may paste into one. */
    return /[$`"\\!]/.test(value) ? `'${value.replaceAll("'", `'\\''`)}'` : `"${value}"`;
  }
  if (typeof value === 'number') {
    if (!Number.isInteger(value)) {
      throw new Error('Bash only has whole numbers');
    }
    return String(value);
  }
  if (Array.isArray(value)) {
    return `(${value.map(bashLiteral).join(' ')})`;
  }
  throw new Error(`Bash has no literal for ${JSON.stringify(value)}`);
}
