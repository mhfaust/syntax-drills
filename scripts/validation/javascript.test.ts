import { describe, expect, it } from 'vitest';
import { javascriptValidator } from './javascript';
import { checkOverviews, checkStructure, checkTemplates, type Report } from './sharedChecks';

/* Good content must get through JavaScript's checks, and each kind of mistake must be reported. */

const template = {
  id: 'upper',
  skills: ['strings'],
  data: 'two-words',
  prompt: 'Set `upper` to `word` in upper case.',
  setup: 'const word = {{word!r}};',
  solution: 'const upper = «word.toUpperCase()»;',
  check: { vars: ['upper'] },
  traps: ['const upper = word;'],
};
const EXAMPLE = [
  "const word = 'ab'; // → 'ab'",
  'word.length; // → 2',
  'console.log(word); // → ab',
  'for (const c of word) {',
  '  console.log(c);',
  '}',
  '// → a',
  '// → b',
].join('\n');
const card = (code: string, info = 'js') =>
  `Strings.\n\n\`\`\`js form\ntext.length;\n\`\`\`\n\n\`\`\`${info}\n${code}\n\`\`\`\n`;

const files = (templates: object[], overview: string) => [
  {
    path: 'skills.yaml',
    text: 'pack: javascript/core\nversion: 1\nskills: [{ id: strings, name: Strings, group: Basics, summary: Text. }]',
  },
  { path: 'templates/a.yaml', text: JSON.stringify(templates) },
  { path: 'overviews/strings.md', text: overview },
];

async function report(change: object, overview = card(EXAMPLE)) {
  const content = files([{ ...template, ...change }], overview);
  const validator = await javascriptValidator('', content);
  const result: Report = { errors: [], warnings: [] };
  checkStructure(validator, content, result);
  await checkTemplates(validator, result);
  const examples = await checkOverviews(validator, result);
  return { ...result, examples };
}

it('lets good content through', async () => {
  expect(await report({})).toEqual({
    errors: [],
    warnings: ['javascript/strings has only one single-skill template'],
    examples: 2,
  });
});

it.each([
  ['a trap that is right', { traps: ['const upper = word.toUpperCase();'] }, 'trap passes'],
  ['a trap that cannot run', { traps: ['const upper = wrod;'] }, "trap doesn't run"],
  ['a solution that fails', { solution: 'const upper = «wrod»;' }, "solution doesn't run"],
  [
    'a solution without blanks',
    { solution: 'const upper = word.toUpperCase();' },
    'no marked blanks',
  ],
  ['a construct it does not use', { require: ['method:trim'] }, 'asks you to use `.trim()`'],
])('reports %s', async (_, change, error) => {
  expect((await report(change)).errors.join()).toContain(error);
});

describe('overviews', () => {
  it.each([
    ['a wrong value', card('1 + 1; // → 3'), 'shows ["3"] but gives ["2"]'],
    ['a wrong variable', card('const a = 1; // → 2'), 'shows ["2"] but gives ["1"]'],
    ['output it does not show', card("console.log('a');"), 'shows [] but gives ["a"]'],
    ['an error', card('nope();'), "doesn't run"],
    ['a mark inside a block', card('if (true) {\n  1; // → 2\n}'), 'not inside one'],
    ['a form that does not parse', card('if (', 'js form'), "doesn't parse"],
    ['another language', card('x = 1', 'python'), 'must be ```js'],
  ])('reports %s', async (_, overview, error) => {
    expect((await report({}, overview)).errors.join()).toContain(error);
  });
});
