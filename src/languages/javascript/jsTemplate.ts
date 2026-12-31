import { z } from 'zod';
import type { Exercise, ExerciseTemplate, Scaffold } from '@/core/model/content';
import { jsLiteral } from '@/languages/javascript/jsLiteral';
import { generate, GENERATOR_NAMES } from '@/languages/shared/generators';
import { createRng } from '@/languages/shared/random';
import { codeBefore, renderTemplate, type TemplateSyntax } from '@/languages/shared/renderTemplate';

export const JAVASCRIPT = 'javascript';

const JS_SYNTAX: TemplateSyntax = { literal: jsLiteral, blank: /«(.+?)»/g };

const oneLine = z.string().regex(/^[^\n]+$/, 'Must be a single line');

export const jsTemplateSpecSchema = z.strictObject({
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
  /** What to compare with the solution. */
  check: z
    .strictObject({
      /** Variables, which must be declared at the top level. */
      vars: z.array(oneLine).default([]),
      /** Expressions that see everything the code declares. They can use `await`. */
      calls: z.array(oneLine).default([]),
      stdout: z.boolean().default(false),
    })
    .refine((c) => c.stdout || c.vars.length + c.calls.length > 0, {
      error: 'check must compare something',
    }),
  /** Constructs the prompt asks for, e.g. 'method:map', 'node:SpreadElement', 'operator:??'. */
  require: z.array(oneLine).default([]),
  /** Wrong answers a learner might write, which must run but not pass. */
  traps: z.array(z.string()).default([]),
});

export type JsTemplateSpec = z.infer<typeof jsTemplateSpecSchema>;

/** What grading needs, passed back untouched in Exercise.payload. */
export type JsPayload = {
  setup: string;
  solution: string;
  vars: string[];
  calls: string[];
  stdout: boolean;
  require: string[];
};

function renderJs(template: ExerciseTemplate, seed: number, scaffold: Scaffold) {
  const spec = template.spec as JsTemplateSpec;
  const data = spec.data === undefined ? {} : generate(spec.data, createRng(seed));
  return { spec, ...renderTemplate(spec, data, scaffold, JS_SYNTAX) };
}

/** The template's traps, with the same data as the exercise from this seed. */
export function renderTraps(template: ExerciseTemplate, seed: number): string[] {
  const { spec, render } = renderJs(template, seed, 'compose');
  return spec.traps.map(render);
}

export function instantiateJs(
  template: ExerciseTemplate,
  seed: number,
  scaffold: Scaffold,
): Exercise {
  const { spec, render, ...exercise } = renderJs(template, seed, scaffold);
  const payload: JsPayload = {
    setup: codeBefore(exercise),
    solution: exercise.referenceCode,
    vars: spec.check.vars.map(render),
    calls: spec.check.calls.map(render),
    stdout: spec.check.stdout,
    require: spec.require,
  };
  return { templateId: template.id, seed, ...exercise, payload };
}
