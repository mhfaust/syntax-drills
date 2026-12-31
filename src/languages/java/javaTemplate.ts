import { z } from 'zod';
import type { Exercise, ExerciseTemplate, Scaffold } from '@/core/model/content';
import { javaLiteral } from '@/languages/java/javaLiteral';
import { generate, GENERATOR_NAMES } from '@/languages/shared/generators';
import { createRng } from '@/languages/shared/random';
import { codeBefore, renderTemplate, type TemplateSyntax } from '@/languages/shared/renderTemplate';

export const JAVA = 'java';

/** Not `<<...>>`, which can't mark a blank ending in `List<Integer>>`. */
const JAVA_SYNTAX: TemplateSyntax = { literal: javaLiteral, blank: /«(.+?)»/g };

const oneLine = z.string().regex(/^[^\n]+$/, 'Must be a single line');

export const javaTemplateSpecSchema = z.object({
  id: z.string(),
  skills: z.array(z.string()).min(1),
  /** Authored difficulty, 1 (easiest) to 3. */
  level: z.number().int().min(1).max(3).default(1),
  prompt: z.string(),
  /** A shared generator, whose fields become {{placeholders}}. */
  data: z.enum(GENERATOR_NAMES).optional(),
  /**
   * Where the code goes: `body` is statements inside a method, `members` is methods, fields
   * and types inside a class. `setup` goes in the same place.
   */
  place: z.enum(['body', 'members']).default('body'),
  setup: z.string().default(''),
  /** Code only `check` uses, which runs after `setup` and isn't shown as given. */
  testCode: z.string().default(''),
  /** Wrap the key construct in «...» to make it a blank at the fill level. */
  solution: z.string(),
  check: z
    .object({
      /** Variables compared against the reference solution's. */
      vars: z.array(oneLine).default([]),
      /** Expressions whose values are compared. They see everything the code declares. */
      calls: z.array(oneLine).default([]),
      stdout: z.boolean().default(false),
    })
    .default({ vars: [], calls: [], stdout: false }),
  /** Constructs the prompt asks for, e.g. 'method:stream', 'node:ENHANCED_FOR_LOOP', 'var'. */
  require: z.array(oneLine).default([]),
});

export type JavaTemplateSpec = z.infer<typeof javaTemplateSpecSchema>;

/** What grading needs, passed back untouched in Exercise.payload. */
export type JavaPayload = {
  place: JavaTemplateSpec['place'];
  setup: string;
  solution: string;
  vars: string[];
  calls: string[];
  stdout: boolean;
  require: string[];
};

/** Needs no JVM, so an exercise can be shown while CheerpJ is still loading. */
export function instantiateJava(
  template: ExerciseTemplate,
  seed: number,
  scaffold: Scaffold,
): Exercise {
  const spec = template.spec as JavaTemplateSpec;
  const data = spec.data === undefined ? {} : generate(spec.data, createRng(seed));
  const { render, ...exercise } = renderTemplate(spec, data, scaffold, JAVA_SYNTAX);
  const payload: JavaPayload = {
    place: spec.place,
    setup: codeBefore(exercise),
    solution: exercise.referenceCode,
    vars: spec.check.vars.map(render),
    calls: spec.check.calls.map(render),
    stdout: spec.check.stdout,
    require: spec.require.map(render),
  };
  return { templateId: template.id, seed, ...exercise, payload };
}

/** The arguments of the harness's `compile`, which takes only strings. */
export function compileArgs(payload: JavaPayload, code: string): string[] {
  return [
    payload.place,
    payload.setup,
    code,
    payload.solution,
    payload.vars.join('\n'),
    payload.calls.join('\n'),
    payload.require.join('\n'),
    String(payload.stdout),
  ];
}
