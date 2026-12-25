import { describe, expect, it } from 'vitest';
import { createEngine } from '@/core/engine/engine';
import { scheduledSkills, summarizeLanguage } from '@/core/engine/languageSummary';
import { failed, makeAttempt, testContent } from '@/core/engine/testFixtures';

const LONG_AFTER = new Date('2030-01-01T00:00:00Z');

describe('summarizeLanguage', () => {
  it('counts every skill as not started before any practice', async () => {
    const engine = await createEngine(testContent);
    expect(summarizeLanguage(engine.replay([]), testContent, LONG_AFTER)).toEqual({
      total: 5,
      notStarted: 5,
      learning: 0,
      mastered: 0,
      due: 0,
    });
  });

  it('counts a skill as due only once its review date has passed', async () => {
    const engine = await createEngine(testContent);
    const state = engine.replay([makeAttempt({ templateId: 't/loop-a' })]);
    const justAfter = new Date('2026-01-01T10:00:06Z');
    expect(summarizeLanguage(state, testContent, justAfter)).toMatchObject({ learning: 1, due: 0 });
    expect(summarizeLanguage(state, testContent, LONG_AFTER)).toMatchObject({
      learning: 1,
      notStarted: 4,
      due: 1,
    });
  });

  it('leaves out skills parked behind a prerequisite', async () => {
    const engine = await createEngine(testContent);
    const state = engine.replay([
      makeAttempt({ templateId: 't/loop-a' }),
      makeAttempt({ templateId: 't/enum-a' }),
      makeAttempt({ templateId: 't/loop-a', ...failed }),
    ]);
    expect(scheduledSkills(state, testContent).map(({ def }) => def.id)).toEqual(['t/loop']);
    expect(summarizeLanguage(state, testContent, LONG_AFTER)).toMatchObject({
      learning: 2,
      due: 1,
    });
  });
});
