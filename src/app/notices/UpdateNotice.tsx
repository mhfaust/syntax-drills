import { useMatches } from '@tanstack/react-router';
import styles from '@/app/notices/notices.module.css';
import { useOutdated } from '@/app/version';

/** Asks for a reload once the site has been updated, on every screen but a session's. */
export function UpdateNotice() {
  const outdated = useOutdated();
  /* Reloading ends a session, so there it's only suggested when something fails. */
  const inSession = useMatches({
    select: (matches) =>
      matches.some(
        ({ fullPath }) =>
          fullPath === '/lang/$lang/practice' || fullPath === '/lang/$lang/placement',
      ),
  });
  if (!outdated || inSession) {
    return null;
  }
  return (
    <div
      className={styles.update}
      role="status"
    >
      <span>Syntax Drills has been updated since you opened this page.</span>
      <button onClick={() => location.reload()}>Reload</button>
    </div>
  );
}
