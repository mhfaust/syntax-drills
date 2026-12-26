/*
 * What the Java page and its worker may load and contact: this address and CheerpJ's servers.
 * The dev server sends it (vite.config.ts), and so does Vercel (vercel.json, kept the same by a
 * test). A worker follows the policy it was served with, not its page's, so both need it.
 */
const CHEERPJ = 'https://cjrtnc.leaningtech.com';

export const JAVA_CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  /* CheerpJ compiles Java to JavaScript and WebAssembly as it runs. */
  `script-src 'self' ${CHEERPJ} 'unsafe-eval' 'wasm-unsafe-eval'`,
  "worker-src 'self'",
  `connect-src 'self' ${CHEERPJ}`,
].join('; ');

/** The page, then the worker as the dev server and the build name it. */
export const JAVA_POLICY_PATHS =
  /^\/(java-runner\.html|src\/languages\/java\/runner\/cheerpjWorker\.ts|assets\/cheerpjWorker-[^/]*\.js)$/;
