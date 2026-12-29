import type { WorkerRequest, WorkerResponse } from '@/languages/shared/workerProtocol';
import { createTypeChecker } from '@/languages/typescript/compiler';
import { gradeTs } from '@/languages/typescript/harness';
import { LIBS } from '@/languages/typescript/libs';
import type { TsPayload } from '@/languages/typescript/tsTemplate';

/* The DOM lib types `self` as Window; inside a worker it behaves like this. */
const scope = self as unknown as Worker;

/* A promise the learner's code left to fail by itself mustn't look like a broken worker. */
scope.addEventListener('error', (event) => event.preventDefault());
self.addEventListener('unhandledrejection', (event) => event.preventDefault());

const checkTypes = createTypeChecker(LIBS);

scope.onmessage = async (event: MessageEvent<WorkerRequest<'typescript'>>) => {
  const request = event.data;
  let response: WorkerResponse;
  try {
    let result: unknown = null;
    if (request.type === 'load') {
      /* The first check reads the whole library, so it's done before anything is timed. */
      checkTypes('[1].map(String);').types();
    } else {
      result = await gradeTs(checkTypes, ...(request.args as [TsPayload, string]));
    }
    response = { id: request.id, ok: true, result };
  } catch (error) {
    response = { id: request.id, ok: false, error: String(error) };
  }
  scope.postMessage(response);
};
