import type { PyodideAPI } from 'pyodide';
import { installHarness, type Harness } from '@/languages/python/harness';
import drillErrors from '@/languages/python/harness/drill_errors.py?raw';
import drillGen from '@/languages/python/harness/drill_gen.py?raw';
import drillHarness from '@/languages/python/harness/drill_harness.py?raw';
import drillIdioms from '@/languages/python/harness/drill_idioms.py?raw';

/** The Python harness with its sources bundled, for the Pyodide worker. */
export function installPythonHarness(pyodide: PyodideAPI): Harness {
  return installHarness(pyodide, {
    drill_gen: drillGen,
    drill_errors: drillErrors,
    drill_idioms: drillIdioms,
    drill_harness: drillHarness,
  });
}
