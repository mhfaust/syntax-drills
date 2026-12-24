import type { PyodideAPI } from 'pyodide';

const DIR = '/home/pyodide';

/**
 * Makes Python modules importable, by name and source. Returns a way to call the functions of
 * `entry`, which take and return JSON strings.
 */
export function installModules<Name extends string>(
  pyodide: PyodideAPI,
  sources: Record<Name, string>,
  entry: Name,
): (fn: string, request: unknown) => unknown {
  for (const [name, source] of Object.entries<string>(sources)) {
    pyodide.FS.writeFile(`${DIR}/${name}.py`, source);
  }
  pyodide.runPython(
    `import sys\nif ${JSON.stringify(DIR)} not in sys.path: sys.path.insert(0, ${JSON.stringify(DIR)})`,
  );
  const module = pyodide.pyimport(entry);
  return (fn, request) => JSON.parse(module[fn](JSON.stringify(request)) as string) as unknown;
}
