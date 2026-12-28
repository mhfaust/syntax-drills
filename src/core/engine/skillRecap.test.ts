import { beforeAll, describe, expect, it } from 'vitest';
import { createEngine, type Engine } from '@/core/engine/engine';
import { recapSkills } from '@/core/engine/skillRecap';
import { failed, makeAttempt, testContent } from '@/core/engine/testFixtures';
import type { Attempt } from '@/core/model/attempt';

let engine: Engine;
beforeAll(async () => {
  engine = await createEngine(testContent);
});

const day = (n: number) => `2026-01-0${n}T10:00:00.000Z`;

function recap(attempts: Attempt[], earlier: Attempt[] = []) {
  const state = engine.replay(earlier);
  const results = attempts.map((attempt) => ({ attempt, ...engine.apply(state, attempt) }));
  return recapSkills(
    results,
    results.flatMap((r) => r.changes),
    state,
  );
}

describe('recapSkills', () => {
  it('compares where a skill started the session with where it ended', () => {
    const [loop] = recap([
      makeAttempt({ templateId: 't/loop-a', scaffold: 'copy' }),
      makeAttempt({ templateId: 't/loop-a', scaffold: 'copy' }),
    ]);
    expect(loop).toMatchObject({
      skillId: 't/loop',
      from: 'new',
      to: 'fill',
      outcome: 'up',
      next: { kind: 'promotion', to: 'compose', passes: 2 },
    });
    expect(loop!.results).toHaveLength(2);
    expect(new Date(loop!.dueAt!).getTime()).toBeGreaterThan(new Date(day(1)).getTime());
  });

  it('puts mastered skills first, then those that moved up, stayed and dropped', () => {
    const recaps = recap(
      [
        makeAttempt({ templateId: 't/fstr-a', startedAt: day(3), ...failed }),
        makeAttempt({ templateId: 't/enum-a', startedAt: day(3) }),
        makeAttempt({ templateId: 't/comp-a', startedAt: day(3), scaffold: 'copy' }),
        makeAttempt({ templateId: 't/loop-b', startedAt: day(3) }),
      ],
      [
        makeAttempt({ templateId: 't/loop-a', startedAt: day(1) }),
        makeAttempt({ templateId: 't/fstr-a', startedAt: day(1) }),
        makeAttempt({ templateId: 't/enum-a', startedAt: day(1) }),
        makeAttempt({ templateId: 't/loop-a', startedAt: day(2) }),
      ],
    );
    expect(recaps.map((r) => [r.skillId, r.outcome])).toEqual([
      ['t/loop', 'mastered'],
      ['t/comp', 'up'],
      ['t/enum', 'steady'],
      ['t/fstr', 'down'],
    ]);
    expect(recaps[0]!.next).toBeNull();
    expect(recaps[1]!.next).toEqual({ kind: 'promotion', to: 'fill', passes: 1 });
    expect(recaps[2]!.next).toEqual({ kind: 'days', done: 2, needed: 3 });
  });

  it('asks for a different exercise when one has been fluent on enough days', () => {
    const [loop] = recap(
      [makeAttempt({ templateId: 't/loop-a', startedAt: day(3) })],
      [1, 2].map((n) => makeAttempt({ templateId: 't/loop-a', startedAt: day(n) })),
    );
    expect(loop!.next).toEqual({ kind: 'variety' });
  });

  it('says when mastery is only suspended', () => {
    const [loop] = recap(
      /* A miss on the harder exercise leaves the skill at Write. */
      [makeAttempt({ templateId: 't/loop-b', startedAt: day(4), ...failed })],
      [
        makeAttempt({ templateId: 't/loop-a', startedAt: day(1) }),
        makeAttempt({ templateId: 't/loop-a', startedAt: day(2) }),
        makeAttempt({ templateId: 't/loop-b', startedAt: day(3) }),
      ],
    );
    expect(loop).toMatchObject({
      from: 'mastered',
      to: 'compose',
      outcome: 'down',
      next: { kind: 'recovery' },
    });
  });

  it('counts an exercise for each of its skills, and leaves out warm-ups', () => {
    const recaps = recap([
      makeAttempt({ templateId: 't/loop-a', mode: 'warmup', scaffold: 'copy' }),
      makeAttempt({ templateId: 't/enum-fstr' }),
    ]);
    expect(recaps.map((r) => r.skillId)).toEqual(['t/enum', 't/fstr']);
  });
});
