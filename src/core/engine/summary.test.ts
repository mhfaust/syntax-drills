import { beforeAll, describe, expect, it } from 'vitest';
import { createEngine, type Engine } from '@/core/engine/engine';
import { summarizeSession, type SessionMode } from '@/core/engine/summary';
import { failed, makeAttempt, testContent } from '@/core/engine/testFixtures';
import type { Attempt } from '@/core/model/attempt';

let engine: Engine;
beforeAll(async () => {
  engine = await createEngine(testContent);
});

function summarize(mode: SessionMode, attempts: Attempt[]) {
  const state = engine.replay([]);
  const results = attempts.map((attempt) => ({
    attempt,
    cps: state.cps,
    ...engine.apply(state, attempt),
  }));
  return summarizeSession(
    's1',
    mode,
    results,
    results.flatMap((r) => r.changes),
  );
}

describe('summarizeSession', () => {
  it('lists what a placement test found known, prerequisites included, and what it missed', () => {
    const summary = summarize('placement', [
      makeAttempt({ templateId: 't/enum-a', mode: 'placement', ...failed }),
      makeAttempt({ templateId: 't/comp-a', mode: 'placement' }),
    ]);
    expect(summary.mode).toBe('placement');
    expect([...summary.newSkillIds].sort()).toEqual(['t/comp', 't/loop']);
    expect(summary.missedPlacementSkillIds).toEqual(['t/enum']);
  });

  it('lists no placement misses for practice', () => {
    const summary = summarize('practice', [makeAttempt({ templateId: 't/enum-a', ...failed })]);
    expect(summary.failed).toBe(1);
    expect(summary.missedPlacementSkillIds).toEqual([]);
  });

  it('knows an empty session was a placement test', () => {
    expect(summarize('placement', [])).toMatchObject({ mode: 'placement', exercises: 0 });
  });
});
