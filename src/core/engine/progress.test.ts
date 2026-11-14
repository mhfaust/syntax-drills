import { beforeAll, describe, expect, it } from 'vitest';
import { createEngine, type Engine } from '@/core/engine/engine';
import { buildProgress, nextDay } from '@/core/engine/progress';
import { failed, makeAttempt, testContent } from '@/core/engine/testFixtures';

let engine: Engine;
beforeAll(async () => {
  engine = await createEngine(testContent);
});

const utcDay = (iso: string) => iso.slice(0, 10);
const at = (day: number, hour = 10) =>
  `2026-01-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00.000Z`;

describe('nextDay', () => {
  it('rolls over months and years', () => {
    expect(nextDay('2026-01-31')).toBe('2026-02-01');
    expect(nextDay('2026-12-31')).toBe('2027-01-01');
  });
});

describe('buildProgress', () => {
  it('is empty with no attempts', () => {
    expect(buildProgress(engine, [], { dayOf: utcDay, today: '2026-01-05' })).toEqual({
      days: [],
      sessions: [],
      speeds: [],
    });
  });

  it('records stage counts at the end of each day, filling gaps up to today', () => {
    const progress = buildProgress(
      engine,
      [
        makeAttempt({ templateId: 't/loop-a', scaffold: 'copy', startedAt: at(1) }),
        makeAttempt({ templateId: 't/loop-b', scaffold: 'copy', startedAt: at(1, 11) }),
        makeAttempt({ templateId: 't/fstr-a', scaffold: 'copy', startedAt: at(3) }),
      ],
      { dayOf: utcDay, today: '2026-01-04' },
    );

    expect(progress.days.map((d) => d.day)).toEqual([
      '2026-01-01',
      '2026-01-02',
      '2026-01-03',
      '2026-01-04',
    ]);
    /* Two first-try copy passes move loop up to fill. */
    expect(progress.days[0]!.counts).toEqual({ new: 4, copy: 0, fill: 1, compose: 0, mastered: 0 });
    expect(progress.days[1]!.counts).toEqual(progress.days[0]!.counts);
    expect(progress.days[2]!.counts).toEqual({ new: 3, copy: 1, fill: 1, compose: 0, mastered: 0 });
    expect(progress.days[3]!.counts).toEqual(progress.days[2]!.counts);
  });

  it('counts mastered skills', () => {
    const progress = buildProgress(
      engine,
      [
        makeAttempt({ templateId: 't/loop-a', startedAt: at(1) }),
        makeAttempt({ templateId: 't/loop-b', startedAt: at(2) }),
        makeAttempt({ templateId: 't/loop-a', startedAt: at(3) }),
      ],
      { dayOf: utcDay, today: '2026-01-03' },
    );
    expect(progress.days.map((d) => d.counts.mastered)).toEqual([0, 0, 1]);
  });

  it('summarizes each session, leaving out warm-ups and warm-up-only sessions', () => {
    const progress = buildProgress(
      engine,
      [
        makeAttempt({ templateId: 't/loop-a', sessionId: 's0', mode: 'warmup', startedAt: at(1) }),
        makeAttempt({ templateId: 't/loop-a', sessionId: 's1', mode: 'warmup', startedAt: at(2) }),
        makeAttempt({ templateId: 't/loop-a', sessionId: 's1', startedAt: at(2) }),
        makeAttempt({ templateId: 't/fstr-a', sessionId: 's1', startedAt: at(2), ...failed }),
        makeAttempt({
          templateId: 't/enum-a',
          sessionId: 's2',
          mode: 'placement',
          startedAt: at(3),
        }),
      ],
      { dayOf: utcDay, today: '2026-01-03' },
    );
    expect(progress.sessions).toEqual([
      {
        sessionId: 's1',
        day: '2026-01-02',
        startedAt: at(2),
        placement: false,
        exercises: 2,
        fluent: 1,
        fluentRate: 0.5,
      },
      {
        sessionId: 's2',
        day: '2026-01-03',
        startedAt: at(3),
        placement: true,
        exercises: 1,
        fluent: 1,
        fluentRate: 1,
      },
    ]);
  });

  it('tracks compose time against target per skill, counting fails separately', () => {
    const copy = makeAttempt({ templateId: 't/loop-a', scaffold: 'copy', startedAt: at(1) });
    const progress = buildProgress(
      engine,
      [
        copy,
        makeAttempt({ templateId: 't/enum-fstr', startedAt: at(1), totalMs: 4000 }),
        makeAttempt({ templateId: 't/fstr-a', startedAt: at(2), ...failed }),
      ],
      { dayOf: utcDay, today: '2026-01-02' },
    );
    /* Content order: fstr before enum. */
    expect(progress.speeds.map((s) => s.skillId)).toEqual(['t/fstr', 't/enum']);
    const [fstr, enumerate] = progress.speeds;
    expect(fstr!.failed).toBe(1);
    expect(fstr!.points).toHaveLength(1);
    /* Judged against the typing speed at the time, which the copy attempt updated. */
    expect(enumerate!.points[0]!.ratio).toBeCloseTo(
      4000 / engine.targetMs(engine.replay([copy]), 'compose', 20),
    );
  });
});
