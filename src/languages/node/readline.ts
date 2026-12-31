import EventEmitter from 'events/events.js';

/*
 * Stands in for reading a file line by line: `createReadStream` from node:fs, and
 * `createInterface` from node:readline. A file is read all at once, a moment after it's asked for,
 * which looks the same to a program as reading it in pieces.
 */

/** What the run needs to know about reading that happens later. */
type Later = {
  /** Runs something soon, which the program waits for before it ends. */
  run(work: () => void): void;
  /** Stops the program with an error that nothing in it handles. */
  fail(error: unknown): void;
};

type Encoding = string | { encoding?: string } | undefined;
type Read = (file: unknown, encoding?: string) => unknown;

/** Reading by event would need streams proper. */
const UNCOVERED = new Set(['data', 'end', 'readable']);

export function createLineReading(read: Read, later: Later) {
  class ReadStream extends EventEmitter {
    readonly file: unknown;
    readonly encoding: string | undefined;

    constructor(file: unknown, options: Encoding) {
      super();
      this.file = file;
      this.encoding = typeof options === 'string' ? options : options?.encoding;
    }

    override on(name: string, listener: (...args: unknown[]) => void): this {
      if (UNCOVERED.has(name)) {
        throw new TypeError(
          `These exercises don't cover the \`${name}\` event of a stream. Use \`for await\`.`,
        );
      }
      return super.on(name, listener);
    }

    async *[Symbol.asyncIterator]() {
      const chunk = await new Promise((resolve, reject) => {
        later.run(() => {
          try {
            resolve(read(this.file, this.encoding));
          } catch (error) {
            reject(error);
          }
        });
      });
      if ((chunk as { length: number }).length > 0) {
        yield chunk;
      }
    }
  }

  class Interface extends EventEmitter {
    private closed = false;
    /** Tells a `for await` loop that the file can't be read. */
    private reject: ((error: unknown) => void) | undefined;

    constructor(input: ReadStream) {
      super();
      later.run(() => this.start(input));
    }

    private start(input: ReadStream) {
      let text: string;
      try {
        text = String(read(input.file, 'utf8'));
      } catch (error) {
        const handled = input.listenerCount('error') > 0;
        if (handled) {
          input.emit('error', error);
        }
        if (this.reject) {
          this.reject(error);
        } else if (!handled) {
          later.fail(error);
        }
        return;
      }
      const lines = text.split(/\r\n|\n|\r/);
      if (lines.at(-1) === '') {
        lines.pop();
      }
      for (const line of lines) {
        if (this.closed) {
          return;
        }
        this.emit('line', line);
      }
      this.close();
    }

    close() {
      if (!this.closed) {
        this.closed = true;
        this.emit('close');
      }
    }

    /** Like Node's, it only gets lines from now on, and never ends if they have all been read. */
    [Symbol.asyncIterator]() {
      const lines: string[] = [];
      this.on('line', (line: string) => lines.push(line));
      const read = new Promise<void>((resolve, reject) => {
        this.once('close', resolve);
        this.reject = reject;
      });
      return (async function* () {
        await read;
        yield* lines;
      })();
    }
  }

  return {
    createReadStream: (file: unknown, options?: Encoding) => new ReadStream(file, options),
    createInterface({ input }: { input?: unknown } = {}) {
      if (!(input instanceof ReadStream)) {
        throw new TypeError('`input` must be a stream, such as `createReadStream(file)`.');
      }
      return new Interface(input);
    },
  };
}
