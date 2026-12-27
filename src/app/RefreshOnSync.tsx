import { useEffect } from 'react';
import { useRouteContext, useRouter } from '@tanstack/react-router';

/** Updates the home page's counts when attempts arrive. A language's screens do it themselves. */
export function RefreshOnSync() {
  const { sync } = useRouteContext({ from: '__root__' }).services;
  const router = useRouter();
  useEffect(
    () =>
      sync.onReceived(() => {
        if (router.state.location.pathname === '/') {
          void router.invalidate();
        }
      }),
    [router, sync],
  );
  return null;
}
