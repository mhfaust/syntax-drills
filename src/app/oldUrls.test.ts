import { expect, it } from 'vitest';
import { currentPath } from '@/app/oldUrls';

const LANGUAGES = ['python', 'java'];

it.each([
  ['/python', '/lang/python'],
  ['/python/', '/lang/python'],
  ['/java/skills', '/lang/java/skills'],
  ['/python/reference/zip', '/lang/python/reference/zip'],
  ['/python/how-it-works', '/how-it-works'],
  ['/python/how-it-works/', '/how-it-works'],
])('sends %s to %s', (from, to) => {
  expect(currentPath(from, LANGUAGES)).toBe(to);
});

it.each(['/', '/cobol', '/cobol/skills', '/lang/cobol', '/skills/python'])(
  'has nowhere to send %s',
  (path) => {
    expect(currentPath(path, LANGUAGES)).toBeUndefined();
  },
);
