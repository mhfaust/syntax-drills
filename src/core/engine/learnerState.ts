import {
  classifyPerformance,
  DEFAULT_CPS,
  updateTypingSpeed,
  type Performance,
} from '@/core/engine/fluency';
import { INITIAL_SKILL_RATING, PLACED_SKILL_RATING, ratingDeltas } from '@/core/engine/rating';
import {
  makeDueNow,
  type ReviewCard,
  type ReviewGrade,
  type ReviewScheduler,
} from '@/core/engine/reviewScheduler';
import type { SkillGraph } from '@/core/engine/skillGraph';
import type { Attempt } from '@/core/model/attempt';
import { SCAFFOLDS, type ContentPack, type Scaffold } from '@/core/model/content';
import type { SkillId, TemplateId } from '@/core/model/ids';

export type SkillStatus = 'new' | 'learning' | 'mastered';

/** Where a skill stands: not started, learning at one of the three levels, or mastered. */
export type Stage = 'new' | 'copy' | 'fill' | 'compose' | 'mastered';
/** Lowest first. */
export const STAGES: readonly Stage[] = ['new', 'copy', 'fill', 'compose', 'mastered'];

export function stageOf(status: SkillStatus, scaffold: Scaffold): Stage {
  return status === 'learning' ? scaffold : status;
}

export type SkillState = {
  skillId: SkillId;
  status: SkillStatus;
  rating: number;
  scaffold: Scaffold;
  /** Consecutive first-try passes at the current scaffold; two in a row move it up. */
  streak: number;
  /** null until the skill is first practiced (or placed). */
  card: ReviewCard | null;
  fluentCompose: { templateId: TemplateId; day: string }[];
  lastComposeFailed: boolean;
  /** A miss at compose was forgiven, and nothing was passed there since. The next one isn't. */
  missForgiven: boolean;
  /** Compose attempts passed since the last miss. Every so often one earns a harder exercise. */
  composeStreak: number;
  /** How often each template was practiced, at any scaffold; missing means never. */
  timesSeen: Map<TemplateId, number>;
  /** Most recent first. */
  recentTemplateIds: TemplateId[];
  attempts: number;
  lastPracticedAt: string | null;
  /** When the skill was first practiced; placement doesn't count. For the daily new-skill cap. */
  introducedAt: string | null;
  /** Set when a placement pass showed this skill is already known. */
  placedKnown: boolean;
  /** Set when an idiom for this skill was missed; such skills are introduced first. */
  idiomMissedAt: string | null;
};

export type LearnerState = {
  skills: Map<SkillId, SkillState>;
  templateDifficulty: Map<TemplateId, number>;
  /** Estimated typing speed, characters per second. */
  cps: number;
  attemptCount: number;
  /** True once any placement exercise has been answered, passed or not. */
  placementTaken: boolean;
};

export type SkillChange = {
  skillId: SkillId;
  fromStatus: SkillStatus;
  toStatus: SkillStatus;
  fromScaffold: Scaffold;
  toScaffold: Scaffold;
};

export const MASTERY = { fluentAttempts: 3, distinctTemplates: 2, distinctDays: 3 } as const;
export const PROMOTE_AFTER_STREAK = 2;
const RECENT_TEMPLATES_KEPT = 5;

export function initialLearnerState(content: ContentPack): LearnerState {
  return {
    skills: new Map(content.skills.map((s) => [s.id, newSkillState(s.id)])),
    templateDifficulty: new Map(content.templates.map((t) => [t.id, t.difficulty])),
    cps: DEFAULT_CPS,
    attemptCount: 0,
    placementTaken: false,
  };
}

function newSkillState(skillId: SkillId): SkillState {
  return {
    skillId,
    status: 'new',
    rating: INITIAL_SKILL_RATING,
    scaffold: 'copy',
    streak: 0,
    card: null,
    fluentCompose: [],
    lastComposeFailed: false,
    missForgiven: false,
    composeStreak: 0,
    timesSeen: new Map(),
    recentTemplateIds: [],
    attempts: 0,
    lastPracticedAt: null,
    introducedAt: null,
    placedKnown: false,
    idiomMissedAt: null,
  };
}

type ApplyDeps = { content: ContentPack; graph: SkillGraph; scheduler: ReviewScheduler };

/**
 * Folds one attempt into the learner state, in place. Returns how the attempt was judged
 * and which skills changed status or scaffold, for events and summaries.
 */
export function applyAttempt(
  state: LearnerState,
  attempt: Attempt,
  deps: ApplyDeps,
): { performance: Performance; changes: SkillChange[] } {
  const performance = classifyPerformance(attempt, state.cps);
  state.cps = updateTypingSpeed(state.cps, attempt);
  state.attemptCount += 1;
  state.placementTaken ||= attempt.mode === 'placement';

  const touched = new Map<SkillId, { status: SkillStatus; scaffold: Scaffold }>();
  const touch = (skill: SkillState) => {
    if (!touched.has(skill.skillId)) {
      touched.set(skill.skillId, { status: skill.status, scaffold: skill.scaffold });
    }
    return skill;
  };

  /*
   * Warm-ups only calibrate typing speed. A missed placement exercise only means "not known
   * yet": the skill stays new, to be introduced from the start when its turn comes.
   */
  const missedPlacement = attempt.mode === 'placement' && performance === 'fail';
  if (attempt.mode !== 'warmup' && !missedPlacement) {
    const at = new Date(attempt.startedAt);
    const skills = attempt.skillIds
      .map((id) => state.skills.get(id))
      .filter((s): s is SkillState => s !== undefined)
      .map(touch);

    if (attempt.scaffold === 'compose') {
      const difficulty = state.templateDifficulty.get(attempt.templateId) ?? INITIAL_SKILL_RATING;
      const delta = ratingDeltas(
        skills.map((s) => s.rating),
        difficulty,
        performance,
      );
      for (const skill of skills) {
        skill.rating += delta.skill;
      }
      state.templateDifficulty.set(attempt.templateId, difficulty + delta.template);
    }

    for (const skill of skills) {
      updateScaffold(skill, attempt, performance, isHarder(deps.content, skill.skillId, attempt));
      skill.card = deps.scheduler.review(
        skill.card ?? deps.scheduler.newCard(skill.skillId, at),
        reviewGrade(performance, attempt.scaffold),
        at,
      );
      if (attempt.scaffold === 'compose') {
        skill.lastComposeFailed = performance === 'fail';
        skill.composeStreak = performance === 'fail' ? 0 : skill.composeStreak + 1;
        if (performance === 'fluent') {
          skill.fluentCompose.push({
            templateId: attempt.templateId,
            day: attempt.startedAt.slice(0, 10),
          });
        }
      }
      skill.timesSeen.set(attempt.templateId, (skill.timesSeen.get(attempt.templateId) ?? 0) + 1);
      skill.recentTemplateIds = [attempt.templateId, ...skill.recentTemplateIds].slice(
        0,
        RECENT_TEMPLATES_KEPT,
      );
      if (skill.attempts === 0 && !skill.placedKnown && attempt.mode === 'practice') {
        skill.introducedAt = attempt.startedAt;
      }
      skill.attempts += 1;
      skill.lastPracticedAt = attempt.startedAt;
    }

    if (attempt.mode === 'placement' && performance !== 'fail') {
      for (const id of attempt.skillIds) {
        for (const ancestorId of deps.graph.ancestors(id)) {
          const ancestor = state.skills.get(ancestorId);
          if (ancestor && ancestor.attempts === 0 && !ancestor.placedKnown) {
            markPlacedKnown(touch(ancestor), at, deps.scheduler);
          }
        }
      }
    }

    for (const flag of attempt.idiomFlags) {
      const idiom = deps.content.idioms.find((i) => i.flag === flag);
      const skill = idiom && state.skills.get(idiom.skillId);
      if (!skill || attempt.skillIds.includes(skill.skillId)) {
        continue;
      }
      touch(skill);
      if (skill.card) {
        skill.card = makeDueNow(skill.card, at);
      } else {
        skill.idiomMissedAt = attempt.startedAt;
      }
    }
  }

  const changes: SkillChange[] = [];
  for (const [skillId, before] of touched) {
    const skill = state.skills.get(skillId)!;
    skill.status = deriveStatus(skill);
    if (skill.status !== before.status || skill.scaffold !== before.scaffold) {
      changes.push({
        skillId,
        fromStatus: before.status,
        toStatus: skill.status,
        fromScaffold: before.scaffold,
        toScaffold: skill.scaffold,
      });
    }
  }
  return { performance, changes };
}

/** Whether an attempt's template is harder than the skill's easiest one. */
function isHarder(content: ContentPack, skillId: SkillId, attempt: Attempt): boolean {
  const forSkill = content.templates.filter((t) => t.skillIds.includes(skillId));
  const template = forSkill.find((t) => t.id === attempt.templateId);
  return !!template && forSkill.some((t) => t.difficulty < template.difficulty);
}

/*
 * A fail drops the skill to one level below the attempt's scaffold (never raising it).
 * There are two exceptions. A failed combination changes nothing here, since it doesn't show
 * which skill is weak, or whether only combining them is. And one fail on a harder template at
 * compose is forgiven, until the next pass there or the next drop.
 * A pass above the current level jumps straight there (placement).
 * Two first-try passes in a row at the current level move it up one.
 */
function updateScaffold(
  skill: SkillState,
  attempt: Attempt,
  performance: Performance,
  harder: boolean,
): void {
  const current = SCAFFOLDS.indexOf(skill.scaffold);
  const attempted = SCAFFOLDS.indexOf(attempt.scaffold);
  if (performance === 'fail') {
    if (attempt.skillIds.length > 1) {
      return;
    }
    if (
      harder &&
      attempt.scaffold === 'compose' &&
      skill.scaffold === 'compose' &&
      !skill.missForgiven
    ) {
      skill.missForgiven = true;
      return;
    }
    skill.missForgiven = false;
    skill.scaffold = SCAFFOLDS[Math.min(current, Math.max(0, attempted - 1))]!;
    skill.streak = 0;
    return;
  }
  if (attempt.scaffold === 'compose') {
    skill.missForgiven = false;
  }
  if (attempted > current) {
    skill.scaffold = attempt.scaffold;
    skill.streak = 0;
    return;
  }
  if (attempted < current) {
    return;
  }
  skill.streak = attempt.submissions === 1 ? skill.streak + 1 : 0;
  if (skill.streak >= PROMOTE_AFTER_STREAK && current < SCAFFOLDS.length - 1) {
    skill.scaffold = SCAFFOLDS[current + 1]!;
    skill.streak = 0;
  }
}

/** Below compose, a success never earns more than 'hard': it proves recognition, not recall. */
function reviewGrade(performance: Performance, scaffold: Scaffold): ReviewGrade {
  if (performance === 'fail') {
    return 'again';
  }
  if (scaffold !== 'compose' || performance === 'slow') {
    return 'hard';
  }
  return performance === 'fluent' ? 'easy' : 'good';
}

function markPlacedKnown(skill: SkillState, at: Date, scheduler: ReviewScheduler): void {
  skill.placedKnown = true;
  skill.scaffold = 'compose';
  skill.rating = Math.max(skill.rating, PLACED_SKILL_RATING);
  skill.card = scheduler.review(scheduler.newCard(skill.skillId, at), 'good', at);
}

export function deriveStatus(skill: SkillState): SkillStatus {
  if (skill.attempts === 0 && !skill.placedKnown) {
    return 'new';
  }
  return isMastered(skill) ? 'mastered' : 'learning';
}

/** On how many different days the skill had a fluent Write attempt. */
export function fluentDays(skill: SkillState): number {
  return new Set(skill.fluentCompose.map((f) => f.day)).size;
}

/** On how many different exercises. */
export function fluentTemplates(skill: SkillState): number {
  return new Set(skill.fluentCompose.map((f) => f.templateId)).size;
}

function isMastered(skill: SkillState): boolean {
  return (
    !skill.lastComposeFailed &&
    skill.fluentCompose.length >= MASTERY.fluentAttempts &&
    fluentTemplates(skill) >= MASTERY.distinctTemplates &&
    fluentDays(skill) >= MASTERY.distinctDays
  );
}
