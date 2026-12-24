import { java, javaLanguage } from '@codemirror/lang-java';
import { python } from '@codemirror/lang-python';
import type { Extension } from '@codemirror/state';
import type { LanguageId } from '@/core/model/ids';

/* Editor syntax modes by language. Adding a language adds a line here. */
const modes: Record<LanguageId, () => Extension> = {
  python: () => python(),
  java: () => [
    java(),
    /* The mode re-indents after `default:`, but not after `default ->`. */
    javaLanguage.data.of({ indentOnInput: /^\s*default $/ }),
  ],
};

export function languageMode(languageId: LanguageId): Extension {
  return modes[languageId]?.() ?? [];
}
