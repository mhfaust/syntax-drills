import { describe, expect, it } from 'vitest';
import {
  daysAgo,
  dueHeadline,
  languageToContinue,
  loadLanguageCards,
  type LanguageCard,
} from '@/app/landing/landingData';
import { createLanguages } from '@/app/languages';
import type { SharedServices } from '@/app/services';
import { createEventBus } from '@/core/events';
import { localDay } from '@/core/engine/progress';
import { makeAttempt, testContent } from '@/core/engine/testFixtures';

function card(name: string, due: number | null, lastPracticed?: string): LanguageCard {
  return {
    id: name.toLowerCase(),
    name,
    summary: due === null ? null : { total: 9, notStarted: 0, learning: 9, mastered: 0, due },
    lastPracticedAt: lastPracticed ? new Date(lastPracticed) : null,
    activity: new Map(),
  };
}

describe('loadLanguageCards', () => {
  it('summarizes each language from its own attempts, and survives one failing to load', async () => {
    const runtime = {
      languageId: 't',
      load: () => Promise.reject(new Error('the home page must not start a runtime')),
      instantiate: () => Promise.reject(new Error('unused')),
      grade: () => Promise.reject(new Error('unused')),
    };
    const log = [
      makeAttempt({ templateId: 't/loop-a' }),
      makeAttempt({ templateId: 't/loop-b', languageId: 'other' }),
    ];
    const services: SharedServices = {
      learner: { id: 'local' } as SharedServices['learner'],
      attempts: { listAll: async () => log } as unknown as SharedServices['attempts'],
      sync: {} as SharedServices['sync'],
      feedback: {} as SharedServices['feedback'],
      events: createEventBus(),
      clock: { now: () => new Date('2030-01-01T00:00:00Z') } as SharedServices['clock'],
      languages: createLanguages({
        t: { name: 'Test', load: async () => ({ content: testContent, runtime }) },
        broken: { name: 'Broken', load: () => Promise.reject(new Error('offline')) },
      }),
    };

    const [test, broken] = await loadLanguageCards(services);
    expect(test).toEqual({
      id: 't',
      name: 'Test',
      summary: { total: 5, notStarted: 4, learning: 1, mastered: 0, due: 1 },
      lastPracticedAt: new Date('2026-01-01T10:00:00Z'),
      activity: new Map([[localDay('2026-01-01T10:00:00Z'), { exercises: 1, sessions: 1 }]]),
    });
    expect(broken).toMatchObject({ name: 'Broken', summary: null, lastPracticedAt: null });
  });
});

describe('languageToContinue', () => {
  it('is the most recently practiced language', () => {
    const cards = [
      card('Python', 1, '2026-01-01T10:00:00Z'),
      card('Java', 0, '2026-01-03T10:00:00Z'),
      card('SQL', 0),
    ];
    expect(languageToContinue(cards)?.name).toBe('Java');
  });

  it('is null for a new learner', () => {
    expect(languageToContinue([card('Python', 0), card('Java', 0)])).toBeNull();
  });
});

describe('dueHeadline', () => {
  it('counts due skills and says where they are', () => {
    expect(dueHeadline([card('Python', 4), card('Java', 3), card('SQL', 0)])).toBe(
      '7 skills due across 2 languages',
    );
    expect(dueHeadline([card('Python', 1), card('Java', null)])).toBe('1 skill due in Python');
    expect(dueHeadline([card('Python', 0)])).toBe('nothing due, practice ahead');
  });
});

describe('daysAgo', () => {
  it('goes by calendar day', () => {
    const now = new Date(2026, 0, 10, 0, 30);
    expect(daysAgo(new Date(2026, 0, 10, 0, 5), now)).toBe('today');
    expect(daysAgo(new Date(2026, 0, 9, 23, 50), now)).toBe('yesterday');
    expect(daysAgo(new Date(2026, 0, 7, 12), now)).toBe('3 days ago');
  });
});
