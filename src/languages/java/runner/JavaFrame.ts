import {
  RUNNER_CONNECT,
  RUNNER_PATH,
  RUNNER_READY,
  type RunnerMessage,
} from '@/languages/java/runner/messages';
import type { WorkerLike } from '@/languages/shared/HarnessWorker';

/** The page is tiny, so this only runs out when its address is wrong or unreachable. */
const READY_TIMEOUT_MS = 20_000;

/** Stands in for the CheerpJ worker, which runs inside a hidden frame on another address. */
export class JavaFrame implements WorkerLike {
  onmessage: WorkerLike['onmessage'] = null;
  onerror: WorkerLike['onerror'] = null;
  private readonly frame = document.createElement('iframe');
  private readonly channel = new MessageChannel();
  private readonly origin: string;
  private readonly readyTimer: ReturnType<typeof setTimeout>;

  constructor(origin: string) {
    this.origin = origin;
    this.channel.port1.onmessage = (event: MessageEvent<RunnerMessage>) => {
      if (event.data.type === 'message') {
        this.onmessage?.(new MessageEvent('message', { data: event.data.data }));
      } else {
        this.fail(event.data.message);
      }
    };
    window.addEventListener('message', this.connect);
    this.readyTimer = setTimeout(() => {
      this.fail(`Java's page at ${origin} didn't answer`);
    }, READY_TIMEOUT_MS);
    this.frame.hidden = true;
    this.frame.title = 'Java runner';
    this.frame.src = origin + RUNNER_PATH;
    document.body.append(this.frame);
  }

  /** Messages sent before the page is ready wait in the channel. */
  postMessage(message: unknown): void {
    this.channel.port1.postMessage(message);
  }

  /** Removing the frame stops its worker, even one stuck in a loop. */
  terminate(): void {
    clearTimeout(this.readyTimer);
    window.removeEventListener('message', this.connect);
    this.channel.port1.close();
    this.frame.remove();
  }

  private fail(message: string): void {
    this.onerror?.(new ErrorEvent('error', { message }));
  }

  private readonly connect = (event: MessageEvent): void => {
    const page = this.frame.contentWindow;
    if (
      !page ||
      event.source !== page ||
      event.origin !== this.origin ||
      event.data !== RUNNER_READY
    ) {
      return;
    }
    clearTimeout(this.readyTimer);
    window.removeEventListener('message', this.connect);
    page.postMessage(RUNNER_CONNECT, this.origin, [this.channel.port2]);
  };
}
