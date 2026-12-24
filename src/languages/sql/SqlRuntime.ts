import type { Exercise, ExerciseTemplate, Scaffold } from '@/core/model/content';
import type { GradeResult, LanguageRuntime } from '@/core/ports/language';
import type { PyodideWorker } from '@/languages/pyodide/PyodideWorker';
import { WorkerTimeout } from '@/languages/shared/HarnessWorker';
import { instantiateSql, SQL } from '@/languages/sql/sqlTemplate';

/**
 * The harness stops a slow query itself after 1 second and keeps the worker. This is for a
 * query it can't interrupt, and costs a restart.
 */
const GRADE_TIMEOUT_MS = 3000;

/** SQLite, through Python's sqlite3, in a Pyodide worker other languages may share. */
export class SqlRuntime implements LanguageRuntime {
  readonly languageId = SQL;
  private readonly pyodide: PyodideWorker;

  constructor(pyodide: PyodideWorker) {
    this.pyodide = pyodide;
  }

  load(): Promise<void> {
    return this.pyodide.load('sql');
  }

  async instantiate(
    template: ExerciseTemplate,
    seed: number,
    scaffold: Scaffold,
  ): Promise<Exercise> {
    return instantiateSql(template, seed, scaffold);
  }

  async grade(exercise: Exercise, code: string): Promise<GradeResult> {
    try {
      return (await this.pyodide.call(
        'sql',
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
        errorClass: 'sql.timeout',
        message: 'Your query took too long, so it was stopped.',
        idiomFlags: [],
      };
    }
  }
}
