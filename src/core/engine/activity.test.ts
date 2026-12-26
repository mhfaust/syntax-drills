import { describe, expect, it } from 'vitest';
import { activityByDay, daysEnding } from '@/core/engine/activity';
import { makeAttempt } from '@/core/engine/testFixtures';

describe('activityByDay', () => {
  it('counts every exercise and each session once, on the day dayOf gives', () => {
    const at = (startedAt: string, sessionId: string) =>
      makeAttempt({ templateId: 't/loop-a', startedAt, sessionId });
    const log = [
      { ...at('2026-01-01T10:00:00Z', 's1'), mode: 'warmup' as const },
      at('2026-01-01T10:01:00Z', 's1'),
      at('2026-01-01T18:00:00Z', 's2'),
      at('2026-01-01T23:30:00Z', 's3'),
    ];
    /* An hour ahead of UTC, so the last attempt falls on the next day. */
    const dayOf = (iso: string) => new Date(Date.parse(iso) + 3_600_000).toISOString().slice(0, 10);

    expect(activityByDay(log, dayOf)).toEqual(
      new Map([
        ['2026-01-01', { exercises: 3, sessions: 2 }],
        ['2026-01-02', { exercises: 1, sessions: 1 }],
      ]),
    );
  });
});

describe('daysEnding', () => {
  it('ends today and crosses month and year boundaries', () => {
    expect(daysEnding('2026-01-02', 4)).toEqual([
      '2025-12-30',
      '2025-12-31',
      '2026-01-01',
      '2026-01-02',
    ]);
  });
});
