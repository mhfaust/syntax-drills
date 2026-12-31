import type { ReactNode } from 'react';
import styles from '@/app/ui/tag.module.css';

/** A small label next to a name. */
export function Tag({ children }: { children: ReactNode }) {
  return <span className={styles.tag}>{children}</span>;
}
