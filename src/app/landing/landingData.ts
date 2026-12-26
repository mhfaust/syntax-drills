import type { SharedServices } from '@/app/services';
import { activityByDay, type DayActivity } from '@/core/engine/activity';
import { summarizeLanguage, type LanguageSummary } from '@/core/engine/languageSummary';
import { localDay } from '@/core/engine/progress';
import type { LanguageId } from '@/core/model/ids';

export type LanguageCard = {
  id: LanguageId;
  name: string;
  /** null if the language couldn't be loaded, e.g. offline. */
  summary: LanguageSummary | null;
  /** When it was last practiced; null if it never was. */
  lastPracticedAt: Date | null;
  /** What was practiced on each day ('YYYY-MM-DD') that had any practice. */
  activity: Map<string, DayActivity>;
};

/** Every language with the learner's progress in it. Starts no language runtimes. */
export async function loadLanguageCards({
  attempts,
  clock,
  languages,
  learner,
}: SharedServices): Promise<LanguageCard[]> {
  const log = await attempts.listAll(learner.id);
  const now = clock.now();
  return Promise.all(
    languages.available.map(async ({ id, name }) => {
      const own = log.filter((a) => a.languageId === id);
      const last = own.at(-1);
      /* One language failing to load shouldn't take the page down with it. */
      const services = await languages.open(id).catch(() => null);
      return {
        id,
        name,
        summary: services && summarizeLanguage(services.engine.replay(own), services.content, now),
        lastPracticedAt: last ? new Date(last.startedAt) : null,
        activity: activityByDay(own, localDay),
      };
    }),
  );
}

/** The language practiced most recently, or null for a new learner. */
export function languageToContinue(cards: readonly LanguageCard[]): LanguageCard | null {
  return cards.reduce<LanguageCard | null>(
    (latest, card) =>
      card.lastPracticedAt && (!latest || card.lastPracticedAt > latest.lastPracticedAt!) ?
        card
      : latest,
    null,
  );
}

/** '7 skills due across 2 languages', or 'nothing due, practice ahead'. */
export function dueHeadline(cards: readonly LanguageCard[]): string {
  const withDue = cards.filter((c) => c.summary && c.summary.due > 0);
  if (withDue.length === 0) {
    return 'nothing due, practice ahead';
  }
  const due = withDue.reduce((sum, c) => sum + c.summary!.due, 0);
  const where =
    withDue.length === 1 ? `in ${withDue[0]!.name}` : `across ${withDue.length} languages`;
  return `${due} ${due === 1 ? 'skill' : 'skills'} due ${where}`;
}

/** 'today', 'yesterday' or '3 days ago', by the learner's calendar rather than by 24 hours. */
export function daysAgo(at: Date, now: Date): string {
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.max(0, Math.round((midnight(now) - midnight(at)) / 86_400_000));
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(-days, 'day');
}
