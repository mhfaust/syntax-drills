import type { PyodideAPI } from 'pyodide';
import { installSqlHarness, type SqlHarness } from '@/languages/sql/harness';
import drillSql from '@/languages/sql/harness/drill_sql.py?raw';

/** The SQL harness with its source bundled, for the Pyodide worker. */
export function installSqlWorkerHarness(pyodide: PyodideAPI): SqlHarness {
  return installSqlHarness(pyodide, drillSql);
}
