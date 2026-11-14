import type { Skill } from '@/core/model/content';
import type { LanguageId, SkillId } from '@/core/model/ids';

/*
 * Skill ids carry their language ('python/enumerate'); URLs already have the language as
 * their first segment, so a skill appears in a path by the rest ('/python/reference/enumerate').
 */
export function skillSlug(id: SkillId): string {
  return id.slice(id.indexOf('/') + 1);
}

export function skillIdFrom(lang: LanguageId, slug: string): SkillId {
  return `${lang}/${slug}`;
}

/** Skills grouped in the order their groups first appear. */
export function orderedSkills(skills: readonly Skill[]): Skill[] {
  const groups = [...new Set(skills.map((s) => s.group))];
  return groups.flatMap((g) => skills.filter((s) => s.group === g));
}
