import type { LanguageId } from '@/core/model/ids';

/* The language last opened, so `/` returns to it. */

const STORAGE_KEY = 'syntax-drills/language';

/** The last language if it still exists, otherwise the first. */
export function readLastLanguage(ids: readonly LanguageId[]): LanguageId {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored !== null && ids.includes(stored)) {
      return stored;
    }
  } catch {
    /* Storage can be blocked; use the default. */
  }
  return ids[0]!;
}

export function saveLastLanguage(id: LanguageId) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* Not saved; `/` opens the default language. */
  }
}
