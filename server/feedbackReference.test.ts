import { expect, it } from 'vitest';
import { newReference, readReference } from './feedbackReference.ts';

it('reads back its own references', () => {
  for (let i = 0; i < 100; i++) {
    const reference = newReference();
    expect(readReference(reference)).toBe(reference);
  }
});

it.each([
  [' f-7k2q9m4t ', 'F-7K2Q9M4T'],
  ['7K2Q9M4T', 'F-7K2Q9M4T'],
  ['F-OIL00000', 'F-01100000'],
  ['F-7K2Q9M4', null],
  ['F-7K2Q9M4U', null],
  ['done', null],
])('reads %j as %j', (text, reference) => {
  expect(readReference(text)).toBe(reference);
});
