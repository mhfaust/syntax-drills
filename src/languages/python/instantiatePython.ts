import type { Exercise, ExerciseTemplate, Scaffold } from '@/core/model/content';
import type { InstantiateResult } from '@/languages/python/harness';
import type { PythonTemplateSpec } from '@/languages/python/pythonContent';
import { pythonLiteral } from '@/languages/python/pythonLiteral';
import { generate } from '@/languages/shared/generators';
import { createRng } from '@/languages/shared/random';
import { renderTemplate, type TemplateSyntax } from '@/languages/shared/renderTemplate';

const PYTHON_SYNTAX: TemplateSyntax = { literal: pythonLiteral, blank: /<<(.+?)>>/g };

/** Generates an exercise in the harness, for templates with a Python `generate` block. */
export type HarnessInstantiate = (
  spec: PythonTemplateSpec,
  seed: number,
  scaffold: Scaffold,
) => Promise<InstantiateResult>;

/**
 * Templates with shared `data` are generated here, without Pyodide; the rest still run
 * their Python `generate` block. Both give the harness the same payload to grade.
 */
export async function instantiatePython(
  template: ExerciseTemplate,
  seed: number,
  scaffold: Scaffold,
  inHarness: HarnessInstantiate,
): Promise<Exercise> {
  const spec = template.spec as PythonTemplateSpec;
  const result =
    spec.data === undefined ?
      await inHarness(spec, seed, scaffold)
    : fromSharedData(spec, spec.data, seed, scaffold);
  return { templateId: template.id, seed, ...result };
}

function fromSharedData(
  spec: PythonTemplateSpec,
  data: NonNullable<PythonTemplateSpec['data']>,
  seed: number,
  scaffold: Scaffold,
): InstantiateResult {
  const { render, ...exercise } = renderTemplate(
    spec,
    generate(data, createRng(seed)),
    scaffold,
    PYTHON_SYNTAX,
  );
  return {
    ...exercise,
    payload: {
      setup: exercise.setup,
      solution: exercise.referenceCode,
      vars: spec.check.vars.map(render),
      calls: spec.check.calls.map(render),
      stdout: spec.check.stdout,
      require: spec.require,
      allow: spec.allow,
    },
  };
}
