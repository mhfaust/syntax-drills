import { expect, it } from 'vitest';
import { joinLink, readJoinLink } from '@/app/sync/joinLink';

const CODE = 'K7QF-9M2X-TR4H-W8PD-3VNC-6JYA';

it('reads the code back from a link', () => {
  const link = joinLink('https://drills.example', CODE);
  expect(link).toBe(`https://drills.example/sync#code=${CODE}`);
  expect(readJoinLink(link)).toBe(CODE);
});

it('keeps the code out of what is sent to the server', () => {
  const { pathname, search } = new URL(joinLink('https://drills.example', CODE));
  expect(pathname + search).toBe('/sync');
});

it.each([
  ['/sync#code=', ''],
  ['/sync#code=K7QF-9M', 'K7QF-9M'],
  ['/sync/#code=K7QF', 'K7QF'],
])('takes %s for a join link, even if it is damaged', (path, text) => {
  expect(readJoinLink(`https://drills.example${path}`)).toBe(text);
});

it.each(['/sync', '/sync#other', '/sync?code=K7QF', '/#code=K7QF', '/lang/sync#code=K7QF'])(
  'does not take %s for one',
  (path) => {
    expect(readJoinLink(`https://drills.example${path}`)).toBeNull();
  },
);
