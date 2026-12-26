import type { BashPayload } from '@/languages/bash/bashTemplate';
import { gradeBash } from '@/languages/bash/harness';
import type { WorkerRequest, WorkerResponse } from '@/languages/shared/workerProtocol';

/* The DOM lib types `self` as Window; inside a worker it behaves like this. */
const scope = self as unknown as Worker;

scope.onmessage = async (event: MessageEvent<WorkerRequest<'bash'>>) => {
  const request = event.data;
  let response: WorkerResponse;
  try {
    const result =
      request.type === 'load' ? null : await gradeBash(...(request.args as [BashPayload, string]));
    response = { id: request.id, ok: true, result };
  } catch (error) {
    response = { id: request.id, ok: false, error: String(error) };
  }
  scope.postMessage(response);
};
