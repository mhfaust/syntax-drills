import type { Exercise, ExerciseTemplate, Scaffold } from '@/core/model/content';
import type { GradeResult, LanguageRuntime } from '@/core/ports/language';
import { instantiateJs, JAVASCRIPT } from '@/languages/javascript/jsTemplate';
import type { JsWorker } from '@/languages/javascript/JsWorker';
import { TOO_LONG } from '@/languages/javascript/problems';
import { WorkerTimeout } from '@/languages/shared/HarnessWorker';

/** Reached by loops that never end. Restarting the worker is quick: it has nothing to download. */
const GRADE_TIMEOUT_MS = 2000;

/** The browser's own JavaScript engine, in a Web Worker. */
export class JsRuntime implements LanguageRuntime {
  readonly languageId = JAVASCRIPT;
  private readonly worker: JsWorker;

  constructor(worker: JsWorker) {
    this.worker = worker;
  }

  load(): Promise<void> {
    return this.worker.load('javascript');
  }

  async instantiate(
    template: ExerciseTemplate,
    seed: number,
    scaffold: Scaffold,
  ): Promise<Exercise> {
    return instantiateJs(template, seed, scaffold);
  }

  async grade(exercise: Exercise, code: string): Promise<GradeResult> {
    try {
      return (await this.worker.call(
        'javascript',
        'grade',
        [exercise.payload, code],
        GRADE_TIMEOUT_MS,
      )) as GradeResult;
    } catch (error) {
      if (!(error instanceof WorkerTimeout)) {
        throw error;
      }
      this.worker.restart();
      return { outcome: 'timeout', ...TOO_LONG, idiomFlags: [] };
    }
  }
}
