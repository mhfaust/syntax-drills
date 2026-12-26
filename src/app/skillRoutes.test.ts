import { describe, expect, it } from 'vitest';
import { focusFrom, focusSlug } from '@/app/skillRoutes';
import type { Focus } from '@/core/engine/focus';
import { testContent } from '@/core/engine/testFixtures';

const content = {
  ...testContent,
  skills: testContent.skills.map((s) => ({
    ...s,
    /* 'loop' the skill and 'Loop' the area, which must not be confused. */
    group: s.id === 't/loop' ? 'Loop' : 'Input and output',
  })),
};

describe('focus slugs', () => {
  it.each<[Focus, string]>([
    [{ kind: 'skill', skillId: 't/loop' }, 'loop'],
    [{ kind: 'area', area: 'Loop' }, 'area-loop'],
    [{ kind: 'area', area: 'Input and output' }, 'area-input-and-output'],
  ])('reads back what it writes: %o', (focus, slug) => {
    expect(focusSlug(focus)).toBe(slug);
    expect(focusFrom(content, slug)).toEqual(focus);
  });

  it('gives no focus for a missing or unknown slug', () => {
    expect(focusFrom(content, undefined)).toBeUndefined();
    expect(focusFrom(content, 'nope')).toBeUndefined();
  });
});
