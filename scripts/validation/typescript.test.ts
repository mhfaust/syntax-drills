import { describe, expect, it } from 'vitest';
import { checkOverviews, checkStructure, checkTemplates, type Report } from './sharedChecks';
import { typescriptValidator } from './typescript';

/* Good content must get through TypeScript's checks, and each kind of mistake must be reported. */

const template = {
  id: 'half',
  skills: ['functions'],
  data: 'name-and-count',
  prompt: 'Write `half`, which halves a number such as {{count}}.',
  solution: 'function half(n: «number»): number {\n  return n / 2;\n}',
  check: { calls: ['half({{count}})'], rejects: ["half('a');"] },
  traps: ['function half(n: number): number {\n  return n;\n}'],
};
const EXAMPLE = [
  'type User = { name: string };',
  "const user: User = { name: 'Ana' };",
  "user.name; // → 'Ana'",
  'user.age; // error',
].join('\n');
const card = (code: string, info = 'ts') =>
  `Functions.\n\n\`\`\`ts form\nfunction f(x: Type): Type {}\n\`\`\`\n\n\`\`\`${info}\n${code}\n\`\`\`\n`;

const files = (templates: object[], overview: string) => [
  {
    path: 'skills.yaml',
    text: 'pack: typescript/core\nversion: 1\nskills: [{ id: functions, name: Functions, group: Basics, summary: Types. }]',
  },
  { path: 'templates/a.yaml', text: JSON.stringify(templates) },
  { path: 'overviews/functions.md', text: overview },
];

async function report(change: object, overview = card(EXAMPLE)) {
  const content = files([{ ...template, ...change }], overview);
  const validator = await typescriptValidator('.', content);
  const result: Report = { errors: [], warnings: [] };
  checkStructure(validator, content, result);
  await checkTemplates(validator, result);
  const examples = await checkOverviews(validator, result);
  return { ...result, examples };
}

it('lets good content through', async () => {
  expect(await report({})).toEqual({
    errors: [],
    warnings: ['typescript/functions has only one single-skill template'],
    examples: 2,
  });
});

it.each([
  [
    'a solution in plain JavaScript',
    { solution: 'const half = «4»;', check: { vars: ['half'], rejects: ['half.trim();'] } },
    'plain JavaScript',
  ],
  [
    'checks that let any through',
    { check: { calls: ['half(4)'], rejects: ['half();'] } },
    'passes with `any`',
  ],
  [
    'a rejects that the solution allows',
    { check: { rejects: ['half(4);'] } },
    'which should be an error',
  ],
  ['a misspelled rejects', { check: { rejects: ['hafl(4);'] } }, 'Declare `hafl`'],
  [
    'a trap that does not compile',
    { traps: ['function half(n: number): string {\n  return n;\n}'] },
    "trap doesn't run",
  ],
])('reports %s', async (_, change, error) => {
  expect((await report(change)).errors.join()).toContain(error);
});

describe('overviews', () => {
  it.each([
    ['a wrong value', card('const a: number = 1; // → 2'), 'shows ["2"] but gives ["1"]'],
    ['a type error it does not mark', card("const a: number = 'a';"), 'not assignable'],
    ['a marked line without one', card('const a: number = 1; // error'), 'but has none'],
    ['a form that does not parse', card('type A = {', 'ts form'), "doesn't parse"],
    ['another language', card('const a = 1;', 'js'), 'must be ```ts'],
  ])('reports %s', async (_, overview, error) => {
    expect((await report({}, overview)).errors.join()).toContain(error);
  });
});
