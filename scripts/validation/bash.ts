import { findBash, runInRealBash } from './realBash';
import type { ContentFile, LanguageValidator } from './validator';
import { loadBashPack } from '@/languages/bash/bashContent';
import {
  instantiateBash,
  renderTraps,
  type BashPayload,
  type BashTemplateSpec,
} from '@/languages/bash/bashTemplate';
import { findSyntaxError, gradeBash, runInBash } from '@/languages/bash/harness';
import type { Run } from '@/languages/bash/script';

/*
 * Bash's side of the content checks, with the interpreter the browser uses. Every solution and
 * example also runs in the real bash on this computer, and must do the same there.
 *
 * Overviews: each ```bash block is a script of its own, run in an empty folder. `# → text` shows
 * a line it prints, either after the command or on lines below it, and every line must be shown.
 * ```bash form blocks show the shape of the syntax with placeholder names, so they are only parsed.
 */

const SHOWN = /(?:^|\s)# →(?: (.*))?$/;

export async function bashValidator(
  _root: string,
  files: ContentFile[],
): Promise<LanguageValidator> {
  const real = findBash();
  if (real === null) {
    console.warn('warning: no bash on this computer, so solutions only ran in just-bash');
  }

  /** How the real bash differs from just-bash for this code, if at all. */
  async function compare(
    given: BashPayload['cases'][number],
    vars: string[],
    code: string,
  ): Promise<string[]> {
    if (real === null) {
      return [];
    }
    const [browser, local] = await Promise.all([
      runInBash(given, vars, code),
      runInRealBash(real, given, vars, code),
    ]);
    const [a, b] = [comparable(browser), comparable(local)];
    return a === b ?
        []
      : [`bash ${real.version} does something else:\n${b}\n${local.stderr}just-bash:\n${a}`];
  }

  return {
    content: loadBashPack(files),
    runtime: {
      instantiate: async (template, seed, scaffold) => instantiateBash(template, seed, scaffold),
      grade: (exercise, code) => gradeBash(exercise.payload as BashPayload, code),
    },
    /* Not a bare `}}`, which nested expansions can have. */
    leftoverMarkup: /\{\{\s*[A-Za-z_]|[«»]/,
    /* A function's data can be only in the calls that test it, which the learner doesn't see. */
    isGenerated: (template) => {
      const { prompt, setup } = template.spec as BashTemplateSpec;
      return `${prompt}${setup}`.includes('{{');
    },
    traps: renderTraps,
    async checkExercise(exercise) {
      const { cases, solution, check } = exercise.payload as BashPayload;
      const problems = await Promise.all(cases.map((c) => compare(c, check.vars, solution)));
      return problems.flat();
    },
    overviewFences: '```bash or ```bash form',
    async checkOverviewBlock(info, code) {
      const [language, mode = 'run'] = info.split(/\s+/);
      if (language !== 'bash') {
        return null;
      }
      const syntax = await findSyntaxError(code);
      if (syntax !== null) {
        return [`doesn't parse: ${syntax.message}`];
      }
      if (mode === 'form') {
        return [];
      }
      const given = { setup: '', files: [], calls: [] };
      const { stdout, stderr } = await runInBash(given, [], code);
      const shown = code.split('\n').flatMap((line) => {
        const match = SHOWN.exec(line);
        return match ? [match[1] ?? ''] : [];
      });
      const printed = stdout.split('\n').slice(0, -1);
      const problems = await compare(given, [], code);
      if (stderr !== '') {
        problems.push(`gives an error: ${stderr}`);
      }
      if (shown.join('\n') !== printed.join('\n')) {
        problems.push(`shows ${JSON.stringify(shown)} but prints ${JSON.stringify(printed)}`);
      }
      return problems;
    },
  };
}

/** Everything a run did, except the wording of error messages, which can differ. */
function comparable({ stderr, ...run }: Run): string {
  return JSON.stringify({ ...run, hasErrors: stderr !== '' });
}
