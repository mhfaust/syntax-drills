import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  Link,
  notFound,
  Outlet,
  redirect,
  useLocation,
  useNavigate,
  useParams,
  useSearch,
} from '@tanstack/react-router';
import { z } from 'zod';
import { HomeScreen } from '@/app/home/HomeScreen';
import { HowItWorksScreen } from '@/app/how-it-works/HowItWorksScreen';
import { ProgressScreen } from '@/app/progress/ProgressScreen';
import { ReferenceScreen } from '@/app/reference/ReferenceScreen';
import type { AppServices } from '@/app/services';
import { SessionScreen } from '@/app/session/SessionScreen';
import type { SessionMode } from '@/app/session/useDrillSession';
import { orderedSkills, skillIdFrom, skillSlug } from '@/app/skillRoutes';
import { SkillsScreen } from '@/app/skills/SkillsScreen';
import { SummaryScreen } from '@/app/summary/SummaryScreen';
import { LearnerProvider, useLearnerHandle } from '@/app/useLearner';
import {
  DEFAULT_SESSION_MINUTES,
  isSessionMinutes,
  minutesToMs,
  type SessionMinutes,
} from '@/core/engine/sessionLength';
import type { SessionSummary } from '@/core/engine/summary';

/*
 * Every screen has a URL, with the language as the first segment:
 *
 *   /                          → redirects to /<language>
 *   /python                    home
 *   /python/skills?filter=due  skills table, optionally filtered by status
 *   /python/progress           progress charts
 *   /python/reference          → redirects to the first skill's overview
 *   /python/reference/zip      one skill's overview
 *   /python/how-it-works       how the app teaches, scores and schedules
 *   /python/practice?minutes=5 a practice session (5, 10 or 20 minutes; 10 by default)
 *   /python/placement          a placement session
 *   /python/summary            the summary of the session just finished
 *
 * A session lives only in memory, so its summary travels in history state; opening
 * /python/summary cold (no state) goes home.
 */

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
  interface HistoryState {
    summary?: SessionSummary;
  }
}

type RouterContext = { services: AppServices };

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: () => (
    <LearnerProvider>
      <Outlet />
    </LearnerProvider>
  ),
  notFoundComponent: NotFound,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  beforeLoad: ({ context }) => {
    throw redirect({
      to: '/$lang',
      params: { lang: context.services.content.languageId },
      replace: true,
    });
  },
});

/** One subtree per language; only the loaded content pack's language exists so far. */
const languageRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '$lang',
  beforeLoad: ({ context, params }) => {
    if (params.lang !== context.services.content.languageId) {
      throw notFound();
    }
  },
});

const homeRoute = createRoute({
  getParentRoute: () => languageRoute,
  path: '/',
  component: function HomeRoute() {
    const navigate = useNavigate();
    const { lang } = useParams({ from: '/$lang' });
    return (
      <HomeScreen
        learner={useLearnerHandle()}
        onStart={(mode, minutes) =>
          void (mode === 'placement' ?
            navigate({ to: '/$lang/placement', params: { lang } })
          : navigate({ to: '/$lang/practice', params: { lang }, search: { minutes } }))
        }
      />
    );
  },
});

const skillsRoute = createRoute({
  getParentRoute: () => languageRoute,
  path: 'skills',
  /* No filter means all; an unknown one is dropped rather than failing the page. */
  validateSearch: z.object({
    filter: z.enum(['learning', 'mastered', 'new']).optional().catch(undefined),
  }),
  component: function SkillsRoute() {
    const { filter } = useSearch({ from: skillsRoute.id });
    const navigate = useNavigate({ from: skillsRoute.fullPath });
    return (
      <SkillsScreen
        learner={useLearnerHandle()}
        filter={filter ?? 'all'}
        onFilter={(next) =>
          void navigate({ search: { filter: next === 'all' ? undefined : next }, replace: true })
        }
      />
    );
  },
});

const progressRoute = createRoute({
  getParentRoute: () => languageRoute,
  path: 'progress',
  component: () => <ProgressScreen learner={useLearnerHandle()} />,
});

const referenceIndexRoute = createRoute({
  getParentRoute: () => languageRoute,
  path: 'reference',
  beforeLoad: ({ context, params }) => {
    const first = orderedSkills(context.services.content.skills)[0]!;
    throw redirect({
      to: '/$lang/reference/$skill',
      params: { lang: params.lang, skill: skillSlug(first.id) },
      replace: true,
    });
  },
});

const referenceRoute = createRoute({
  getParentRoute: () => languageRoute,
  path: 'reference/$skill',
  beforeLoad: ({ context, params }) => {
    const id = skillIdFrom(params.lang, params.skill);
    if (!context.services.content.skills.some((s) => s.id === id)) {
      throw notFound();
    }
  },
  component: function ReferenceRoute() {
    const { lang, skill } = useParams({ from: referenceRoute.id });
    return (
      <ReferenceScreen
        learner={useLearnerHandle()}
        skillId={skillIdFrom(lang, skill)}
      />
    );
  },
});

const howItWorksRoute = createRoute({
  getParentRoute: () => languageRoute,
  path: 'how-it-works',
  component: HowItWorksScreen,
});

/* An unknown length falls back to the default rather than failing the page. */
const sessionSearch = z.object({
  minutes: z.custom<SessionMinutes>(isSessionMinutes).optional().catch(undefined),
});

function sessionRoute(path: 'practice' | 'placement', mode: SessionMode) {
  return createRoute({
    getParentRoute: () => languageRoute,
    path,
    validateSearch: sessionSearch,
    component: function SessionRoute() {
      const navigate = useNavigate();
      const { lang } = useParams({ from: '/$lang' });
      const { minutes } = useSearch({ strict: false });
      return (
        <SessionScreen
          mode={mode}
          lengthMs={minutesToMs(minutes ?? DEFAULT_SESSION_MINUTES)}
          learner={useLearnerHandle()}
          /* Replace, so Back from the summary skips the finished session. */
          onFinish={(summary) =>
            void navigate({
              to: '/$lang/summary',
              params: { lang },
              state: { summary },
              replace: true,
            })
          }
        />
      );
    },
  });
}

const practiceRoute = sessionRoute('practice', 'practice');
const placementRoute = sessionRoute('placement', 'placement');

const summaryRoute = createRoute({
  getParentRoute: () => languageRoute,
  path: 'summary',
  beforeLoad: ({ location, params }) => {
    if (!location.state.summary) {
      throw redirect({ to: '/$lang', params, replace: true });
    }
  },
  component: function SummaryRoute() {
    const navigate = useNavigate();
    const { lang } = useParams({ from: '/$lang' });
    const summary = useLocation({ select: (l) => l.state.summary });
    if (!summary) {
      return null;
    }
    return (
      <SummaryScreen
        summary={summary}
        onDone={() => void navigate({ to: '/$lang', params: { lang } })}
      />
    );
  },
});

function NotFound() {
  return (
    <main className="not-found">
      <h1>Page not found</h1>
      <Link
        to="/"
        className="button"
      >
        Go home
      </Link>
    </main>
  );
}

const routeTree = rootRoute.addChildren([
  indexRoute,
  languageRoute.addChildren([
    homeRoute,
    skillsRoute,
    progressRoute,
    referenceIndexRoute,
    referenceRoute,
    howItWorksRoute,
    practiceRoute,
    placementRoute,
    summaryRoute,
  ]),
]);

/* The real context (the app's services) is passed to <RouterProvider> in main.tsx. */
export const router = createRouter({
  routeTree,
  context: { services: undefined! },
  scrollRestoration: true,
});
