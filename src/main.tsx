import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from '@tanstack/react-router';
import { router } from '@/app/router';
import { ServicesProvider } from '@/app/services';
import '@/app/styles/global.css';
import { startTheme } from '@/app/theme';
import { createServices } from '@/composition-root';

startTheme();

const root = createRoot(document.getElementById('root')!);

createServices().then(
  (services) =>
    root.render(
      <StrictMode>
        <ServicesProvider services={services}>
          <RouterProvider
            router={router}
            context={{ services }}
          />
        </ServicesProvider>
      </StrictMode>,
    ),
  (error: unknown) => root.render(<pre className="fatal">Could not start: {String(error)}</pre>),
);
