import { useEffect, useRef } from 'react';
import { Markdown } from '@/app/reference/Markdown';
import { useServices } from '@/app/services';
import styles from '@/app/session/skillDrawer.module.css';
import type { Skill } from '@/core/model/content';

type Props = {
  skill: Skill;
  onClose(): void;
};

/**
 * One skill's overview, over the session. A modal <dialog>, so the page behind it is inert
 * and Esc closes it. It has no links onward: leaving the page would lose the session.
 */
export function SkillDrawer({ skill, onClose }: Props) {
  const { content } = useServices();
  const dialog = useRef<HTMLDialogElement>(null);

  /* No cleanup: closing here would fire `close` when StrictMode reruns the effect. */
  useEffect(() => {
    if (!dialog.current?.open) {
      dialog.current?.showModal();
    }
  }, []);

  return (
    <dialog
      ref={dialog}
      className={styles.drawer}
      aria-labelledby="skill-drawer-title"
      onClose={onClose}
      onMouseDown={(event) => {
        /* Left of the drawer is the backdrop. */
        if (event.clientX < event.currentTarget.getBoundingClientRect().left) {
          event.preventDefault();
          event.currentTarget.close();
        }
      }}
    >
      <header className={styles.header}>
        <div>
          <span className={styles.group}>{skill.group}</span>
          <h2 id="skill-drawer-title">{skill.name}</h2>
        </div>
        <button onClick={() => dialog.current?.close()}>
          Close <kbd>Esc</kbd>
        </button>
      </header>
      <div className={styles.body}>
        {skill.overview ?
          <Markdown
            source={skill.overview}
            languageId={content.languageId}
          />
        : <p>No overview yet.</p>}
      </div>
    </dialog>
  );
}
