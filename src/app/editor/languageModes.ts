import { java, javaLanguage } from '@codemirror/lang-java';
import { python } from '@codemirror/lang-python';
import { sql, StandardSQL } from '@codemirror/lang-sql';
import { indentService } from '@codemirror/language';
import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import type { LanguageId } from '@/core/model/ids';

/* Editor syntax modes by language. Adding a language adds a line here. */
const modes: Record<LanguageId, () => Extension> = {
  python: () => python(),
  java: () => [
    java(),
    /* The mode re-indents after `default:`, but not after `default ->`. */
    javaLanguage.data.of({ indentOnInput: /^\s*default $/ }),
  ],
  sql: () => [
    sql({ dialect: StandardSQL }),
    /* The mode indents every line after the first, but a clause starts at the margin. */
    indentService.of((context, pos) => context.lineIndent(pos, -1)),
    /* The code font joins `<>` into a diamond, which hides what to type. */
    EditorView.theme({ '.cm-content': { fontVariantLigatures: 'none' } }),
  ],
};

export function languageMode(languageId: LanguageId): Extension {
  return modes[languageId]?.() ?? [];
}
