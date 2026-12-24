import type { ContentPack, ExerciseTemplate } from '@/core/model/content';
import type { LanguageRuntime } from '@/core/ports/language';

export type { ContentFile } from '@/languages/shared/contentPack';

/** What a language supplies so its content can go through the shared checks. */
export type LanguageValidator = {
  content: ContentPack;
  /** The language's real grader, running in Node. */
  runtime: Pick<LanguageRuntime, 'instantiate' | 'grade'>;
  /**
   * Template markup that must not survive into an exercise. Per language, because one
   * language's markup is another's syntax: `>>` is an operator in Java.
   */
  leftoverMarkup: RegExp;
  /** Whether the template generates data, so seeds should give different exercises. */
  isGenerated(template: ExerciseTemplate): boolean;
  /** The fence a code block must use, for the error when one doesn't. */
  overviewFences: string;
  /** Problems in one overview code block, or null if its fence isn't this language's. */
  checkOverviewBlock(info: string, code: string): Promise<string[] | null>;
  /** Ends anything the validator started. */
  stop?(): void;
};
