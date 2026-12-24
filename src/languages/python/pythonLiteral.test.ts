import { loadPyodide } from 'pyodide';
import { beforeAll, describe, expect, it } from 'vitest';
import { pythonLiteral } from '@/languages/python/pythonLiteral';
import { decimal, map, tuple, type Value } from '@/languages/shared/values';

/* Real Python is the judge: evaluating the code and calling repr() must give it back. */
let repr: (code: string) => string;
beforeAll(async () => {
  repr = (await loadPyodide()).runPython('lambda code: repr(eval(code))') as typeof repr;
}, 30_000);

const values: Value[] = [
  null,
  true,
  false,
  0,
  -7,
  123456789,
  ...[12, 0, -0.5, 4.5, 19.9, 0.1 + 0.2, 0.0001, 123456789.25].map(decimal),
  '',
  'river',
  "it's",
  'say "hi"',
  `it's "both"`,
  'back\\slash',
  'line\nbreak\ttab\r',
  'café $& $1',
  [],
  ['a', ['b', 1], null],
  tuple(),
  tuple(1),
  tuple('Ana', 9),
  map([]),
  map([
    [2, 'two'],
    [1, 'one'],
    ['x', decimal(3)],
  ]),
];

describe('pythonLiteral', () => {
  it.each(values.map((value) => [pythonLiteral(value)]))('writes %s as repr() does', (code) => {
    expect(repr(code)).toBe(code);
  });

  it('keeps integers, decimals, lists and tuples apart', () => {
    expect(pythonLiteral([1, decimal(1), tuple(1), [1]])).toBe('[1, 1.0, (1,), [1]]');
    expect(() => pythonLiteral(1.5)).toThrow('wrap decimals');
  });
});
