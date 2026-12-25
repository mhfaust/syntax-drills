import { z } from 'zod';
import type { Exercise, ExerciseTemplate, Scaffold } from '@/core/model/content';
import {
  generateTables,
  TABLE_GENERATOR_NAMES,
  type GeneratedTable,
} from '@/languages/shared/generators';
import { createRng } from '@/languages/shared/random';
import { renderTemplate, type TemplateSyntax } from '@/languages/shared/renderTemplate';
import { sqlLiteral } from '@/languages/sql/sqlLiteral';

export const SQL = 'sql';

/** Not `<<...>>`, which is hard to read next to `<>` and `<`. */
const SQL_SYNTAX: TemplateSyntax = { literal: sqlLiteral, blank: /«(.+?)»/g };

export const sqlTemplateSpecSchema = z.strictObject({
  id: z.string(),
  skills: z.array(z.string()).min(1),
  /** Authored difficulty, 1 (easiest) to 3. */
  level: z.number().int().min(1).max(3).default(1),
  prompt: z.string(),
  /** A shared generator, which gives the tables to query and the {{placeholders}}. */
  data: z.enum(TABLE_GENERATOR_NAMES),
  /** One query, or one statement that changes a table with `check.changes`. Wrap the key construct in «...» to make it a blank at the fill level. */
  solution: z.string(),
  check: z
    .strictObject({
      /** Whether rows must come in the solution's order. Only if the prompt asks for one. */
      ordered: z.boolean().default(false),
      /** Whether column names must match the solution's. Only if the prompt gives them. */
      columnNames: z.boolean().default(false),
      /**
       * Whether the solution is an INSERT, UPDATE or DELETE. The tables are compared afterwards,
       * instead of the rows a query returns.
       */
      changes: z.boolean().default(false),
    })
    .refine((check) => !check.changes || !(check.ordered || check.columnNames), {
      error: 'changes compares whole tables, so ordered and columnNames mean nothing with it',
    })
    .default({ ordered: false, columnNames: false, changes: false }),
  /** Keywords the answer must use, such as WITH. Only if the prompt asks for them. */
  require: z.array(z.string().regex(/^[A-Z]+$/)).default([]),
  /** Wrong queries a learner might write, which must not pass. */
  traps: z.array(z.string()).default([]),
});

export type SqlTemplateSpec = z.infer<typeof sqlTemplateSpecSchema>;

/** What grading needs, passed back untouched in Exercise.payload. */
export type SqlPayload = {
  tables: readonly GeneratedTable[];
  solution: string;
  ordered: boolean;
  columnNames: boolean;
  changes: boolean;
  require: string[];
};

function renderSql(template: ExerciseTemplate, seed: number, scaffold: Scaffold) {
  const spec = template.spec as SqlTemplateSpec;
  const { tables, data } = generateTables(spec.data, createRng(seed));
  const text = { prompt: spec.prompt, setup: '', solution: spec.solution };
  return { spec, tables, ...renderTemplate(text, data, scaffold, SQL_SYNTAX) };
}

/** The template's traps, with the same data as the exercise from this seed. */
export function renderTraps(template: ExerciseTemplate, seed: number): string[] {
  const { spec, render } = renderSql(template, seed, 'compose');
  return spec.traps.map(render);
}

/** Needs no Pyodide, so an exercise can be shown while it is still loading. */
export function instantiateSql(
  template: ExerciseTemplate,
  seed: number,
  scaffold: Scaffold,
): Exercise {
  const { spec, tables, render: _, ...exercise } = renderSql(template, seed, scaffold);
  const payload: SqlPayload = {
    tables,
    solution: exercise.referenceCode,
    ...spec.check,
    require: spec.require,
  };
  return {
    templateId: template.id,
    seed,
    ...exercise,
    tables: tables.map(({ name, columns, rows }) => ({ name, columns, rows })),
    payload,
  };
}
