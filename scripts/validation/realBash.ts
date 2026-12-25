import { execFile, execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { BashCase } from '@/languages/bash/bashTemplate';
import { buildScript, readResults, type Run } from '@/languages/bash/script';

/*
 * Runs our own solutions and examples in the real bash, since the browser's interpreter only
 * imitates it. Never runs a learner's code.
 */

export type RealBash = { path: string; version: string };

/** The newest bash on this computer, or null. macOS comes with 3.2, and Homebrew has 5. */
export function findBash(): RealBash | null {
  const found = ['/opt/homebrew/bin/bash', '/usr/local/bin/bash', '/usr/bin/bash', '/bin/bash']
    .filter((file) => existsSync(file))
    .map((file) => ({
      path: file,
      version: execFileSync(file, ['-c', 'echo "${BASH_VERSINFO[0]}.${BASH_VERSINFO[1]}"'], {
        encoding: 'utf8',
      }).trim(),
    }));
  return found.sort((a, b) => Number(b.version) - Number(a.version))[0] ?? null;
}

export async function runInRealBash(
  bash: RealBash,
  given: BashCase,
  vars: string[],
  code: string,
): Promise<Run> {
  const root = await mkdtemp(path.join(tmpdir(), 'drill-bash-'));
  try {
    const [work, results] = [path.join(root, 'work'), path.join(root, 'results')];
    await Promise.all([mkdir(work), mkdir(results)]);
    await Promise.all(given.files.map(({ name, text }) => writeFile(path.join(work, name), text)));
    const script = path.join(root, 'script');
    await writeFile(script, buildScript(given, vars, code, results));
    const { stdout, stderr } = await new Promise<{ stdout: string; stderr: string }>((resolve) => {
      execFile(
        bash.path,
        ['--noprofile', '--norc', script],
        {
          cwd: work,
          env: { PATH: '/usr/bin:/bin', HOME: work, LC_ALL: 'C' },
          timeout: 5000,
        },
        /* A failing exit status is fine: the results say whether it finished. */
        (_error, out, err) => resolve({ stdout: out, stderr: err }),
      );
    });
    const names = (await readdir(work)).sort();
    const files = await Promise.all(
      names.map(async (name) => ({ name, text: await readFile(path.join(work, name), 'utf8') })),
    );
    const read = (name: string) => readFile(path.join(results, name), 'utf8').catch(() => null);
    return { stdout, stderr, files, ...(await readResults(vars, given.calls, read)) };
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
