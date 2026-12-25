import { describe, expect, it } from 'vitest';
import { gradeJs } from '@/languages/javascript/harness';
import type { JsPayload } from '@/languages/javascript/jsTemplate';

const payload = (fields: Partial<JsPayload>): JsPayload => ({
  setup: '',
  solution: '',
  vars: [],
  calls: [],
  stdout: false,
  require: [],
  ...fields,
});

const total = payload({
  setup: 'const xs = [1, 2, 3];',
  solution: 'let total = 0;\nfor (const x of xs) {\n  total += x;\n}',
  vars: ['total'],
});
const greet = payload({
  solution: "function greet(name) {\n  return 'Hi ' + name;\n}",
  calls: ["greet('Ana')"],
});
const load = payload({
  setup: "const load = async () => 'data';",
  solution: 'const data = await load();',
  vars: ['data'],
});
const print = payload({ solution: "console.log('a', 1);", stdout: true });

describe('right answers', () => {
  it.each([
    ['another way', total, 'const total = xs.reduce((a, b) => a + b, 0);'],
    ['no semicolons', total, 'const total = xs[0] + xs[1] + xs[2]'],
    ['a comment at the end', total, 'const total = 6; // done'],
    ['destructuring', total, 'const { total } = { total: 6 };'],
    ['an arrow function', greet, 'const greet = (name) => `Hi ${name}`;'],
    ['then', load, 'let data;\nload().then((d) => { data = d; });'],
    ['a timer', print, "setTimeout(() => console.log('a 1'), 5);"],
    [
      'a close decimal',
      payload({ solution: 'const x = 0.3;', vars: ['x'] }),
      'const x = 0.1 + 0.2;',
    ],
    [
      'keys in another order',
      payload({ solution: 'const o = { a: 1, b: [2] };', vars: ['o'] }),
      'const o = { b: [2], a: 1 };',
    ],
  ])('passes %s', async (_, exercise, code) => {
    expect(await gradeJs(exercise, code)).toEqual({ outcome: 'pass', idiomFlags: [] });
  });
});

describe('wrong answers', () => {
  it.each([
    [
      'a wrong value',
      total,
      'const total = 5;',
      'fail',
      'wrong-result',
      'should be 6, but it is 5',
    ],
    ['text for a number', total, "const total = '6';", 'fail', 'wrong-result', "it is '6'"],
    ['a missing variable', total, 'xs.length;', 'fail', 'missing-variable', '`total`'],
    ['no return', greet, 'function greet() {}', 'fail', 'wrong-result', 'gives undefined'],
    ['a missing await', load, 'const data = load();', 'fail', 'wrong-result', 'Put `await`'],
    ['wrong output', print, "console.log('a');", 'fail', 'wrong-output', 'a 1'],
    ['a blank left', total, 'const total = ___;', 'fail', 'blank-left', '___'],
    ['an import', total, "import a from 'a';", 'fail', 'module', 'import'],
    [
      'an array for a set',
      payload({ solution: 'const s = new Set([1]);', vars: ['s'] }),
      'const s = [1];',
      'fail',
      'wrong-result',
      'should be Set(1) { 1 }, but it is [1]',
    ],
    [
      'an extra property',
      payload({ solution: 'const o = { a: 1 };', vars: ['o'] }),
      'const o = { a: 1, b: undefined };',
      'fail',
      'wrong-result',
      '{ a: 1, b: undefined }',
    ],
    [
      'an ignored requirement',
      { ...total, require: ['method:reduce'] },
      'const total = 6;',
      'fail',
      'missing-construct',
      '`.reduce()`',
    ],
    [
      'let instead of const',
      { ...total, require: ['const'] },
      'let total = 6;',
      'fail',
      'missing-construct',
      '`const`',
    ],
  ])('explains %s', async (_, exercise, code, outcome, errorClass, message) => {
    const result = await gradeJs(exercise, code);
    expect(result).toMatchObject({ outcome, errorClass: `js.${errorClass}` });
    expect(result.message).toContain(message);
  });
});

describe('code that cannot run', () => {
  it.each([
    ['an unclosed quote', "const total = 6;\nconst a = 'b;", 'unclosed-quote', 2],
    ['a missing brace', 'for (const x of xs) {', 'unfinished', undefined],
    ['a stray word', 'const total = 6;\nint x = 3;', 'syntax', 2],
    ['a name from the setup', 'let total = 6;\nconst xs = 1;', 'already-declared', 2],
    ['await in a plain function', 'function f() {\n  await g();\n}', 'await-outside-async', 2],
  ])('explains %s', async (_, code, errorClass, line) => {
    const result = await gradeJs(total, code);
    expect(result).toMatchObject({ outcome: 'syntax-error', errorClass: `js.${errorClass}` });
    expect(result.line).toBe(line);
  });

  it.each([
    ['an undeclared name', 'let a = 1;\ntotal = 6;', 'not-defined', 2],
    ['a changed const', 'const total = 0;\ntotal += 6;', 'changed-const', 2],
    ['a missing method', '\nxs.add(4);', 'not-a-function', 2],
    ['a property of undefined', 'xs[9].name;', 'undefined-value', 1],
    ['endless recursion', 'const f = () => f();\nf();', 'endless-recursion', 1],
    ['its own error', "\n\nthrow new Error('no');", 'uncaught', 3],
    ['an error in a timer', "\nsetTimeout(() => { throw new Error('no'); });", 'uncaught', 2],
  ])('explains %s', async (_, code, errorClass, line) => {
    expect(await gradeJs(total, code)).toMatchObject({
      outcome: 'runtime-error',
      errorClass: `js.${errorClass}`,
      line,
    });
  });

  it('names the call that found an undeclared function', async () => {
    const result = await gradeJs(greet, 'const great = 1;');
    expect(result.errorClass).toBe('js.not-defined');
    expect(result.message).toContain("While checking `greet('Ana')`");
  });

  it('stops waiting for a promise that never resolves', async () => {
    expect(await gradeJs(total, 'await new Promise(() => {});')).toMatchObject({
      outcome: 'timeout',
      errorClass: 'js.never-settles',
    });
  });

  it('blames the exercise when the solution fails', async () => {
    await expect(gradeJs(payload({ solution: 'nope;' }), '')).rejects.toThrow('solution');
  });
});

it('leaves nothing behind for the next answer', async () => {
  await gradeJs(total, 'xs.push(9);\nconst total = 6;\nconst extra = 1;');
  expect(await gradeJs(total, 'const total = extra;')).toMatchObject({
    errorClass: 'js.not-defined',
  });
  expect((await gradeJs(total, 'const total = xs[0] + xs[1] + xs[2];')).outcome).toBe('pass');
});

describe('idioms', () => {
  it.each([
    ['var total = 6;', ['js.var']],
    ["const total = 1 == '1' ? 6 : 0;", ['js.loose-equality']],
    ['const total = xs == null ? 0 : 6;', []],
    [
      'let total = 0;\nfor (let i = 0; i < xs.length; i++) {\n  total += xs[i];\n}',
      ['js.index-loop'],
    ],
    ['let total = 0;\nfor (let i = 0; i < xs.length; i++) {\n  total += xs[i] + i - i;\n}', []],
    ['let total = 6;\nfor (let i = 0; i < xs.length; i++) {\n  xs[i] = 0;\n}', []],
  ])('%s', async (code, flags) => {
    expect(await gradeJs(total, code)).toEqual({ outcome: 'pass', idiomFlags: flags });
  });
});
