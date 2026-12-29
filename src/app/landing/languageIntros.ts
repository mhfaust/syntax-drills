import type { LanguageId } from '@/core/model/ids';

type LanguageIntro = {
  /** A few characteristic lines, short enough for a card. */
  snippet: string;
  /** What its skills cover, after "33 skills, ". */
  range: string;
};

/* What the home page shows about each language. Adding a language adds an entry here. */
export const LANGUAGE_INTROS: Record<LanguageId, LanguageIntro> = {
  python: {
    snippet: 'totals = {\n  m: sum(v) for m, v in sales\n}',
    range: 'from lists to dataclasses',
  },
  java: {
    snippet: 'names.stream()\n  .filter(n -> n.length() > 3)\n  .toList();',
    range: 'from variables to streams',
  },
  sql: {
    snippet: 'SELECT city, COUNT(*)\nFROM orders\nGROUP BY city;',
    range: 'from SELECT to recursive queries',
  },
  bash: {
    snippet: 'for file in *.txt; do\n  mv "$file" "${file%.txt}.md"\ndone',
    range: 'from quotes to functions',
  },
  javascript: {
    snippet: 'const names = users\n  .filter((u) => u.active)\n  .map((u) => u.name);',
    range: 'from const to async/await',
  },
  typescript: {
    snippet: 'function first<T>(\n  items: T[],\n): T | undefined',
    range: 'the types only, for people who know JavaScript',
  },
};
