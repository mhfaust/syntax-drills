import { describe, expect, it } from 'vitest';
import { HOW_IT_WORKS } from '@/app/how-it-works/howItWorks';

describe('HOW_IT_WORKS', () => {
  it('has a title and the section the Skills screen links to', () => {
    expect(HOW_IT_WORKS.title).toBe('How Syntax Drills works');
    expect(HOW_IT_WORKS.sections.map((s) => s.id)).toContain('mastery');
  });

  it('leaves out the part for people working on the code', () => {
    expect(HOW_IT_WORKS.body).not.toMatch(/src\/|<!--/);
  });

  it('has no links, which the renderer would show as raw Markdown', () => {
    expect(HOW_IT_WORKS.body).not.toContain('](');
  });
});
