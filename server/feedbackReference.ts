import { randomBytes } from 'node:crypto';

/* Crockford's base32, as in sync codes: no I, L, O or U. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** What a sender quotes to have a message deleted, such as 'F-7K2Q9M4T'. */
export function newReference(): string {
  return `F-${[...randomBytes(8)].map((byte) => ALPHABET[byte % 32]).join('')}`;
}

/** A typed reference in its usual form, or null if it can't be one. */
export function readReference(text: string): string | null {
  const chars = text
    .trim()
    .toUpperCase()
    .replace(/^F-/, '')
    .replaceAll('O', '0')
    .replaceAll(/[IL]/g, '1');
  return /^[0-9A-HJKMNP-TV-Z]{8}$/.test(chars) ? `F-${chars}` : null;
}
