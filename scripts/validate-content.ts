/*
 * Checks every language's content before it ships. Run with `npm run validate-content`, or
 * `npm run validate-content sql` for one language.
 *
 * validation/sharedChecks.ts has the checks all languages go through; validation/<language>.ts
 * supplies that language's grader and overview checks. Adding a language adds a line below.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bashValidator } from './validation/bash';
import { javaValidator } from './validation/java';
import { javascriptValidator } from './validation/javascript';
import { nodeValidator } from './validation/node';
import { pythonValidator } from './validation/python';
import { sqlValidator } from './validation/sql';
import { typescriptValidator } from './validation/typescript';
import {
  checkOverviews,
  checkStructure,
  checkTemplates,
  SEEDS,
  type Report,
} from './validation/sharedChecks';
import type { ContentFile, LanguageValidator } from './validation/validator';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

type CreateValidator = (root: string, files: ContentFile[]) => Promise<LanguageValidator>;

const packs: { dir: string; create: CreateValidator }[] = [
  { dir: 'content/python/core', create: pythonValidator },
  { dir: 'content/java/core', create: javaValidator },
  { dir: 'content/sql/core', create: sqlValidator },
  { dir: 'content/bash/core', create: bashValidator },
  { dir: 'content/javascript/core', create: javascriptValidator },
  { dir: 'content/typescript/core', create: typescriptValidator },
  { dir: 'content/node/core', create: nodeValidator },
];

const only = process.argv[2];
const chosen = packs.filter(({ dir }) => only === undefined || dir.split('/')[1] === only);
if (chosen.length === 0) {
  console.error(`No content for ${only}`);
  process.exit(1);
}

function readTree(dir: string): ContentFile[] {
  return readdirSync(path.join(root, dir), { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && /\.(yaml|md)$/.test(entry.name))
    .map((entry) => {
      const file = path.join(entry.parentPath, entry.name);
      return { path: path.relative(root, file), text: readFileSync(file, 'utf8') };
    });
}

let failed = false;
for (const { dir, create } of chosen) {
  const files = readTree(dir);
  const validator = await create(root, files);
  const report: Report = { errors: [], warnings: [] };
  checkStructure(validator, files, report);
  await checkTemplates(validator, report);
  const examples = await checkOverviews(validator, report);
  validator.stop?.();

  for (const w of report.warnings) {
    console.warn(`warning: ${w}`);
  }
  for (const e of report.errors) {
    console.error(`error: ${e}`);
  }
  const { languageName, skills, templates } = validator.content;
  console.log(
    `\n${languageName}: ${skills.length} skills, ${templates.length} templates, ` +
      `${SEEDS} seeds each, ${examples} reference examples: ` +
      `${report.errors.length} errors, ${report.warnings.length} warnings`,
  );
  failed ||= report.errors.length > 0;
}
process.exit(failed ? 1 : 0);
