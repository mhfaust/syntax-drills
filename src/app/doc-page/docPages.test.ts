import { describe, expect, it } from 'vitest';
import { HOW_IT_WORKS, PRIVACY } from '@/app/doc-page/docPages';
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

it('How it works has the section the Skills screen links to', () => {
  expect(HOW_IT_WORKS.sections.map((s) => s.id)).toContain('mastery');
});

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
      ['JavaScript, Bash', 'Nothing'],
      ['Python, SQL', "Only this app's own address"],
      ['Java', "Its own address and CheerpJ's servers"],
    ],
  });
  expect(contacts).toEqual({
    workerJs: undefined,
    workerBash: undefined,
    workerPyodide: "'self'",
    cheerpjWorker: "'self' https://cjrtnc.leaningtech.com",
  });
});
