/*
 * What the APIs share. They take and return web-standard requests, so the dev server and Vercel
 * can both run them. Never log a request's body or its Authorization header.
 */
export type Api = (request: Request) => Promise<Response>;

/** A reply other than success. Its code and message are sent to the browser. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Turns what goes wrong into a reply. `name` is for the server's own log. */
export function withErrors(name: string, handle: Api): Api {
  return async (request) => {
    try {
      return await handle(request);
    } catch (error) {
      if (error instanceof ApiError) {
        const { status, code, message } = error;
        return json(status, { error: { code, message } });
      }
      console.error(`${name}:`, error);
      return json(500, { error: { code: 'internal', message: 'Something went wrong.' } });
    }
  };
}

export const NO_STORE = { 'Cache-Control': 'no-store' };

export function json(status: number, body: unknown): Response {
  return Response.json(body, { status, headers: NO_STORE });
}

/** Stops reading as soon as the body is too large, whatever its Content-Length says. */
export async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.length;
    if (size > maxBytes) {
      throw new ApiError(413, 'too_large', 'That is too much to send at once.');
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new ApiError(400, 'invalid', "The body isn't JSON.");
  }
}
