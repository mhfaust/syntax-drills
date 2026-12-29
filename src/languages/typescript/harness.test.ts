import { describe, expect, it } from 'vitest';
import { createTypeChecker, toJs } from '@/languages/typescript/compiler';
import { gradeTs } from '@/languages/typescript/harness';
import { LIBS } from '@/languages/typescript/libs';
import type { TsPayload } from '@/languages/typescript/tsTemplate';

const checkTypes = createTypeChecker(LIBS);
const grade = (exercise: TsPayload, code: string) => gradeTs(checkTypes, exercise, code);

const payload = (fields: Partial<TsPayload>): TsPayload => ({
  setup: '',
  solution: '',
  accepts: [],
  rejects: [],
  vars: [],
  calls: [],
  stdout: false,
  require: [],
  ...fields,
});

const user = payload({
  solution: 'type User = { name: string; age: number };',
  accepts: ["const user: User = { name: 'Ana', age: 3 };"],
  rejects: ["const user: User = { name: 'Ana' };", 'const user: User = { name: 1, age: 3 };'],
});
const size = payload({
  setup: 'type Value = string | number;',
  solution:
    "function size(value: Value): number {\n  return typeof value === 'string' ? value.length : value;\n}",
  calls: ["size('abc')", 'size(7)'],
  rejects: ['size(true);'],
});
const first = payload({
  solution: 'function first<T>(items: T[]): T | undefined {\n  return items[0];\n}',
  accepts: ['const n: number | undefined = first([1]);'],
  calls: ['first([4, 5])'],
  rejects: ['const text: string | undefined = first([1]);'],
});

describe('right answers', () => {
  it.each([
    ['an interface', user, 'interface User {\n  name: string;\n  age: number;\n}'],
    ['an intersection', user, 'type User = { name: string } & { age: number }'],
    ['a comment at the end', user, 'type User = { name: string; age: number } // done'],
    [
      'another check',
      size,
      "const size = (value: Value) => (typeof value === 'number' ? value : value.length);",
    ],
    ['an arrow function', first, 'const first = <T,>(items: T[]): T | undefined => items.at(0);'],
    [
      'another name for T',
      first,
      'function first<Item>([item]: Item[]): Item | undefined { return item; }',
    ],
  ])('passes %s', async (_, exercise, code) => {
    expect(await grade(exercise, code)).toEqual({ outcome: 'pass', idiomFlags: [] });
  });
});

describe('wrong answers', () => {
  it.each([
    ['any', user, 'type User = any;', 'fail', 'ts.too-loose', "{ name: 'Ana' }"],
    [
      'a type that is too strict',
      user,
      'type User = { name: string; age: string };',
      'fail',
      'ts.too-strict',
      'Type `number` is not assignable to type `string`',
    ],
    ['another name', user, 'type Usr = { name: string };', 'fail', 'ts.missing-name', '`User`'],
    ['nothing', user, '', 'fail', 'ts.missing-name', '`User`'],
    ['a blank left', user, 'type User = ___;', 'fail', 'ts.blank-left', '___'],
    ['an export', user, 'export type User = {};', 'fail', 'ts.module', 'export'],
    [
      'unknown for T',
      first,
      'function first(items: unknown[]): unknown {\n  return items[0];\n}',
      'fail',
      'ts.too-strict',
      '`unknown`',
    ],
    [
      'a wrong value',
      size,
      'function size(value: Value): number {\n  return 3;\n}',
      'fail',
      'js.wrong-result',
      'should give 7, but it gives 3',
    ],
  ])('fails %s', async (_, exercise, code, outcome, errorClass, message) => {
    const result = await grade(exercise, code);
    expect(result).toMatchObject({ outcome, errorClass });
    expect(result.message).toContain(message);
  });

  it('asks for the syntax a template requires', async () => {
    const result = await grade(
      { ...first, require: ['ArrowFunction'] },
      'function first<T>(items: T[]): T | undefined {\n  return items[0];\n}',
    );
    expect(result).toMatchObject({ outcome: 'fail', errorClass: 'ts.missing-construct' });
  });
});

describe('errors', () => {
  it.each([
    [
      'using a union before checking it',
      size,
      'function size(value: Value): number {\n  return value.length;\n}',
      { outcome: 'compile-error', errorClass: 'ts.not-narrowed', line: 2 },
    ],
    [
      'a parameter without a type',
      size,
      'function size(value) {\n  return 1;\n}',
      { outcome: 'compile-error', errorClass: 'ts.missing-type', line: 1 },
    ],
    [
      'an undeclared T',
      first,
      'function first(items: T[]) {\n  return items[0];\n}',
      { outcome: 'compile-error', errorClass: 'ts.not-defined', line: 1 },
    ],
    [
      'a name the setup has',
      size,
      'type Value = string;\nconst size = (value: Value) => value.length;',
      { outcome: 'compile-error', errorClass: 'ts.already-declared', line: 1 },
    ],
    [
      'a missing colon',
      size,
      'function size(\n  value string) {}',
      { outcome: 'syntax-error', errorClass: 'ts.syntax', line: 2 },
    ],
    [
      'an open quote',
      size,
      "const a = 1;\nconst b = 'x;",
      { outcome: 'syntax-error', errorClass: 'ts.unclosed-quote', line: 2 },
    ],
  ])('explains %s', async (_, exercise, code, expected) => {
    expect(await grade(exercise, code)).toMatchObject(expected);
  });

  it('gives no line when the code ends too early', async () => {
    const result = await grade(size, 'function size(value: Value) {\n  return 1;');
    expect(result).toMatchObject({ outcome: 'syntax-error', errorClass: 'ts.unfinished' });
    expect(result.line).toBeUndefined();
  });

  it('gives the line in the TypeScript for an error while running', async () => {
    const code =
      "type A = {\n  a: string;\n};\n\nfunction size(value: Value): number {\n  throw new Error('no');\n}";
    expect(await grade(size, code)).toMatchObject({ outcome: 'runtime-error', line: 6 });
  });
});

it.each([
  ['ts.any', 'const size = (value: any): number => value.length ?? value;'],
  [
    'ts.assertion',
    "const size = (value: Value) => typeof value === 'string' ? (value as string).length : value;",
  ],
])('flags %s', async (flag, code) => {
  /* `any` gets past a template's `rejects`, as it can when it's somewhere less important. */
  expect(await grade({ ...size, rejects: [] }, code)).toEqual({
    outcome: 'pass',
    idiomFlags: [flag],
  });
});

it('checks each line apart from the ones before it', async () => {
  const names = payload({
    solution: 'const names: Record<string, string | undefined> = {};',
    accepts: ["names['a'] = 'b';"],
    rejects: ["const name: string = names['a'];"],
  });
  expect(await grade(names, names.solution)).toMatchObject({ outcome: 'pass' });
});

it('tells a written return type from one the compiler works out', async () => {
  const exercise = { ...first, require: ['ReturnType'] };
  expect(await grade(exercise, first.solution)).toMatchObject({ outcome: 'pass' });
  const inferred = 'function first<T>(items: T[]) {\n  return items.at(0);\n}';
  expect(await grade(exercise, inferred)).toMatchObject({ errorClass: 'ts.missing-construct' });
});

it('lets a promise be resolved by a timer', async () => {
  const wait = payload({
    solution: 'const wait = (): Promise<void> => new Promise((done) => setTimeout(done, 1));',
    calls: ['await wait()'],
    rejects: ['const n: number = await wait();'],
  });
  const code = 'async function wait() {\n  await new Promise((done) => setTimeout(done, 1));\n}';
  expect(await grade(wait, code)).toMatchObject({ outcome: 'pass' });
});

it('does not remember names from the last answer', async () => {
  await grade(user, user.solution);
  expect(await grade(user, 'const a = 1;')).toMatchObject({ errorClass: 'ts.missing-name' });
});

it('finds source lines below removed types', () => {
  const { js, sourceLine } = toJs('type A = {\n  a: 1;\n};\nconst b: number = 2;\nfail();');
  const line = js.split('\n').indexOf('fail();') + 1;
  expect(sourceLine(line)).toBe(5);
});
