import { describe, expect, it } from 'vitest';
import type { ExerciseTemplate } from '@/core/model/content';
import { javaLiteral } from '@/languages/java/javaLiteral';
import { instantiateJava, javaTemplateSpecSchema } from '@/languages/java/javaTemplate';
import { decimal, map, tuple } from '@/languages/shared/values';

describe('javaLiteral', () => {
  it.each([
    [null, 'null'],
    [true, 'true'],
    [-7, '-7'],
    [3_000_000_000, '3000000000L'],
    [decimal(12), '12.0'],
    ['say "hi"\n\\', '"say \\"hi\\"\\n\\\\"'],
    [[1, 2], 'List.of(1, 2)'],
    [tuple('Ana', 9), 'Map.entry("Ana", 9)'],
    [map([['a', decimal(1)]]), 'Map.of("a", 1.0)'],
  ])('writes %j', (value, code) => {
    expect(javaLiteral(value)).toBe(code);
  });

  it('refuses what Java has no literal for', () => {
    expect(() => javaLiteral(1.5)).toThrow('wrap decimals');
    expect(() => javaLiteral(['a', null])).toThrow("can't hold null");
    expect(() => javaLiteral(tuple(1, 2, 3))).toThrow('tuples of two');
    expect(() => javaLiteral(map(Array.from({ length: 11 }, (_, i) => [i, i])))).toThrow('at most');
  });
});

describe('instantiateJava', () => {
  it('fills a template with shared data, blanks and checks', () => {
    const spec = javaTemplateSpecSchema.parse({
      id: 'list-add',
      skills: ['list-basics'],
      prompt: 'Add {{extra!r}} to the end of `{{label.many}}`.',
      data: 'list-and-extra',
      setup: 'List<String> {{label.many}} = new ArrayList<>({{items!r}});',
      solution: '{{label.many}}.«add»({{extra!r}});',
      check: { vars: ['{{label.many}}'] },
    });
    const template: ExerciseTemplate = {
      id: 'java/list-add',
      languageId: 'java',
      skillIds: ['java/list-basics'],
      difficulty: 850,
      spec,
    };
    const exercise = instantiateJava(template, 7, 'fill');
    expect(exercise).toEqual(instantiateJava(template, 7, 'fill'));
    expect(exercise.setup).toMatch(/^List<String> (\w+) = new ArrayList<>\(List\.of\("/);
    expect(exercise.starterCode).toMatch(/^\w+\.___\("\w+"\);$/);
    expect(exercise.targetChars).toBe('add'.length);
    expect(exercise.payload).toMatchObject({ place: 'body', solution: exercise.referenceCode });
  });
});
