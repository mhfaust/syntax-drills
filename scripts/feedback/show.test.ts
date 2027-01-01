import { expect, it } from 'vitest';
import type { Feedback } from '../../server/feedbackStore.ts';
import { clean, full, listLine } from './show.ts';

const app = { commit: '37af2b0', browser: 'Firefox 146' };
const idea: Feedback = {
  reference: 'F-7K2Q9M4T',
  createdOn: '2027-01-05',
  kind: 'idea',
  message: 'Add Go.\nIt would be\tuseful.',
  contact: 'a@b.example',
  details: JSON.stringify({ app }),
  done: false,
};
const report: Feedback = {
  ...idea,
  kind: 'rejected-answer',
  message: '',
  contact: null,
  details: JSON.stringify({
    app,
    exercise: {
      templateId: 'python/filter',
      seed: 7,
      scaffold: 'fill',
      code: 'a\n\x1b[2Jb',
      graderMessage: 'No',
    },
  }),
};

it('shows what could change the terminal as a symbol', () => {
  expect(clean('a\x1b[31mred\x07\r\nb\tc\u202Ed\u200B é 語')).toBe('a�[31mred�\nb\tc�d� é 語');
  expect(full(report)).toContain('  a\n  �[2Jb');
});

it('lists a message on one line', () => {
  expect(listLine(idea)).toBe(
    'F-7K2Q9M4T  2027-01-05  idea             Add Go. It would be useful. (reply)',
  );
  expect(listLine(report)).toBe('F-7K2Q9M4T  2027-01-05  rejected-answer  python/filter');
  expect(listLine({ ...idea, message: 'x'.repeat(500) }).length).toBeLessThan(120);
});

it('shows everything in a message', () => {
  const text = full({ ...report, message: 'It works for me', contact: 'a@b.example' });
  for (const part of [
    'It works for me',
    'Contact: a@b.example',
    'commit: 37af2b0',
    'browser: Firefox 146',
    'templateId: python/filter',
    'seed: 7',
    'The grader said:\n  No',
    'Open: http://localhost:5199/lang/python/exercise?template=filter&seed=7&level=fill',
  ]) {
    expect(text).toContain(part);
  }
});
