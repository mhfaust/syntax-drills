/*
 * Runs Java in the browser with CheerpJ, off the main thread. CheerpJ is free for personal use
 * when loaded from its own servers; hosting a copy needs a paid license.
 *
 * This is a classic worker, because CheerpJ loads with importScripts. It must stay a plain
 * script: with any import or export, even of a type, the dev server's version won't start. The
 * outer block keeps its names out of the global scope.
 */

declare function importScripts(url: string): void;
declare function cheerpjInit(options: {
  version: number;
  status: 'none';
  javaProperties: string[];
}): Promise<void>;
declare function cheerpOSAddStringFile(path: string, contents: Uint8Array): void;
declare function cheerpjRunLibrary(classPath: string): Promise<{
  drill: { Harness: Promise<Record<string, (...args: unknown[]) => Promise<unknown>>> };
}>;

{
  type WorkerRequest = import('@/languages/shared/workerProtocol').WorkerRequest<'java'>;
  type WorkerResponse = import('@/languages/shared/workerProtocol').WorkerResponse;

  const CHEERPJ_URL = 'https://cjrtnc.leaningtech.com/5.1/loader.js';
  /** CheerpJ's in-memory folder for files added from JavaScript. */
  const JAR_PATH = '/str/harness.jar';

  const JAVA_VERSION = 25;
  /**
   * What `--add-exports` sets on a normal JVM. The harness reuses one compiler through this
   * package, which Java otherwise hides (see Compiler.java).
   */
  const ALLOW_COMPILER_REUSE =
    'jdk.module.addexports.0=jdk.compiler/com.sun.tools.javac.api=ALL-UNNAMED';

  /* The DOM lib types `self` as Window; inside a worker it behaves like this. */
  const scope = self as unknown as Worker & { name: string };

  const ready = (async () => {
    importScripts(CHEERPJ_URL);
    const [jar] = await Promise.all([
      /* runnerPage.ts passes the harness's URL as the worker's name. */
      fetch(scope.name).then((response) => {
        if (!response.ok) {
          throw new Error(`Could not load the Java harness: ${response.status}`);
        }
        return response.arrayBuffer();
      }),
      cheerpjInit({
        version: JAVA_VERSION,
        status: 'none',
        javaProperties: [ALLOW_COMPILER_REUSE],
      }),
    ]);
    cheerpOSAddStringFile(JAR_PATH, new Uint8Array(jar));
    const library = await cheerpjRunLibrary(JAR_PATH);
    const harness = await library.drill.Harness;
    /* Grades a small exercise, so the learner's first isn't the slow one. */
    await harness['load']!();
    return harness;
  })();

  /** Java exceptions arrive as Java objects, whose toString is a promise. */
  async function describe(error: unknown): Promise<string> {
    try {
      return String(await (error as { toString(): string | Promise<string> }).toString());
    } catch {
      return 'Java failed';
    }
  }

  /* One at a time: the harness keeps what it compiled between calls. */
  let previous: Promise<void> = Promise.resolve();

  scope.onmessage = (event: MessageEvent<WorkerRequest>) => {
    previous = previous.then(() => answer(event.data));
  };

  async function answer(request: WorkerRequest): Promise<void> {
    let response: WorkerResponse;
    try {
      const harness = await ready;
      const result =
        request.type === 'load' ? null : String(await harness[request.method]!(...request.args));
      response = { id: request.id, ok: true, result };
    } catch (error) {
      response = { id: request.id, ok: false, error: await describe(error) };
    }
    scope.postMessage(response);
  }
}
