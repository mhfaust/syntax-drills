import { useNavigate } from '@tanstack/react-router';
import styles from '@/app/header/header.module.css';
import { useServices } from '@/app/services';

/** Opens another language's home page. Each language has its own skills and progress. */
export function LanguagePicker() {
  const { content, languages } = useServices();
  const navigate = useNavigate();
  return (
    <select
      className={styles.language}
      aria-label="Language"
      value={content.languageId}
      onChange={(event) => void navigate({ to: '/$lang', params: { lang: event.target.value } })}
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
