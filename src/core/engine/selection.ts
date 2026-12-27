import type { Performance } from '@/core/engine/fluency';
import { focusSkills, prerequisitesReady, type Focus } from '@/core/engine/focus';
import type { LearnerState, SkillState } from '@/core/engine/learnerState';
import { expectedSuccess, meanRating, TARGET_SUCCESS } from '@/core/engine/rating';
import type { ContentPack, ExerciseTemplate, Scaffold, Skill } from '@/core/model/content';
import type { SkillId, TemplateId } from '@/core/model/ids';
import {
  DEFAULT_SESSION_MINUTES,
  localDay,
  minutesToMs,
  warmupsFor,
} from '@/core/engine/sessionLength';

export type PickReason = 'warmup' | 'retry' | 'introduce' | 'due' | 'ahead' | 'placement';

export type Pick = {
  template: ExerciseTemplate;
  scaffold: Scaffold;
  focusSkillId: SkillId;
  reason: PickReason;
};

/** What has happened so far in the current session. */
export type SessionEntry = {
  templateId: TemplateId;
  skillIds: SkillId[];
  focusSkillId: SkillId;
  scaffold: Scaffold;
  reason: PickReason;
  performance: Performance;
};

export type SelectionContext = {
  now: Date;
  entries: SessionEntry[];
  random: () => number;
  /** The session's length and the time left in it. Defaults to a 10-minute session just begun. */
  session?: { lengthMs: number; remainingMs: number };
  /** Sticks to these skills, apart from warm-ups. Defaults to every skill. */
  focus?: Focus;
};

export const MAX_NEW_SKILLS_PER_SESSION = 1;
/** Counted per local day, so new material arrives at the same pace however practice is split. */
export const MAX_NEW_SKILLS_PER_DAY = 2;
/** A new skill isn't started with less time left than this, so its intro isn't cut short. */
export const MIN_TIME_TO_INTRODUCE_MS = 2 * 60 * 1000;
/** A failed skill comes back after at least this many other exercises. */
const RETRY_GAP = 2;
const MAX_RETRIES_PER_SKILL = 2;
/** A new skill's copy → fill → compose ladder stops after this many exercises in one session. */
const MAX_INTRO_EXERCISES = 6;
/** Skills seen this recently are skipped for 'ahead' practice, to keep things mixed. */
const AHEAD_EXCLUDE_RECENT = 3;
/** After every this many compose passes in a row, a skill gets a harder exercise. */
const STRETCH_EVERY = 2;
/** A harder exercise still needs at least this predicted chance of success. */
const STRETCH_MIN_SUCCESS = 0.3;
/**
 * How much each time a template was seen counts against it, up to a limit. The limit is less
 * than the step from one level to the next, so unseen harder templates aren't picked too early.
 */
const SEEN_PENALTY = 0.05;
const MAX_SEEN_PENALTY = 0.15;

/**
 * Chooses the next practice exercise. In priority order:
 *   warm-up (first exercises of a session, copy level, skills already learned)
 *   retry (a skill failed a couple of exercises ago)
 *   introduce (continue this session's new skill)
 *   due (skills whose review date has passed, most overdue first)
 *   introduce (start a new skill, within the per-session and per-day caps and time left)
 *   ahead (earliest-due skill, practiced early)
 *
 * With a focus, everything but the warm-up sticks to its skills. Started ones are practiced
 * even if their prerequisites aren't solid. If none are started, one is introduced whatever
 * the daily cap and time left, since there is nothing else to practice.
 */
export function pickNext(
  state: LearnerState,
  content: ContentPack,
  ctx: SelectionContext,
): Pick | null {
  const lastSkills = new Set(ctx.entries.at(-1)?.skillIds ?? []);
  const focused = ctx.focus && new Set(focusSkills(content, ctx.focus).map((s) => s.id));
  const inFocus = (s: SkillState) => !focused || focused.has(s.skillId);
  const started = (skills: Skill[]) =>
    skills.map((s) => state.skills.get(s.id)!).filter((s) => s.status !== 'new');
  /* Started skills whose prerequisites aren't solid yet are parked until they are. */
  const reviewable = started(content.skills.filter((s) => prerequisitesReady(state, s)));
  const learned = ctx.focus ? started(focusSkills(content, ctx.focus)) : reviewable;
  const byDue = learned.toSorted((a, b) => dueTime(a) - dueTime(b));

  const usedTemplates = new Set(ctx.entries.map((i) => i.templateId));
  const make = (skill: SkillState, reason: PickReason, scaffold = skill.scaffold) =>
    pickFor(state, content, skill.skillId, scaffold, reason, ctx.random, { avoid: usedTemplates });

  const defaultLengthMs = minutesToMs(DEFAULT_SESSION_MINUTES);
  const session = ctx.session ?? { lengthMs: defaultLengthMs, remainingMs: defaultLengthMs };

  /*
   * Warm up on skills this session won't ask about, so the warm-up doesn't hand over the
   * answer: ones outside the focus, then ones that aren't due.
   */
  const warmups = warmupsFor(session.lengthMs);
  if (ctx.entries.length < warmups && ctx.entries.every((i) => i.reason === 'warmup')) {
    const notDue = reviewable
      .filter((s) => dueTime(s) > ctx.now.getTime())
      .sort((a, b) => (a.lastPracticedAt ?? '').localeCompare(b.lastPracticedAt ?? ''));
    const due = reviewable.toSorted((a, b) => dueTime(a) - dueTime(b));
    const candidates = [...notDue, ...due];
    const outside = focused ? candidates.filter((s) => !inFocus(s)) : [];
    const skill = [...outside, ...candidates].find((s) => !lastSkills.has(s.skillId));
    const pick = skill && make(skill, 'warmup', 'copy');
    if (pick) {
      return pick;
    }
  }

  const practiced = ctx.entries.filter((i) => i.reason !== 'warmup');

  for (const skill of learned) {
    const entries = practiced.filter((i) => i.focusSkillId === skill.skillId);
    const last = entries.at(-1);
    if (!last || last.performance !== 'fail') {
      continue;
    }
    const gap = practiced.length - 1 - practiced.lastIndexOf(last);
    const retries = entries.filter((i) => i.reason === 'retry').length;
    if (gap >= RETRY_GAP && retries < MAX_RETRIES_PER_SKILL) {
      const pick = make(skill, 'retry');
      if (pick) {
        return pick;
      }
    }
  }

  const introduced = [
    ...new Set(practiced.filter((i) => i.reason === 'introduce').map((i) => i.focusSkillId)),
  ];
  for (const skillId of introduced) {
    const entries = practiced.filter((i) => i.focusSkillId === skillId);
    const composedOk = entries.some((i) => i.scaffold === 'compose' && i.performance !== 'fail');
    if (!composedOk && entries.length < MAX_INTRO_EXERCISES) {
      const pick = make(state.skills.get(skillId)!, 'introduce');
      if (pick) {
        return pick;
      }
    }
  }

  for (const skill of byDue) {
    if (dueTime(skill) > ctx.now.getTime() || lastSkills.has(skill.skillId)) {
      continue;
    }
    const pick = make(skill, 'due');
    if (pick) {
      return pick;
    }
  }

  const onlyNew = ctx.focus !== undefined && learned.length === 0;
  if (
    introduced.length < MAX_NEW_SKILLS_PER_SESSION &&
    (onlyNew ||
      (introducedOn(state, localDay(ctx.now)) < MAX_NEW_SKILLS_PER_DAY &&
        session.remainingMs >= MIN_TIME_TO_INTRODUCE_MS))
  ) {
    for (const skill of unlockedNewSkills(state, content).filter(inFocus)) {
      const pick = make(skill, 'introduce');
      if (pick) {
        return pick;
      }
    }
  }

  const recent = new Set(practiced.slice(-AHEAD_EXCLUDE_RECENT).map((i) => i.focusSkillId));
  const ahead =
    byDue.find((s) => !recent.has(s.skillId)) ??
    byDue.find((s) => !lastSkills.has(s.skillId)) ??
    byDue[0];
  return ahead ? make(ahead, 'ahead') : null;
}

/** The new skill a session with no focus would start now; null at the daily cap or if none is unlocked. */
export function nextNewSkill(
  state: LearnerState,
  content: ContentPack,
  now: Date,
): SkillState | null {
  return introducedOn(state, localDay(now)) < MAX_NEW_SKILLS_PER_DAY ?
      (unlockedNewSkills(state, content)[0] ?? null)
    : null;
}

/** How many skills were first practiced on the given local day. */
export function introducedOn(state: LearnerState, day: string): number {
  return [...state.skills.values()].filter(
    (s) => s.introducedAt && localDay(new Date(s.introducedAt)) === day,
  ).length;
}

/**
 * New skills whose prerequisites are all learned to compose level, in content order,
 * with skills flagged by a missed idiom first.
 */
export function unlockedNewSkills(state: LearnerState, content: ContentPack): SkillState[] {
  const unlocked = content.skills
    .filter((skill) => prerequisitesReady(state, skill))
    .map((s) => state.skills.get(s.id)!)
    .filter((s) => s.status === 'new');
  return [
    ...unlocked.filter((s) => s.idiomMissedAt !== null),
    ...unlocked.filter((s) => s.idiomMissedAt === null),
  ];
}

export function pickFor(
  state: LearnerState,
  content: ContentPack,
  skillId: SkillId,
  scaffold: Scaffold,
  reason: PickReason,
  random: () => number,
  options: TemplateOptions = {},
): Pick | null {
  const template = chooseTemplate(state, content, skillId, scaffold, random, options);
  return template ? { template, scaffold, focusSkillId: skillId, reason } : null;
}

type TemplateOptions = {
  singleSkillOnly?: boolean;
  /** Templates already used this session; skipped when there is an alternative. */
  avoid?: Set<TemplateId>;
};

/*
 * Copy and fill use single-skill templates, so the blanks are about the focus skill.
 * Compose may combine skills, but only with skills already learned. Among candidates,
 * compose picks by predicted success (see chooseForCompose); the others pick at random.
 * Recently used templates, and ones already used this session, are skipped when there is an alternative.
 */
function chooseTemplate(
  state: LearnerState,
  content: ContentPack,
  skillId: SkillId,
  scaffold: Scaffold,
  random: () => number,
  options: TemplateOptions,
): ExerciseTemplate | null {
  const skill = state.skills.get(skillId);
  if (!skill) {
    return null;
  }
  const forSkill = content.templates.filter((t) => t.skillIds.includes(skillId));
  const single = forSkill.filter((t) => t.skillIds.length === 1);
  const combinable = forSkill.filter((t) =>
    t.skillIds.every((id) => id === skillId || state.skills.get(id)?.status !== 'new'),
  );
  const pool =
    scaffold === 'compose' && !options.singleSkillOnly ? combinable
    : single.length > 0 ? single
    : combinable;
  if (pool.length === 0) {
    return null;
  }

  const recent = new Set([...skill.recentTemplateIds.slice(0, 2), ...(options.avoid ?? [])]);
  const fresh = pool.filter((t) => !recent.has(t.id));
  const notLast = pool.filter((t) => t.id !== skill.recentTemplateIds[0]);
  const candidates =
    fresh.length > 0 ? fresh
    : notLast.length > 0 ? notLast
    : pool;

  if (scaffold !== 'compose') {
    return candidates[Math.floor(random() * candidates.length)] ?? null;
  }
  return chooseForCompose(state, skill, candidates, random);
}

/*
 * Normally picks the predicted success closest to the target, leaning toward templates seen
 * less. That alone would never reach the harder templates of a skill with several easy ones,
 * so after every STRETCH_EVERY passes in a row it picks one harder than that, least seen first.
 */
function chooseForCompose(
  state: LearnerState,
  skill: SkillState,
  candidates: ExerciseTemplate[],
  random: () => number,
): ExerciseTemplate | null {
  const scored = candidates.map((template) => {
    const rating = meanRating(template.skillIds.map((id) => state.skills.get(id)?.rating ?? 0));
    const difficulty = state.templateDifficulty.get(template.id) ?? template.difficulty;
    const success = expectedSuccess(rating, difficulty);
    const seen = skill.timesSeen.get(template.id) ?? 0;
    const gap = Math.abs(success - TARGET_SUCCESS) + random() * 0.05;
    return { template, success, seen, gap };
  });
  const penalty = (seen: number) => Math.min(seen * SEEN_PENALTY, MAX_SEEN_PENALTY);
  const normal = scored.toSorted((a, b) => a.gap + penalty(a.seen) - (b.gap + penalty(b.seen)))[0];
  if (!normal) {
    return null;
  }

  if (skill.composeStreak > 0 && skill.composeStreak % STRETCH_EVERY === 0) {
    const harder = scored
      .filter(
        (s) =>
          s.template.difficulty > normal.template.difficulty && s.success >= STRETCH_MIN_SUCCESS,
      )
      .sort((a, b) => a.seen - b.seen || a.gap - b.gap)[0];
    if (harder) {
      return harder.template;
    }
  }
  return normal.template;
}

function dueTime(skill: SkillState): number {
  return skill.card?.dueAt.getTime() ?? 0;
}
