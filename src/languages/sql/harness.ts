import type { PyodideAPI } from 'pyodide';
import type { GradeResult } from '@/core/ports/language';
import { installModules } from '@/languages/pyodide/installModules';
import type { SqlPayload } from '@/languages/sql/sqlTemplate';

/*
 * Installs the SQL grader into a Pyodide instance. Shared by the browser worker and Node, which
 * load drill_sql.py differently (Vite ?raw import vs. the filesystem).
 */
export type SqlHarness = { grade(payload: SqlPayload, code: string): GradeResult };

export function installSqlHarness(pyodide: PyodideAPI, source: string): SqlHarness {
  const call = installModules(pyodide, { drill_sql: source }, 'drill_sql');
  return { grade: (payload, code) => call('grade_json', { payload, code }) as GradeResult };
}
