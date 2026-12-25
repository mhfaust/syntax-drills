import { describe, expect, it } from 'vitest';
import { jsLiteral } from '@/languages/javascript/jsLiteral';
import { jsTemplateSpecSchema } from '@/languages/javascript/jsTemplate';
import { generate, GENERATOR_NAMES } from '@/languages/shared/generators';
import { createRng } from '@/languages/shared/random';
import { decimal, map, tuple } from '@/languages/shared/values';

describe('jsLiteral', () => {
  it.each([
    ['saw', "'saw'"],
    ["it's", `"it's"`],
    ['a\n"b\'', `'a\\n"b\\''`],
    [null, 'null'],
    [true, 'true'],
    [decimal(12), '12'],
    [decimal(4.5), '4.5'],
    [['a', 1], "['a', 1]"],
    [tuple('a', 1), "['a', 1]"],
    [map([]), '{}'],
    [
      map([
        ['mug', 3],
        ['tea pot', [1]],
      ]),
      "{ mug: 3, 'tea pot': [1] }",
    ],
  ])('writes %j as %s', (value, code) => {
    expect(jsLiteral(value)).toBe(code);
  });

  it('refuses a decimal that is not marked as one', () => {
    expect(() => jsLiteral(1.5)).toThrow(RangeError);
  });

  it.each(GENERATOR_NAMES)('can write everything in %s', (name) => {
    for (const value of Object.values(generate(name, createRng(3)))) {
      const isGroup = typeof value === 'object' && value !== null && !Array.isArray(value);
      if (!isGroup || 'kind' in value) {
        expect(() => jsLiteral(value as Parameters<typeof jsLiteral>[0])).not.toThrow();
      }
    }
  });
});

it('needs a template to check something', () => {
  const template = { id: 'a', skills: ['b'], prompt: 'c', solution: 'd' };
  expect(jsTemplateSpecSchema.safeParse({ ...template, check: {} }).success).toBe(false);
  expect(jsTemplateSpecSchema.safeParse({ ...template, check: { vars: ['x'] } }).success).toBe(
    true,
  );
});
