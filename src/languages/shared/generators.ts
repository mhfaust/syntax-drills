import type { Rng } from '@/languages/shared/random';
import { decimal, map, tuple, type Data, type Value } from '@/languages/shared/values';

/*
 * Data for exercises, shared by every language. A template names one with `data:` and uses
 * its fields as {{placeholders}}. Name them after the data, not the syntax they practice.
 */

const list = (text: string): string[] => text.split(' ');

const FIRST_NAMES = list('Ana Ben Chen Dev Eli Fay Gus Ivy Jo Kai Lena Max');
const MONTHS = list('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec');
const WORDS = [
  ...list('river stone cloud maple ember harbor lantern meadow orbit pepper'),
  ...list('quartz saddle thistle violet willow anchor basket candle dune falcon'),
];

/** Things that come in lists. `many` doubles as a variable name. */
const LABELS = {
  month: { many: 'months', pool: MONTHS },
  city: {
    many: 'cities',
    pool: list('Austin Boston Chicago Denver Miami Oakland Portland Seattle Tampa Tulsa'),
  },
  fruit: {
    many: 'fruits',
    pool: list('apple banana cherry grape kiwi lemon mango peach pear plum'),
  },
  color: {
    many: 'colors',
    pool: list('red green blue amber teal violet coral olive'),
  },
  player: { many: 'players', pool: FIRST_NAMES },
  planet: {
    many: 'planets',
    pool: list('Mercury Venus Earth Mars Jupiter Saturn Uranus Neptune'),
  },
  tool: {
    many: 'tools',
    pool: list('hammer wrench saw drill pliers chisel level clamp'),
  },
} satisfies Record<string, { many: string; pool: readonly string[] }>;

type LabelKind = keyof typeof LABELS;
const LABEL_KINDS = Object.keys(LABELS) as LabelKind[];

/** Different labels of one kind. Months stay in calendar order. */
function labels(rng: Rng, count: number, kinds: readonly LabelKind[] = LABEL_KINDS) {
  const one = rng.pick(kinds);
  const { many, pool }: { many: string; pool: readonly string[] } = LABELS[one];
  const items = rng.sample(pool, count);
  if (one === 'month') {
    items.sort((a, b) => pool.indexOf(a) - pool.indexOf(b));
  }
  return { one, many, items };
}

const price = (rng: Rng): Value => decimal(rng.int(100, 5000) / 100);

const generators = {
  /** A list of labels, and one more that isn't in it. */
  'list-and-extra': (rng) => {
    const { items, ...label } = labels(rng, 5);
    return { label, items: items.slice(0, -1), extra: items.at(-1)! };
  },

  /** Prices by item name, and one of the names. */
  'price-table': (rng) => {
    const { items } = labels(rng, 4, ['fruit', 'tool']);
    return { prices: map(items.map((item) => [item, price(rng)])), key: rng.pick(items) };
  },

  /** (name, score) pairs. */
  'name-score-pairs': (rng) => ({
    pairs: rng.sample(FIRST_NAMES, 3).map((name) => tuple(name, rng.int(1, 10))),
  }),

  /** Something for sale. `shown` is the price as text, with two decimals. */
  'priced-item': (rng) => {
    const amount = rng.pick([4.5, 12, 7.25, 19.9, 3]);
    return {
      item: rng.pick(['lamp', 'mug', 'scarf', 'notebook', 'kettle']),
      price: decimal(amount),
      shown: amount.toFixed(2),
    };
  },

  /** Whole numbers with a name, and a limit that some are above and some aren't. */
  'numbers-and-limit': (rng) => {
    const limit = rng.int(8, 12);
    return {
      label: rng.pick([
        { one: 'score', many: 'scores' },
        { one: 'step', many: 'steps' },
        { one: 'sale', many: 'sales' },
        { one: 'point', many: 'points' },
      ]),
      numbers: rng.sample(
        [
          ...Array.from({ length: 2 }, () => rng.int(1, limit)),
          ...Array.from({ length: 3 }, () => rng.int(limit + 1, 20)),
        ],
        5,
      ),
      limit,
    };
  },

  /** How many of each item there are, one of the items, and one that isn't there. */
  'stock-counts': (rng) => {
    const { items } = labels(rng, 4, ['fruit', 'tool']);
    const stocked = items.slice(0, -1);
    return {
      counts: map(stocked.map((item) => [item, rng.int(1, 20)])),
      key: rng.pick(stocked),
      missing: items.at(-1)!,
    };
  },

  /** Someone's name and a number that isn't 0. */
  'name-and-count': (rng) => ({ name: rng.pick(FIRST_NAMES), count: rng.int(2, 20) }),

  /** Two different words of at least four letters. */
  'two-words': (rng) => {
    const [word, other] = rng.sample(WORDS, 2);
    return { word: word!, other: other! };
  },

  /** A total that never divides evenly by the count. */
  'total-and-count': (rng) => {
    const count = rng.int(2, 9);
    return { total: count * rng.int(2, 9) + rng.int(1, count - 1), count };
  },

  /** A kind of thing with a text field and a number field, and a value for each. */
  'thing-with-fields': (rng) => ({
    thing: rng.pick([
      { type: 'Player', text: 'name', number: 'score' },
      { type: 'Book', text: 'title', number: 'pages' },
      { type: 'Song', text: 'title', number: 'seconds' },
      { type: 'Room', text: 'label', number: 'seats' },
      { type: 'Team', text: 'name', number: 'wins' },
    ]),
    text: rng.pick(WORDS),
    number: rng.int(2, 60),
  }),

  /** Text that half the time is a whole number. */
  'maybe-number-text': (rng) => ({
    text: rng.pick([rng.pick(WORDS), String(rng.int(2, 99))]),
  }),

  /** Texts, some of which are whole numbers. */
  'mixed-texts': (rng) => ({
    texts: rng.sample(
      [...rng.sample(WORDS, 2), ...Array.from({ length: 3 }, () => String(rng.int(2, 30)))],
      5,
    ),
  }),

  /** A general type, one kind of it, and a number every kind has. */
  'type-and-kind': (rng) => ({
    idea: rng.pick([
      { type: 'Shape', kind: 'Square', number: 'sides' },
      { type: 'Vehicle', kind: 'Bike', number: 'wheels' },
      { type: 'Animal', kind: 'Cat', number: 'legs' },
      { type: 'Building', kind: 'Tower', number: 'floors' },
      { type: 'Meal', kind: 'Soup', number: 'calories' },
    ]),
    value: rng.int(2, 40),
  }),

  /** Three codes with what each stands for, and one of the codes or an unknown one. */
  'code-names': (rng) => {
    const { variable, codes } = rng.pick([
      { variable: 'size', codes: { S: 'small', M: 'medium', L: 'large' } },
      { variable: 'light', codes: { red: 'stop', amber: 'wait', green: 'go' } },
      { variable: 'grade', codes: { A: 'great', B: 'good', C: 'fair' } },
    ]);
    const [a, b, c] = Object.entries(codes).map(([code, name]) => ({ code, name }));
    return { variable, a: a!, b: b!, c: c!, key: rng.pick([...Object.keys(codes), '?']) };
  },

  /** The short name of a day. */
  weekday: (rng) => ({ day: rng.pick(list('Mon Tue Wed Thu Fri Sat Sun')) }),

  /** A word, or half the time a whole number. */
  'word-or-number': (rng) => ({ value: rng.pick([rng.pick(WORDS), rng.int(2, 99)]) }),

  /** Words with some of them more than once, and one that isn't there. */
  'repeated-words': (rng) => {
    const [a, b, c, extra] = rng.sample(WORDS, 4) as [string, string, string, string];
    return { words: rng.sample([a, a, b, b, c], 5), extra };
  },

  /** Two lists with some items in common. */
  'overlapping-lists': (rng) => {
    const { items } = labels(rng, 5);
    return { first: rng.sample(items.slice(0, 4), 4), second: rng.sample(items.slice(2), 3) };
  },

  /** A type with three fixed values, and one of the values. */
  'fixed-values': (rng) => {
    const type = rng.pick([
      { name: 'Light', variable: 'light', a: 'RED', b: 'AMBER', c: 'GREEN' },
      { name: 'Size', variable: 'size', a: 'SMALL', b: 'MEDIUM', c: 'LARGE' },
      { name: 'Status', variable: 'status', a: 'OPEN', b: 'PAUSED', c: 'DONE' },
      { name: 'Level', variable: 'level', a: 'LOW', b: 'NORMAL', c: 'HIGH' },
    ]);
    return { type, value: rng.pick([type.a, type.b, type.c]) };
  },

  /** A word, or half the time nothing. */
  'maybe-word': (rng) => ({ value: rng.pick([null, rng.pick(WORDS)]) }),
} satisfies Record<string, (rng: Rng) => Data>;

export type GeneratorName = keyof typeof generators;
export const GENERATOR_NAMES = Object.keys(generators) as GeneratorName[];

export function generate(name: GeneratorName, rng: Rng): Data {
  return generators[name](rng);
}
