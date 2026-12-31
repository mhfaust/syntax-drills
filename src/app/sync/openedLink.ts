/*
 * Takes the sync code out of the address bar when a join link is opened, and keeps it in memory
 * for the Sync page. main.tsx imports this before the router, which would remember the address.
 */
import { useLayoutEffect, useSyncExternalStore } from 'react';
import { readJoinLink } from '@/app/sync/joinLink';

let opened: string | null = null;
const listeners = new Set<() => void>();

function set(text: string | null) {
  opened = text;
  listeners.forEach((listener) => listener());
}

function takeFromAddress() {
  const text = readJoinLink(location.href);
  if (text !== null) {
    history.replaceState(history.state, '', location.pathname + location.search);
    set(text);
  }
}

takeFromAddress();
/* Opening a link in a tab that is already on the Sync page doesn't load the page again. */
window.addEventListener('popstate', takeFromAddress);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Hands over what an opened join link has in place of a code, once per opening. */
export function useOpenedLink(onOpened: (text: string) => void): void {
  const text = useSyncExternalStore(subscribe, () => opened);
  /* Before painting, so the page doesn't first show what it has without a link. */
  useLayoutEffect(() => {
    if (text !== null) {
      set(null);
      onOpened(text);
    }
  });
}
