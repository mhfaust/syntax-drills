import { describe, expect, it } from 'vitest';
import type { ExerciseTemplate } from '@/core/model/content';
import { loadBashPack } from '@/languages/bash/bashContent';
import { bashLiteral } from '@/languages/bash/bashLiteral';
import {
  bashTemplateSpecSchema,
  instantiateBash,
  type BashPayload,
} from '@/languages/bash/bashTemplate';
import { decimal, map } from '@/languages/shared/values';

describe('bashLiteral', () => {
  it.each([
    ['New York', '"New York"'],
    ['', '""'],
    ["it's", `"it's"`],
    ['$5', "'$5'"],
    ["it's $5", `'it'\\''s $5'`],
    [12, '12'],
    [['a', 'b c'], '("a" "b c")'],
  ])('writes %j as %s', (value, code) => {
    expect(bashLiteral(value)).toBe(code);
  });

  it.each([[null], [true], [1.5], [decimal(1)], [map([])]])('refuses %j', (value) => {
    expect(() => bashLiteral(value)).toThrow();
  });
});

const spec = {
  id: 'show-file',
  skills: ['quotes'],
  data: 'file-with-space',
  prompt: 'Print the file named in `file`.',
  setup: 'file={{file!r}}',
  solution: 'cat «"$file"»',
  check: { calls: ['echo {{file!r}}'] },
};

describe('instantiateBash', () => {
  const template: ExerciseTemplate = {
    id: 'bash/show-file',
    languageId: 'bash',
    skillIds: ['bash/quotes'],
    difficulty: 850,
    spec: bashTemplateSpecSchema.parse(spec),
  };

  it('fills in the setup and calls again for the hidden data, and shows only the first', () => {
    const fill = instantiateBash(template, 7, 'fill');
    const { cases, solution } = fill.payload as BashPayload;
    expect(fill.starterCode).toBe('cat ___');
    expect(solution).toBe('cat "$file"');
    expect(cases).toHaveLength(2);
    expect(cases[0]!.setup).toBe(fill.setup);
    expect(cases[1]!.setup).not.toBe(fill.setup);
    for (const { setup, calls } of cases) {
      expect(calls).toEqual([setup.replace('file=', 'echo ')]);
    }
    expect(cases[0]!.files).toEqual(fill.files);
    expect(instantiateBash(template, 7, 'fill')).toEqual(fill);
  });
});

describe('loadBashPack', () => {
  const load = (template: object) =>
    loadBashPack([
      {
        path: 'skills.yaml',
        text: 'pack: bash/core\nversion: 1\nskills: [{ id: quotes, name: Quotes, group: Basics, summary: Quote. }]',
      },
      { path: 'templates/a.yaml', text: JSON.stringify([template]) },
    ]);

  it('loads templates with Bash ids', () => {
    expect(load(spec).templates[0]).toMatchObject({
      id: 'bash/show-file',
      skillIds: ['bash/quotes'],
    });
  });

  it('rejects an unknown generator, a misspelled check, and a template that checks nothing', () => {
    expect(() => load({ ...spec, data: 'two-words' })).toThrow();
    expect(() => load({ ...spec, check: { output: true } })).toThrow();
    expect(() => load({ ...spec, check: {} })).toThrow('check must compare something');
  });
});
