import { describe, expect, it } from 'vitest';
import { HOW_IT_WORKS, PRIVACY } from '@/app/doc-page/docPages';
import { LANGUAGE_INTROS } from '@/app/landing/languageIntros';
import { parseMarkdown } from '@/app/reference/parseMarkdown';
import { WORKER_POLICIES } from '@/securityPolicies';

describe.each([
  ['How it works', HOW_IT_WORKS, 'How Syntax Drills works'],
  ['Privacy', PRIVACY, 'Privacy and security'],
])('%s', (_, page, title) => {
  it('has a title and sections', () => {
    expect(page.title).toBe(title);
    expect(page.sections.length).toBeGreaterThan(3);
  });

  it('leaves out the part for people working on the code', () => {
    expect(page.body).not.toMatch(/src\/|<!--/);
  });

  it('has no links, which the renderer would show as raw Markdown', () => {
    expect(page.body).not.toContain('](');
  });
});

it.each(['mastery', 'what-a-session-is-made-of', 'reviews-when-a-skill-comes-back'])(
  'How it works has the section #%s, which other screens link to',
  (id) => {
    expect(HOW_IT_WORKS.sections.map((s) => s.id)).toContain(id);
  },
);

it('Privacy says what each language’s code can really contact', () => {
  const table = parseMarkdown(PRIVACY.body).find(
    (block) => block.kind === 'table' && block.header[0] === 'Language',
  );
  const contacts = Object.fromEntries(
    Object.entries(WORKER_POLICIES).map(([file, policy]) => [
      file.replace(/^.*\/|\.ts$/g, ''),
      /connect-src ([^;]+)/.exec(policy)?.[1],
    ]),
  );
  expect(table).toMatchObject({
    rows: [
      ['Python, SQL, JavaScript, TypeScript, Node.js, Bash', 'Nothing'],
      ['Java', "Its own address and CheerpJ's servers"],
    ],
  });
  /* Strict, so a new worker fails until it's listed here and in the table. */
  expect(contacts).toStrictEqual({
    workerJs: undefined,
    workerTs: undefined,
    workerNode: undefined,
    workerBash: undefined,
    workerPyodide: undefined,
    cheerpjWorker: "'self' https://cjrtnc.leaningtech.com",
  });
  /* A new language can share a worker, so count them too. */
  const languages =
    table?.kind === 'table' ? table.rows.flatMap(([names]) => names!.split(', ')) : [];
  expect(languages).toHaveLength(Object.keys(LANGUAGE_INTROS).length);
});
