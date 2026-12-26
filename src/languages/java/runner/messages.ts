/** The Java page's address, on the Java origin. */
export const RUNNER_PATH = '/java-runner.html';

/** The Java page sends this once it's listening. The app answers with a message port. */
export const RUNNER_READY = 'syntax-drills/java-ready';
export const RUNNER_CONNECT = 'syntax-drills/java-connect';

/** What comes back through the port. The app sends the worker's requests as they are. */
export type RunnerMessage = { type: 'message'; data: unknown } | { type: 'error'; message: string };
