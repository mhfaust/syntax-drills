import type { LanguageId } from '@/core/model/ids';

type LanguageIntro = {
  /** What its skills cover, after "33 skills, ". */
  range: string;
  /** Still short of skills. It gets a tag wherever it's introduced, also once it's started. */
  beta?: true;
};

/* What a language's card on the home page, and its own page, say before it's started. Adding a language adds an entry here. */
export const LANGUAGE_INTROS: Record<LanguageId, LanguageIntro> = {
  python: {
    range: 'from lists to dataclasses',
  },
  java: {
    range: 'from variables to streams',
  },
  sql: {
    range: 'from SELECT to recursive queries',
  },
  bash: {
    range: 'from quotes to functions',
    beta: true,
  },
  javascript: {
    range: 'from const to async/await',
  },
  typescript: {
    range: 'types, on top of JavaScript',
  },
  node: {
    range: 'files to events, in JavaScript',
    beta: true,
  },
};
