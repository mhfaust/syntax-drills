import { z } from 'zod';
import type { Exercise, ExerciseTemplate, Scaffold } from '@/core/model/content';
import { jsLiteral } from '@/languages/javascript/jsLiteral';
import { jsTemplateSpecSchema } from '@/languages/javascript/jsTemplate';
import {
  generateNodeData,
  isNodeGenerator,
  NODE_GENERATOR_NAMES,
  showStart,
  type NodeData,
  type Start,
} from '@/languages/node/nodeGenerators';
import type { Case } from '@/languages/shared/cases';
import { generate, GENERATOR_NAMES, type GeneratorName } from '@/languages/shared/generators';
import { createRng, type Rng } from '@/languages/shared/random';
import { renderTemplate, type TemplateSyntax } from '@/languages/shared/renderTemplate';
import {
  generateShellData,
  SHELL_GENERATOR_NAMES,
  type ShellGeneratorName,
} from '@/languages/shared/shellGenerators';

export const NODE = 'node';

const NODE_SYNTAX: TemplateSyntax = { literal: jsLiteral, blank: /«(.+?)»/g };

const { vars, calls, stdout } = jsTemplateSpecSchema.shape.check.shape;

export const nodeTemplateSpecSchema = z.strictObject({
  ...jsTemplateSpecSchema.shape,
  /**
   * A shared generator, or a shell or Node one, which also give files and hidden data. Only
   * `setup`, `testCode` and `calls` change with the hidden data.
   */
  data: z.enum([...GENERATOR_NAMES, ...SHELL_GENERATOR_NAMES, ...NODE_GENERATOR_NAMES]).optional(),
  check: z
    .strictObject({
      vars,
      calls,
      stdout,
      /** Every file and folder left behind, with what the files contain. */
      files: z.boolean().default(false),
      exitCode: z.boolean().default(false),
    })
    .refine((c) => c.stdout || c.files || c.exitCode || c.vars.length + c.calls.length > 0, {
      error: 'check must compare something',
    }),
});

export type NodeTemplateSpec = z.infer<typeof nodeTemplateSpecSchema>;

export type NodeCase = Case & Start & { testCode: string };

/** What grading needs, passed back untouched in Exercise.payload. */
export type NodePayload = {
  /** The first is the one the learner sees. */
  cases: NodeCase[];
  solution: string;
  vars: string[];
  stdout: boolean;
  files: boolean;
  exitCode: boolean;
  require: string[];
};

function generateData(name: NodeTemplateSpec['data'], rng: Rng): NodeData {
  if (name === undefined) {
    return { data: {}, hidden: [] };
  }
  if (isNodeGenerator(name)) {
    return generateNodeData(name, rng);
  }
  return (SHELL_GENERATOR_NAMES as string[]).includes(name) ?
      generateShellData(name as ShellGeneratorName, rng)
    : { data: generate(name as GeneratorName, rng), hidden: [] };
}

function renderNode(template: ExerciseTemplate, seed: number, scaffold: Scaffold) {
  const spec = template.spec as NodeTemplateSpec;
  const { data, files = [], args, env, hidden } = generateData(spec.data, createRng(seed));
  const cases = [{}, ...hidden].map((other: (typeof hidden)[number]): NodeCase => {
    const own = renderTemplate(spec, { ...data, ...other.data }, 'compose', NODE_SYNTAX);
    const start = { args: other.args ?? args, env: other.env ?? env };
    return {
      ...start,
      setup: [showStart(start), own.setup].filter(Boolean).join('\n'),
      testCode: own.testCode ?? '',
      files: other.files ?? files,
      calls: spec.check.calls.map(own.render),
    };
  });
  const { setup } = cases[0]!;
  return { spec, files, cases, ...renderTemplate(spec, data, scaffold, NODE_SYNTAX), setup };
}

/** The template's traps, with the same data as the exercise from this seed. */
export function renderTraps(template: ExerciseTemplate, seed: number): string[] {
  const { spec, render } = renderNode(template, seed, 'compose');
  return spec.traps.map(render);
}

export function instantiateNode(
  template: ExerciseTemplate,
  seed: number,
  scaffold: Scaffold,
): Exercise {
  const { spec, files, cases, render, ...exercise } = renderNode(template, seed, scaffold);
  const payload: NodePayload = {
    cases,
    solution: exercise.referenceCode,
    vars: spec.check.vars.map(render),
    stdout: spec.check.stdout,
    files: spec.check.files,
    exitCode: spec.check.exitCode,
    require: spec.require,
  };
  return { templateId: template.id, seed, ...exercise, files, payload };
}
