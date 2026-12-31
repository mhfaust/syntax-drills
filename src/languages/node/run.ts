import type { TextFile } from '@/core/model/content';
import { runJs, type Run } from '@/languages/javascript/run';
import { parseJs } from '@/languages/javascript/syntax';
import { hoistImports, MODULES } from '@/languages/node/imports';
import type { NodeCase } from '@/languages/node/nodeTemplate';
import { createSystem } from '@/languages/node/system';
import { codeBefore } from '@/languages/shared/renderTemplate';

export type NodeRun = Run & {
  /** Every file left behind. */
  files: TextFile[];
  /** Every folder left behind. */
  folders: string[];
  exitCode: number;
};

/** What a run starts from. */
export type Given = Pick<NodeCase, 'setup' | 'testCode' | 'files' | 'args' | 'env'>;

/** Runs code in one of an exercise's cases, with files and modules of its own. */
export async function runNode(
  given: Given,
  code: string,
  expressions: readonly string[] = [],
  extra: Record<string, unknown> = {},
): Promise<NodeRun> {
  const system = createSystem(given.files, given);
  const before = codeBefore(given);
  const [first, own] = [before, code].map((part) => hoistImports(part, parseJs(part))) as [
    ReturnType<typeof hoistImports>,
    ReturnType<typeof hoistImports>,
  ];
  const run = await runJs(
    `${first.declarations}${own.declarations}${first.rest}`,
    own.rest,
    expressions,
    { ...system.globals, [MODULES]: system.modules, ...extra },
    system.isBusy,
  );
  return {
    ...run,
    /* Stopping early isn't an error. */
    error: system.exited() ? undefined : run.error,
    files: system.readFiles(),
    folders: system.readFolders(),
    exitCode: system.exitCode(),
  };
}
