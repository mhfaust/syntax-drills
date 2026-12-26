import type { LearnerState } from '@/core/engine/learnerState';
import type { ContentPack, Skill } from '@/core/model/content';
import type { SkillId } from '@/core/model/ids';

/** What a practice session sticks to: one skill, or every skill in an area (a skill group). */
export type Focus = { kind: 'skill'; skillId: SkillId } | { kind: 'area'; area: string };

export function focusSkills(content: ContentPack, focus: Focus): Skill[] {
  return content.skills.filter((s) =>
    focus.kind === 'skill' ? s.id === focus.skillId : s.group === focus.area,
  );
}

/** The skill's direct prerequisites that haven't been learned to compose level. */
export function missingPrerequisites(state: LearnerState, skill: Skill): SkillId[] {
  return skill.prerequisites.filter((id) => {
    const prerequisite = state.skills.get(id);
    return !prerequisite || prerequisite.status === 'new' || prerequisite.scaffold !== 'compose';
  });
}

/**
 * True when every prerequisite has been learned to compose level. New skills unlock then,
 * and started skills are only reviewed then.
 */
export function prerequisitesReady(state: LearnerState, skill: Skill): boolean {
  return missingPrerequisites(state, skill).length === 0;
}

/** Whether a skill can be practiced on request: it's been started, or it's unlocked. */
export function canFocusOn(state: LearnerState, skill: Skill): boolean {
  return state.skills.get(skill.id)?.status !== 'new' || prerequisitesReady(state, skill);
}
