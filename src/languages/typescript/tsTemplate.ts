import { z } from 'zod';
import type { Exercise, ExerciseTemplate, Scaffold } from '@/core/model/content';
import type { RunChecks } from '@/languages/javascript/harness';
import { jsLiteral } from '@/languages/javascript/jsLiteral';
import { generate, GENERATOR_NAMES } from '@/languages/shared/generators';
import { createRng } from '@/languages/shared/random';
import { codeBefore, renderTemplate, type TemplateSyntax } from '@/languages/shared/renderTemplate';

export const TYPESCRIPT = 'typescript';

const TS_SYNTAX: TemplateSyntax = { literal: jsLiteral, blank: /«(.+?)»/g };

const oneLine = z.string().regex(/^[^\n]+$/, 'Must be a single line');

export const tsTemplateSpecSchema = z.strictObject({
  id: z.string(),
  skills: z.array(z.string()).min(1),
  /** Authored difficulty, 1 (easiest) to 3. */
  level: z.number().int().min(1).max(3).default(1),
  prompt: z.string(),
  /** A shared generator, whose fields become {{placeholders}}. */
  data: z.enum(GENERATOR_NAMES).optional(),
  setup: z.string().default(''),
  /** Code only `check` uses, which runs after `setup` and isn't shown as given. */
  testCode: z.string().default(''),
  /** Wrap the key construct in «...» to make it a blank at the fill level. */
  solution: z.string(),
  check: z.strictObject({
    /** Code that must compile after the answer. */
    accepts: z.array(oneLine).default([]),
    /** Code the answer's types must turn down. Without any, `any` would do for every type. */
    rejects: z.array(oneLine).min(1),
    /** Variables whose values are compared, which must be declared at the top level. */
    vars: z.array(oneLine).default([]),
    /** JavaScript expressions whose values are compared. They must compile too. */
    calls: z.array(oneLine).default([]),
    stdout: z.boolean().default(false),
  }),
  /** Syntax the prompt asks for, by its name in ts.SyntaxKind, e.g. 'TypeOfExpression'. */
  require: z.array(oneLine).default([]),
  /** Wrong answers a learner might write, which must compile and run but not pass. */
  traps: z.array(z.string()).default([]),
});

export type TsTemplateSpec = z.infer<typeof tsTemplateSpecSchema>;

/** What grading needs, passed back untouched in Exercise.payload. */
export type TsPayload = RunChecks & {
  accepts: string[];
  rejects: string[];
  require: string[];
};

function renderTs(template: ExerciseTemplate, seed: number, scaffold: Scaffold) {
  const spec = template.spec as TsTemplateSpec;
  const data = spec.data === undefined ? {} : generate(spec.data, createRng(seed));
  return { spec, ...renderTemplate(spec, data, scaffold, TS_SYNTAX) };
}

/** The template's traps, with the same data as the exercise from this seed. */
export function renderTraps(template: ExerciseTemplate, seed: number): string[] {
  const { spec, render } = renderTs(template, seed, 'compose');
  return spec.traps.map(render);
}

export function instantiateTs(
  template: ExerciseTemplate,
  seed: number,
  scaffold: Scaffold,
): Exercise {
  const { spec, render, ...exercise } = renderTs(template, seed, scaffold);
  const { accepts, rejects, vars, calls, stdout } = spec.check;
  const payload: TsPayload = {
    setup: codeBefore(exercise),
    solution: exercise.referenceCode,
    accepts: accepts.map(render),
    rejects: rejects.map(render),
    vars: vars.map(render),
    calls: calls.map(render),
    stdout,
    require: spec.require,
  };
  return { templateId: template.id, seed, ...exercise, payload };
}
