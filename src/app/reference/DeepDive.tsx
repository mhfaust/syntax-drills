import { useState } from 'react';
import { Markdown } from '@/app/reference/Markdown';
import styles from '@/app/reference/reference.module.css';
import { useServices } from '@/app/services';

/** A skill's longer page, closed until asked for so the overview stays a quick look. */
export function DeepDive({ source }: { source: string }) {
  const { content } = useServices();
  const [open, setOpen] = useState(false);
  return (
    <details
      className={styles.deepDive}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>Go deeper</summary>
      {/* Only while open: a code editor can't measure itself when it's hidden. */}
      {open && (
        <div className={styles.long}>
          <Markdown
            source={source}
            languageId={content.languageId}
          />
        </div>
      )}
    </details>
  );
}
