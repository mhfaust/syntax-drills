import { describe, expect, it } from 'vitest';
import { browserName } from '@/app/feedback/browserName';
import {
  answerReport,
  feedbackMessage,
  KIND_LABEL,
  whatIsSent,
} from '@/app/feedback/feedbackMessage';
import type { Exercise } from '@/core/model/content';
import { FEEDBACK_LIMITS } from '@/core/ports/feedback';
import type { GradeResult } from '@/core/ports/language';

const app = { commit: '37af2b0', browser: 'Firefox 146' };

describe('the message', () => {
  it('has no contact details if none were given', () => {
    const message = feedbackMessage({ kind: 'idea', message: ' Add Go\n', contact: '  ' }, app);
    expect(message).toEqual({ kind: 'idea', message: 'Add Go', app });
  });

  it('is shown in full before it is sent', () => {
    const message = feedbackMessage({ kind: 'idea', message: 'Add Go', contact: ' me ' }, app);
    const shown = whatIsSent(message).map(({ value }) => value);
    expect(shown.sort()).toEqual(values({ ...message, kind: KIND_LABEL[message.kind] }).sort());
  });
});

/** Every value in a message, however deep. */
function values(part: object): string[] {
  return Object.values(part).flatMap((v) => (typeof v === 'object' ? values(v) : [String(v)]));
}

describe('a report', () => {
  const exercise = {
    templateId: 'python/filter',
    seed: 7,
    scaffold: 'compose',
    referenceCode: 'the answer',
  } as Exercise;
  const result: GradeResult = { outcome: 'fail', message: 'my code gave 2', idiomFlags: [] };
  const input = {
    exercise,
    contentVersion: 3,
    rejected: { code: 'my code', result },
    includeCode: true,
    message: '',
    contact: '',
  };

  it('has what it takes to make the exercise again, the code and why it was a miss', () => {
    expect(answerReport(input, app)).toEqual({
      kind: 'rejected-answer',
      app,
      exercise: {
        templateId: 'python/filter',
        seed: 7,
        scaffold: 'compose',
        contentVersion: 3,
        outcome: 'fail',
        code: 'my code',
        graderMessage: 'my code gave 2',
      },
    });
  });

  it('has the code nowhere if it is left out', () => {
    const report = answerReport({ ...input, includeCode: false }, app);
    expect(JSON.stringify(report)).not.toContain('my code');
  });

  it('is shown in full before it is sent', () => {
    const report = answerReport({ ...input, message: 'why?', contact: 'me' }, app);
    const shown = whatIsSent(report).map(({ value }) => value);
    expect(shown.sort()).toEqual(
      values({
        ...report,
        kind: 'A rejected answer',
        exercise: { ...report.exercise, contentVersion: 'version 3' },
      }).sort(),
    );
  });

  it('is cut to what the server accepts', () => {
    const long = 'x'.repeat(FEEDBACK_LIMITS.code + 1);
    const rejected = { code: long, result: { ...result, message: long } };
    const { code, graderMessage } = answerReport({ ...input, rejected }, app).exercise;
    expect(code).toHaveLength(FEEDBACK_LIMITS.code);
    expect(graderMessage).toHaveLength(FEEDBACK_LIMITS.code);
  });
});

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';
const WEBKIT = 'AppleWebKit/537.36 (KHTML, like Gecko)';

it.each([
  [`${MAC} ${WEBKIT} Chrome/143.0.0.0 Safari/537.36`, 'Chrome 143'],
  [`${MAC} ${WEBKIT} Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0`, 'Edge 143'],
  [`${MAC} ${WEBKIT} Chrome/142.0.0.0 Safari/537.36 OPR/126.0.0.0`, 'Opera 126'],
  ['Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0', 'Firefox 146'],
  [`${MAC} AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15`, 'Safari 26'],
  [
    'Mozilla/5.0 (iPad; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
    'Safari 26',
  ],
  ['SomethingElse/1.0', 'Another browser'],
])('%s is %s', (userAgent, name) => {
  expect(browserName(userAgent)).toBe(name);
});
