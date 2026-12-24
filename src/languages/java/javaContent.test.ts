import { describe, expect, it } from 'vitest';
import { loadJavaPack } from '@/languages/java/javaContent';

const skills = {
  path: 'skills.yaml',
  text: 'pack: java/test\nversion: 1\nskills:\n  - { id: lists, name: Lists, group: G, summary: S }',
};

describe('loadJavaPack', () => {
  it('gives ids the language prefix, fills in defaults and attaches overviews', () => {
    const pack = loadJavaPack([
      skills,
      { path: 'overviews/lists.md', text: 'A list.' },
      {
        path: 'templates/a.yaml',
        text: '- { id: add, skills: [lists], level: 2, prompt: P, solution: "x();" }',
      },
    ]);
    expect(pack.languageName).toBe('Java');
    expect(pack.skills[0]).toMatchObject({ id: 'java/lists', overview: 'A list.' });
    expect(pack.templates[0]).toMatchObject({
      id: 'java/add',
      skillIds: ['java/lists'],
      difficulty: 975,
      spec: { place: 'body', require: [] },
    });
  });

  it('rejects a template with a mistake in it', () => {
    const file = { path: 't.yaml', text: '- { id: a, skills: [lists], prompt: P }' };
    expect(() => loadJavaPack([skills, file])).toThrow('solution');
  });
});
