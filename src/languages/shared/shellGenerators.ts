import type { TextFile } from '@/core/model/content';
import { FIRST_NAMES, WORDS } from '@/languages/shared/generators';
import type { Rng } from '@/languages/shared/random';
import type { Data } from '@/languages/shared/values';

/*
 * Data for shell exercises: values and the files the code works with. An answer is graded with
 * them and then with each of the `hidden` ones, so those hold the cases a wrong answer gets away
 * with on the visible data, such as spaces, empty values and no matches.
 */

export type ShellData = {
  data: Data;
  files?: readonly TextFile[];
  /** What changes each time the answer runs again. The rest stays as shown. */
  hidden: readonly { data?: Data; files?: readonly TextFile[] }[];
};

const lines = (items: readonly string[]) => items.map((item) => `${item}\n`).join('');

const TWO_WORDS = ['New York', 'Red River', 'Blue Moon', 'Green Hill', 'Old Harbor', 'Long Road'];
const TASKS = ['wash up', 'buy milk', 'call Ana', 'fix bike', 'water plants', 'pay rent'];
const EXTENSIONS = ['txt', 'md', 'csv', 'log'] as const;

const shellGenerators = {
  /** Two words with one space between them. */
  'two-word-text': (rng) => ({ data: { value: rng.pick(TWO_WORDS) }, hidden: [] }),

  /** Text with extra spaces. The hidden text also has a `*`, which matches files if unquoted. */
  'spaced-text': (rng) => {
    const [a, b, c, d] = rng.sample(WORDS, 4) as [string, string, string, string];
    return {
      data: { value: `${a}   ${b}` },
      files: [{ name: 'notes.txt', text: `${c}\n` }],
      hidden: [{ data: { value: `* ${d}  ` } }],
    };
  },

  /** Text with a dollar sign that isn't a variable. */
  'dollar-text': (rng) => ({
    data: { item: rng.pick(['Lamp', 'Mug', 'Scarf', 'Kettle']), price: rng.int(2, 9) },
    hidden: [],
  }),

  /** One word. The hidden ones are another, and two words. */
  word: (rng) => {
    const [word, other, extra] = rng.sample(WORDS, 3) as [string, string, string];
    return {
      data: { word, extra },
      hidden: [{ data: { word: other } }, { data: { word: rng.pick(TWO_WORDS) } }],
    };
  },

  /** Two files, and `file`, the name of one, which has a space. */
  'file-with-space': (rng) => {
    const [a, b, c] = rng.sample(WORDS, 3) as [string, string, string];
    const files = [
      { name: `${a} list.txt`, text: lines(rng.sample(TASKS, 2)) },
      { name: `${b}.txt`, text: lines([c]) },
    ];
    return { data: { file: `${a} list.txt` }, files, hidden: [{ data: { file: `${b}.txt` } }] };
  },

  /** A file with one name on each line, some more than once. The hidden file has other names. */
  'names-file': (rng) => {
    const [a, b, c, d, e] = rng.sample(FIRST_NAMES, 5) as [string, string, string, string, string];
    /* The repeats are apart, so `uniq` alone doesn't remove them. */
    const file = (names: string[]) => [{ name: 'names.txt', text: lines(names) }];
    return { data: {}, files: file([b, a, c, b, a]), hidden: [{ files: file([d, e, d, a]) }] };
  },

  /** Two whole numbers. */
  'two-numbers': (rng) => {
    const [a, b, c, d] = rng.sample([2, 3, 4, 5, 6, 7, 8, 9], 4) as [
      number,
      number,
      number,
      number,
    ];
    return { data: { a, b }, hidden: [{ data: { a: c, b: d } }] };
  },

  /** `count` starts at one number, and `step` is what to add to it. */
  'count-and-step': (rng) => ({
    data: { count: rng.int(10, 20), step: rng.int(2, 9) },
    hidden: [{ data: { count: rng.int(21, 30) } }],
  }),

  /** `line` empties the variable `name`. The hidden ones set it, or leave it unset. */
  'maybe-name': (rng) => ({
    data: { line: 'name=""', fallback: rng.pick(['friend', 'stranger', 'guest']) },
    hidden: [
      { data: { line: `name="${rng.pick(FIRST_NAMES)}"` } },
      { data: { line: 'unset name' } },
    ],
  }),

  /** A file name ending in `.ext`. The hidden one has a space and another dot. */
  'file-name': (rng) => {
    const [a, b, c] = rng.sample(WORDS, 3) as [string, string, string];
    const ext = rng.pick(EXTENSIONS);
    return {
      data: { file: `${a}.${ext}`, ext },
      hidden: [{ data: { file: `${b} ${c}.v2.${ext}` } }],
    };
  },

  /** A path two folders deep. The hidden one is deeper and has a space. */
  path: (rng) => {
    const [a, b, c, d] = rng.sample(WORDS, 4) as [string, string, string, string];
    const user = rng.pick(FIRST_NAMES).toLowerCase();
    return {
      data: { path: `/home/${user}/${a}.${rng.pick(EXTENSIONS)}` },
      hidden: [{ data: { path: `/home/${user}/${b}/${c}/my ${d}.txt` } }],
    };
  },

  /** Three words with single spaces between them. */
  'three-words': (rng) => {
    const words = rng.sample(WORDS, 7);
    return {
      data: { text: words.slice(0, 3).join(' ') },
      hidden: [{ data: { text: words.slice(3).join(' ') } }],
    };
  },

  /** `file` is there. The hidden ones are a file that isn't, and one with a space in its name. */
  'maybe-file': (rng) => {
    const [a, b, c] = rng.sample(WORDS, 3) as [string, string, string];
    const files = [
      { name: `${a}.txt`, text: lines([rng.pick(TASKS)]) },
      { name: `my ${b}.txt`, text: lines([rng.pick(TASKS)]) },
    ];
    return {
      data: { file: `${a}.txt` },
      files,
      hidden: [{ data: { file: `${c}.txt` } }, { data: { file: `my ${b}.txt` } }],
    };
  },

  /** A two-digit count above a one-digit limit. The hidden counts are below it, and equal to it. */
  'count-and-limit': (rng) => {
    const limit = rng.int(5, 9);
    return {
      data: { count: rng.int(10, 40), limit },
      hidden: [{ data: { count: rng.int(1, limit - 1) } }, { data: { count: limit } }],
    };
  },

  /** An answer of two words. The hidden one is empty. */
  'maybe-answer': (rng) => ({
    data: { answer: rng.pick(TWO_WORDS) },
    hidden: [{ data: { answer: '' } }],
  }),

  /** A picture's file name. The hidden ones are a text file and something else. */
  'file-kind': (rng) => {
    const [a, b, c] = rng.sample(WORDS, 3) as [string, string, string];
    return {
      data: { file: `${a}.png` },
      hidden: [{ data: { file: `my ${b}.txt` } }, { data: { file: `png-${c}.zip` } }],
    };
  },

  /** Three names. */
  'three-names': (rng) => {
    const [a, b, c] = rng.sample(FIRST_NAMES, 3) as [string, string, string];
    return { data: { a, b, c }, hidden: [] };
  },

  /** Files ending in `.ext`, one with a space, and one that doesn't. The hidden ones have other names. */
  'files-by-kind': (rng) => {
    const words = rng.sample(WORDS, 7);
    const [ext, other] = rng.sample(EXTENSIONS, 2) as [string, string];
    const file = (name: string): TextFile => ({ name, text: lines([rng.pick(TASKS)]) });
    return {
      data: { ext },
      files: [`${words[0]!}.${ext}`, `my ${words[1]!}.${ext}`, `${words[2]!}.${other}`].map(file),
      hidden: [
        {
          files: [
            `${words[3]!}  ${words[4]!}.${ext}`,
            `${words[5]!}.v2.${ext}`,
            `${ext}-${words[6]!}.${other}`,
          ].map(file),
        },
      ],
    };
  },

  /** The last number to count to. */
  'last-number': (rng) => {
    const last = rng.int(3, 5);
    return { data: { last }, hidden: [{ data: { last: last + rng.int(2, 5) } }] };
  },

  /** A file of tasks. The hidden one has a line with spaces around it, and an empty line. */
  'tasks-file': (rng) => {
    const [a, b, c, d, e] = rng.sample(TASKS, 5) as [string, string, string, string, string];
    return {
      data: {},
      files: [{ name: 'tasks.txt', text: lines([a, b, c]) }],
      hidden: [{ files: [{ name: 'tasks.txt', text: lines([`  ${d}  `, '', e]) }] }],
    };
  },

  /** A list of things, some with a space, and one that isn't in it. The hidden list is longer. */
  'things-and-extra': (rng) => {
    const pair = rng.sample(TWO_WORDS, 6);
    const [a, b, c] = rng.sample(WORDS, 3) as [string, string, string];
    return {
      data: { items: rng.sample([pair[0]!, pair[1]!, a], 3), extra: pair[2]! },
      hidden: [{ data: { items: rng.sample([pair[3]!, pair[4]!, b, c, pair[5]!], 5) } }],
    };
  },

  /** A message, and a log with a line in it. The hidden message has extra spaces. */
  'message-and-log': (rng) => {
    const [a, b, c, d] = rng.sample(TASKS, 4) as [string, string, string, string];
    return {
      data: { message: a },
      files: [{ name: 'log.txt', text: lines([b]) }],
      hidden: [{ data: { message: `${c}   ${d}` } }],
    };
  },

  /** `file` isn't there. The hidden one is. */
  'missing-file': (rng) => {
    const [a, b] = rng.sample(WORDS, 2) as [string, string];
    return {
      data: { file: `${a}.txt` },
      files: [{ name: `my ${b}.txt`, text: lines(rng.sample(TASKS, 2)) }],
      hidden: [{ data: { file: `my ${b}.txt` } }],
    };
  },
} satisfies Record<string, (rng: Rng) => ShellData>;

export type ShellGeneratorName = keyof typeof shellGenerators;
export const SHELL_GENERATOR_NAMES = Object.keys(shellGenerators) as ShellGeneratorName[];

export function generateShellData(name: ShellGeneratorName, rng: Rng): ShellData {
  return shellGenerators[name](rng);
}
