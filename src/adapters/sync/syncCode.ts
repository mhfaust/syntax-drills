/*
 * A sync code is 24 characters: 22 random ones (110 bits) and 2 that catch typos. They are from
 * Crockford's base32 alphabet, which has no I, L, O or U.
 */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const RANDOM_CHARS = 22;
const LENGTH = 24;

export function newSyncCode(): string {
  const random = crypto.getRandomValues(new Uint8Array(RANDOM_CHARS));
  return withCheck([...random].map((byte) => byte % 32));
}

/** The code in its usual form, or null if it has a typo. Case, spaces and dashes don't matter. */
export function readSyncCode(text: string): string | null {
  const chars = text
    .toUpperCase()
    .replaceAll(/[\s-]/g, '')
    .replaceAll('O', '0')
    .replaceAll(/[IL]/g, '1');
  const values = [...chars].map((char) => ALPHABET.indexOf(char));
  return values.length === LENGTH && !values.includes(-1) && checks(values) ? format(values) : null;
}

/** Adds the two characters that make a code valid. Exactly one pair does. */
export function withCheck(values: readonly number[]): string {
  for (let pair = 0; pair < 1024; pair++) {
    const all = [...values, pair >> 5, pair & 31];
    if (checks(all)) {
      return format(all);
    }
  }
  throw new Error('Unreachable: every code has a check pair');
}

/**
 * A Reed-Solomon check over the 32-element field: a plain sum, and one where each position has
 * its own weight. Together they catch any two wrong characters, and any two that were swapped.
 */
function checks(values: readonly number[]): boolean {
  let sum = 0;
  let weighted = 0;
  for (const value of values) {
    sum ^= value;
    weighted = double(weighted) ^ value;
  }
  return sum === 0 && weighted === 0;
}

function double(value: number): number {
  const shifted = value << 1;
  return shifted & 32 ? shifted ^ 0b100101 : shifted;
}

function format(values: readonly number[]): string {
  return values
    .map((value) => ALPHABET[value])
    .join('')
    .replaceAll(/.{4}(?=.)/g, '$&-');
}
