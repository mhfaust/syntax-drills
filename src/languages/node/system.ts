import type { FormatInputPathObject } from 'node:path';
import EventEmitter from 'events/events.js';
import { memfs } from 'memfs';
import pathBrowserify from 'path-browserify';
import type { TextFile } from '@/core/model/content';
import type { Start } from '@/languages/node/nodeGenerators';
import { createLineReading } from '@/languages/node/readline';

/*
 * What a Node program can use here: files in memory and stand-ins for a few of Node's modules,
 * since a browser has none. `npm run validate-content` compares them with the real Node.
 */

/** The folder a program runs in. */
export const HOME = '/work';

type Functions = Record<string, unknown>;

/** Modules by the name they're imported by. `default` is what `import x from` gives. */
export type Modules = Record<string, Functions>;

export type System = {
  modules: Modules;
  /** Names that need no import. */
  globals: Record<string, unknown>;
  /**
   * Whether a file is still being read or written. Node also waits for those before it ends.
   * Throws an error from that work which nothing handled.
   */
  isBusy(): boolean;
  /** Every file in the program's folder, by name. */
  readFiles(): TextFile[];
  /** Every folder in it. */
  readFolders(): string[];
  /** 0 unless the program set another. */
  exitCode(): number;
  /** Whether it called `process.exit`, which stops it by throwing. */
  exited(): boolean;
};

export function createSystem(
  files: readonly TextFile[],
  { args = [], env = {} }: Start = {},
): System {
  let exited = false;
  const process = {
    cwd: () => HOME,
    platform: 'linux',
    /* Like Node's, it only holds text. */
    env: new Proxy<Record<string, string>>(
      { ...env },
      { set: (target, name, value) => Reflect.set(target, name, String(value)) },
    ),
    argv: ['/usr/local/bin/node', `${HOME}/app.js`, ...args],
    exitCode: undefined as number | undefined,
    exit(code?: number) {
      process.exitCode = code ?? process.exitCode;
      exited = true;
      throw new Error('process.exit');
    },
  };
  const { fs } = memfs({}, { process: process as unknown as NodeJS.Process });
  fs.mkdirSync(HOME, { recursive: true });
  for (const { name, text } of files) {
    fs.mkdirSync(pathBrowserify.dirname(`${HOME}/${name}`), { recursive: true });
    fs.writeFileSync(`${HOME}/${name}`, text);
  }

  /* In memfs, listing a relative path with `recursive` gives absolute paths. */
  const { readdir } = fs.promises;
  const { readdirSync } = fs;
  const listed = (folder: unknown, options: unknown) =>
    typeof folder === 'string' && (options as { recursive?: boolean } | null)?.recursive ?
      pathBrowserify.resolve(HOME, folder)
    : folder;
  Object.assign(fs.promises, {
    readdir: (folder: never, options: never) => readdir(listed(folder, options) as never, options),
  });
  Object.assign(fs, {
    readdirSync: (folder: never, options: never) =>
      readdirSync(listed(folder, options) as never, options),
  });

  let pending = 0;
  const tracked =
    (run: (...args: unknown[]) => unknown) =>
    (...args: unknown[]) => {
      const result = run(...args);
      if (result instanceof Promise) {
        pending += 1;
        const done = () => {
          pending -= 1;
        };
        result.then(done, done);
      }
      return result;
    };
  const promises = mapFunctions(fs.promises as unknown as Functions, tracked);
  const sync = Object.entries(fs).filter(([name]) => name.endsWith('Sync'));
  const callbacks = mapFunctions(promises, (_, name) => () => {
    throw new TypeError(
      `\`${name}\` in \`node:fs\` takes a callback, which these exercises don't cover. Import it from \`node:fs/promises\` to use \`await\`.`,
    );
  });

  let unhandled: { error: unknown } | undefined;
  const { createReadStream, createInterface } = createLineReading(
    (file, encoding) => fs.readFileSync(file as string, encoding as BufferEncoding),
    {
      run(work) {
        pending += 1;
        setTimeout(() => {
          try {
            work();
          } catch (error) {
            unhandled ??= { error };
          }
          pending -= 1;
        });
      },
      fail(error) {
        unhandled ??= { error };
      },
    },
  );
  const readline = withDefault({ createInterface });

  const list = (isWanted: (name: string) => boolean) =>
    (fs.readdirSync(HOME, { recursive: true }) as string[]).filter(isWanted).sort();
  const isFolder = (name: string) => fs.statSync(`${HOME}/${name}`).isDirectory();

  return {
    modules: withPlainNames({
      'node:fs/promises': withDefault(promises),
      'node:fs': withDefault({
        ...callbacks,
        ...Object.fromEntries(sync),
        createReadStream,
        promises,
      }),
      'node:readline': readline,
      'node:readline/promises': readline,
      'node:path': withDefault(createPath()),
      'node:events': { EventEmitter, once: EventEmitter.once, default: EventEmitter },
      'node:process': { ...process, default: process },
      'node:url': withDefault({ URL, URLSearchParams }),
    }),
    globals: {
      process,
      require: () => {
        throw new Error('`require` is only for CommonJS files. Use `import` here.');
      },
    },
    isBusy() {
      if (unhandled) {
        throw unhandled.error;
      }
      return pending > 0;
    },
    readFiles: () =>
      list((name) => !isFolder(name)).map((name) => ({
        name,
        text: fs.readFileSync(`${HOME}/${name}`, 'utf8') as string,
      })),
    readFolders: () => list(isFolder),
    exitCode: () => Number(process.exitCode ?? 0),
    exited: () => exited,
  };
}

function mapFunctions(
  functions: Functions,
  change: (run: (...args: unknown[]) => unknown, name: string) => unknown,
): Functions {
  return Object.fromEntries(
    Object.entries(functions)
      .filter(([, value]) => typeof value === 'function')
      .map(([name, run]) => [name, change(run as () => unknown, name)]),
  );
}

const withDefault = (module: Functions): Functions => ({ ...module, default: module });

/** Node takes `fs` for `node:fs` too. */
const withPlainNames = (modules: Modules): Modules => ({
  ...modules,
  ...Object.fromEntries(
    Object.entries(modules).map(([name, module]) => [name.replace('node:', ''), module]),
  ),
});

/**
 * path-browserify asks a global `process` for the current folder, which a browser doesn't have.
 * It is also older than Node's `format`, which adds the dot to an extension without one.
 */
function createPath(): Functions {
  const { join, dirname, basename, extname, normalize, isAbsolute, parse, sep, delimiter } =
    pathBrowserify;
  const resolve = (...paths: string[]) => pathBrowserify.resolve(HOME, ...paths);
  const relative = (from: string, to: string) =>
    pathBrowserify.relative(resolve(from), resolve(to));
  const format = (parts: FormatInputPathObject) =>
    pathBrowserify.format({ ...parts, ext: parts.ext?.replace(/^(?=[^.])/, '.') });
  const taken = { join, dirname, basename, extname, normalize, isAbsolute, parse, sep, delimiter };
  return { ...taken, resolve, relative, format };
}
