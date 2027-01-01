import { useEffect, useRef, useState } from 'react';
import { CodeEditor } from '@/app/editor/CodeEditor';
import { SCAFFOLD_LABEL } from '@/app/labels';
import { LanguagePage } from '@/app/page/Page';
import { Prose } from '@/app/Prose';
import { useServices } from '@/app/services';
import { ExerciseGiven } from '@/app/session/ExerciseGiven';
import { MissDetails } from '@/app/session/MissDetails';
import styles from '@/app/session/session.module.css';
import type { Exercise, ExerciseTemplate, Scaffold } from '@/core/model/content';
import type { GradeResult } from '@/core/ports/language';

type Props = { template: ExerciseTemplate; seed: number; scaffold: Scaffold };

/**
 * One exact exercise, outside a session, to look into an answer that someone reported. Nothing
 * is recorded. `npm run feedback` gives the link.
 */
export function TryScreen({ template, seed, scaffold }: Props) {
  const { content, runtime } = useServices();
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [result, setResult] = useState<GradeResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [showAnswer, setShowAnswer] = useState(scaffold === 'copy');
  const [error, setError] = useState<string | null>(null);
  const code = useRef('');

  useEffect(() => {
    let current = true;
    runtime.instantiate(template, seed, scaffold).then(
      (made) => {
        if (current) {
          code.current = made.starterCode;
          setExercise(made);
        }
      },
      (e: unknown) => current && setError(String(e)),
    );
    return () => {
      current = false;
    };
  }, [runtime, template, seed, scaffold]);

  async function check(answer: string) {
    if (!exercise || busy) {
      return;
    }
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await runtime.grade(exercise, answer));
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <LanguagePage>
      <main className={`${styles.main} ${styles.exercise}`}>
        <div className={styles.intro}>
          <div className={styles.tags}>
            <span className={styles.tag}>{SCAFFOLD_LABEL[scaffold]}</span>
            <span className={styles.skills}>
              {template.id} · {seed}
            </span>
          </div>
          {exercise && (
            <h1 className={styles.prompt}>
              <Prose text={exercise.prompt} />
            </h1>
          )}
          <p className={styles.hint}>
            One exercise, to see how it's checked. Nothing here counts toward your progress.
          </p>
        </div>

        {!exercise && !error && <p className={styles.loading}>Starting {content.languageName}…</p>}

        {exercise && (
          <section
            className={styles.panel}
            aria-label="Code"
          >
            <ExerciseGiven exercise={exercise} />
            {showAnswer && (
              <div className={styles.given}>
                <span className={styles.label}>One answer</span>
                <CodeEditor
                  languageId={content.languageId}
                  initialCode={exercise.referenceCode}
                  readOnly
                />
              </div>
            )}
            <div className={styles.yours}>
              <span className={`${styles.label} ${styles.labelStrong}`}>Your code</span>
              <CodeEditor
                languageId={content.languageId}
                initialCode={exercise.starterCode}
                blank="___"
                onChange={(c) => (code.current = c)}
                onSubmit={(c) => void check(c)}
              />
            </div>
          </section>
        )}

        {error && (
          <pre
            className={styles.message}
            role="alert"
          >
            {error}
          </pre>
        )}
        {exercise && result && result.outcome !== 'pass' && (
          <MissDetails
            exercise={exercise}
            result={result}
          />
        )}
        {result?.outcome === 'pass' && (
          <section
            className={styles.feedbackFluent}
            role="status"
          >
            <strong>Correct</strong>
          </section>
        )}

        {exercise && (
          <div className={styles.actions}>
            <button
              className="primary"
              disabled={busy}
              onClick={() => void check(code.current)}
            >
              {busy ? 'Checking…' : 'Check'} <kbd>⌘↵</kbd>
            </button>
            <button onClick={() => setShowAnswer(!showAnswer)}>
              {showAnswer ? 'Hide answer' : 'Show answer'}
            </button>
          </div>
        )}
      </main>
    </LanguagePage>
  );
}
