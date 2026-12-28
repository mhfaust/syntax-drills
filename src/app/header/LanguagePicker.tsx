import { useMatches, useNavigate } from '@tanstack/react-router';
import { useServices } from '@/app/services';
import { Select } from '@/app/ui/Select';

/**
 * Opens the same section of another language. Each language has its own skills, so from one
 * skill's reference it opens the other language's first.
 */
export function LanguagePicker() {
  const { content, languages } = useServices();
  const navigate = useNavigate();
  const section = useMatches({ select: (matches) => sectionOf(matches.at(-1)?.fullPath) });
  return (
    <Select
      variant="compact"
      aria-label="Language"
      value={content.languageId}
      onChange={(lang) => void navigate({ to: section, params: { lang } })}
    >
      {languages.available.map(({ id, name }) => (
        <option
          key={id}
          value={id}
        >
          {name}
        </option>
      ))}
    </Select>
  );
}

function sectionOf(route: string | undefined) {
  switch (route) {
    case '/lang/$lang/skills':
    case '/lang/$lang/progress':
      return route;
    case '/lang/$lang/reference/$skill':
      return '/lang/$lang/reference';
    default:
      return '/lang/$lang';
  }
}
