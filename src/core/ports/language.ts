import type { ContentPack, Exercise, ExerciseTemplate, Scaffold } from '@/core/model/content';
import type { LanguageId } from '@/core/model/ids';

export type GradeOutcome =
  | 'pass'
  | 'fail'
  | 'syntax-error'
  /** Well-formed code a compiled language rejects, such as a type mismatch. */
  | 'compile-error'
  | 'runtime-error'
  | 'timeout';

export type GradeResult = {
  outcome: GradeOutcome;
  /** Opaque, language-namespaced label such as 'py.missing-colon'. */
  errorClass?: string;
  /** 1-based line in the learner's code. */
  line?: number;
  message?: string;
  /** Opaque, language-namespaced labels such as 'py.range-len-index'. */
  idiomFlags: string[];
};

/**
 * Everything language-specific: generating exercises from templates and grading code.
 * Runtimes may share a worker, so a runtime doesn't own (or dispose of) the one it runs in.
 */
export interface LanguageRuntime {
  readonly languageId: LanguageId;
  load(): Promise<void>;
  instantiate(template: ExerciseTemplate, seed: number, scaffold: Scaffold): Promise<Exercise>;
  grade(exercise: Exercise, code: string): Promise<GradeResult>;
}

/** What a language contributes to the app. */
export type LanguageModule = {
  content: ContentPack;
  runtime: LanguageRuntime;
};
