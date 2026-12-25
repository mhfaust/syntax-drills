import type { MarkdownBlock } from '@/app/reference/parseMarkdown';
import type { ContentPack, Exercise, ExerciseTemplate } from '@/core/model/content';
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
  /** Wrong answers the template lists for this seed's exercise, which must not pass. */
  traps?(template: ExerciseTemplate, seed: number): string[];
  /** Problems with a generated exercise that only this language can have. */
  checkExercise?(exercise: Exercise): Promise<string[]>;
  /** The fence a code block must use, for the error when one doesn't. */
  overviewFences: string;
  /**
   * Problems in one overview code block, or null if its fence isn't this language's. `card` is
   * the whole overview, for examples that use something else on it.
   */
  checkOverviewBlock(
    info: string,
    code: string,
    card: readonly MarkdownBlock[],
  ): Promise<string[] | null>;
  /** Ends anything the validator started. */
  stop?(): void;
};
