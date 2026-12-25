import type { TextFile } from '@/core/model/content';
import type { BashCase } from '@/languages/bash/bashTemplate';

/*
 * The script that runs an answer and records what it did. The browser's interpreter and the real
 * bash that checks the content run the same one.
 */

/** A variable's keys and values. Plain text is an array with only item 0, as in Bash itself. */
export type Variable = { keys: string[]; values: string[] };

/** What a script did. */
export type Run = {
  stdout: string;
  stderr: string;
  /** Whether it got to its last line. */
  finished: boolean;
  vars: Record<string, Variable>;
  calls: { stdout: string; succeeded: boolean }[];
  /** Every file in the working folder afterwards. */
  files: readonly TextFile[];
};

/** Runs the case's setup, the code and the calls, and records the results in files in `folder`. */
export function buildScript(
  { setup, calls }: BashCase,
  vars: string[],
  code: string,
  folder: string,
) {
  const lines = [setup, code, 'set +eu'];
  vars.forEach((name, i) => {
    /* just-bash gives the wrong keys for a variable that isn't an array. */
    lines.push(
      `{ echo "\${#${name}[@]}"`,
      `case "$(declare -p ${name} 2> /dev/null)" in`,
      `  'declare -a'* | 'declare -A'*) printf '%s\\0' "\${!${name}[@]}" ;;`,
      `  *) printf '0\\0' ;;`,
      'esac',
      `printf '%s\\0' "\${${name}[@]}"; } > ${folder}/var${i}`,
    );
  });
  calls.forEach((call, i) => {
    lines.push(`( ${call}\n) > ${folder}/call${i}; echo "$?" > ${folder}/status${i}`);
  });
  return [...lines, `echo > ${folder}/finished`, ''].join('\n');
}

/** Reads the results back. `read` gives a file's text, or null if there isn't one. */
export async function readResults(
  vars: string[],
  calls: string[],
  read: (name: string) => Promise<string | null>,
): Promise<Pick<Run, 'finished' | 'vars' | 'calls'>> {
  const variables: Run['vars'] = {};
  for (const [i, name] of vars.entries()) {
    const [count = '0', rest = ''] = splitOnce((await read(`var${i}`)) ?? '0\n');
    const length = Number(count);
    const parts = rest.split('\0');
    variables[name] = { keys: parts.slice(0, length), values: parts.slice(length, 2 * length) };
  }
  return {
    finished: (await read('finished')) !== null,
    vars: variables,
    calls: await Promise.all(
      calls.map(async (_, i) => ({
        stdout: (await read(`call${i}`)) ?? '',
        succeeded: (await read(`status${i}`))?.trim() === '0',
      })),
    ),
  };
}

function splitOnce(text: string): [string, string] {
  const end = text.indexOf('\n');
  return [text.slice(0, end), text.slice(end + 1)];
}
