import { beforeAll, describe, expect, it } from 'vitest';
import { createEngine, type Engine } from '@/core/engine/engine';
import { sessionMinutesFor } from '@/core/engine/sessionLength';
import { makeAttempt, testContent } from '@/core/engine/testFixtures';

let engine: Engine;
beforeAll(async () => {
  engine = await createEngine(testContent);
});

describe('sessionMinutesFor', () => {
  const loop = { kind: 'skill', skillId: 't/loop' } as const;

  it('offers the usual lengths for everything or an area', () => {
    const state = engine.replay([]);
    expect(sessionMinutesFor(state)).toEqual([5, 10, 20]);
    expect(sessionMinutesFor(state, { kind: 'area', area: 'Loops' })).toEqual([5, 10, 20]);
  });

  it('offers shorter ones for a started skill', () => {
    const state = engine.replay([makeAttempt({ templateId: 't/loop-a', scaffold: 'copy' })]);
    expect(sessionMinutesFor(state, loop)).toEqual([2, 5, 10]);
  });

  it('leaves out 2 minutes for a skill not started', () => {
    expect(sessionMinutesFor(engine.replay([]), loop)).toEqual([5, 10]);
  });
});
