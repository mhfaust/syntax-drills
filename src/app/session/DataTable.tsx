import styles from '@/app/session/dataTable.module.css';
import type { Cell } from '@/core/model/content';

type Props = {
  caption: string;
  columns: readonly string[];
  rows: readonly (readonly Cell[])[];
};

/** Rows of a database table or a query's result. */
export function DataTable({ caption, columns, rows }: Props) {
  /* Numbers line up on the right, under a heading that does too. */
  const align = columns.map((_, c) => {
    const cells = rows.map((row) => row[c]).filter((cell) => cell !== null);
    return cells.length > 0 && cells.every((cell) => typeof cell === 'number') ?
        styles.number
      : undefined;
  });
  return (
    <div className={styles.scroll}>
      <table className={styles.table}>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {/* A result can have two columns with the same name. */}
            {columns.map((column, c) => (
              <th
                key={c}
                scope="col"
                className={align[c]}
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, c) => (
                <td
                  key={c}
                  className={align[c]}
                >
                  {cell === null ?
                    <span className={styles.missing}>NULL</span>
                  : cell}
                </td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td
                colSpan={columns.length}
                className={styles.missing}
              >
                No rows
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
