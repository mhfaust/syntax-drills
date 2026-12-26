import { spawn } from 'node:child_process';
import path from 'node:path';
import { createInterface } from 'node:readline';
import type { GradeResult } from '@/core/ports/language';
import { HARNESS_DIR } from '@/languages/java/harness/sourceHash';
import { compileArgs, type JavaPayload } from '@/languages/java/javaTemplate';

/* Node only: the Java grader on a real JDK, for tests and content checks. */

export type LocalJava = {
  /** Rejects if the exercise itself is broken, or runs on in a way the harness can't stop. */
  grade(payload: JavaPayload, code: string): Promise<GradeResult>;
  stop(): void;
};

/** Far more than any exercise needs, so reaching it means something never ends. */
const LIMIT_MS = 10_000;

/** `jdk` is from findJdk. After a rejection for running on, the JVM is gone. */
export function startLocalJava(jdk: string): LocalJava {
  const java = spawn(
    path.join(jdk, 'bin/java'),
    [
      /* The browser's cheerpjWorker.ts sets the same thing for CheerpJ. */
      '--add-exports',
      'jdk.compiler/com.sun.tools.javac.api=ALL-UNNAMED',
      '-cp',
      path.join(HARNESS_DIR, 'harness.jar'),
      'drill.Cli',
    ],
    { stdio: ['pipe', 'pipe', 'inherit'] },
  );
  const waiting: { resolve: (line: string) => void; reject: (error: Error) => void }[] = [];
  createInterface({ input: java.stdout }).on('line', (line) => waiting.shift()?.resolve(line));
  java.on('exit', () => {
    for (const { reject } of waiting.splice(0)) {
      reject(new Error('Java stopped'));
    }
  });

  return {
    async grade(payload, code) {
      if (java.exitCode !== null || java.signalCode !== null) {
        throw new Error('Java stopped');
      }
      let limit: NodeJS.Timeout | undefined;
      const line = await new Promise<string>((resolve, reject) => {
        waiting.push({ resolve, reject });
        const args = compileArgs(payload, code).map((a) => Buffer.from(a).toString('base64'));
        java.stdin.write(`${args.join(',')}\n`);
        limit = setTimeout(() => {
          reject(new Error(`Still running after ${LIMIT_MS / 1000} seconds`));
          java.kill('SIGKILL');
        }, LIMIT_MS);
      }).finally(() => clearTimeout(limit));
      if (line.startsWith('!')) {
        throw new Error(line.slice(1));
      }
      return JSON.parse(line) as GradeResult;
    },
    stop: () => java.kill(),
  };
}
