import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { KeystrokeTimer } from '@/app/session/keystrokeTimer';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['performance'] });
});
afterEach(() => {
  vi.useRealTimers();
});

it('times the exercise, the first key and the longest pause', () => {
  const timer = new KeystrokeTimer();
  vi.advanceTimersByTime(1000);
  timer.key('a');
  vi.advanceTimersByTime(300);
  timer.key('Backspace');
  vi.advanceTimersByTime(200);
  expect(timer.snapshot()).toEqual({
    firstKeyMs: 1000,
    totalMs: 1500,
    longestPauseMs: 300,
    keystrokes: 2,
    backspaces: 1,
  });
});

it('leaves out a failed check, up to the next try', () => {
  const timer = new KeystrokeTimer();
  timer.key('a');
  vi.advanceTimersByTime(1000);
  const submittedAt = performance.now();
  const first = timer.snapshot();
  vi.advanceTimersByTime(20_000);
  timer.stopFrom(submittedAt);
  vi.advanceTimersByTime(5000);
  expect(timer.snapshot()).toEqual(first);
});

it('counts again from the first key after a failed check', () => {
  const timer = new KeystrokeTimer();
  timer.key('a');
  vi.advanceTimersByTime(1000);
  timer.stopFrom(performance.now());
  vi.advanceTimersByTime(5000);
  timer.key('b');
  vi.advanceTimersByTime(400);
  expect(timer.snapshot()).toMatchObject({ totalMs: 1400, longestPauseMs: 1000 });
});
