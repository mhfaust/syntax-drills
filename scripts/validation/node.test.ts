import { describe, expect, it } from 'vitest';
import { compareWithNode } from './node';

const given = {
  setup: '',
  testCode: '',
  files: [{ name: 'a.txt', text: 'one\n' }],
  args: ['b c', '--d'],
  env: { A: 'e' },
};

/* The parts of Node a learner's answer is likely to use, beyond what our solutions do. */
describe('the stand-ins do what Node does', () => {
  it.each([
    [
      'files',
      "import * as fs from 'node:fs/promises';\nawait fs.mkdir('x/y', { recursive: true });\nawait fs.copyFile('a.txt', 'x/y/b.txt');\nawait fs.rename('a.txt', 'x/c.txt');\nawait fs.appendFile('new.txt', 'text');",
      [
        "await fs.readdir('.')",
        "(await fs.stat('new.txt')).size",
        "(await fs.stat('x')).isDirectory()",
        "await fs.readFile('new.txt')",
      ],
    ],
    [
      'file errors',
      "import * as fs from 'node:fs/promises';\nimport { readFileSync, existsSync } from 'node:fs';\nconst fails = (promise) => promise.then(() => 'fine', ({ code, message }) => ({ code, message }));",
      [
        "await fails(fs.readFile('x.txt'))",
        "await fails(fs.writeFile('no/x.txt', ''))",
        "await fails(fs.unlink('x.txt'))",
        "await fails(fs.mkdir('.'))",
        "await fails(fs.readdir('x'))",
        "existsSync('a.txt')",
        "(() => { try { readFileSync('x'); } catch (e) { return e.message; } })()",
      ],
    ],
    [
      'paths',
      "import path, { resolve, relative } from 'node:path';",
      [
        "path.join('a//b', '..', 'c/')",
        "path.parse('/a/b.c.txt')",
        "path.format({ dir: '/a', name: 'b', ext: '.c' })",
        "path.format({ dir: '/a', name: 'b', ext: 'c' })",
        "path.basename('a/b/')",
        "path.extname('.env')",
        "resolve('a', '../b')",
        'resolve()',
        "relative('a/b', 'c')",
        "path.normalize('./a/../b')",
        'path.sep',
      ],
    ],
    [
      'events',
      "import EventEmitter, { once } from 'node:events';\nconst e = new EventEmitter();\nconst log = [];\ne.on('x', (...args) => log.push(args));\ne.prependListener('x', () => log.push('first'));\nsetTimeout(() => e.emit('x', 1, 2), 1);",
      [
        'log',
        "e.emit('nobody')",
        "e.listenerCount('x')",
        'e.eventNames()',
        "(() => { try { e.emit('error', new Error('oh')); } catch (x) { return x.message; } })()",
        "await (async () => { const p = once(e, 'y'); e.emit('y', 5); return p; })()",
      ],
    ],
    [
      'lines',
      "import { createReadStream } from 'node:fs';\nimport { writeFile } from 'node:fs/promises';\nimport { createInterface } from 'node:readline';\nawait writeFile('mixed.txt', 'a\\r\\nb\\n\\n c');\nawait writeFile('empty.txt', '');\nconst all = async (items) => { const found = []; for await (const item of items) found.push(item); return found; };\nconst open = (file) => createInterface({ input: createReadStream(file) });\nopen('a.txt').on('line', (line) => console.log(line)).on('close', () => console.log('closed'));",
      [
        "await all(open('mixed.txt'))",
        "await all(open('empty.txt'))",
        "await all(open('a.txt'))",
        "await all(open('x.txt')).catch((e) => e.message)",
        "await all(createReadStream('mixed.txt', 'utf8'))",
        "await all(createReadStream('mixed.txt'))",
        "await all(createReadStream('empty.txt'))",
        "await all(createReadStream('x.txt')).catch((e) => e.code)",
      ],
    ],
    [
      'folders',
      "import * as fs from 'node:fs/promises';\nconst fails = (promise) => promise.then(() => 'fine', ({ code }) => code);\nawait fs.mkdir('x/y', { recursive: true });\nawait fs.mkdir('empty');",
      [
        "await fails(fs.mkdir('x'))",
        "await fails(fs.mkdir('x', { recursive: true }))",
        "await fails(fs.mkdir('no/z'))",
        "await fails(fs.rmdir('x'))",
        "await fails(fs.unlink('gone'))",
        "await fails(fs.rm('gone'))",
        "await fails(fs.rm('gone', { force: true }))",
        "await fails(fs.readdir('a.txt'))",
        "(await fs.readdir('.', { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name).sort()",
        "(await fs.readdir('.', { recursive: true })).sort()",
      ],
    ],
    [
      'what a program is started with',
      "import process, { argv } from 'node:process';\nprocess.env.N = 5;\nprocess.exitCode = 3;",
      ['argv.slice(2)', 'process.argv.length', 'process.env.A', 'process.env.N', 'process.env.NO'],
    ],
    [
      'the order things happen in',
      "import { readFile } from 'node:fs/promises';\nconsole.log('a');\nreadFile('a.txt', 'utf8').then((text) => console.log(text));\nconsole.log('b');",
      [],
    ],
  ])('for %s', async (_, code, expressions) => {
    expect(await compareWithNode(given, code, expressions)).toEqual([]);
  });
});

it('reports a difference', async () => {
  const code = 'const value = process.version ?? "none";';
  const [problem] = await compareWithNode(given, code, ['value']);
  expect(problem).toMatch(/does something else/);
});
