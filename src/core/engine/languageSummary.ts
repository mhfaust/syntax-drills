import type { ReviewCard } from '@/core/engine/reviewScheduler';
import { prerequisitesReady } from '@/core/engine/selection';
import type { LearnerState, SkillState } from '@/core/engine/learnerState';
import type { ContentPack, Skill } from '@/core/model/content';

export type ScheduledSkill = { def: Skill; skill: SkillState & { card: ReviewCard } };

/** Where a learner stands in one language. */
export type LanguageSummary = {
  total: number;
  notStarted: number;
  learning: number;
  mastered: number;
  due: number;
};

/** Started skills that can be reviewed (their prerequisites are ready), soonest review first. */
export function scheduledSkills(state: LearnerState, content: ContentPack): ScheduledSkill[] {
  return content.skills
    .filter((def) => prerequisitesReady(state, def))
    .flatMap((def) => {
      const skill = state.skills.get(def.id)!;
      return skill.card ? [{ def, skill: { ...skill, card: skill.card } }] : [];
    })
    .sort((a, b) => a.skill.card.dueAt.getTime() - b.skill.card.dueAt.getTime());
}

export function summarizeLanguage(
  state: LearnerState,
  content: ContentPack,
  now: Date,
): LanguageSummary {
  const skills = [...state.skills.values()];
  const count = (status: string) => skills.filter((s) => s.status === status).length;
  return {
    total: content.skills.length,
    notStarted: count('new'),
    learning: count('learning'),
    mastered: count('mastered'),
    due: scheduledSkills(state, content).filter(({ skill }) => skill.card.dueAt <= now).length,
  };
}
