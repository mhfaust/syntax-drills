import { CodeEditor } from '@/app/editor/CodeEditor';
import { errorLabel, OUTCOME_LABEL } from '@/app/labels';
import { useServices } from '@/app/services';
import { DataTable } from '@/app/session/DataTable';
import styles from '@/app/session/session.module.css';
import type { Exercise } from '@/core/model/content';
import type { GradeResult } from '@/core/ports/language';

/** Why an answer didn't pass. */
export function MissDetails({ exercise, result }: { exercise: Exercise; result: GradeResult }) {
  const { content } = useServices();
  return (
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
      {exercise.testCode && (
        <div className={styles.testCode}>
          <span className={styles.label}>Code used to check your answer</span>
          <CodeEditor
            languageId={content.languageId}
            initialCode={exercise.testCode}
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
  );
}
