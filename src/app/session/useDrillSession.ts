import { useCallback, useEffect, useRef, useState } from 'react';
import { ulid } from 'ulid';
import { KeystrokeTimer } from '@/app/session/keystrokeTimer';
import { SessionClock } from '@/app/session/sessionClock';
import { useServices } from '@/app/services';
import type { LearnerHandle } from '@/app/useLearner';
import { targetMs, targetParts, type Performance, type TargetParts } from '@/core/engine/fluency';
import type { Focus } from '@/core/engine/focus';
import type { SkillChange } from '@/core/engine/learnerState';
import type { Pick as ExercisePick, SessionEntry } from '@/core/engine/selection';
import { recapSkills } from '@/core/engine/skillRecap';
import { summarizeSession, type SessionMode, type SessionSummary } from '@/core/engine/summary';
import type { Attempt } from '@/core/model/attempt';
import type { Exercise } from '@/core/model/content';
import type { GradeResult } from '@/core/ports/language';

export const MAX_SUBMISSIONS = 3;

/*
 * loading → working ⇄ grading → passed → (next) loading
 *                           ↘ (reveal or 3 misses) retype → (pass) loading
 * Placement skips retype. Practice ends at the first exercise boundary after `lengthMs`.
 *
 * Practice can be paused in `passed` and `retype`, once the attempt is recorded and before
 * the next exercise is shown. That stops the session clock but leaves every attempt's own
 * timing alone.
 *
 * If the app itself fails, `error` says so and the phase goes back to the one before, except that a
 * failed load stays in `loading`. `retry` tries again.
 */
export type Phase = 'loading' | 'working' | 'grading' | 'passed' | 'retype' | 'done';

export type CurrentExercise = {
  pick: ExercisePick;
  exercise: Exercise;
  shownAt: Date;
  timer: KeystrokeTimer;
  submissions: number;
  errorClasses: string[];
  lastResult: GradeResult | null;
  /** The last answer that was a miss, kept after it passes or is revealed, so it can be reported. */
  rejected: RejectedAnswer | null;
  /** Whether the answer was shown, so the learner is typing it out. */
  revealed: boolean;
  /** Changes whenever the editor should reset. */
  editorKey: number;
};

export type RejectedAnswer = { code: string; result: GradeResult };

export type PassInfo = {
  performance: Performance;
  totalMs: number;
  targetMs: number;
  targetParts: TargetParts;
  idiomFlags: string[];
};

/** The app failed, not the learner. Whatever it was can be tried again. */
export type SessionError = { kind: 'check' | 'save' | 'load'; detail: string };

type Result = { attempt: Attempt; performance: Performance; cps: number };
type Timing = ReturnType<KeystrokeTimer['snapshot']>;

export function useDrillSession(
  mode: SessionMode,
  learner: LearnerHandle,
  onFinish: (summary: SessionSummary) => void,
  lengthMs: number,
  focus?: Focus,
) {
  const { engine, runtime, clock, events, learner: who, content } = useServices();
  const [phase, setPhase] = useState<Phase>('loading');
  const [current, setCurrent] = useState<CurrentExercise | null>(null);
  const [pass, setPass] = useState<PassInfo | null>(null);
  const [error, setError] = useState<SessionError | null>(null);
  const [now, setNow] = useState(() => clock.now());
  const [paused, setPaused] = useState(false);

  const session = useRef({
    id: ulid(),
    clock: new SessionClock(clock.now()),
    started: false,
    entries: [] as SessionEntry[],
    results: [] as Result[],
    changes: [] as SkillChange[],
    lastPerformance: 'fail' as Performance,
    editorKey: 0,
  });

  const finish = useCallback(() => {
    const s = session.current;
    const summary: SessionSummary = {
      ...summarizeSession(s.id, mode, s.results, s.changes),
      skills: learner.state ? recapSkills(s.results, s.changes, learner.state) : [],
    };
    events.emit({ type: 'session.completed', summary, at: clock.now().toISOString() });
    setPhase('done');
    onFinish(summary);
  }, [clock, events, learner.state, mode, onFinish]);

  const loadNext = useCallback(async () => {
    const s = session.current;
    const state = learner.state;
    if (!state) {
      return;
    }
    setPhase('loading');
    setPass(null);
    setError(null);
    const at = clock.now();
    const remainingMs = lengthMs - s.clock.elapsedMs(at);
    if (mode === 'practice' && remainingMs <= 0) {
      finish();
      return;
    }
    const ctx = { entries: s.entries, random: Math.random };
    const pick =
      mode === 'placement' ?
        engine.pickPlacement(state, ctx)
      : engine.pickNext(state, { ...ctx, now: at, session: { lengthMs, remainingMs }, focus });
    if (!pick) {
      finish();
      return;
    }
    try {
      const seed = Math.floor(Math.random() * 2 ** 31);
      const exercise = await runtime.instantiate(pick.template, seed, pick.scaffold);
      setCurrent({
        pick,
        exercise,
        shownAt: clock.now(),
        timer: new KeystrokeTimer(),
        submissions: 0,
        errorClasses: [],
        lastResult: null,
        rejected: null,
        revealed: false,
        editorKey: ++s.editorKey,
      });
      setPhase('working');
    } catch (e) {
      setError({ kind: 'load', detail: `${pick.template.id}: ${String(e)}` });
    }
  }, [clock, engine, finish, focus, learner.state, lengthMs, mode, runtime]);

  /* Start once the learner state is loaded. The ref guard keeps StrictMode from starting twice. */
  useEffect(() => {
    if (!learner.state || session.current.started) {
      return;
    }
    session.current.started = true;
    events.emit({
      type: 'session.started',
      sessionId: session.current.id,
      mode,
      at: clock.now().toISOString(),
    });
    void loadNext();
  }, [clock, events, learner.state, loadNext, mode]);

  useEffect(() => {
    const timer = setInterval(() => setNow(clock.now()), 1000);
    return () => clearInterval(timer);
  }, [clock]);

  const record = useCallback(
    async (
      current: CurrentExercise,
      fields: Pick<
        Attempt,
        'passed' | 'revealed' | 'idiomFlags' | 'finalCode' | 'submissions' | 'errorClasses'
      >,
      timing: Timing,
    ) => {
      const s = session.current;
      const attempt: Attempt = {
        id: ulid(),
        learnerId: who.id,
        languageId: content.languageId,
        sessionId: s.id,
        mode: current.pick.reason === 'warmup' ? 'warmup' : mode,
        contentVersion: content.version,
        templateId: current.pick.template.id,
        seed: current.exercise.seed,
        scaffold: current.exercise.scaffold,
        skillIds: current.pick.template.skillIds,
        targetChars: current.exercise.targetChars,
        startedAt: current.shownAt.toISOString(),
        ...timing,
        ...fields,
      };
      const result = await learner.record(attempt);
      s.results.push({ attempt, performance: result.performance, cps: result.cps });
      s.changes.push(...result.changes);
      s.lastPerformance = result.performance;
      return { attempt, ...result };
    },
    [content.languageId, content.version, learner, mode, who.id],
  );

  const canPause = mode === 'practice' && (phase === 'passed' || phase === 'retype');

  const pause = useCallback(() => {
    if (!canPause) {
      return;
    }
    session.current.clock.pause(clock.now());
    setPaused(true);
  }, [canPause, clock]);

  const resume = useCallback(() => {
    session.current.clock.resume(clock.now());
    setPaused(false);
    setNow(clock.now());
  }, [clock]);

  const next = useCallback(() => {
    if (!current || session.current.clock.paused) {
      return;
    }
    session.current.entries.push({
      templateId: current.pick.template.id,
      skillIds: current.pick.template.skillIds,
      focusSkillId: current.pick.focusSkillId,
      scaffold: current.exercise.scaffold,
      reason: current.pick.reason,
      performance: session.current.lastPerformance,
    });
    void loadNext();
  }, [current, loadNext]);

  /* After the last allowed miss, timing is from that check; Show answer is timed when clicked. */
  const reveal = useCallback(
    async (current: CurrentExercise, code: string, timing = current.timer.snapshot()) => {
      await record(
        current,
        {
          passed: false,
          revealed: true,
          idiomFlags: [],
          finalCode: code,
          submissions: current.submissions,
          errorClasses: current.errorClasses,
        },
        timing,
      );
      if (mode === 'placement') {
        session.current.entries.push({
          templateId: current.pick.template.id,
          skillIds: current.pick.template.skillIds,
          focusSkillId: current.pick.focusSkillId,
          scaffold: current.exercise.scaffold,
          reason: current.pick.reason,
          performance: 'fail',
        });
        void loadNext();
        return;
      }
      setCurrent({
        ...current,
        lastResult: null,
        revealed: true,
        editorKey: ++session.current.editorKey,
      });
      setPhase('retype');
    },
    [loadNext, mode, record],
  );

  const submit = useCallback(
    async (code: string) => {
      if (!current || paused || (phase !== 'working' && phase !== 'retype')) {
        return;
      }
      const retyping = phase === 'retype';
      /* Timed at submit, so the time spent grading isn't counted as the learner's. */
      const timing = current.timer.snapshot();
      const submittedAt = performance.now();
      setPhase('grading');
      setError(null);
      /* Back to how it was before this submission, so it isn't counted. */
      const undo = (kind: SessionError['kind'], e: unknown) => {
        current.timer.stopFrom(submittedAt);
        setCurrent(current);
        setError({ kind, detail: String(e) });
        setPhase(phase);
      };
      let result: GradeResult;
      try {
        result = await runtime.grade(current.exercise, code);
      } catch (e) {
        undo('check', e);
        return;
      }

      if (retyping) {
        if (result.outcome === 'pass') {
          next();
        } else {
          setCurrent({ ...current, lastResult: result });
          setPhase('retype');
        }
        return;
      }

      const updated: CurrentExercise = {
        ...current,
        submissions: current.submissions + 1,
        errorClasses:
          result.errorClass ? [...current.errorClasses, result.errorClass] : current.errorClasses,
        lastResult: result,
        rejected: result.outcome === 'pass' ? current.rejected : { code, result },
      };
      setCurrent(updated);

      try {
        if (result.outcome === 'pass') {
          const { attempt, performance, cps } = await record(
            updated,
            {
              passed: true,
              revealed: false,
              idiomFlags: result.idiomFlags,
              finalCode: code,
              submissions: updated.submissions,
              errorClasses: updated.errorClasses,
            },
            timing,
          );
          setPass({
            performance,
            totalMs: attempt.totalMs,
            targetMs: targetMs(attempt.scaffold, attempt.targetChars, cps),
            targetParts: targetParts(attempt.scaffold, attempt.targetChars, cps),
            idiomFlags: result.idiomFlags,
          });
          setPhase('passed');
        } else if (updated.submissions >= MAX_SUBMISSIONS) {
          await reveal(updated, code, timing);
        } else {
          setPhase('working');
        }
      } catch (e) {
        undo('save', e);
      }
    },
    [current, next, paused, phase, record, reveal, runtime],
  );

  return {
    phase,
    current,
    pass,
    error,
    elapsedMs: session.current.clock.elapsedMs(now),
    exerciseNumber: session.current.entries.length + (current ? 1 : 0),
    paused,
    canPause: canPause && !paused,
    pause,
    resume,
    submit,
    reveal: (code: string) => {
      if (current && phase === 'working') {
        setError(null);
        reveal(current, code).catch((e: unknown) => setError({ kind: 'save', detail: String(e) }));
      }
    },
    /** Tries again whatever failed. */
    retry: (code: string) => void (error?.kind === 'load' ? loadNext() : submit(code)),
    next,
    end: finish,
  };
}
