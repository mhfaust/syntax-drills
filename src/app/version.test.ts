import { expect, it } from 'vitest';
import { entryScript } from '@/app/version';

it('finds a build’s entry script, past inline scripts', () => {
  const html = `<meta content="script-src 'self'"><script>let a;</script>
    <script type="module" crossorigin src="/assets/index-Ab_1-x.js"></script>
    <link rel="modulepreload" href="/assets/other.js">`;
  expect(entryScript(html)).toBe('/assets/index-Ab_1-x.js');
});

it('ignores a page that isn’t the app', () => {
  expect(entryScript('<h1>Sign in to the Wi-Fi</h1><script src="/login.js"></script>')).toBeNull();
});
