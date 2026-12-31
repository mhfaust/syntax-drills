import { expect, it } from 'vitest';
import { unusedGiven } from './unusedGiven';

const find = (setup: string, prompt = '', referenceCode = '') =>
  unusedGiven({ setup, prompt, referenceCode });

it('finds a function that only the checks call', () => {
  const setup = 'const timed = async () => {\n  await wait(30);\n};';
  expect(find(setup, 'Declare `wait`.', 'const wait = 1;')).toEqual(['timed']);
});

it('allows what the prompt or the solution uses, and what that code needs', () => {
  expect(find('const xs = [1];', 'Add up `xs`.')).toEqual([]);
  expect(find('names = ["Ana"]', '', 'print(names)')).toEqual([]);
  expect(find('int one() { return 1; }\nint two() { return one(); }', '', 'two()')).toEqual([]);
});

it('finds only the unused part of the given code', () => {
  const setup =
    'interface Shape {\n    int sides();\n}\n\nint ask(Shape s) {\n    return s.sides();\n}';
  expect(find(setup, 'Implement `Shape`.')).toEqual(['ask']);
  expect(find('List<Integer> whole = List.of(1);')).toEqual(['whole']);
});

it('ignores imports and statements', () => {
  expect(find('from dataclasses import dataclass\nnames.sort()')).toEqual([]);
});
