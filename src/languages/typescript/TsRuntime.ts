import type { Exercise, ExerciseTemplate, Scaffold } from '@/core/model/content';
import type { GradeResult, LanguageRuntime } from '@/core/ports/language';
import { instantiateTs, TYPESCRIPT } from '@/languages/typescript/tsTemplate';
import type { TsWorker } from '@/languages/typescript/TsWorker';
import { TOO_LONG } from '@/languages/javascript/problems';
import { WorkerTimeout } from '@/languages/shared/HarnessWorker';

/** Reached by loops that never end. Type checking counts too, so it is longer than for JavaScript. */
const GRADE_TIMEOUT_MS = 3000;

/** The TypeScript compiler, then the browser's own engine, in a Web Worker. */
export class TsRuntime implements LanguageRuntime {
  readonly languageId = TYPESCRIPT;
  private readonly worker: TsWorker;

  constructor(worker: TsWorker) {
    this.worker = worker;
  }

  load(): Promise<void> {
    return this.worker.load('typescript');
  }

  async instantiate(
    template: ExerciseTemplate,
    seed: number,
    scaffold: Scaffold,
  ): Promise<Exercise> {
    return instantiateTs(template, seed, scaffold);
  }

  async grade(exercise: Exercise, code: string): Promise<GradeResult> {
    try {
      return (await this.worker.call(
        'typescript',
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
