import { describe, expect, it } from 'vitest';
import { skillSample } from '@/app/home/skillSample';
import type { Skill } from '@/core/model/content';

const skill = (overview?: string): Skill => ({
  id: 't/a',
  languageId: 't',
  name: 'a',
  group: 'Test',
  summary: 'a',
  prerequisites: [],
  overview,
});
const fence = (info: string, code: string) => `\`\`\`${info}\n${code}\n\`\`\`\n`;

describe('skillSample', () => {
  it('skips forms and stops at the first blank line', () => {
    const overview = `Intro.\n\n${fence('t form', 'xs = [a]')}\n${fence('t', 'x = 1\ny = 2\n\nz = 3')}`;
    expect(skillSample(skill(overview))).toBe('x = 1\ny = 2');
  });

  it('keeps at most five lines', () => {
    expect(skillSample(skill(fence('t', '1\n2\n3\n4\n5\n6')))).toBe('1\n2\n3\n4\n5');
  });

  it('is null without an example', () => {
    expect(skillSample(skill())).toBeNull();
    expect(skillSample(skill(fence('t form', 'xs = [a]')))).toBeNull();
  });
});
