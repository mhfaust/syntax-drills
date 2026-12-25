import { z } from 'zod';
import type { Exercise, ExerciseTemplate, Scaffold, TextFile } from '@/core/model/content';
import { bashLiteral } from '@/languages/bash/bashLiteral';
import { createRng } from '@/languages/shared/random';
import { renderTemplate, type TemplateSyntax } from '@/languages/shared/renderTemplate';
import { generateShellData, SHELL_GENERATOR_NAMES } from '@/languages/shared/shellGenerators';

export const BASH = 'bash';

/** Not `<<...>>`, which starts a here-document. */
const BASH_SYNTAX: TemplateSyntax = { literal: bashLiteral, blank: /«(.+?)»/g };

export const bashTemplateSpecSchema = z.strictObject({
  id: z.string(),
  skills: z.array(z.string()).min(1),
  /** Authored difficulty, 1 (easiest) to 3. */
  level: z.number().int().min(1).max(3).default(1),
  prompt: z.string(),
  /** A shell generator, which gives the files, the {{placeholders}} and the hidden data. */
  data: z.enum(SHELL_GENERATOR_NAMES),
  /** Code that runs first. Only here and in `calls` do placeholders change with the hidden data. */
  setup: z.string().default(''),
  /** Wrap the key construct in «...» to make it a blank at the fill level. */
  solution: z.string(),
  /** What to compare with the solution. Name only what the prompt asks for. */
  check: z
    .strictObject({
      stdout: z.boolean().default(false),
      stderr: z.boolean().default(false),
      /** Names and contents of every file left behind. */
      files: z.boolean().default(false),
      /** Variables to compare afterwards. */
      vars: z.array(z.string()).default([]),
      /** Commands to run afterwards. What each prints and whether it succeeds are compared. */
      calls: z.array(z.string()).default([]),
    })
    .refine((c) => c.stdout || c.stderr || c.files || c.vars.length + c.calls.length > 0, {
      error: 'check must compare something',
    }),
  /** Wrong answers a learner might write, which must run but not pass. */
  traps: z.array(z.string()).default([]),
});

export type BashTemplateSpec = z.infer<typeof bashTemplateSpecSchema>;

/** One situation to run an answer in. */
export type BashCase = { setup: string; files: readonly TextFile[]; calls: string[] };

/** What grading needs, passed back untouched in Exercise.payload. */
export type BashPayload = {
  /** The first is the one the learner sees. */
  cases: BashCase[];
  solution: string;
  check: { stdout: boolean; stderr: boolean; files: boolean; vars: string[] };
};

function renderBash(template: ExerciseTemplate, seed: number, scaffold: Scaffold) {
  const spec = template.spec as BashTemplateSpec;
  const { data, files = [], hidden } = generateShellData(spec.data, createRng(seed));
  const cases = [{}, ...hidden].map((other: (typeof hidden)[number]): BashCase => {
    const { render, setup } = renderTemplate(
      spec,
      { ...data, ...other.data },
      'compose',
      BASH_SYNTAX,
    );
    return { setup, files: other.files ?? files, calls: spec.check.calls.map(render) };
  });
  return { spec, files, cases, ...renderTemplate(spec, data, scaffold, BASH_SYNTAX) };
}

/** The template's traps, with the same data as the exercise from this seed. */
export function renderTraps(template: ExerciseTemplate, seed: number): string[] {
  const { spec, render } = renderBash(template, seed, 'compose');
  return spec.traps.map(render);
}

export function instantiateBash(
  template: ExerciseTemplate,
  seed: number,
  scaffold: Scaffold,
): Exercise {
  const { spec, files, cases, render, ...exercise } = renderBash(template, seed, scaffold);
  const { calls: _, vars, ...check } = spec.check;
  const payload: BashPayload = {
    cases,
    solution: exercise.referenceCode,
    check: { ...check, vars: vars.map(render) },
  };
  return { templateId: template.id, seed, ...exercise, files, payload };
}
