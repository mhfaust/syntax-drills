import { describe, expect, it } from 'vitest';
import { makeAttempt } from '@/core/engine/testFixtures';
import { isReadable, readAttempt } from '@/core/model/attemptFormat';

const attempt = makeAttempt({ templateId: 't/loop-a' });

describe('readAttempt', () => {
  it('accepts an attempt, from before versions or with one, and gives it to the learner', () => {
    expect(readAttempt({ ...attempt, learnerId: 'x' }, 'me')).toEqual({
      ...attempt,
      learnerId: 'me',
    });
    expect(readAttempt({ ...attempt, v: 1 }, 'me')).toMatchObject({ v: 1, id: attempt.id });
  });

  it('keeps fields it does not know', () => {
    expect(readAttempt({ ...attempt, mood: 'good' }, 'me')).toMatchObject({ mood: 'good' });
  });

  it('keeps an attempt from a newer version, but does not call it readable', () => {
    const newer = readAttempt({ v: 2, id: 'n1', whatever: true }, 'me')!;
    expect(newer).toEqual({ v: 2, id: 'n1', whatever: true, learnerId: 'me' });
    expect(isReadable(newer)).toBe(false);
    expect(isReadable(attempt)).toBe(true);
  });

  it.each([
    null,
    'text',
    {},
    { ...attempt, id: '' },
    { ...attempt, scaffold: 'recite' },
    { ...attempt, startedAt: 'yesterday' },
    { ...attempt, totalMs: '5' },
    { v: 2 },
  ])('refuses %j', (raw) => {
    expect(readAttempt(raw, 'me')).toBeNull();
  });
});
