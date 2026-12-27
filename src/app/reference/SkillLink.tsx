import { Link } from '@tanstack/react-router';
import { useServices } from '@/app/services';
import { skillSlug } from '@/app/skillRoutes';
import type { SkillId } from '@/core/model/ids';

/** A skill's name, linking to its overview. Unstyled beyond an underline on hover. */
export function SkillLink({ skillId, className }: { skillId: SkillId; className?: string }) {
  const { content } = useServices();
  const name = content.skills.find((s) => s.id === skillId)?.name ?? skillId;
  return (
    <Link
      to="/lang/$lang/reference/$skill"
      params={{ lang: content.languageId, skill: skillSlug(skillId) }}
      className={className ? `skill-link ${className}` : 'skill-link'}
    >
      {name}
    </Link>
  );
}
