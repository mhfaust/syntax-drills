import { WORDS, FIRST_NAMES } from '@/languages/shared/generators';
import type { Rng } from '@/languages/shared/random';
import type { ShellData } from '@/languages/shared/shellGenerators';

/*
 * Data only Node exercises use: files in folders, addresses, and what a program is started with. An
 * answer is graded with the data shown and then with each of the `hidden` ones.
 */

/** What a program is started with, as in `PORT=3000 node app.js Ana`. */
export type Start = {
  args?: readonly string[];
  env?: Readonly<Record<string, string>>;
};

export type NodeData = Omit<ShellData, 'hidden'> &
  Start & { hidden: readonly (ShellData['hidden'][number] & Start)[] };

const nodeGenerators = {
  /**
   * `folder` holds two files ending in `.ext`, one that doesn't, and a folder with a file. There
   * is a file next to it too. The hidden files have other names.
   */
  'files-in-folder': (rng) => {
    const words = rng.sample(WORDS, 10);
    const folder = rng.pick(['photos', 'notes', 'reports']);
    const [ext, other] = rng.sample(['txt', 'md', 'csv', 'log'], 2) as [string, string];
    const files = ([a, b, c, d, e]: string[]) =>
      [
        `${folder}/${a}.${ext}`,
        `${folder}/${b}.${ext}`,
        `${folder}/${ext}-${c}.${other}`,
        `${folder}/old/${d}.${ext}`,
        `${e}.${ext}`,
      ].map((name) => ({ name, text: `${rng.pick(WORDS)}\n` }));
    const hidden = files(words.slice(5));
    return {
      data: { folder, ext, file: `${words[4]!}.${ext}` },
      files: files(words),
      hidden: [{ files: hidden, data: { file: hidden[4]!.name } }],
    };
  },

  /** A path three folders deep. */
  'deep-folder': (rng) => {
    const [a, b, c, d] = rng.sample(WORDS, 4) as [string, string, string, string];
    return {
      data: { folder: `data/${a}/${b}` },
      hidden: [{ data: { folder: `${c}/${d}/new files` } }],
    };
  },

  /** A name as the only argument. The hidden runs have none, and one with a space. */
  'maybe-name-argument': (rng) => ({
    data: {},
    args: [rng.pick(FIRST_NAMES)],
    hidden: [{ args: [] }, { args: [`${rng.pick(FIRST_NAMES)} Reed`] }],
  }),

  /** A few words as arguments. */
  'word-arguments': (rng) => {
    const words = rng.sample(WORDS, 6);
    return { data: {}, args: words.slice(0, 2), hidden: [{ args: words.slice(2) }, { args: [] }] };
  },

  /** Whole numbers as arguments, which a program gets as text. */
  'number-arguments': (rng) => {
    const numbers = (count: number) => Array.from({ length: count }, () => `${rng.int(2, 30)}`);
    return { data: {}, args: numbers(2), hidden: [{ args: numbers(4) }] };
  },

  /** A name and `--loud`. The hidden runs have them the other way round, and no `--loud`. */
  'loud-argument': (rng) => {
    const [a, b, c] = rng.sample(FIRST_NAMES, 3) as [string, string, string];
    return {
      data: {},
      args: [a, '--loud'],
      hidden: [{ args: ['--loud', b] }, { args: [c] }],
    };
  },

  /** `PORT` in the environment. The hidden run doesn't have it. */
  'maybe-port': (rng) => ({
    data: { fallback: rng.pick([3000, 8000, 8080]) },
    args: [],
    env: { PORT: `${rng.int(4000, 4999)}` },
    hidden: [{ env: {} }],
  }),

  /** `APP_USER` in the environment. */
  'app-user': (rng) => {
    const [a, b] = rng.sample(FIRST_NAMES, 2) as [string, string];
    return { data: {}, args: [], env: { APP_USER: a }, hidden: [{ env: { APP_USER: b } }] };
  },

  /** A link with a `color` and a `page`. The hidden one has an encoded color and no page. */
  link: (rng) => {
    const [a, b] = rng.sample(WORDS, 2) as [string, string];
    const site = `https://${rng.pick(['shop', 'store', 'market'])}.example`;
    const color = rng.pick(['red', 'green', 'blue']);
    return {
      data: { link: `${site}/items/${a}?color=${color}&page=${rng.int(2, 9)}` },
      hidden: [{ data: { link: `${site}/${b}?color=dark%20${color}#top` } }],
    };
  },

  /** The address of a page, and a link on it. The hidden links are from the root, and complete. */
  'page-and-link': (rng) => {
    const [a, b, c, d] = rng.sample(WORDS, 4) as [string, string, string, string];
    return {
      data: { page: `https://docs.example/guide/${a}`, link: b },
      hidden: [{ data: { link: `/${c}` } }, { data: { link: `https://${d}.example/` } }],
    };
  },

  /** What to search for. The hidden one has characters that mean something in an address. */
  'search-text': (rng) => {
    const [a, b, c] = rng.sample(WORDS, 3) as [string, string, string];
    return { data: { text: a }, hidden: [{ data: { text: `${b} & ${c}` } }] };
  },
} satisfies Record<string, (rng: Rng) => NodeData>;

export type NodeGeneratorName = keyof typeof nodeGenerators;
export const NODE_GENERATOR_NAMES = Object.keys(nodeGenerators) as NodeGeneratorName[];

export const isNodeGenerator = (name: string): name is NodeGeneratorName =>
  Object.hasOwn(nodeGenerators, name);

export function generateNodeData(name: NodeGeneratorName, rng: Rng): NodeData {
  return nodeGenerators[name](rng);
}

/** How the program is started, as a comment for the given code. Nothing if it doesn't matter. */
export function showStart({ args, env }: Start): string {
  if (args === undefined) {
    return '';
  }
  const quoted = (text: string) => (/^[\w./-]+$/.test(text) ? text : `"${text}"`);
  const settings = Object.entries(env ?? {}).map(([name, value]) => `${name}=${quoted(value)}`);
  return `// Started with \`${[...settings, 'node', 'app.js', ...args.map(quoted)].join(' ')}\``;
}
