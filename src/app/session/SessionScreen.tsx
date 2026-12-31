import { EditorView } from '@codemirror/view';
import { Fragment, useEffect, useRef, useState } from 'react';
import { CodeEditor } from '@/app/editor/CodeEditor';
import {
  clockTime,
  errorLabel,
  OUTCOME_LABEL,
  PERFORMANCE_LABEL,
  REASON_LABEL,
  SCAFFOLD_HINT,
  SCAFFOLD_LABEL,
  seconds,
} from '@/app/labels';
import { SessionProblem } from '@/app/notices/SessionProblem';
import { Prose } from '@/app/Prose';
import { useServices } from '@/app/services';
import { DataTable } from '@/app/session/DataTable';
import styles from '@/app/session/session.module.css';
import { SkillDrawer } from '@/app/session/SkillDrawer';
import { MAX_SUBMISSIONS, useDrillSession } from '@/app/session/useDrillSession';
import { focusName } from '@/app/skillRoutes';
import type { LearnerHandle } from '@/app/useLearner';
import type { Focus } from '@/core/engine/focus';
import { PLACEMENT_MAX_EXERCISES } from '@/core/engine/placement';
import { TYPING_SLACK } from '@/core/engine/fluency';
import type { SessionMode, SessionSummary } from '@/core/engine/summary';
import type { SkillId } from '@/core/model/ids';

type Props = {
  mode: SessionMode;
  learner: LearnerHandle;
  /** Practice length; placement ignores it. */
  lengthMs: number;
  /** The skill or area practice sticks to, if any. */
  focus?: Focus;
  onFinish(summary: SessionSummary): void;
};

/** How far past the larger of time and target the timing bar extends. */
const TIMING_HEADROOM = 1.15;

export function SessionScreen({ mode, learner, lengthMs, focus, onFinish }: Props) {
  const { content } = useServices();
  const session = useDrillSession(mode, learner, onFinish, lengthMs, focus);
  const { phase, current, pass, paused } = session;
  const code = useRef('');
  const nextButton = useRef<HTMLButtonElement>(null);
  const resumeButton = useRef<HTMLButtonElement>(null);
  const answer = useRef<HTMLDivElement>(null);
  const [openSkillId, setOpenSkillId] = useState<SkillId | null>(null);

  useEffect(() => {
    code.current = current?.exercise.starterCode ?? '';
  }, [current?.editorKey, current?.exercise.starterCode]);

  useEffect(() => {
    if (paused) {
      resumeButton.current?.focus();
    } else if (phase === 'passed') {
      nextButton.current?.focus();
    } else if (phase === 'retype' && answer.current) {
      EditorView.findFromDOM(answer.current)?.focus();
    }
  }, [phase, paused]);

  const placement = mode === 'placement';
  const openSkill = content.skills.find((s) => s.id === openSkillId);
  const retyping = phase === 'retype';
  const result = current?.lastResult;
  const failed = result && result.outcome !== 'pass';
  const remaining = lengthMs - session.elapsedMs;
  const progress =
    placement ?
      Math.min(session.exerciseNumber, PLACEMENT_MAX_EXERCISES) / PLACEMENT_MAX_EXERCISES
    : Math.min(1, session.elapsedMs / lengthMs);
  const timingScale = pass ? Math.max(pass.totalMs, pass.targetMs) * TIMING_HEADROOM : 1;
  const fluent = pass?.performance === 'fluent';
  const problem = session.error && (
    <SessionProblem
      error={session.error}
      onRetry={() => session.retry(code.current)}
    />
  );

  return (
    <div className={styles.page}>
      <header className={styles.bar}>
        <div className={styles.barInner}>
          <span className={styles.barTitle}>
            {placement ? 'Placement' : 'Practice'}
            {focus && `: ${focusName(content, focus)}`}
          </span>
          <span className={styles.barCount}>
            {placement ?
              `${Math.min(session.exerciseNumber, PLACEMENT_MAX_EXERCISES)} of up to ${PLACEMENT_MAX_EXERCISES}`
            : `#${session.exerciseNumber}`}
          </span>
          {!placement && (
            <span className={styles.clock}>
              {remaining > 0 ?
                <>
                  {clockTime(remaining)} <span>left</span>
                </>
              : <span>last exercise</span>}
              {paused && <span> · paused</span>}
            </span>
          )}
          <span className={styles.barEnd}>
            {session.canPause && (
              <button
                className={styles.iconButton}
                aria-label="Pause"
                title="Pause"
                onClick={session.pause}
              >
                <svg
                  aria-hidden="true"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                >
                  <path d="M9 5v14M15 5v14" />
                </svg>
              </button>
            )}
            <button
              className="link"
              onClick={session.end}
            >
              End session
            </button>
          </span>
        </div>
        <span
          className={styles.progress}
          style={{ width: `${progress * 100}%` }}
          aria-hidden="true"
        />
      </header>

      <div className={styles.main}>
        {!current && problem}

        {!current && !problem && <p className={styles.loading}>Starting {content.languageName}…</p>}

        {paused && !openSkill && (
          <section
            className={styles.paused}
            role="status"
          >
            <div>
              <strong>Paused</strong>
              <span>The session clock is stopped. The next exercise starts when you continue.</span>
            </div>
            <button
              ref={resumeButton}
              className="primary"
              onClick={session.resume}
            >
              Resume <kbd>↵</kbd>
            </button>
          </section>
        )}

        {current && (
          <main
            className={`${styles.exercise} ${paused && !openSkill ? styles.exercisePaused : ''}`}
            inert={paused}
          >
            <div className={styles.intro}>
              <div className={styles.tags}>
                <span className={styles.tag}>{REASON_LABEL[current.pick.reason]}</span>
                <span className={styles.tag}>{SCAFFOLD_LABEL[current.exercise.scaffold]}</span>
                <span className={styles.skills}>
                  {current.pick.template.skillIds.map((id, i) => {
                    const name = content.skills.find((s) => s.id === id)?.name ?? id;
                    return (
                      <Fragment key={id}>
                        {i > 0 && ' + '}
                        {/* Plain text until the attempt is recorded, so it can't be a hint. */}
                        {session.canPause || openSkill ?
                          <button
                            className={`link ${styles.skillLink}`}
                            aria-haspopup="dialog"
                            title="Pause and read about this skill"
                            onClick={() => {
                              session.pause();
                              setOpenSkillId(id);
                            }}
                          >
                            {name}
                          </button>
                        : name}
                      </Fragment>
                    );
                  })}
                </span>
              </div>
              <h1 className={styles.prompt}>
                <Prose text={current.exercise.prompt} />
              </h1>
              <p className={styles.hint}>
                {retyping ?
                  'Here is one answer. Type it out to continue.'
                : SCAFFOLD_HINT[current.exercise.scaffold]}
              </p>
            </div>

            <section
              className={`${styles.panel} ${failed ? styles.panelError : ''}`}
              aria-label="Code"
            >
              {current.exercise.tables !== undefined && current.exercise.tables.length > 0 && (
                <div className={styles.given}>
                  <span className={styles.label}>Tables</span>
                  <div className={styles.tables}>
                    {current.exercise.tables.map(({ name, columns, rows }) => (
                      <DataTable
                        key={name}
                        caption={name}
                        columns={columns.map((column) => column.name)}
                        rows={rows}
                      />
                    ))}
                  </div>
                </div>
              )}

              {current.exercise.files !== undefined && current.exercise.files.length > 0 && (
                <div className={styles.given}>
                  <span className={styles.label}>Files here</span>
                  <div className={styles.files}>
                    {current.exercise.files.map(({ name, text }) => (
                      <figure key={name}>
                        <figcaption>{name}</figcaption>
                        <pre>{text}</pre>
                      </figure>
                    ))}
                  </div>
                </div>
              )}

              {current.exercise.setup && (
                <div className={styles.given}>
                  <span className={styles.label}>Given (already included)</span>
                  <CodeEditor
                    key={`setup-${current.editorKey}`}
                    languageId={content.languageId}
                    initialCode={current.exercise.setup}
                    readOnly
                  />
                </div>
              )}

              {(current.exercise.scaffold === 'copy' || retyping) && (
                <div className={styles.given}>
                  <span className={styles.label}>Type this</span>
                  <CodeEditor
                    key={`ref-${current.editorKey}`}
                    languageId={content.languageId}
                    initialCode={current.exercise.referenceCode}
                    readOnly
                  />
                </div>
              )}

              <div
                ref={answer}
                className={styles.yours}
              >
                <span className={`${styles.label} ${styles.labelStrong}`}>
                  Your code
                  {phase === 'working' && current.submissions > 0 && (
                    <span className={styles.tries}>
                      Try {current.submissions + 1} of {MAX_SUBMISSIONS}
                    </span>
                  )}
                </span>
                <CodeEditor
                  key={`edit-${current.editorKey}`}
                  languageId={content.languageId}
                  initialCode={retyping ? '' : current.exercise.starterCode}
                  blank="___"
                  placeholderText={
                    current.exercise.scaffold === 'compose' && !retyping ?
                      'Write your code here'
                    : undefined
                  }
                  onChange={(c) => (code.current = c)}
                  onKey={(k) => current.timer.key(k)}
                  onSubmit={(c) => void session.submit(c)}
                />
              </div>
            </section>

            {problem}

            {failed && !problem && (
              <section
                className={styles.feedbackError}
                role="alert"
              >
                <div className={styles.feedbackHead}>
                  <strong>
                    {OUTCOME_LABEL[result.outcome]}
                    {result.line ? ` on line ${result.line}` : ''}
                  </strong>
                  {result.errorClass && (
                    <span className={styles.errorClass}>{errorLabel(result.errorClass)}</span>
                  )}
                </div>
                {result.message && <pre className={styles.message}>{result.message}</pre>}
                {current.exercise.testCode && (
                  <div className={styles.testCode}>
                    <span className={styles.label}>Code used to check your answer</span>
                    <CodeEditor
                      key={`test-${current.editorKey}`}
                      languageId={content.languageId}
                      initialCode={current.exercise.testCode}
                      readOnly
                    />
                  </div>
                )}
                {result.comparison && (
                  <div className={styles.comparison}>
                    <DataTable
                      caption="Expected"
                      {...result.comparison.expected}
                    />
                    <DataTable
                      caption="Yours"
                      {...result.comparison.actual}
                    />
                  </div>
                )}
              </section>
            )}

            {phase === 'passed' && pass && (
              <section
                className={fluent ? styles.feedbackFluent : styles.feedbackPass}
                role="status"
              >
                <div className={styles.passRow}>
                  <span
                    className={styles.check}
                    aria-hidden="true"
                  >
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m5 12 5 5L20 7" />
                    </svg>
                  </span>
                  <div className={styles.passText}>
                    <strong>
                      {current.submissions > 1 ?
                        `Correct on try ${current.submissions}`
                      : PERFORMANCE_LABEL[pass.performance]}
                    </strong>
                    <span>
                      {seconds(pass.totalMs)} (target {seconds(pass.targetMs)})
                    </span>
                    <span className={styles.targetParts}>
                      Target: {seconds(pass.targetParts.typingMs)} typing (your speed +{' '}
                      {TYPING_SLACK * 100}%) + {seconds(pass.targetParts.thinkMs)} thinking
                    </span>
                  </div>
                  <div
                    className={styles.timing}
                    aria-hidden="true"
                  >
                    <span className={styles.timingTrack}>
                      <span
                        className={styles.timingFill}
                        style={{ width: `${(pass.totalMs / timingScale) * 100}%` }}
                      />
                      <span
                        className={styles.timingTarget}
                        style={{ left: `${(pass.targetMs / timingScale) * 100}%` }}
                      />
                    </span>
                    <span className={styles.timingScale}>
                      <span>0s</span>
                      <span>target {seconds(pass.targetMs)}</span>
                    </span>
                  </div>
                </div>
                {pass.idiomFlags.map((flag) => (
                  <div
                    key={flag}
                    className={styles.idiom}
                  >
                    <Prose
                      text={
                        content.idioms.find((i) => i.flag === flag)?.message ?? errorLabel(flag)
                      }
                    />
                  </div>
                ))}
                {pass.idiomFlags.length > 0 && (
                  <div className={styles.idiomatic}>
                    <span className={styles.label}>Idiomatic version</span>
                    <CodeEditor
                      languageId={content.languageId}
                      initialCode={current.exercise.referenceCode}
                      readOnly
                    />
                  </div>
                )}
              </section>
            )}

            <footer className={styles.actions}>
              {phase === 'passed' ?
                <button
                  ref={nextButton}
                  className="primary"
                  onClick={session.next}
                >
                  Next <kbd>↵</kbd>
                </button>
              : <>
                  <button
                    className="primary"
                    disabled={phase === 'grading' || phase === 'loading'}
                    onClick={() => void session.submit(code.current)}
                  >
                    {phase === 'grading' ? 'Checking…' : 'Check'} <kbd>⌘↵</kbd>
                  </button>
                  {phase !== 'retype' && current.exercise.scaffold !== 'copy' && (
                    <button
                      disabled={phase !== 'working'}
                      onClick={() => session.reveal(code.current)}
                    >
                      {placement ? "Skip, I don't know this" : 'Show answer'}
                    </button>
                  )}
                </>
              }
              <span className={styles.keys}>Tab indents · ⌘↵ checks</span>
            </footer>
          </main>
        )}
      </div>

      {openSkill && (
        <SkillDrawer
          skill={openSkill}
          onClose={() => {
            setOpenSkillId(null);
            session.resume();
          }}
        />
      )}
    </div>
  );
}
