import type { Exercise, ExerciseTemplate, Scaffold } from '@/core/model/content';
import type { GradeResult, LanguageRuntime } from '@/core/ports/language';
import { instantiateNode, NODE } from '@/languages/node/nodeTemplate';
import type { NodeWorker } from '@/languages/node/NodeWorker';
import { TOO_LONG } from '@/languages/javascript/problems';
import { WorkerTimeout } from '@/languages/shared/HarnessWorker';

/** Reached by loops that never end. The worker is small, so a restart is quick. */
const GRADE_TIMEOUT_MS = 2000;

/** The browser's own JavaScript engine with stand-ins for Node's modules, in a Web Worker. */
export class NodeRuntime implements LanguageRuntime {
  readonly languageId = NODE;
  private readonly worker: NodeWorker;

  constructor(worker: NodeWorker) {
    this.worker = worker;
  }

  load(): Promise<void> {
    return this.worker.load('node');
  }

  async instantiate(
    template: ExerciseTemplate,
    seed: number,
    scaffold: Scaffold,
  ): Promise<Exercise> {
    return instantiateNode(template, seed, scaffold);
  }

  async grade(exercise: Exercise, code: string): Promise<GradeResult> {
    try {
      return (await this.worker.call(
        'node',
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
