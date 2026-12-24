/*
 * Compiles the Java harness into the jar the browser loads. Run with `npm run build-java-harness`
 * after changing src/languages/java/harness/src. Needs JDK 25. The jar is committed, so
 * nobody else does; a test fails if it's out of date.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { findJdk, JAVA_VERSION } from '@/languages/java/harness/findJdk';
import { HARNESS_DIR, harnessSourceHash } from '@/languages/java/harness/sourceHash';

const jdk = findJdk();
if (jdk === null) {
  console.error(`Needs JDK ${JAVA_VERSION}. Install it, or point JAVA_HOME at it.`);
  process.exit(1);
}
const tool = (name: string) => path.join(jdk, 'bin', name);

const sources = path.join(HARNESS_DIR, 'src/drill');
const out = mkdtempSync(path.join(tmpdir(), 'java-harness-'));
try {
  const files = readdirSync(sources).map((name) => path.join(sources, name));
  execFileSync(tool('javac'), ['-Xlint:all', '-Werror', '-d', out, ...files], {
    stdio: 'inherit',
  });
  const jar = path.join(HARNESS_DIR, 'harness.jar');
  execFileSync(tool('jar'), ['--create', '--file', jar, '--no-manifest', '-C', out, '.']);
  writeFileSync(path.join(HARNESS_DIR, 'harness.jar.sources.txt'), `${harnessSourceHash()}\n`);
  console.log(`Built ${path.relative(process.cwd(), jar)}`);
} finally {
  rmSync(out, { recursive: true });
}
