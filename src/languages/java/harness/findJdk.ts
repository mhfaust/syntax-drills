import { execFileSync } from 'node:child_process';
import path from 'node:path';

/* Node only: finds a JDK for building and testing the harness. */

/** The version CheerpJ runs (see cheerpjWorker.ts). Another one could accept different syntax. */
export const JAVA_VERSION = 25;

/**
 * The home of a JDK of that version, or null. Looks beyond `java` on the PATH, so that can stay
 * on whatever version other projects need.
 */
export function findJdk(): string | null {
  const homes = [
    process.env['JAVA_HOME'],
    `/opt/homebrew/opt/openjdk@${JAVA_VERSION}`,
    `/usr/local/opt/openjdk@${JAVA_VERSION}`,
    `/usr/lib/jvm/java-${JAVA_VERSION}-openjdk`,
    javaHomeOnPath(),
  ];
  return homes.find((home) => home && versionOf(home) === JAVA_VERSION) ?? null;
}

function versionOf(home: string): number | null {
  const output = run(path.join(home, 'bin/javac'), ['--version']);
  const major = /^javac (\d+)/.exec(output ?? '')?.[1];
  return major === undefined ? null : Number(major);
}

function javaHomeOnPath(): string | undefined {
  const output = run('java', ['-XshowSettings:properties', '-version']);
  return /java\.home = (.+)/.exec(output ?? '')?.[1];
}

/** Everything the command printed, or null if it couldn't run. */
function run(command: string, args: string[]): string | null {
  try {
    return execFileSync('sh', ['-c', '"$0" "$@" 2>&1', command, ...args], { encoding: 'utf8' });
  } catch {
    return null;
  }
}
