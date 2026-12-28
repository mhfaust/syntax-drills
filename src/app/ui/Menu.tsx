import { useId, type ReactNode } from 'react';
import { ChevronIcon } from '@/app/ui/ChevronIcon';
import styles from '@/app/ui/menu.module.css';

type Props = {
  /** What the button says. */
  label: ReactNode;
  /** Buttons and links (class="button"). Following one closes the menu. */
  children: ReactNode;
};

/** A button that opens a short list of actions below it. */
export function Menu({ label, children }: Props) {
  const id = useId();
  const anchor = `--menu-${id}`;
  return (
    <>
      <button
        className={styles.trigger}
        style={{ anchorName: anchor }}
        popoverTarget={id}
      >
        {label}
        <ChevronIcon className={styles.chevron} />
      </button>
      <div
        id={id}
        className={styles.list}
        style={{ positionAnchor: anchor }}
        popover="auto"
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest('button, a')) {
            event.currentTarget.hidePopover();
          }
        }}
      >
        {children}
      </div>
    </>
  );
}
