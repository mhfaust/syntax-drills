import type { Engine } from '@/core/engine/engine';
import { targetMs, type Performance } from '@/core/engine/fluency';
import type { LearnerState, SkillChange } from '@/core/engine/learnerState';
import { summarizeSession } from '@/core/engine/summary';
import type { Attempt } from '@/core/model/attempt';
import type { SessionId, SkillId } from '@/core/model/ids';

/** Where a skill stands: not started, learning at one of the three levels, or mastered. */
export type Stage = 'new' | 'copy' | 'fill' | 'compose' | 'mastered';
export const STAGES: readonly Stage[] = ['new', 'copy', 'fill', 'compose', 'mastered'];

/** How many skills were at each stage at the end of one day. */
export type DayStages = { day: string; counts: Record<Stage, number> };

export type SessionPoint = {
  sessionId: SessionId;
  day: string;
  startedAt: string;
  placement: boolean;
  /** Warm-ups excluded. */
  exercises: number;
  fluent: number;
  fluentRate: number;
};

/** One compose attempt that passed: its time as a multiple of the target time. */
export type SpeedPoint = { startedAt: string; ratio: number };

export type SkillSpeed = {
  skillId: SkillId;
  points: SpeedPoint[];
  /** Compose attempts on this skill that failed; they have no time to plot. */
  failed: number;
};

export type Progress = {
  /** One entry per calendar day from the first attempt to `today`, gaps filled. */
  days: DayStages[];
  /** Oldest first; sessions with only warm-ups are left out. */
  sessions: SessionPoint[];
  /** Skills with at least one compose attempt, in content order. */
  speeds: SkillSpeed[];
};

type Options = {
  /** Calendar day ('YYYY-MM-DD') of an ISO timestamp, in the learner's time zone. */
  dayOf(iso: string): string;
  /** The day the series runs to, so the chart reaches the present. */
  today: string;
};

/**
 * Replays the attempt log once, oldest first, recording the state at the end of each
 * day, each session's result, and each skill's speed on compose attempts.
 */
export function buildProgress(
  engine: Pick<Engine, 'replay' | 'apply' | 'content'>,
  attempts: Attempt[],
  { dayOf, today }: Options,
): Progress {
  const state = engine.replay([]);
  const days: DayStages[] = [];
  const sessions = new Map<
    SessionId,
    { attempt: Attempt; performance: Performance; cps: number }[]
  >();
  const sessionChanges = new Map<SessionId, SkillChange[]>();
  const speeds = new Map<SkillId, SkillSpeed>();

  let currentDay: string | null = null;
  const closeDaysUntil = (day: string) => {
    if (currentDay === null) {
      return;
    }
    for (let d = currentDay; d < day; d = nextDay(d)) {
      days.push({ day: d, counts: countStages(state) });
    }
  };

  for (const attempt of attempts) {
    const day = dayOf(attempt.startedAt);
    if (currentDay !== null && day > currentDay) {
      closeDaysUntil(day);
    }
    if (currentDay === null || day > currentDay) {
      currentDay = day;
    }

    const cps = state.cps;
    const { performance, changes } = engine.apply(state, attempt);

    const results = sessions.get(attempt.sessionId) ?? [];
    results.push({ attempt, performance, cps });
    sessions.set(attempt.sessionId, results);
    const sessionChangeList = sessionChanges.get(attempt.sessionId) ?? [];
    sessionChangeList.push(...changes);
    sessionChanges.set(attempt.sessionId, sessionChangeList);

    if (attempt.scaffold === 'compose' && attempt.mode !== 'warmup') {
      const ratio = attempt.totalMs / targetMs(attempt.scaffold, attempt.targetChars, cps);
      for (const skillId of attempt.skillIds) {
        const speed = speeds.get(skillId) ?? { skillId, points: [], failed: 0 };
        if (performance === 'fail') {
          speed.failed += 1;
        } else {
          speed.points.push({ startedAt: attempt.startedAt, ratio });
        }
        speeds.set(skillId, speed);
      }
    }
  }
  if (currentDay !== null) {
    closeDaysUntil(nextDay(today > currentDay ? today : currentDay));
  }

  const sessionPoints: SessionPoint[] = [];
  for (const [sessionId, results] of sessions) {
    const placement = results.some((r) => r.attempt.mode === 'placement');
    const summary = summarizeSession(
      sessionId,
      placement ? 'placement' : 'practice',
      results,
      sessionChanges.get(sessionId) ?? [],
    );
    const scored = summary.passed + summary.failed;
    if (scored === 0) {
      continue;
    }
    const first = results[0]!.attempt;
    sessionPoints.push({
      sessionId,
      day: dayOf(first.startedAt),
      startedAt: first.startedAt,
      placement,
      exercises: scored,
      fluent: summary.fluent,
      fluentRate: summary.fluentRate,
    });
  }

  return {
    days,
    sessions: sessionPoints,
    speeds: engine.content.skills
      .map((s) => speeds.get(s.id))
      .filter((s): s is SkillSpeed => s !== undefined),
  };
}

function countStages(state: LearnerState): Record<Stage, number> {
  const counts: Record<Stage, number> = { new: 0, copy: 0, fill: 0, compose: 0, mastered: 0 };
  for (const skill of state.skills.values()) {
    const stage: Stage =
      skill.status === 'new' ? 'new'
      : skill.status === 'mastered' ? 'mastered'
      : skill.scaffold;
    counts[stage] += 1;
  }
  return counts;
}

/** 'YYYY-MM-DD' → the following day. */
export function nextDay(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

/** Calendar day of an ISO timestamp in the runtime's local time zone. */
export function localDay(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
