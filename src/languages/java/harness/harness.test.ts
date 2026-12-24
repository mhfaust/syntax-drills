import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GRADING_CASES } from '@/languages/java/harness/gradingCases';
import { findJdk, JAVA_VERSION } from '@/languages/java/harness/findJdk';
import { startLocalJava, type LocalJava } from '@/languages/java/harness/localJava';
import { HARNESS_DIR, harnessSourceHash } from '@/languages/java/harness/sourceHash';

it('harness.jar is up to date (npm run build-java-harness)', () => {
  const built = readFileSync(path.join(HARNESS_DIR, 'harness.jar.sources.txt'), 'utf8').trim();
  expect(built).toBe(harnessSourceHash());
});

const jdk = findJdk();

/* Runs the harness the browser uses, on a real JDK. Skipped on machines without one. */
describe.skipIf(jdk === null)(`the Java grader (JDK ${JAVA_VERSION})`, () => {
  let java: LocalJava;
  beforeAll(() => {
    java = startLocalJava(jdk!);
  });
  afterAll(() => java.stop());

  it.each(GRADING_CASES)('$name → $expected.outcome', async ({ payload, code, expected }) => {
    const result = await java.grade(payload, code);
    const { message, ...rest } = expected;
    expect(result).toMatchObject(rest);
    if (message !== undefined) {
      expect(result.message).toContain(message);
    }
  });

  it('gives the same grade every time, though the compiler is reused', async () => {
    for (const { payload, code, expected } of GRADING_CASES) {
      if (expected.outcome !== 'timeout') {
        const first = await java.grade(payload, code);
        expect(await java.grade(payload, code)).toEqual(first);
        expect(await java.grade(payload, code)).toEqual(first);
      }
    }
  });

  it('reports a broken exercise instead of blaming the learner', async () => {
    const { payload } = GRADING_CASES[0]!;
    await expect(java.grade({ ...payload, solution: 'int total = ;' }, '')).rejects.toThrow(
      "reference solution doesn't compile",
    );
    await expect(
      java.grade({ ...payload, solution: 'int total = nums[9];' }, 'int total = 1;'),
    ).rejects.toThrow('reference solution failed');
  });
});
