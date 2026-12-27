import { describe, expect, it } from 'vitest';
import { needsAttention, syncText, timeAgo } from '@/app/sync/syncText';
import type { SyncStatus } from '@/core/ports/sync';

const now = new Date('2026-12-26T12:00:00Z');
const before = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

type On = Extract<SyncStatus, { on: true }>;
const on = (changes: Partial<On> = {}): SyncStatus => ({
  on: true,
  busy: false,
  syncedAt: before(2).toISOString(),
  waiting: 0,
  problem: null,
  ...changes,
});

describe('syncText', () => {
  it.each<[string, SyncStatus]>([
    ['Saved in this browser only', { on: false, deleted: false }],
    ['Sync was turned off', { on: false, deleted: true }],
    ['Synced 2 minutes ago', on()],
    ['Not synced yet', on({ syncedAt: null })],
    ['Syncing…', on({ busy: true, waiting: 1 })],
    ['1 exercise waiting to send', on({ waiting: 1 })],
    ['3 exercises waiting to send', on({ waiting: 3 })],
    ["Can't reach the sync server", on({ problem: 'unreachable', waiting: 3 })],
    ['Synced history is missing', on({ problem: 'missing', busy: true })],
    ['Synced history is full', on({ problem: 'full', waiting: 3 })],
    ['Reload to keep syncing', on({ problem: 'outdated' })],
  ])('says "%s"', (text, status) => {
    expect(syncText(status, now)).toBe(text);
  });
});

it('asks for attention only when waiting will not help', () => {
  expect(needsAttention(on({ problem: 'unreachable' }))).toBe(false);
  expect(needsAttention(on({ waiting: 5 }))).toBe(false);
  expect(needsAttention({ on: false, deleted: false })).toBe(false);
  expect(needsAttention(on({ problem: 'missing' }))).toBe(true);
  expect(needsAttention({ on: false, deleted: true })).toBe(true);
});

it.each([
  [-1, 'just now'],
  [0.9, 'just now'],
  [1, '1 minute ago'],
  [59, '59 minutes ago'],
  [60, '1 hour ago'],
  [60 * 24, 'yesterday'],
  [60 * 24 * 3, '3 days ago'],
])('%d minutes before is %s', (minutes, text) => {
  expect(timeAgo(before(minutes), now)).toBe(text);
});
