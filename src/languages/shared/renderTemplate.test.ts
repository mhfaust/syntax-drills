import { describe, expect, it } from 'vitest';
import {
  generate,
  GENERATOR_NAMES,
  generateTables,
  TABLE_GENERATOR_NAMES,
} from '@/languages/shared/generators';
import { createRng } from '@/languages/shared/random';
import { codeBefore, renderTemplate } from '@/languages/shared/renderTemplate';
import { decimal, decimalText, type Data } from '@/languages/shared/values';

const data: Data = { label: { many: 'tools' }, items: ['saw', 'drill'], extra: 'level', n: 3 };
/* A made-up language, to show nothing here depends on a real one. */
const syntax = {
  literal: (value: unknown) => `lit(${JSON.stringify(value)})`,
  blank: /<<(.+?)>>/g,
};
const template = {
  prompt: 'Add {{extra!r}} to `{{label.many}}`.\n',
  setup: '\n{{label.many}} = {{items!r}}\n',
  solution: 'if ok:\n    {{label.many}}.<<add>>(<<{{extra!r}}>>)\n',
};

describe('renderTemplate', () => {
  it('writes plain text and code, and shows nothing to start from when composing', () => {
    const exercise = renderTemplate(template, data, 'compose', syntax);
    expect(exercise).toMatchObject({
      scaffold: 'compose',
      prompt: 'Add lit("level") to `tools`.',
      setup: 'tools = lit(["saw","drill"])',
      starterCode: '',
      referenceCode: 'if ok:\n    tools.add(lit("level"))',
    });
    /* Indentation is free: 'if ok:' + newline + 'tools.add(lit("level"))'. */
    expect(exercise.targetChars).toBe(6 + 1 + 23);
    expect(exercise.render('{{n}} {{label.many}}')).toBe('3 tools');
  });

  it('blanks the marked parts at the fill level, and counts only those', () => {
    const exercise = renderTemplate(template, data, 'fill', syntax);
    expect(exercise.starterCode).toBe('if ok:\n    tools.___(___)');
    expect(exercise.targetChars).toBe('add'.length + 'lit("level")'.length);
  });

  it('keeps test code apart from the setup, and runs it after', () => {
    const testCode = 'check({{label.many}})\n';
    const exercise = renderTemplate({ ...template, testCode }, data, 'compose', syntax);
    expect(exercise.setup).toBe('tools = lit(["saw","drill"])');
    expect(exercise.testCode).toBe('check(tools)');
    expect(codeBefore(exercise)).toBe('tools = lit(["saw","drill"])\ncheck(tools)');
    expect(codeBefore({ setup: '', testCode: 'check()' })).toBe('check()');
  });

  it('uses the markers a language picks', () => {
    const solution = '«Map<String, List<Integer>>» m;';
    const marked = { literal: syntax.literal, blank: /«(.+?)»/g };
    expect(renderTemplate({ ...template, solution }, data, 'fill', marked)).toMatchObject({
      starterCode: '___ m;',
      referenceCode: 'Map<String, List<Integer>> m;',
    });
  });

  it('falls back to compose when a fill template has no blanks', () => {
    const plain = { ...template, solution: 'done' };
    expect(renderTemplate(plain, data, 'fill', syntax)).toMatchObject({
      scaffold: 'compose',
      starterCode: '',
    });
  });

  it.each([
    ['{{missing}}', 'not in this template'],
    ['{{label.missing}}', 'not in this template'],
    ['{{label}}', 'not in this template'],
    ['{{items.length}}', 'not in this template'],
    ['{{constructor}}', 'not in this template'],
    ['{{items}}', 'needs !r'],
  ])('rejects %s', (prompt, message) => {
    expect(() => renderTemplate({ ...template, prompt }, data, 'copy', syntax)).toThrow(message);
  });
});

describe('generators', () => {
  it.each(GENERATOR_NAMES)('%s gives the same data for the same seed, and varies', (name) => {
    const at = (seed: number) => JSON.stringify(generate(name, createRng(seed)));
    expect(at(7)).toBe(at(7));
    expect(new Set(Array.from({ length: 50 }, (_, seed) => at(seed))).size).toBeGreaterThan(1);
  });

  it('samples without repeats and covers the whole range', () => {
    const rng = createRng(1);
    expect(rng.sample([1, 2, 3, 4], 4).sort()).toEqual([1, 2, 3, 4]);
    const rolls = Array.from({ length: 600 }, () => rng.int(1, 6));
    expect([...new Set(rolls)].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('table generators', () => {
  const seeds = Array.from({ length: 50 }, (_, seed) => seed);

  it.each(TABLE_GENERATOR_NAMES)(
    '%s gives the same tables for the same seed, and varies',
    (name) => {
      const at = (seed: number) => JSON.stringify(generateTables(name, createRng(seed)));
      expect(at(7)).toBe(at(7));
      expect(new Set(seeds.map(at)).size).toBeGreaterThan(1);
    },
  );

  it.each(TABLE_GENERATOR_NAMES)('%s has rows that fit their columns', (name) => {
    for (const seed of seeds) {
      const { tables } = generateTables(name, createRng(seed));
      expect(new Set(tables.map((t) => t.name)).size).toBe(tables.length);
      /* number-steps has no tables at all. */
      expect(tables.some((t) => t.hiddenRows.length > 0)).toBe(name !== 'number-steps');
      for (const { columns, rows, hiddenRows } of tables) {
        expect(rows.length).toBeGreaterThan(0);
        for (const row of [...rows, ...hiddenRows]) {
          expect(row).toHaveLength(columns.length);
          for (const [i, cell] of row.entries()) {
            const { type } = columns[i]!;
            const fits =
              cell === null ||
              (type === 'text' ? typeof cell === 'string'
              : type === 'integer' ? Number.isSafeInteger(cell)
              : Number.isFinite(cell));
            expect(fits, `${JSON.stringify(cell)} in a ${type} column`).toBe(true);
          }
        }
      }
    }
  });

  it('customers-and-orders only hides the unmatched rows', () => {
    for (const seed of seeds) {
      const [customers, orders] = generateTables('customers-and-orders', createRng(seed)).tables;
      const ids = customers!.rows.map((row) => row[0]);
      const buyers = orders!.rows.map((row) => row[1]);
      expect(new Set(buyers)).toEqual(new Set(ids));
      expect(buyers).not.toContain(customers!.hiddenRows[0]![0]);
      expect(orders!.hiddenRows[0]![1]).toBeNull();
    }
  });
});

describe('decimalText', () => {
  it('keeps a decimal looking like one, and refuses what languages print differently', () => {
    expect(decimalText(12)).toBe('12.0');
    expect(decimalText(7.25)).toBe('7.25');
    expect(() => decimalText(0.00001)).toThrow(RangeError);
    expect(decimal(12)).not.toEqual(12);
  });
});
