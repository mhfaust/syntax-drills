import { describe, expect, it } from 'vitest';
import type { ExerciseTemplate } from '@/core/model/content';
import { decimal, map, tuple } from '@/languages/shared/values';
import { loadSqlPack } from '@/languages/sql/sqlContent';
import { sqlLiteral } from '@/languages/sql/sqlLiteral';
import {
  instantiateSql,
  sqlTemplateSpecSchema,
  type SqlPayload,
} from '@/languages/sql/sqlTemplate';

const spec = {
  id: 'orders-of-one',
  skills: ['where'],
  data: 'customers-and-orders',
  prompt: "Show {{name}}'s row.",
  solution: 'SELECT *\nFROM customers\nWHERE «name = {{name!r}}»',
};

describe('sqlLiteral', () => {
  it.each([
    [null, 'NULL'],
    [12, '12'],
    [decimal(12), '12.0'],
    ["O'Hara", "'O''Hara'"],
    [['a', 'b'], "('a', 'b')"],
  ])('writes %j as %s', (value, sql) => {
    expect(sqlLiteral(value)).toBe(sql);
  });

  it.each([[true], [1.5], [[]], [tuple(1, 2)], [map([])]])('refuses %j', (value) => {
    expect(() => sqlLiteral(value)).toThrow();
  });
});

describe('instantiateSql', () => {
  const template: ExerciseTemplate = {
    id: 'sql/orders-of-one',
    languageId: 'sql',
    skillIds: ['sql/where'],
    difficulty: 850,
    spec: sqlTemplateSpecSchema.parse(spec),
  };

  it('fills in the query, and shows the tables without their hidden rows', () => {
    const fill = instantiateSql(template, 7, 'fill');
    const payload = fill.payload as SqlPayload;
    expect(fill.starterCode).toBe('SELECT *\nFROM customers\nWHERE ___');
    expect(fill.referenceCode).toMatch(/WHERE name = '\w+'$/);
    expect(fill.tables!.map((t) => t.name)).toEqual(['customers', 'orders']);
    expect(JSON.stringify(fill.tables)).not.toContain('hiddenRows');
    expect(payload.tables[0]!.hiddenRows).toHaveLength(1);
    expect(payload).toMatchObject({ solution: fill.referenceCode, ordered: false });
    expect(instantiateSql(template, 7, 'fill')).toEqual(fill);
  });
});

describe('loadSqlPack', () => {
  const load = (template: object) =>
    loadSqlPack([
      {
        path: 'skills.yaml',
        text: 'pack: sql/core\nversion: 1\nskills: [{ id: where, name: WHERE, group: Basics, summary: Filter. }]',
      },
      { path: 'templates/a.yaml', text: JSON.stringify([template]) },
    ]);

  it('loads templates with SQL ids', () => {
    expect(load(spec).templates[0]).toMatchObject({
      id: 'sql/orders-of-one',
      skillIds: ['sql/where'],
    });
  });

  it('rejects a generator without tables, and a misspelled setting', () => {
    expect(() => load({ ...spec, data: 'two-words' })).toThrow();
    expect(() => load({ ...spec, check: { order: true } })).toThrow();
  });

  it('accepts a template that changes tables, but not with checks on returned rows', () => {
    expect(() => load({ ...spec, check: { changes: true } })).not.toThrow();
    expect(() => load({ ...spec, check: { changes: true, ordered: true } })).toThrow('changes');
  });
});
