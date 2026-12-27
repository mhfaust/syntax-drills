import { useEffect, useState, useSyncExternalStore } from 'react';
import { useRouteContext } from '@tanstack/react-router';
import { syncText } from '@/app/sync/syncText';
import type { Sync, SyncStatus } from '@/core/ports/sync';

const TICK_MS = 30_000;

export function useSync(): { sync: Sync; status: SyncStatus } {
  const { sync } = useRouteContext({ from: '__root__' }).services;
  return { sync, status: useSyncExternalStore(sync.subscribe, sync.status) };
}

/** The status in words, kept current as time passes. */
export function useSyncText(): string {
  const { clock } = useRouteContext({ from: '__root__' }).services;
  const { status } = useSync();
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), TICK_MS);
    return () => clearInterval(timer);
  }, []);
  return syncText(status, clock.now());
}
