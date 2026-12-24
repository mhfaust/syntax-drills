import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* Node only: used to build the harness jar, and to test that it's up to date. */

export const HARNESS_DIR = path.dirname(fileURLToPath(import.meta.url));

export function harnessSourceHash(): string {
  const dir = path.join(HARNESS_DIR, 'src/drill');
  const hash = createHash('sha256');
  for (const name of readdirSync(dir).sort()) {
    hash.update(`${name}\n`).update(readFileSync(path.join(dir, name)));
  }
  return hash.digest('hex');
}
