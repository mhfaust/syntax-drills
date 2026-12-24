import type { LanguageModule } from '@/core/ports/language';
import type { PyodideWorker } from '@/languages/pyodide/PyodideWorker';
import { loadPythonPack } from '@/languages/python/pythonContent';
import { PythonRuntime } from '@/languages/python/PythonRuntime';

/*
 * Python's content and runtime. The composition root imports this file dynamically, so the
 * content below is only downloaded when Python is opened.
 */
const files = import.meta.glob<string>(
  ['/content/python/core/**/*.yaml', '/content/python/core/overviews/*.md'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
);

export function createPython(pyodide: PyodideWorker): LanguageModule {
  return {
    content: loadPythonPack(Object.entries(files).map(([path, text]) => ({ path, text }))),
    runtime: new PythonRuntime(pyodide),
  };
}
