import type { LanguageId, SkillId, TemplateId } from '@/core/model/ids';

/** How much help an exercise gives: type a shown solution, fill in blanks, or write it all. */
export type Scaffold = 'copy' | 'fill' | 'compose';
export const SCAFFOLDS: readonly Scaffold[] = ['copy', 'fill', 'compose'];

export type Skill = {
  id: SkillId;
  languageId: LanguageId;
  name: string;
  group: string;
  summary: string;
  prerequisites: SkillId[];
  /** A short Markdown cheat sheet for the skill, if the pack has one. */
  overview?: string;
  /** Markdown for whoever wants more than the overview: how it works, and more examples. */
  deepDive?: string;
};

/**
 * One exercise family. The core only needs its id, skills and difficulty; `spec` is the
 * language-specific body (generator, solution, checks) and is opaque here.
 */
export type ExerciseTemplate = {
  id: TemplateId;
  languageId: LanguageId;
  skillIds: SkillId[];
  /** Authored difficulty on the same scale as skill ratings (roughly 800–1300). */
  difficulty: number;
  spec: unknown;
};

/** A non-idiomatic pattern a grader can flag, and the skill that teaches the idiom. */
export type Idiom = {
  flag: string;
  skillId: SkillId;
  message: string;
};

/** A page about the language as a whole, for what no single skill explains. */
export type LanguageGuide = { title: string; text: string };

export type ContentPack = {
  languageId: LanguageId;
  /** Shown in the UI, e.g. 'Python'. */
  languageName: string;
  packId: string;
  version: number;
  /** In introduction order: new skills are offered from the top. */
  skills: Skill[];
  templates: ExerciseTemplate[];
  idioms: Idiom[];
  guide?: LanguageGuide;
};

/** One value in a table. The column's type says whether 12 is an integer or a decimal. */
export type Cell = string | number | null;

/** A database table the learner queries. */
export type Table = {
  name: string;
  columns: readonly { name: string; type: 'integer' | 'real' | 'text' }[];
  /** Each row has one cell per column, in the same order. */
  rows: readonly (readonly Cell[])[];
};

/** A text file the learner's code works with. */
export type TextFile = { name: string; text: string };

/** A template turned into a concrete exercise with generated data, at one scaffold level. */
export type Exercise = {
  templateId: TemplateId;
  seed: number;
  scaffold: Scaffold;
  prompt: string;
  /** Read-only code shown above the editor (the data the learner works with). */
  setup: string;
  /** Code only the checks use. Shown after a miss, since the message can mention it. */
  testCode?: string;
  /** Tables shown above the editor, for languages that query them. */
  tables?: readonly Table[];
  /** Files shown above the editor, for languages that work with them. */
  files?: readonly TextFile[];
  /** Initial editor contents: empty for copy and compose, code with blanks for fill. */
  starterCode: string;
  /** The idiomatic solution, shown for copy, after a reveal, and next to non-idiomatic passes. */
  referenceCode: string;
  /** Characters the learner is expected to type; used for target times. */
  targetChars: number;
  /** Language-specific grading data, passed back to the runtime untouched. */
  payload: unknown;
};
