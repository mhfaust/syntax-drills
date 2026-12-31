import { createHash } from 'node:crypto';

/*
 * What each page and worker may load, run and contact. Learner code and other companies' scripts
 * run in workers that can read the browser's storage, so these stop them from sending it away.
 *
 * Only vite.config.ts and tests import this. The dev server sends the headers, and so does Vercel
 * from its own copy in vercel.json, which a test keeps the same.
 */
const CHEERPJ = 'https://cjrtnc.leaningtech.com';
const RUNNER_PAGE = '/java-runner.html';

/** Anything not listed is blocked. */
const policy = (rules: Record<string, string>) =>
  Object.entries({ 'default-src': "'none'", ...rules })
    .map(([name, value]) => `${name} ${value}`)
    .join('; ');

/** For the Java page and its worker. CheerpJ compiles Java to JavaScript and WebAssembly. */
const JAVA_POLICY = policy({
  'script-src': `'self' ${CHEERPJ} 'unsafe-eval' 'wasm-unsafe-eval'`,
  'worker-src': "'self'",
  'connect-src': `'self' ${CHEERPJ}`,
});

/**
 * The workers that run learner code on the app's own address, and how each may run code it
 * creates. They can't contact any address, the app's included. Loading a script or starting
 * another worker would do that too, so they can't do those either.
 */
const LEARNER_WORKERS = {
  'src/languages/pyodide/workerPyodide.ts': "'wasm-unsafe-eval'",
  /* The learner's JavaScript is run with eval, and TypeScript is turned into it first. */
  'src/languages/javascript/workerJs.ts': "'unsafe-eval'",
  'src/languages/typescript/workerTs.ts': "'unsafe-eval'",
  'src/languages/node/workerNode.ts': "'unsafe-eval'",
  'src/languages/bash/workerBash.ts': "'none'",
};

const learnerPolicies = (scripts: (own: string) => string, workers: string) =>
  Object.fromEntries(
    Object.entries(LEARNER_WORKERS).map(([file, own]) => [
      file,
      policy({ 'script-src': scripts(own), 'worker-src': workers }),
    ]),
  );

/**
 * By source file, for a build, where each worker is a single file. A worker follows the policy
 * its own file was served with, not its page's.
 */
export const WORKER_POLICIES: Record<string, string> = {
  'src/languages/java/runner/cheerpjWorker.ts': JAVA_POLICY,
  ...learnerPolicies((own) => own, "'none'"),
};

/**
 * The dev server serves every source file separately, so there the workers have to load scripts.
 * Safari checks a worker's imports against worker-src too, so that has to allow them as well.
 */
export const DEV_WORKER_POLICIES: Record<string, string> = {
  ...WORKER_POLICIES,
  ...learnerPolicies((own) => (own === "'none'" ? "'self'" : `'self' ${own}`), "'self'"),
};

type HeaderRule = { source: string; headers: { key: string; value: string }[] };

/** The headers, in Vercel's format. Sources are regular expressions for a whole path. */
export const HEADER_RULES: HeaderRule[] = [
  /* No other site may show the app in a frame, where it could trick someone into clicking. */
  rule('/((?!java-runner\\.html).*)', 'X-Frame-Options', 'DENY'),
  rule(RUNNER_PAGE, 'Content-Security-Policy', JAVA_POLICY),
  ...Object.entries(WORKER_POLICIES).map(([file, value]) =>
    rule(`/assets/${workerName(file)}-(.*)`, 'Content-Security-Policy', value),
  ),
];

function rule(source: string, key: string, value: string): HeaderRule {
  return { source, headers: [{ key, value }] };
}

function workerName(file: string): string {
  return file.replace(/^.*\/|\.ts$/g, '');
}

/** The headers for a path, on the dev server (which serves source files) or in a build. */
export function headersFor(path: string): [name: string, value: string][] {
  const worker = DEV_WORKER_POLICIES[path.slice(1)];
  return [
    ...HEADER_RULES.filter(({ source }) => new RegExp(`^${source}$`).test(path)).flatMap(
      ({ headers }) => headers.map(({ key, value }): [string, string] => [key, value]),
    ),
    ...(worker ? [['Content-Security-Policy', worker] as [string, string]] : []),
  ];
}

/**
 * The app page's own policy, for a <meta> tag. It can't be a fixed header, because it names the
 * Java address and the page's inline scripts, by hash.
 */
export function appPolicy(html: string, javaOrigin: string | undefined): string {
  const inlineScripts = [
    ...html.matchAll(/<script(?![^>]*\ssrc\s*=)[^>]*>([\s\S]*?)<\/script>/g),
  ].map(([, code]) => `'sha256-${createHash('sha256').update(code!).digest('base64')}'`);
  return policy({
    'script-src': ["'self'", ...inlineScripts].join(' '),
    /* CodeMirror adds its styles as <style> tags. */
    'style-src': "'self' 'unsafe-inline'",
    /* The build puts the smallest font files inside the stylesheet. */
    'font-src': "'self' data:",
    'img-src': "'self'",
    'connect-src': "'self'",
    'worker-src': "'self'",
    /* Without the setting, Java only runs on your computer (see languages/java/runner/origins.ts). */
    'frame-src': javaOrigin ? new URL(javaOrigin).origin : 'http://127.0.0.1:*',
    'base-uri': "'none'",
    'form-action': "'none'",
  });
}
