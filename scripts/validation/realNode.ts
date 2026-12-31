import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { TextFile } from '@/core/model/content';
import { joinCode } from '@/languages/javascript/run';
import type { Given } from '@/languages/node/run';
import { HOME } from '@/languages/node/system';
import { codeBefore } from '@/languages/shared/renderTemplate';

/*
 * Runs our own solutions and examples as real Node programs, since the browser only has stand-ins
 * for Node's modules. Never runs a learner's code.
 */

/** One line whatever its length, since the real folder's name is longer than the one here. */
export const INSPECT = { depth: 9, breakLength: 1e9 };

export type RealRun = {
  stdout: string;
  /** What each expression gave, as `util.inspect` shows it. */
  values: string[];
  files: TextFile[];
  folders: string[];
  exitCode: number;
  /** What Node printed about an error, or nothing. */
  stderr: string;
};

export async function runInRealNode(
  given: Given,
  code: string,
  expressions: readonly string[],
): Promise<RealRun> {
  /* The real path, since that is what process.cwd() gives, and /tmp is a link on macOS. */
  const root = await realpath(await mkdtemp(path.join(tmpdir(), 'drill-node-')));
  try {
    const [work, results] = [path.join(root, 'work'), path.join(root, 'results.json')];
    await mkdir(work);
    await Promise.all(
      given.files.map(async ({ name, text }) => {
        const file = path.join(work, name);
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(file, text);
      }),
    );
    /* Like in the browser, the expressions wait until the program has nothing left to do. */
    const program = `import { inspect as $inspect } from 'node:util';
import { writeFileSync as $save } from 'node:fs';
${joinCode(codeBefore(given), code)}
;process.once('beforeExit', async () => {
  const values = [];
${expressions.map((expression) => `values.push($inspect([(${expression}\n)], ${JSON.stringify(INSPECT)}));`).join('\n')}
  $save(${JSON.stringify(results)}, JSON.stringify(values));
});`;
    const script = path.join(root, 'program.mjs');
    await writeFile(script, program);
    const { exitCode, stdout, stderr } = await new Promise<
      Pick<RealRun, 'exitCode' | 'stdout' | 'stderr'>
    >((resolve) => {
      execFile(
        process.execPath,
        [script, ...(given.args ?? [])],
        { cwd: work, env: { ...given.env }, timeout: 5000 },
        (error, out, err) =>
          resolve({ exitCode: Number(error?.code ?? 0), stdout: out, stderr: err }),
      );
    });
    const entries = await readdir(work, { recursive: true, withFileTypes: true });
    const list = (wanted: typeof entries) =>
      wanted.map((entry) => path.relative(work, path.join(entry.parentPath, entry.name))).sort();
    const names = list(entries.filter((entry) => entry.isFile()));
    const files = await Promise.all(
      names.map(async (name) => ({ name, text: await readFile(path.join(work, name), 'utf8') })),
    );
    const values = await readFile(results, 'utf8').catch(() => null);
    const run = {
      stdout,
      values: values === null ? [] : (JSON.parse(values) as string[]),
      files,
      folders: list(entries.filter((entry) => entry.isDirectory())),
      exitCode,
      stderr: values === null && stderr === '' ? 'It never finished.' : stderr,
    };
    return JSON.parse(JSON.stringify(run).replaceAll(work, HOME)) as RealRun;
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
