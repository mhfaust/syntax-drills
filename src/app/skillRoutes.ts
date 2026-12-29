import type { Focus } from '@/core/engine/focus';
import type { ContentPack, Skill } from '@/core/model/content';
import type { LanguageId, SkillId } from '@/core/model/ids';

/*
 * Skill ids carry their language ('python/enumerate'); URLs already have the language, so
 * a skill appears in a path by the rest ('/lang/python/reference/enumerate').
 */
export function skillSlug(id: SkillId): string {
  return id.slice(id.indexOf('/') + 1);
}

export function skillIdFrom(lang: LanguageId, slug: string): SkillId {
  return `${lang}/${slug}`;
}

/** The language guide's place in a reference URL. No skill has this slug. */
export const GUIDE_SLUG = 'guide';

/** Skills grouped in the order their groups first appear. */
export function orderedSkills(skills: readonly Skill[]): Skill[] {
  const groups = [...new Set(skills.map((s) => s.group))];
  return groups.flatMap((g) => skills.filter((s) => s.group === g));
}

/*
 * A practice session's focus in a URL: a skill's slug ('zip'), or 'area-' and the area's name
 * in lower case with hyphens ('area-control-flow'). No skill's slug starts with 'area-'.
 */
export function focusSlug(focus: Focus): string {
  return focus.kind === 'skill' ?
      skillSlug(focus.skillId)
    : `area-${focus.area.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')}`;
}

/** The focus a slug stands for, or undefined if this content has no such skill or area. */
export function focusFrom(content: ContentPack, slug: string | undefined): Focus | undefined {
  const areas = [...new Set(content.skills.map((s) => s.group))];
  const all: Focus[] = [
    ...content.skills.map((s) => ({ kind: 'skill' as const, skillId: s.id })),
    ...areas.map((area) => ({ kind: 'area' as const, area })),
  ];
  return all.find((focus) => focusSlug(focus) === slug);
}

export function focusName(content: ContentPack, focus: Focus): string {
  return focus.kind === 'area' ? focus.area : skillName(content, focus.skillId);
}

export function skillName(content: ContentPack, id: SkillId): string {
  return content.skills.find((s) => s.id === id)?.name ?? id;
}
