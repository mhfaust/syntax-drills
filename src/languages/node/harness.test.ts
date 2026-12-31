import { describe, expect, it } from 'vitest';
import { gradeNode } from '@/languages/node/harness';
import type { NodeCase, NodePayload } from '@/languages/node/nodeTemplate';

const given = (fields: Partial<NodeCase> = {}): NodeCase => ({
  setup: '',
  testCode: '',
  files: [{ name: 'a.txt', text: 'one\n' }],
  calls: [],
  ...fields,
});
const payload = (fields: Partial<NodePayload>): NodePayload => ({
  cases: [given()],
  solution: '',
  vars: [],
  stdout: false,
  files: false,
  exitCode: false,
  require: [],
  ...fields,
});

const read = payload({
  solution:
    "import { readFile } from 'node:fs/promises';\nconst text = await readFile('a.txt', 'utf8');",
  vars: ['text'],
});
const write = payload({
  solution: "import { writeFile } from 'node:fs/promises';\nawait writeFile('b.txt', 'two');",
  files: true,
});
const join = payload({
  cases: [given({ setup: "import path from 'node:path';" })],
  solution: "const file = path.join('a', 'b');",
  vars: ['file'],
  require: ['function:join'],
});

const LINES =
  "import { createReadStream } from 'node:fs';\nimport { createInterface } from 'node:readline';\n";
const lines = payload({
  cases: [given({ setup: `${LINES}const found = [];`, calls: ['found'] })],
  solution:
    "for await (const line of createInterface({ input: createReadStream('a.txt') })) found.push(line);",
});

const start = payload({
  cases: [given({ args: ['Ana'] }), given({ args: [] })],
  solution:
    'const [name] = process.argv.slice(2);\nif (name) console.log(name);\nelse process.exitCode = 1;',
  stdout: true,
  exitCode: true,
});
const folder = payload({
  solution: "import { mkdir } from 'node:fs/promises';\nawait mkdir('x/y', { recursive: true });",
  files: true,
});

describe('right answers', () => {
  it.each([
    ['the solution', read, read.solution],
    ['a loop over lines', lines, lines.solution],
    [
      'process.exit',
      start,
      'if (process.argv.length < 3) process.exit(1);\nconsole.log(process.argv[2]);',
    ],
    [
      'an imported process',
      start,
      "import { argv } from 'node:process';\nimport process from 'node:process';\nif (argv[2]) console.log(argv[2]);\nelse process.exitCode = 1;",
    ],
    [
      'folders made one by one',
      folder,
      "import { mkdirSync } from 'node:fs';\nmkdirSync('x');\nmkdirSync('x/y');",
    ],
    [
      'lines by event',
      lines,
      "createInterface({ input: createReadStream('a.txt') }).on('line', (line) => found.push(line));",
    ],
    [
      'the default import',
      read,
      "import fs from 'fs/promises';\nconst text = await fs.readFile('a.txt', 'utf8');",
    ],
    [
      'everything imported',
      read,
      "import * as fs from 'node:fs/promises';\nconst text = await fs.readFile('./a.txt', { encoding: 'utf8' });",
    ],
    [
      'promises from node:fs',
      read,
      "import { promises as fs } from 'node:fs';\nconst text = String(await fs.readFile('a.txt'));",
    ],
    [
      'synchronous reading',
      read,
      "import { readFileSync } from 'node:fs';\nconst text = readFileSync('a.txt', 'utf8');",
    ],
    [
      'an import below its use',
      read,
      "const text = await load('a.txt', 'utf8');\nimport {\n  readFile as load,\n} from 'node:fs/promises';",
    ],
    [
      'a write nothing waits for, like Node',
      write,
      "import { writeFile } from 'node:fs/promises';\nwriteFile('b.txt', 'two');",
    ],
    [
      'a named import of the function',
      join,
      "import { join } from 'node:path';\nconst file = join('a', 'b');",
    ],
  ])('passes %s', async (_, exercise, code) => {
    expect(await gradeNode(exercise, code)).toEqual({ outcome: 'pass', idiomFlags: [] });
  });
});

const FS = "import { readFile, writeFile } from 'node:fs/promises';\n";

describe('wrong answers', () => {
  it.each([
    [
      'bytes',
      read,
      `${FS}const text = await readFile('a.txt');`,
      'js.wrong-result',
      "pass `'utf8'`",
    ],
    [
      'a promise',
      read,
      `${FS}const text = readFile('a.txt', 'utf8');`,
      'js.wrong-result',
      'Put `await`',
    ],
    [
      'a missing file',
      read,
      `${FS}const text = await readFile('x.txt', 'utf8');`,
      'js.uncaught',
      "ENOENT: no such file or directory, open 'x.txt'",
    ],
    [
      'no import',
      read,
      "const text = await readFile('a.txt', 'utf8');",
      'js.not-defined',
      'readFile',
    ],
    [
      'the callback version',
      read,
      "import { readFile } from 'node:fs';\nconst text = await readFile('a.txt', 'utf8');",
      'js.type-error',
      'node:fs/promises',
    ],
    [
      'require',
      read,
      "const { readFile } = require('node:fs/promises');\nconst text = '';",
      'js.uncaught',
      'Use `import`',
    ],
    [
      'a name that is not there',
      read,
      "import { readfile } from 'node:fs/promises';",
      'node.unknown-import',
      'Check the spelling',
    ],
    [
      'a name from another module',
      read,
      "import { join } from 'node:fs';",
      'node.unknown-import',
      'It is in `node:path`',
    ],
    ['an unknown module', read, "import os from 'node:os';", 'node.unknown-module', '`node:os`'],
    [
      'import()',
      read,
      "const text = await import('node:path');",
      'node.import-call',
      'import ... from',
    ],
    ['export', read, 'export const text = 1;', 'node.export', '`export`'],
    [
      'an import that is given',
      join,
      "import path from 'node:path';\nconst file = path.join('a', 'b');",
      'node.already-imported',
      'leave the import out',
    ],
    ['a missing file it should write', write, '1;', 'node.wrong-files', '`b.txt`'],
    [
      'other text',
      write,
      `${FS}await writeFile('b.txt', 'three');`,
      'node.wrong-files',
      'should contain',
    ],
    [
      'an extra file',
      write,
      `${write.solution}\nawait writeFile('c.txt', '');`,
      'node.wrong-files',
      '`c.txt`',
    ],
    ['no join', join, "const file = 'a/b';", 'js.missing-construct', '`join`'],
    ['a blank', join, "const file = path.___('a');", 'node.blank-left', '___'],
    [
      'a missing exit code',
      start,
      'if (process.argv[2]) console.log(process.argv[2]);',
      'node.wrong-exit-code',
      'should be 1, but it is 0',
    ],
    ['a missing folder', folder, '1;', 'node.wrong-files', 'a folder `x`'],
    [
      'an extra folder',
      folder,
      `${folder.solution}\nawait mkdir('z');`,
      'node.wrong-files',
      "shouldn't be a folder `z`",
    ],
    [
      'a missing file read by line',
      lines,
      "for await (const line of createInterface({ input: createReadStream('x.txt') })) found.push(line);",
      'js.uncaught',
      "ENOENT: no such file or directory, open 'x.txt'",
    ],
    [
      'a missing file nothing handles',
      lines,
      "createInterface({ input: createReadStream('x.txt') }).on('line', (line) => found.push(line));",
      'js.uncaught',
      'ENOENT',
    ],
    [
      'a file name in place of a stream',
      lines,
      "createInterface({ input: 'a.txt' });",
      'js.type-error',
      'must be a stream',
    ],
    [
      'a loop that starts after the lines are gone',
      lines,
      "const all = createInterface({ input: createReadStream('a.txt') });\nawait new Promise((resolve) => setTimeout(resolve, 20));\nfor await (const line of all) found.push(line);",
      'js.never-settles',
      'still waiting',
    ],
    [
      'an event of the stream',
      lines,
      "createReadStream('a.txt').on('data', (text) => found.push(text));",
      'js.type-error',
      'for await',
    ],
  ])('explains %s', async (_, exercise, code, errorClass, message) => {
    const result = await gradeNode(exercise, code);
    expect(result.outcome).not.toBe('pass');
    expect(result.errorClass).toBe(errorClass);
    expect(result.message).toContain(message);
  });

  it('gives the line of the learner’s code, below an import that spans lines', async () => {
    const code = "import {\n  readFile,\n} from 'node:fs/promises';\nconst text = missing;";
    expect(await gradeNode(read, code)).toMatchObject({ errorClass: 'js.not-defined', line: 4 });
  });

  it('finds what only the hidden data shows', async () => {
    const both = {
      ...read,
      cases: [given(), given({ files: [{ name: 'a.txt', text: 'two\n' }] })],
    };
    const result = await gradeNode(both, "const text = 'one\\n';");
    expect(result.message).toMatch(/not with these files:\n {2}a\.txt:\n {4}two/);
  });

  it('starts every run with its own files', async () => {
    const wrong = `${FS}await writeFile('a.txt', 'changed');\nconst text = '';`;
    expect((await gradeNode(read, wrong)).outcome).toBe('fail');
    expect((await gradeNode(read, read.solution)).outcome).toBe('pass');
  });
});
