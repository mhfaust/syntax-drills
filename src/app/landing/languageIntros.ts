import type { LanguageId } from '@/core/model/ids';

type LanguageIntro = {
  /** What its skills cover, after "33 skills, ". */
  range: string;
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
  },
  javascript: {
    range: 'from const to async/await',
  },
  typescript: {
    range: 'just the types, on top of JavaScript',
  },
  node: {
    range: 'from files to events, on top of JavaScript',
  },
};
