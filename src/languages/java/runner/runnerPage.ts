/*
 * The page that runs Java, in a hidden frame on its own address (see origins.ts). It starts the
 * worker and passes messages between it and the app. The app stops Java by removing the frame.
 */
import harnessUrl from '@/languages/java/harness/harness.jar?url';
import { RUNNER_CONNECT, RUNNER_READY, type RunnerMessage } from '@/languages/java/runner/messages';
import { appOrigin } from '@/languages/java/runner/origins';

const app = appOrigin(location, import.meta.env.VITE_APP_ORIGIN);

function connect(event: MessageEvent): void {
  const port = event.ports[0];
  if (
    event.origin !== app ||
    event.source !== window.parent ||
    event.data !== RUNNER_CONNECT ||
    !port
  ) {
    return;
  }
  window.removeEventListener('message', connect);

  const send = (message: RunnerMessage) => port.postMessage(message);
  /* A classic worker, since CheerpJ loads with importScripts. */
  const worker = new Worker(new URL('./cheerpjWorker.ts', import.meta.url), {
    /* The worker can't import the URL itself: a classic worker has no modules. */
    name: new URL(harnessUrl, location.href).href,
  });
  worker.onmessage = (e) => send({ type: 'message', data: e.data });
  worker.onerror = (e) => send({ type: 'error', message: e.message });
  port.onmessage = (e) => worker.postMessage(e.data);
}

window.addEventListener('message', connect);
window.parent.postMessage(RUNNER_READY, app);
