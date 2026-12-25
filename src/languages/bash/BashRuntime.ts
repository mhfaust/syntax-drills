import type { Exercise, ExerciseTemplate, Scaffold } from '@/core/model/content';
import type { GradeResult, LanguageRuntime } from '@/core/ports/language';
import { BASH, instantiateBash } from '@/languages/bash/bashTemplate';
import type { BashWorker } from '@/languages/bash/BashWorker';
import { TOO_LONG } from '@/languages/bash/problems';
import { WorkerTimeout } from '@/languages/shared/HarnessWorker';

/**
 * The interpreter stops endless loops itself and keeps the worker. This is for what it can't
 * see, and costs a restart.
 */
const GRADE_TIMEOUT_MS = 4000;

/** just-bash, a Bash interpreter in TypeScript, in a Web Worker of its own. */
export class BashRuntime implements LanguageRuntime {
  readonly languageId = BASH;
  private readonly worker: BashWorker;

  constructor(worker: BashWorker) {
    this.worker = worker;
  }

  load(): Promise<void> {
    return this.worker.load('bash');
  }

  async instantiate(
    template: ExerciseTemplate,
    seed: number,
    scaffold: Scaffold,
  ): Promise<Exercise> {
    return instantiateBash(template, seed, scaffold);
  }

  async grade(exercise: Exercise, code: string): Promise<GradeResult> {
    try {
      return (await this.worker.call(
        'bash',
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
