import type { SyncStatus } from '@/core/ports/sync';

/** '1 exercise' or '3 exercises'. */
export function exercises(count: number): string {
  return `${count} ${count === 1 ? 'exercise' : 'exercises'}`;
}

/** The state of sync in one short line. */
export function syncText(status: SyncStatus, now: Date): string {
  if (!status.on) {
    return status.deleted ? 'Sync was turned off' : 'Saved in this browser only';
  }
  const { problem, busy, waiting, syncedAt } = status;
  if (problem && problem !== 'unreachable') {
    return {
      missing: 'Synced history is missing',
      full: 'Synced history is full',
      outdated: 'Reload to keep syncing',
    }[problem];
  }
  if (busy) {
    return 'Syncing…';
  }
  if (problem) {
    return "Can't reach the sync server";
  }
  if (waiting > 0) {
    return `${exercises(waiting)} waiting to send`;
  }
  return syncedAt ? `Synced ${timeAgo(new Date(syncedAt), now)}` : 'Not synced yet';
}

/** Whether the learner has to do something before syncing can go on. */
export function needsAttention(status: SyncStatus): boolean {
  return status.on ? status.problem !== null && status.problem !== 'unreachable' : status.deleted;
}

/** 'just now', '2 minutes ago' or 'yesterday'. */
export function timeAgo(at: Date, now: Date): string {
  const minutes = Math.floor((now.getTime() - at.getTime()) / 60_000);
  if (minutes < 1) {
    return 'just now';
  }
  const format = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  if (minutes < 60) {
    return format.format(-minutes, 'minute');
  }
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? format.format(-hours, 'hour') : format.format(-Math.floor(hours / 24), 'day');
}
