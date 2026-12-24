import type { Exercise, ExerciseTemplate, Scaffold } from '@/core/model/content';
import type { GradeResult, LanguageRuntime } from '@/core/ports/language';
import type { PyodideWorker } from '@/languages/pyodide/PyodideWorker';
import type { InstantiateResult } from '@/languages/python/harness';
import { instantiatePython } from '@/languages/python/instantiatePython';
import { PYTHON } from '@/languages/python/pythonContent';
import { WorkerTimeout } from '@/languages/shared/HarnessWorker';

/** Learner code gets this long per submission before the worker is replaced. */
const GRADE_TIMEOUT_MS = 2000;
const INSTANTIATE_TIMEOUT_MS = 10_000;

/** Python in a Pyodide worker, which other languages may share. */
export class PythonRuntime implements LanguageRuntime {
  readonly languageId = PYTHON;
  private readonly pyodide: PyodideWorker;

  constructor(pyodide: PyodideWorker) {
    this.pyodide = pyodide;
  }

  load(): Promise<void> {
    return this.pyodide.load('python');
  }

  instantiate(template: ExerciseTemplate, seed: number, scaffold: Scaffold): Promise<Exercise> {
    return instantiatePython(
      template,
      seed,
      scaffold,
      async (...args) =>
        (await this.pyodide.call(
          'python',
          'instantiate',
          args,
          INSTANTIATE_TIMEOUT_MS,
        )) as InstantiateResult,
    );
  }

  async grade(exercise: Exercise, code: string): Promise<GradeResult> {
    try {
      return (await this.pyodide.call(
        'python',
        'grade',
        [exercise.payload, code],
        GRADE_TIMEOUT_MS,
      )) as GradeResult;
    } catch (error) {
      if (!(error instanceof WorkerTimeout)) {
        throw error;
      }
      this.pyodide.restart();
      return {
        outcome: 'timeout',
        errorClass: 'py.timeout',
        message: `Your code ran for more than ${GRADE_TIMEOUT_MS / 1000} seconds. Look for a loop that never ends.`,
        idiomFlags: [],
      };
    }
  }
}
