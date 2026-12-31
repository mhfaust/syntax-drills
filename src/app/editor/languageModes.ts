import { java, javaLanguage } from '@codemirror/lang-java';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { sql, SQLDialect } from '@codemirror/lang-sql';
import { indentService, StreamLanguage } from '@codemirror/language';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import type { LanguageId } from '@/core/model/ids';

/*
 * The words to color in SQL. The mode's own list has no window functions, colors COUNT but not
 * SUM, and includes words that make good column names, such as `day`.
 */
const SQL_DIALECT = SQLDialect.define({
  keywords: [
    'select distinct as from where and or not in is like between exists',
    'order by asc desc nulls first last limit offset group having',
    'inner left right full outer cross natural join on using',
    'union all intersect except with recursive case when then else end cast',
    'over partition window filter rows range unbounded preceding following current row',
    'count sum avg min max row_number rank dense_rank lag lead coalesce nullif round',
    'upper lower length substr substring',
    'insert into values update set delete create table drop alter',
  ].join(' '),
});

/* The code font joins `<>` into a diamond, which hides what to type. */
const NO_LIGATURES = EditorView.theme({ '.cm-content': { fontVariantLigatures: 'none' } });

/* Editor syntax modes by language. Adding a language adds a line here. */
const modes: Record<LanguageId, () => Extension> = {
  python: () => python(),
  java: () => [
    java(),
    /* The mode re-indents after `default:`, but not after `default ->`. */
    javaLanguage.data.of({ indentOnInput: /^\s*default $/ }),
  ],
  sql: () => [
    sql({ dialect: SQL_DIALECT }),
    /* The mode indents every line after the first, but a clause starts at the margin. */
    indentService.of((context, pos) => context.lineIndent(pos, -1)),
    NO_LIGATURES,
  ],
  /* The code font also joins `[[`, `||` and `>=`. */
  bash: () => [StreamLanguage.define(shell), NO_LIGATURES],
  /* It joins `=>`, `===` and `?.` too. */
  javascript: () => [javascript(), NO_LIGATURES],
  typescript: () => [javascript({ typescript: true }), NO_LIGATURES],
  node: () => [javascript(), NO_LIGATURES],
};

export function languageMode(languageId: LanguageId): Extension {
  return modes[languageId]?.() ?? [];
}
