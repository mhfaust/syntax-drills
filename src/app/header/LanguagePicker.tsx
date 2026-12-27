import { useMatches, useNavigate } from '@tanstack/react-router';
import styles from '@/app/header/header.module.css';
import { useServices } from '@/app/services';

/**
 * Opens the same section of another language. Each language has its own skills, so from one
 * skill's reference it opens the other language's first.
 */
export function LanguagePicker() {
  const { content, languages } = useServices();
  const navigate = useNavigate();
  const section = useMatches({ select: (matches) => sectionOf(matches.at(-1)?.fullPath) });
  return (
    <select
      className={styles.language}
      aria-label="Language"
      value={content.languageId}
      onChange={(event) => void navigate({ to: section, params: { lang: event.target.value } })}
    >
      {languages.available.map(({ id, name }) => (
        <option
          key={id}
          value={id}
        >
          {name}
        </option>
      ))}
    </select>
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
