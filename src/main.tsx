/* First, because it has to run before any module creates a schema. */
import '@/zodSetup';
/* Before the router, so it never sees a sync code in the address. */
import '@/app/sync/openedLink';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from '@tanstack/react-router';
import { router } from '@/app/router';
import type { SharedServices } from '@/app/services';
import '@/app/styles/global.css';
import { startTheme } from '@/app/theme';
import { watchVersion } from '@/app/version';
import { createServices } from '@/composition-root';

startTheme();
watchVersion();

const root = createRoot(document.getElementById('root')!);

let services: SharedServices | null = null;
let blocked = false;

function render() {
  if (blocked) {
    root.render(
      <p className="fatal">
        Syntax Drills has been updated. Close its other tabs to continue here.
      </p>,
    );
  } else if (services) {
    root.render(
      <StrictMode>
        <RouterProvider
          router={router}
          context={{ services }}
        />
      </StrictMode>,
    );
  }
}

createServices({
  onBlocked(now) {
    blocked = now;
    render();
  },
}).then(
  (created) => {
    services = created;
    render();
  },
  (error: unknown) => root.render(<pre className="fatal">Could not start: {String(error)}</pre>),
);
