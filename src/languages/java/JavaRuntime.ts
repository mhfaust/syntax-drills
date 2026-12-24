import type { Exercise, ExerciseTemplate, Scaffold } from '@/core/model/content';
import type { GradeResult, LanguageRuntime } from '@/core/ports/language';
import {
  compileArgs,
  instantiateJava,
  JAVA,
  type JavaPayload,
} from '@/languages/java/javaTemplate';
import type { JavaWorker } from '@/languages/java/JavaWorker';
import { WorkerTimeout } from '@/languages/shared/HarnessWorker';

/** Generous, because only a broken worker gets here: javac always finishes. */
const COMPILE_TIMEOUT_MS = 20_000;
/**
 * The harness stops loops itself after 2 seconds and keeps the JVM. This is for what it can't
 * see, such as an endless stream, and costs a restart.
 */
const RUN_TIMEOUT_MS = 4000;

/** Java 25 in a CheerpJ worker. */
export class JavaRuntime implements LanguageRuntime {
  readonly languageId = JAVA;
  private readonly worker: JavaWorker;

  constructor(worker: JavaWorker) {
    this.worker = worker;
  }

  load(): Promise<void> {
    return this.worker.load('java');
  }

  async instantiate(
    template: ExerciseTemplate,
    seed: number,
    scaffold: Scaffold,
  ): Promise<Exercise> {
    return instantiateJava(template, seed, scaffold);
  }

  async grade(exercise: Exercise, code: string): Promise<GradeResult> {
    const args = compileArgs(exercise.payload as JavaPayload, code);
    const failure = await this.call('compile', args, COMPILE_TIMEOUT_MS);
    if (failure !== '') {
      return JSON.parse(failure) as GradeResult;
    }
    try {
      return JSON.parse(await this.call('run', [], RUN_TIMEOUT_MS)) as GradeResult;
    } catch (error) {
      if (!(error instanceof WorkerTimeout)) {
        throw error;
      }
      this.worker.restart();
      return {
        outcome: 'timeout',
        errorClass: 'java.timeout',
        message: `Your code ran for more than ${RUN_TIMEOUT_MS / 1000} seconds. Look for something that never ends.`,
        idiomFlags: [],
      };
    }
  }

  private async call(method: string, args: string[], timeoutMs: number): Promise<string> {
    return (await this.worker.call('java', method, args, timeoutMs)) as string;
  }
}
