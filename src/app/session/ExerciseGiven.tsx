import { CodeEditor } from '@/app/editor/CodeEditor';
import { useServices } from '@/app/services';
import { DataTable } from '@/app/session/DataTable';
import styles from '@/app/session/session.module.css';
import type { Exercise } from '@/core/model/content';

/** What an exercise starts from: tables, files and code. */
export function ExerciseGiven({ exercise }: { exercise: Exercise }) {
  const { content } = useServices();
  return (
    <>
      {exercise.tables !== undefined && exercise.tables.length > 0 && (
        <div className={styles.given}>
          <span className={styles.label}>Tables</span>
          <div className={styles.tables}>
            {exercise.tables.map(({ name, columns, rows }) => (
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

      {exercise.files !== undefined && exercise.files.length > 0 && (
        <div className={styles.given}>
          <span className={styles.label}>Files here</span>
          <div className={styles.files}>
            {exercise.files.map(({ name, text }) => (
              <figure key={name}>
                <figcaption>{name}</figcaption>
                <pre>{text}</pre>
              </figure>
            ))}
          </div>
        </div>
      )}

      {exercise.setup && (
        <div className={styles.given}>
          <span className={styles.label}>Given (already included)</span>
          <CodeEditor
            languageId={content.languageId}
            initialCode={exercise.setup}
            readOnly
          />
        </div>
      )}
    </>
  );
}
