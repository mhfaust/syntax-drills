import { expect, it } from 'vitest';
import { newSyncCode, readSyncCode, withCheck } from '@/adapters/sync/syncCode';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const code = newSyncCode();

it('makes a different code each time, in groups of four', () => {
  expect(code).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){5}[0-9A-HJKMNP-TV-Z]{4}$/);
  expect(newSyncCode()).not.toBe(code);
});

it('reads a code however it was typed', () => {
  expect(readSyncCode(code)).toBe(code);
  expect(readSyncCode(` ${code.toLowerCase().replaceAll('-', ' ')}\n`)).toBe(code);
  const zeros = withCheck(Array.from({ length: 22 }, () => 0));
  const ones = withCheck([1, 1, ...Array.from({ length: 20 }, () => 0)]);
  expect(readSyncCode(zeros.replaceAll('0', 'o'))).toBe(zeros);
  expect(readSyncCode(ones.replace('1', 'I').replace('1', 'l'))).toBe(ones);
});

it('notices every single wrong character', () => {
  const plain = code.replaceAll('-', '');
  for (let i = 0; i < plain.length; i++) {
    for (const char of ALPHABET) {
      if (char !== plain[i]) {
        expect(readSyncCode(plain.slice(0, i) + char + plain.slice(i + 1))).toBeNull();
      }
    }
  }
});

it('notices any two characters that were swapped', () => {
  const plain = code.replaceAll('-', '');
  for (let i = 0; i < plain.length; i++) {
    for (let j = i + 1; j < plain.length; j++) {
      const chars = [...plain];
      [chars[i], chars[j]] = [chars[j]!, chars[i]!];
      if (chars[i] !== chars[j]) {
        expect(readSyncCode(chars.join(''))).toBeNull();
      }
    }
  }
});

it.each(['', 'hello', code.slice(0, -1), `${code}0`, code.replace(/.$/, 'U')])(
  'refuses "%s"',
  (text) => {
    expect(readSyncCode(text)).toBeNull();
  },
);
