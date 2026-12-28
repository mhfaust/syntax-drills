import type { ReactNode } from 'react';
import { ChevronIcon } from '@/app/ui/ChevronIcon';
import styles from '@/app/ui/select.module.css';

type Props = {
  value: string;
  onChange(value: string): void;
  /** `field` fills its container, for forms. `compact` is as wide as the chosen option. */
  variant?: 'field' | 'compact';
  /** Needed unless the select is inside a <label>. */
  'aria-label'?: string;
  /** Placed on the wrapper, for layout. */
  className?: string;
  /** <option>s and <optgroup>s. */
  children: ReactNode;
};

/**
 * A native select, so the keyboard, screen readers and phones work as usual. Browsers with
 * customizable selects also get a styled list; the others open their own.
 */
export function Select({
  value,
  onChange,
  variant = 'field',
  className,
  children,
  ...aria
}: Props) {
  return (
    <span className={[styles.wrapper, styles[variant], className].filter(Boolean).join(' ')}>
      <select
        {...aria}
        className={styles.select}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </select>
      <ChevronIcon className={styles.chevron} />
    </span>
  );
}
