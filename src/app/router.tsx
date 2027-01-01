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
import { HOW_IT_WORKS, PRIVACY } from '@/app/doc-page/docPages';
import { DocScreen } from '@/app/doc-page/DocScreen';
import { FeedbackScreen } from '@/app/feedback/FeedbackScreen';
import { HomeScreen } from '@/app/home/HomeScreen';
import { LoadError } from '@/app/notices/LoadError';
import { UpdateNotice } from '@/app/notices/UpdateNotice';
import { ProgressScreen } from '@/app/progress/ProgressScreen';
import { ReferenceScreen } from '@/app/reference/ReferenceScreen';
import { loadLanguageCards } from '@/app/landing/landingData';
import { LandingScreen } from '@/app/landing/LandingScreen';
import { currentPath } from '@/app/oldUrls';
import { RefreshOnSync } from '@/app/RefreshOnSync';
import { ServicesProvider, useServices, type SharedServices } from '@/app/services';
import { SessionScreen } from '@/app/session/SessionScreen';
import { TryScreen } from '@/app/session/TryScreen';
import { SyncFirst } from '@/app/session/SyncFirst';
import { focusFrom, GUIDE_SLUG, orderedSkills, skillIdFrom, skillSlug } from '@/app/skillRoutes';
import { SkillsScreen } from '@/app/skills/SkillsScreen';
import { SummaryScreen } from '@/app/summary/SummaryScreen';
import { SyncScreen } from '@/app/sync/SyncScreen';
import { LearnerProvider, useLearnerHandle } from '@/app/useLearner';
import {
  DEFAULT_SESSION_MINUTES,
  isSessionMinutes,
  minutesToMs,
  type SessionMinutes,
} from '@/core/engine/sessionLength';
import type { SessionMode, SessionSummary } from '@/core/engine/summary';

/*
 * Every screen has a URL. A language's are all under /lang/<language>, which leaves the top level
 * for pages about the whole app:
 *
 *   /                               the home page: what the app is for, and every language
 *   /how-it-works                   how the app teaches, scores and schedules
 *   /privacy                        what the app stores, who can see it, and how it's protected
 *   /sync                           share one history between browsers
 *   /feedback                       write to the people who make the app
 *   /lang                           → redirects to the home page's languages
 *   /lang/python                    Python's Practice screen, where sessions start
 *   /lang/python/skills?filter=due  skills table, optionally filtered by status
 *   /lang/python/progress           progress charts
 *   /lang/python/reference          → redirects to the first skill's overview
 *   /lang/python/reference/zip      one skill's overview
 *   /lang/bash/reference/guide      the page about the whole language, if it has one
 *   /lang/python/practice?minutes=5 a practice session (2, 5, 10 or 20 minutes; 10 by default)
 *                                   &focus=zip sticks to a skill, &focus=area-loops to an area
 *   /lang/python/placement          a placement session
 *   /lang/python/summary            the summary of the session just finished
 *   /lang/python/exercise?template=zip-pairs&seed=5&level=fill  one exact exercise; not recorded
 *
 * A session lives only in memory, so its summary travels in history state; opening
 * /lang/python/summary cold (no state) goes to /lang/python.
 *
 * Languages used to be at the top level, so /python and everything below it redirects.
 */

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
  interface HistoryState {
    summary?: SessionSummary;
  }
}

type RouterContext = { services: SharedServices };

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: () => (
    <>
      <UpdateNotice />
      <RefreshOnSync />
      <Outlet />
    </>
  ),
  notFoundComponent: NotFound,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  /* Not a loader, whose cached result would briefly show old counts after a session. */
  beforeLoad: async ({ context }) => ({ cards: await loadLanguageCards(context.services) }),
  component: function IndexRoute() {
    const { cards, services } = indexRoute.useRouteContext();
    return (
      <LandingScreen
        cards={cards}
        now={services.clock.now()}
      />
    );
  },
  errorComponent: LoadError,
});

const howItWorksRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/how-it-works',
  component: () => <DocScreen page={HOW_IT_WORKS} />,
});

const privacyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/privacy',
  component: () => <DocScreen page={PRIVACY} />,
});

const languagesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/lang',
  beforeLoad: () => {
    throw redirect({ to: '/', hash: 'languages', replace: true });
  },
});

/** Sends the URLs from before /lang to where those pages are now. */
const oldUrlRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '$',
  beforeLoad: ({ context, location }) => {
    const to = currentPath(location.pathname, context.services.languages.ids);
    if (!to) {
      throw notFound();
    }
    throw redirect({ to, search: location.search, hash: location.hash, replace: true });
  },
});

const syncRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/sync',
  /* So the page doesn't first say that sync is off. */
  beforeLoad: ({ context }) => context.services.sync.ready(),
  component: SyncScreen,
});

const feedbackRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/feedback',
  component: FeedbackScreen,
});

/**
 * One subtree per language. Opening it loads the language (once; later visits reuse it) and
 * gives every screen below that language's services and learner state.
 */
const languageRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'lang/$lang',
  beforeLoad: async ({ context, params }) => {
    const { languages } = context.services;
    if (!languages.ids.includes(params.lang)) {
      throw notFound();
    }
    return { language: await languages.load(params.lang) };
  },
  component: function LanguageRoute() {
    const { services, language } = languageRoute.useRouteContext();
    const { languageId } = language.content;
    return (
      <ServicesProvider
        shared={services}
        language={language}
      >
        <LearnerProvider key={languageId}>
          <Outlet />
        </LearnerProvider>
      </ServicesProvider>
    );
  },
  errorComponent: LoadError,
});

const homeRoute = createRoute({
  getParentRoute: () => languageRoute,
  path: '/',
  component: function HomeRoute() {
    const navigate = useNavigate();
    const { lang } = useParams({ from: '/lang/$lang' });
    return (
      <HomeScreen
        learner={useLearnerHandle()}
        onStartPlacement={() => void navigate({ to: '/lang/$lang/placement', params: { lang } })}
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
    const first = orderedSkills(context.language.content.skills)[0]!;
    throw redirect({
      to: '/lang/$lang/reference/$skill',
      params: { lang: params.lang, skill: skillSlug(first.id) },
      replace: true,
    });
  },
});

const referenceRoute = createRoute({
  getParentRoute: () => languageRoute,
  path: 'reference/$skill',
  beforeLoad: ({ context, params }) => {
    const { guide, skills } = context.language.content;
    const id = skillIdFrom(params.lang, params.skill);
    const exists =
      params.skill === GUIDE_SLUG ? guide !== undefined : skills.some((s) => s.id === id);
    if (!exists) {
      throw notFound();
    }
  },
  component: function ReferenceRoute() {
    const { skill } = useParams({ from: referenceRoute.id });
    return (
      <ReferenceScreen
        learner={useLearnerHandle()}
        slug={skill}
      />
    );
  },
});

/* An unknown length or focus falls back to the default rather than failing the page. */
const sessionSearch = z.object({
  minutes: z.custom<SessionMinutes>(isSessionMinutes).optional().catch(undefined),
  focus: z.string().optional().catch(undefined),
});

function sessionRoute(path: 'practice' | 'placement', mode: SessionMode) {
  return createRoute({
    getParentRoute: () => languageRoute,
    path,
    validateSearch: sessionSearch,
    component: function SessionRoute() {
      const navigate = useNavigate();
      const { lang } = useParams({ from: '/lang/$lang' });
      const { minutes, focus } = useSearch({ strict: false });
      const { content } = useServices();
      const learner = useLearnerHandle();
      return (
        <SyncFirst learner={learner}>
          <SessionScreen
            mode={mode}
            lengthMs={minutesToMs(minutes ?? DEFAULT_SESSION_MINUTES)}
            focus={mode === 'practice' ? focusFrom(content, focus) : undefined}
            learner={learner}
            /* Replace, so Back from the summary skips the finished session. */
            onFinish={(summary) =>
              void navigate({
                to: '/lang/$lang/summary',
                params: { lang },
                state: { summary },
                replace: true,
              })
            }
          />
        </SyncFirst>
      );
    },
  });
}

const practiceRoute = sessionRoute('practice', 'practice');
const placementRoute = sessionRoute('placement', 'placement');

/** One exact exercise, for looking into a report. Its template is named as a skill is in a URL. */
const exerciseRoute = createRoute({
  getParentRoute: () => languageRoute,
  path: 'exercise',
  validateSearch: z.object({
    template: z.string().catch(''),
    seed: z.int().min(0).catch(0),
    level: z.enum(['copy', 'fill', 'compose']).catch('compose'),
  }),
  component: function ExerciseRoute() {
    const { template: slug, seed, level } = useSearch({ from: exerciseRoute.id });
    const { content } = useServices();
    const id = skillIdFrom(content.languageId, slug);
    const template = content.templates.find((t) => t.id === id);
    return template ?
        <TryScreen
          key={`${id} ${seed} ${level}`}
          template={template}
          seed={seed}
          scaffold={level}
        />
      : <NotFound />;
  },
});

const summaryRoute = createRoute({
  getParentRoute: () => languageRoute,
  path: 'summary',
  beforeLoad: ({ location, params }) => {
    /* History state outlives a reload, so it may hold a summary from before `skills`. */
    if (!location.state.summary?.skills) {
      throw redirect({ to: '/lang/$lang', params, replace: true });
    }
  },
  component: function SummaryRoute() {
    const navigate = useNavigate();
    const { lang } = useParams({ from: '/lang/$lang' });
    const summary = useLocation({ select: (l) => l.state.summary });
    if (!summary) {
      return null;
    }
    return (
      <SummaryScreen
        summary={summary}
        onDone={() => void navigate({ to: '/lang/$lang', params: { lang } })}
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
  howItWorksRoute,
  privacyRoute,
  syncRoute,
  feedbackRoute,
  languagesRoute,
  oldUrlRoute,
  languageRoute.addChildren([
    homeRoute,
    skillsRoute,
    progressRoute,
    referenceIndexRoute,
    referenceRoute,
    practiceRoute,
    placementRoute,
    exerciseRoute,
    summaryRoute,
  ]),
]);

/* The real context (the app's services) is passed to <RouterProvider> in main.tsx. */
export const router = createRouter({
  routeTree,
  context: { services: undefined! },
  scrollRestoration: true,
});
