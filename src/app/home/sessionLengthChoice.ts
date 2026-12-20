import {
  DEFAULT_SESSION_MINUTES,
  isSessionMinutes,
  type SessionMinutes,
} from '@/core/engine/sessionLength';

/* The practice length last chosen on home, so the next session starts with it. */

const STORAGE_KEY = 'syntax-drills/session-minutes';

export function readSessionMinutes(): SessionMinutes {
  try {
    const stored = Number(localStorage.getItem(STORAGE_KEY));
    if (isSessionMinutes(stored)) {
      return stored;
    }
  } catch {
    /* Storage can be blocked; use the default. */
  }
  return DEFAULT_SESSION_MINUTES;
}

export function saveSessionMinutes(minutes: SessionMinutes) {
  try {
    localStorage.setItem(STORAGE_KEY, String(minutes));
  } catch {
    /* Not saved; the choice still applies until the page reloads. */
  }
}
