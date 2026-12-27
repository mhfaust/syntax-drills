import type { LanguageId } from '@/core/model/ids';

/**
 * Where a path from before languages moved under /lang is now, or undefined if it never was one.
 * '/python/skills' is now '/lang/python/skills'. A language no longer has its own How it works.
 */
export function currentPath(oldPath: string, languages: readonly LanguageId[]): string | undefined {
  const [lang, ...rest] = oldPath.split('/').filter((segment) => segment !== '');
  if (lang === undefined || !languages.includes(lang)) {
    return undefined;
  }
  return rest.join('/') === 'how-it-works' ? '/how-it-works' : ['/lang', lang, ...rest].join('/');
}
