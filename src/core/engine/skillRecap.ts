import type { Performance } from '@/core/engine/fluency';
import {
  fluentDays,
  fluentTemplates,
  MASTERY,
  PROMOTE_AFTER_STREAK,
  STAGES,
  stageOf,
  type LearnerState,
  type SkillChange,
  type SkillState,
  type Stage,
} from '@/core/engine/learnerState';
import type { Attempt } from '@/core/model/attempt';
import { SCAFFOLDS, type Scaffold } from '@/core/model/content';
import type { SkillId } from '@/core/model/ids';

/** What a skill still needs before it reaches the next stage. */
export type NextStep =
  /** `passes` first-try passes in a row at the current level. */
  | { kind: 'promotion'; to: Scaffold; passes: number }
  /** Fluent Write attempts on more days. */
  | { kind: 'days'; done: number; needed: number }
  /** A fluent Write attempt on an exercise not yet done fluently. */
  | { kind: 'variety' }
  /** Mastery is only suspended, by a missed Write attempt. */
  | { kind: 'recovery' };

export type SkillOutcome = 'mastered' | 'up' | 'steady' | 'down';

/** What one session did for one skill. */
export type SkillRecap = {
  skillId: SkillId;
  /** One per exercise, oldest first. */
  results: Performance[];
  /** The stages at the start and end of the session. */
  from: Stage;
  to: Stage;
  outcome: SkillOutcome;
  /** null once mastered. */
  next: NextStep | null;
  /** When it's next due for review, as an ISO timestamp. */
  dueAt: string | null;
};

const OUTCOME_ORDER: readonly SkillOutcome[] = ['mastered', 'up', 'steady', 'down'];

/**
 * Every skill practiced in a session, warm-ups excluded: mastered ones first, then those that
 * moved up, stayed and dropped, each in the order practiced. `changes` must be oldest first, and
 * `state` is the learner's state at the end of the session.
 */
export function recapSkills(
  results: { attempt: Attempt; performance: Performance }[],
  changes: SkillChange[],
  state: LearnerState,
): SkillRecap[] {
  const performances = new Map<SkillId, Performance[]>();
  for (const { attempt, performance } of results) {
    if (attempt.mode === 'warmup') {
      continue;
    }
    for (const id of attempt.skillIds) {
      performances.set(id, [...(performances.get(id) ?? []), performance]);
    }
  }

  const recaps: SkillRecap[] = [];
  for (const [skillId, skillResults] of performances) {
    const skill = state.skills.get(skillId);
    if (!skill) {
      continue;
    }
    const first = changes.find((c) => c.skillId === skillId);
    const to = stageOf(skill.status, skill.scaffold);
    const from = first ? stageOf(first.fromStatus, first.fromScaffold) : to;
    recaps.push({
      skillId,
      results: skillResults,
      from,
      to,
      outcome: outcomeOf(from, to),
      next: nextStep(skill),
      dueAt: skill.card?.dueAt.toISOString() ?? null,
    });
  }
  return OUTCOME_ORDER.flatMap((outcome) => recaps.filter((r) => r.outcome === outcome));
}

function outcomeOf(from: Stage, to: Stage): SkillOutcome {
  if (from === to) {
    return 'steady';
  }
  if (to === 'mastered') {
    return 'mastered';
  }
  return STAGES.indexOf(to) > STAGES.indexOf(from) ? 'up' : 'down';
}

function nextStep(skill: SkillState): NextStep | null {
  if (skill.status !== 'learning') {
    return null;
  }
  const higher = SCAFFOLDS[SCAFFOLDS.indexOf(skill.scaffold) + 1];
  if (higher) {
    return { kind: 'promotion', to: higher, passes: PROMOTE_AFTER_STREAK - skill.streak };
  }
  /* Enough days means enough attempts too, since each day has at least one. */
  const days = fluentDays(skill);
  if (days < MASTERY.distinctDays) {
    return { kind: 'days', done: days, needed: MASTERY.distinctDays };
  }
  return fluentTemplates(skill) < MASTERY.distinctTemplates ?
      { kind: 'variety' }
    : { kind: 'recovery' };
}
