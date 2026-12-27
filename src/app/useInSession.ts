import { useMatches } from '@tanstack/react-router';

/** Whether a practice or placement session is on screen, which nothing should disturb. */
export function useInSession(): boolean {
  return useMatches({
    select: (matches) =>
      matches.some(
        ({ fullPath }) =>
          fullPath === '/lang/$lang/practice' || fullPath === '/lang/$lang/placement',
      ),
  });
}
