import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RUNNER_PATH } from '@/languages/java/runner/messages';
import {
  appPolicy,
  DEV_WORKER_POLICIES,
  HEADER_RULES,
  headersFor,
  WORKER_POLICIES,
} from '@/securityPolicies';

const header = (path: string, name: string) =>
  headersFor(path)
    .filter(([key]) => key === name)
    .map(([, value]) => value);
const csp = (path: string) => header(path, 'Content-Security-Policy');

it('vercel.json sends the same headers', () => {
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8')) as { headers: unknown };
  expect(vercel.headers).toEqual(HEADER_RULES);
});

describe('workers', () => {
  it('all have a policy', () => {
    const started = globSync('src/**/*.ts').flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/new Worker\(\s*new URL\('\.\/([^']+)'/g)].map(
        ([, worker]) => file.replace(/[^/]+$/, worker!),
      ),
    );
    expect(started.sort()).toEqual(Object.keys(WORKER_POLICIES).sort());
  });

  it.each(Object.entries(WORKER_POLICIES))('%s gets it in dev and in a build', (file, policy) => {
    const name = /([^/]+)\.ts$/.exec(file)![1];
    expect(csp(`/${file}`)).toEqual([DEV_WORKER_POLICIES[file]]);
    expect(csp(`/assets/${name}-Ab_1-x.js`)).toEqual([policy]);
  });
});

it.each([
  'pyodide/workerPyodide',
  'javascript/workerJs',
  'typescript/workerTs',
  'node/workerNode',
  'bash/workerBash',
])('learner code in %s can’t contact any address', (worker) => {
  const file = `src/languages/${worker}.ts`;
  /* Loading a script or starting a worker is a request too. */
  expect(WORKER_POLICIES[file]).not.toMatch(/connect-src|'self'|https?:/);
  expect(WORKER_POLICIES[file]).toContain("worker-src 'none'");
  expect(DEV_WORKER_POLICIES[file]).not.toContain('connect-src');
  /* In dev the workers import their source files, and Safari checks those against both. */
  expect(DEV_WORKER_POLICIES[file]).toMatch(/script-src 'self'.*worker-src 'self'/);
});

it('only the Java page can be shown in a frame', () => {
  expect(csp(RUNNER_PATH)).toHaveLength(1);
  expect(header(RUNNER_PATH, 'X-Frame-Options')).toEqual([]);
  for (const path of ['/', '/lang/java/practice', '/index.html']) {
    expect(header(path, 'X-Frame-Options')).toEqual(['DENY']);
  }
});

describe('the app page’s policy', () => {
  const html = '<script>let a;</script><script type="module" src="/x.js"></script>';

  it('allows inline scripts by hash, and no others', () => {
    const scripts = /script-src ([^;]+)/.exec(appPolicy(html, undefined))![1];
    expect(scripts).toMatch(/^'self' 'sha256-[\w+/=]+'$/);
  });

  it('allows frames only from the Java address', () => {
    expect(appPolicy(html, 'https://java.example/')).toContain('frame-src https://java.example;');
    expect(appPolicy(html, undefined)).toContain('frame-src http://127.0.0.1:*;');
  });
});
