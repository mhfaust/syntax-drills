import { describe, expect, it } from 'vitest';
import type { BashCase, BashPayload } from '@/languages/bash/bashTemplate';
import { gradeBash } from '@/languages/bash/harness';

/* Runs the grader in Node, with the same build of just-bash as the browser. */

const files = [
  { name: 'my list.txt', text: 'one\ntwo\n' },
  { name: 'notes.txt', text: 'three\n' },
];
const given = (setup = '', calls: string[] = []): BashCase => ({ setup, files, calls });

type Check = Partial<BashPayload['check']>;

const grade = (solution: string, code: string, check: Check = {}, cases = [given()]) =>
  gradeBash(
    {
      cases,
      solution,
      check: { stdout: false, stderr: false, files: false, vars: [], ...check },
    },
    code,
  );

const out = { stdout: true };

describe('right answers', () => {
  it.each<[string, string, string, Check]>([
    ['another command with the same output', 'echo a', "printf 'a\\n'", out],
    ['a comment and blank lines', 'echo a', '# hi\n\necho a # there\n', out],
    ['a variable set another way', 'x="a b"', "x='a b'", { vars: ['x'] }],
    ['an exported variable', 'x=1', 'export x=1', { vars: ['x'] }],
    ['an array filled in steps', 'x=(a "b c")', 'x=(); x+=(a); x+=("b c")', { vars: ['x'] }],
    ['extra output when only variables count', 'x=1', 'x=1; echo $x', { vars: ['x'] }],
    ['a file written another way', 'echo a > x', 'cat <<END > x\na\nEND', { files: true }],
    ['a last command that fails', 'echo a', 'echo a; false', out],
    ['strict mode', 'x=1', 'set -eu\nx=1', { vars: ['x'] }],
    ['sleeping', 'echo a', 'sleep 100; echo a', out],
  ])('accepts %s', async (_, solution, code, check) => {
    expect(await grade(solution, code, check)).toEqual({ outcome: 'pass', idiomFlags: [] });
  });
});

describe('wrong answers', () => {
  it.each<[string, string, string, Check, string, string]>([
    ['other output', 'echo a', 'echo b', out, 'wrong-output', 'print:\n  a\n\nYours gives:\n  b'],
    ['no output', 'echo a', 'x=a', out, 'wrong-output', '(nothing)'],
    ['no code', 'echo a', '', out, 'wrong-output', '(nothing)'],
    ['a missing line break', 'echo a', "printf 'a'", out, 'wrong-output', 'a⏎'],
    ['a wrong variable', 'x=1', 'x=2', { vars: ['x'] }, 'wrong-variable', 'be "1", but it\'s "2"'],
    ['an unset variable', 'x=1', 'y=1', { vars: ['x'] }, 'wrong-variable', "it's not set"],
    ['an empty variable', 'x=1', 'x=', { vars: ['x'] }, 'wrong-variable', `it's ""`],
    [
      'an array split at spaces',
      'x=("a b")',
      'x=(a b)',
      { vars: ['x'] },
      'wrong-variable',
      'be "a b", but it\'s ("a" "b")',
    ],
    ['a missing file', 'echo a > x', 'echo a', { files: true }, 'wrong-files', 'be a file `x`'],
    ['an extra file', 'x=1', 'echo a > y', { files: true }, 'wrong-files', "shouldn't be a file"],
    [
      'a changed file',
      'echo a > notes.txt',
      'echo a >> notes.txt',
      { files: true },
      'wrong-files',
      '`notes.txt` should contain:\n  a\n\nYours gives:\n  three\n  a',
    ],
    ['exiting', 'x=1', 'x=1; exit', { vars: ['x'] }, 'stopped-early', 'exit'],
    [
      'an open here-document',
      'x=1',
      'x=1\ncat <<END\nhi',
      { vars: ['x'] },
      'stopped-early',
      'here-document',
    ],
    [
      'output on the wrong stream',
      'echo a >&2',
      'echo a',
      { ...out, stderr: true },
      'wrong-error-output',
      'Standard error should get:\n  a',
    ],
    ['a blank left in', 'echo a', 'echo ___', out, 'blank-left', '___'],
  ])('rejects %s', async (_, solution, code, check, errorClass, message) => {
    const result = await grade(solution, code, check);
    expect(result).toMatchObject({ outcome: 'fail', errorClass: `bash.${errorClass}` });
    expect(result.message).toContain(message);
  });

  it('says which data a hidden case has', async () => {
    const cases = [given('file="notes.txt"'), given('file="my list.txt"')];
    const show = (code: string) => grade('cat "$file"', code, out, cases);
    expect((await show('cat "$file"')).outcome).toBe('pass');
    const result = await show('cat notes.txt');
    expect(result).toMatchObject({ outcome: 'fail', errorClass: 'bash.wrong-output' });
    expect(result.message).toMatch(
      /^This works with the data shown, but not with this:\n {2}file="my list.txt"/,
    );
    expect((await show('cat $file')).outcome).toBe('runtime-error');
  });

  it('says which files a hidden case has', async () => {
    const cases = [given(), { ...given(), files: [{ name: 'a.md', text: 'hi\n' }] }];
    const result = await grade('echo *', 'echo my list.txt notes.txt', out, cases);
    expect(result.message).toContain('not with these files:\n  a.md:\n    hi');
  });
});

describe('functions', () => {
  const calls = [given('', ['f 4', 'f 5'])];

  it('compares what calls print and whether they succeed', async () => {
    const even = 'f() { (( $1 % 2 == 0 )); }';
    const test = (code: string) => grade(even, code, {}, calls);
    expect((await test('f() { return $(( $1 % 2 * 7 )); }')).outcome).toBe('pass');
    expect(await test('f() { :; }')).toMatchObject({
      errorClass: 'bash.wrong-status',
      message: '`f 5` should fail, but it succeeds.',
    });
    expect((await test('f() { echo $1; }')).message).toContain('`f 4` should print:\n  (nothing)');
    expect((await test('g() { :; }')).errorClass).toBe('bash.command-not-found');
  });
});

describe('code with errors', () => {
  it.each<[string, string, object]>([
    ['an open quote', 'x=1\necho "a', { errorClass: 'bash.unclosed-quote', line: 2 }],
    ['an open $(', 'x=$(echo a', { message: 'A closing `)` is missing.' }],
    [
      'a missing do',
      'for x in a b; echo $x; done',
      { errorClass: 'bash.missing-word', line: 1, message: expect.stringContaining('`do`') },
    ],
    [
      'a missing fi',
      'if true; then\n  echo a',
      { message: 'Expected `fi`, but found the end of the code.' },
    ],
    ['a missing ]]', 'if [[ a == b ; then\n  :\nfi', { errorClass: 'bash.missing-word', line: 1 }],
    ['a stray done', 'echo a\ndone', { errorClass: 'bash.syntax', line: 2 }],
  ])('explains %s', async (_, code, expected) => {
    expect(await grade('echo a', code, out)).toMatchObject({
      outcome: 'syntax-error',
      ...expected,
    });
  });

  it.each<[string, string, object]>([
    ['an unknown command', 'x=1\nehco a', { errorClass: 'bash.command-not-found', line: 2 }],
    ['spaces around =', 'x = 5', { errorClass: 'bash.spaces-around-equals', line: 1 }],
    ['a space after =', 'x= 5', { errorClass: 'bash.spaces-around-equals', line: 1 }],
    ['no space after [', 'if [1 = 1 ]; then :; fi', { errorClass: 'bash.space-after-bracket' }],
    ['a split value', 'x="a b"; [ $x = a ]', { errorClass: 'bash.unquoted-variable' }],
    ['a missing file', 'cat nope', { errorClass: 'bash.error' }],
  ])('explains %s', async (_, code, expected) => {
    expect(await grade('echo a', code, out)).toMatchObject({
      outcome: 'runtime-error',
      ...expected,
    });
  });

  it.each([
    ['while', 'while true; do :; done'],
    ['a counting loop', 'for (( ;; )); do x+=a; done'],
    ['recursion', 'f() { f; }; f'],
  ])('stops endless %s', async (_, code) => {
    expect(await grade('echo a', code, out)).toMatchObject({
      outcome: 'timeout',
      errorClass: 'bash.too-long',
    });
  });

  it('refuses a solution that fails, instead of grading against it', async () => {
    await expect(grade('cat nope', 'echo a', out)).rejects.toThrow("solution doesn't run");
  });
});
