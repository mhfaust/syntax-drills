import { useSyncExternalStore } from 'react';

/*
 * Notices when the site has been updated since this page was opened. An update removes the files
 * of the build before it, so an old page can fail when it needs one it hasn't loaded yet.
 *
 * Every build has a different entry script, so the page compares its own with the live one.
 */

/** How long a page that stays open goes between checks. */
const CHECK_EVERY_MS = 30 * 60 * 1000;
/** Coming back to the page checks again, but not more often than this. */
const MIN_GAP_MS = 60 * 1000;

let outdated = false;
let checkedAt = -Infinity;
const listeners = new Set<() => void>();

/** The path of a page's entry script, or null if it has none, such as a Wi-Fi sign-in page. */
export function entryScript(html: string): string | null {
  for (const [tag] of html.matchAll(/<script\b[^>]*>/g)) {
    const src = /\ssrc="([^"]+)"/.exec(tag)?.[1];
    if (src && /\stype="module"/.test(tag)) {
      return src;
    }
  }
  return null;
}

/** Compares this page with the live one. Being offline says nothing, so it changes nothing. */
export async function checkVersion(): Promise<void> {
  /* The dev server updates the page itself. */
  if (outdated || !import.meta.env.PROD) {
    return;
  }
  checkedAt = performance.now();
  const mine = document.querySelector('script[type="module"][src]')?.getAttribute('src');
  try {
    const response = await fetch('/', { cache: 'no-store' });
    const live = response.ok ? entryScript(await response.text()) : null;
    if (mine && live && live !== mine) {
      outdated = true;
      listeners.forEach((notify) => notify());
    }
  } catch {
    /* Offline. */
  }
}

/** Checks when a file fails to load, when the learner comes back to the page, and now and then. */
export function watchVersion(): void {
  window.addEventListener('vite:preloadError', () => void checkVersion());
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && performance.now() - checkedAt > MIN_GAP_MS) {
      void checkVersion();
    }
  });
  setInterval(() => void checkVersion(), CHECK_EVERY_MS);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether the site is known to have been updated since this page was opened. */
export function useOutdated(): boolean {
  return useSyncExternalStore(subscribe, () => outdated);
}
