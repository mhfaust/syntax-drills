import { beforeAll, describe, expect, it } from 'vitest';
import { bashValidator } from './bash';
import { findBash } from './realBash';
import { checkOverviews, checkStructure, checkTemplates, type Report } from './sharedChecks';
import type { LanguageValidator } from './validator';
import { loadBashPack } from '@/languages/bash/bashContent';

/* Good content must get through Bash's checks, and each kind of mistake must be reported. */

const template = {
  id: 'print-value',
  skills: ['quotes'],
  data: 'spaced-text',
  prompt: 'Print `title`.',
  setup: 'title={{value!r}}',
  solution: 'echo «"$title"»',
  check: { stdout: true },
  traps: ['echo $title'],
};
const EXAMPLE = 'x="a  b"\necho "$x"   # → a  b\nfor y in 1 2; do echo $y; done\n# → 1\n# → 2';
const card = (code: string, info = 'bash') =>
  `Quotes.\n\n\`\`\`bash form\ncommand "$name"\n\`\`\`\n\n\`\`\`${info}\n${code}\n\`\`\`\n`;

const files = (templates: object[], overview: string) => [
  {
    path: 'skills.yaml',
    text: 'pack: bash/core\nversion: 1\nskills: [{ id: quotes, name: Quotes, group: Basics, summary: Quote. }]',
  },
  { path: 'templates/a.yaml', text: JSON.stringify(templates) },
  { path: 'overviews/quotes.md', text: overview },
];

let base: LanguageValidator;
beforeAll(async () => {
  base = await bashValidator('', files([template], card(EXAMPLE)));
});

const withContent = (templates: object[], overview = '') => ({
  ...base,
  content: loadBashPack(files(templates, overview)),
});

async function templateErrors(change: object): Promise<string> {
  const report: Report = { errors: [], warnings: [] };
  await checkTemplates(withContent([{ ...template, ...change }]), report);
  return report.errors.join();
}

async function cardErrors(overview: string): Promise<string> {
  const report: Report = { errors: [], warnings: [] };
  await checkOverviews(withContent([template], overview), report);
  return report.errors.join();
}

it('lets good content through', async () => {
  const report: Report = { errors: [], warnings: [] };
  checkStructure(base, files([template], card(EXAMPLE)), report);
  await checkTemplates(base, report);
  expect(await checkOverviews(base, report)).toBe(2);
  expect(report).toEqual({
    errors: [],
    warnings: ['bash/quotes has only one single-skill template'],
  });
});

describe('templates', () => {
  it.each([
    ['a trap that is right', { traps: ['printf "%s\\n" "$title"'] }, 'trap passes'],
    ['a trap that cannot run', { traps: ['ehco a'] }, "trap doesn't run"],
    ['a solution that fails', { solution: '«ehco» a', traps: [] }, "solution doesn't run"],
    ['a solution without blanks', { solution: 'echo "$title"' }, 'no marked blanks'],
  ])('reports %s', async (_, change, error) => {
    expect(await templateErrors(change)).toContain(error);
  });
});

it('checks deep dives and the guide too', async () => {
  const report: Report = { errors: [], warnings: [] };
  const content = loadBashPack([
    ...files([template], card(EXAMPLE)),
    { path: 'deep-dives/quotes.md', text: card('echo a') },
    { path: 'guide.md', text: `# Guide\n\n${card('echo b')}` },
  ]);
  await checkOverviews({ ...base, content }, report);
  expect(report.errors).toHaveLength(2);
  expect(report.errors[0]).toContain('bash/quotes deep dive');
  expect(report.errors[1]).toContain('bash guide');
});

describe('overviews', () => {
  it.each([
    ['a wrong value', card('echo a   # → b'), 'shows ["b"] but prints ["a"]'],
    ['output it does not show', card('echo a'), 'shows [] but prints ["a"]'],
    ['an error', card('cat nope'), 'gives an error'],
    ['a form that does not parse', card('if true; then', 'bash form'), "doesn't parse"],
    ['another language', card('x = 1', 'python'), 'must be ```bash'],
  ])('reports %s', async (_, overview, error) => {
    expect(await cardErrors(overview)).toContain(error);
  });
});

it.skipIf(findBash() === null)('reports what the real bash does differently', async () => {
  /* just-bash claims to be 5.1.0(1), which no real bash is. */
  expect(await templateErrors({ solution: 'echo «$BASH_VERSION»', traps: [] })).toContain(
    'does something else',
  );
});
