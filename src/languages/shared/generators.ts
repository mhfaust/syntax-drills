import type { Cell, Table } from '@/core/model/content';
import type { Rng } from '@/languages/shared/random';
import { decimal, map, tuple, type Data, type Value } from '@/languages/shared/values';

/*
 * Data for exercises, shared by every language. A template names one with `data:` and uses
 * its fields as {{placeholders}}. Name them after the data, not the syntax they practice.
 */

const list = (text: string): string[] => text.split(' ');

export const FIRST_NAMES = list('Ana Ben Chen Dev Eli Fay Gus Ivy Jo Kai Lena Max');
const MONTHS = list('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec');
export const WORDS = [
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

  /** People with a score each, no two the same. Two are above the limit and two below. `one` is in the list. */
  'score-records': (rng) => {
    const names = rng.sample(FIRST_NAMES, 4);
    const limit = rng.int(20, 60);
    const scores = rng.sample(
      [
        limit - rng.int(1, 5),
        limit - rng.int(6, 12),
        limit + rng.int(1, 5),
        limit + rng.int(6, 12),
      ],
      4,
    );
    const records = names.map((name, i) =>
      map([
        ['name', name],
        ['score', scores[i]!],
      ]),
    );
    return { records, limit, one: rng.pick(names) };
  },

  /** Labels, and one of them that is neither first nor last. */
  'list-with-stop': (rng) => {
    const { items, ...label } = labels(rng, 5);
    return { label, items, stop: items[rng.int(1, 3)]! };
  },

  /** Whole numbers with one, two and three digits, so sorting them as text gives another order. */
  'mixed-length-numbers': (rng) => {
    const label = rng.pick([
      { one: 'score', many: 'scores' },
      { one: 'price', many: 'prices' },
      { one: 'size', many: 'sizes' },
    ]);
    const numbers = [
      rng.int(2, 5),
      rng.int(6, 9),
      rng.int(10, 50),
      rng.int(51, 99),
      rng.int(100, 199),
    ];
    return { label, numbers: rng.sample(numbers, 5) };
  },

  /** One person's name, age and city, and a different city. */
  'person-record': (rng) => {
    const name = rng.pick(FIRST_NAMES);
    const age = rng.int(18, 70);
    const [city, other] = rng.sample(LABELS.city.pool, 2) as [string, string];
    const person = map([
      ['name', name],
      ['age', age],
      ['city', city],
    ]);
    return { person, name, age, city, other };
  },

  /** Items joined into one text, and what is between them. */
  'separated-text': (rng) => {
    const { items, ...label } = labels(rng, 4);
    const separator = rng.pick([',', ';', '|', '/']);
    return { label, items, separator, text: items.join(separator) };
  },
} satisfies Record<string, (rng: Rng) => Data>;

export type GeneratorName = keyof typeof generators;
export const GENERATOR_NAMES = Object.keys(generators) as GeneratorName[];

export function generate(name: GeneratorName, rng: Rng): Data {
  return generators[name](rng);
}

/**
 * A table with extra rows the learner doesn't see. An answer is graded without them and then
 * with them, so they hold the cases a wrong query gets away with on the visible rows, such as
 * missing values, ties and keys with no match.
 */
export type GeneratedTable = Table & { hiddenRows: readonly (readonly Cell[])[] };

/** Tables, and the {{placeholders}} that go with them. */
export type TableData = { tables: readonly GeneratedTable[]; data: Data };

/* Apart from the generators above, so only a language that queries tables can name one. */
const tableGenerators = {
  /**
   * Customers and their orders, the name of one customer, and one of the totals as `limit`. Every
   * visible customer has an order. The hidden rows add a customer with none, and an order with no customer.
   */
  'customers-and-orders': (rng) => {
    const names = rng.sample(FIRST_NAMES, 4);
    const visible = names.slice(0, 3);
    const customerIds = rng.sample([1, 2, 3, rng.int(1, 3), rng.int(1, 3)], 5);
    const whole = Array.from({ length: 56 }, (_, i) => i + 5);
    /* Different whole parts, so no two totals tie. */
    const totals = rng.sample(whole, 6).map((n) => n + rng.pick([0, 0.25, 0.5]));
    return {
      tables: [
        {
          name: 'customers',
          columns: [
            { name: 'id', type: 'integer' },
            { name: 'name', type: 'text' },
          ],
          rows: visible.map((name, i) => [i + 1, name]),
          hiddenRows: [[4, names[3]!]],
        },
        {
          name: 'orders',
          columns: [
            { name: 'id', type: 'integer' },
            { name: 'customer_id', type: 'integer' },
            { name: 'total', type: 'real' },
          ],
          rows: customerIds.map((customerId, i) => [i + 1, customerId, totals[i]!]),
          hiddenRows: [[6, null, totals[5]!]],
        },
      ],
      data: {
        name: rng.pick(visible),
        /* The third of the five visible totals, so two are above it. */
        limit: decimal(totals.slice(0, 5).sort((x, y) => x - y)[2]!),
      },
    };
  },

  /**
   * Teams and their players. One team has no players and one player has no team, in the
   * visible rows and again in the hidden ones.
   */
  'teams-and-players': (rng) => {
    const teams = rng.sample(LABELS.city.pool, 4);
    const names = rng.sample(FIRST_NAMES, 6);
    const [a, b] = rng.sample([1, 2, 3], 2) as [number, number];
    const teamIds = rng.sample([a, a, b, b, null], 5);
    return {
      tables: [
        {
          name: 'teams',
          columns: [
            { name: 'id', type: 'integer' },
            { name: 'name', type: 'text' },
          ],
          rows: teams.slice(0, 3).map((team, i) => [i + 1, team]),
          hiddenRows: [[4, teams[3]!]],
        },
        {
          name: 'players',
          columns: [
            { name: 'id', type: 'integer' },
            { name: 'name', type: 'text' },
            { name: 'team_id', type: 'integer' },
          ],
          rows: teamIds.map((teamId, i) => [i + 1, names[i]!, teamId]),
          hiddenRows: [[6, names[5]!, null]],
        },
      ],
      data: {},
    };
  },

  /**
   * Products in three categories, with three, two and one of them. No two prices are the same.
   * `category` is the largest, and has products with less stock than `low` and with more. Some
   * prices are above `limit` and some below. The hidden rows add a product at exactly `limit`
   * and `low`, and one whose stock is missing. `one` is a visible product, and `newPrice` is higher
   * than any price.
   */
  products: (rng) => {
    const pools = { fruit: LABELS.fruit.pool, tool: LABELS.tool.pool, paint: LABELS.color.pool };
    const [big, middle, small] = rng.sample(['fruit', 'tool', 'paint'] as const, 3) as [
      keyof typeof pools,
      keyof typeof pools,
      keyof typeof pools,
    ];
    const bigNames = rng.sample(pools[big], 4);
    const middleNames = rng.sample(pools[middle], 3);
    const whole = Array.from({ length: 39 }, (_, i) => i + 2);
    const prices = rng
      .sample(whole, 8)
      .map((n) => n + rng.pick([0, 0.25, 0.5]))
      .sort((x, y) => x - y);
    const [limit] = prices.splice(3, 1) as [number];
    const shuffled = rng.sample(prices, 7);
    const low = rng.int(8, 12);
    const less = () => rng.int(1, low - 1);
    const more = () => rng.int(low + 1, 30);
    const visible = rng.sample(
      [
        [bigNames[0]!, big, less()],
        [bigNames[1]!, big, more()],
        [bigNames[2]!, big, rng.pick([less, more])()],
        [middleNames[0]!, middle, less()],
        [middleNames[1]!, middle, more()],
        [rng.pick(pools[small]), small, less()],
      ] as const,
      6,
    );
    return {
      tables: [
        {
          name: 'products',
          columns: [
            { name: 'id', type: 'integer' },
            { name: 'name', type: 'text' },
            { name: 'category', type: 'text' },
            { name: 'price', type: 'real' },
            { name: 'stock', type: 'integer' },
          ],
          rows: visible.map(([name, category, stock], i) => [
            i + 1,
            name,
            category,
            shuffled[i]!,
            stock,
          ]),
          hiddenRows: [
            [7, bigNames[3]!, big, limit, low],
            [8, middleNames[2]!, middle, shuffled[6]!, null],
          ],
        },
      ],
      data: {
        category: big,
        limit: decimal(limit),
        low,
        count: rng.int(2, 3),
        one: rng.pick(visible)[0],
        newPrice: decimal(rng.int(41, 60) + 0.5),
      },
    };
  },

  /**
   * People with a city and a phone number, which some don't have. Two live in `city` and two in
   * `other`. The hidden rows add someone whose city is missing. `moved` has a phone, and `added` is
   * someone new, in a city nobody else is in.
   */
  contacts: (rng) => {
    const names = rng.sample(FIRST_NAMES, 8);
    const [city, other, third, fourth] = rng.sample(LABELS.city.pool, 4) as [
      string,
      string,
      string,
      string,
    ];
    const cities = rng.sample([city, city, other, other, third, fourth], 6);
    const phones = rng.sample(
      Array.from({ length: 90 }, (_, i) => `555-01${i + 10}`),
      6,
    );
    const visiblePhones = rng.sample([null, null, ...phones.slice(0, 4)], 6);
    return {
      tables: [
        {
          name: 'contacts',
          columns: [
            { name: 'id', type: 'integer' },
            { name: 'name', type: 'text' },
            { name: 'city', type: 'text' },
            { name: 'phone', type: 'text' },
          ],
          rows: cities.map((where, i) => [i + 1, names[i]!, where, visiblePhones[i]!]),
          hiddenRows: [
            [7, names[6]!, null, phones[4]!],
            [8, names[7]!, city, null],
          ],
        },
      ],
      data: {
        city,
        other,
        moved: names[rng.pick([0, 1, 2, 3, 4, 5].filter((i) => visiblePhones[i] !== null))]!,
        added: {
          name: rng.pick(FIRST_NAMES.filter((name) => !names.includes(name))),
          city: rng.pick(
            LABELS.city.pool.filter((name) => ![city, other, third, fourth].includes(name)),
          ),
          phone: phones[5]!,
        },
      },
    };
  },

  /**
   * Players on two teams, each with at least two. Several have the same score as another. The
   * hidden row ties for the highest score.
   */
  'player-scores': (rng) => {
    const names = rng.sample(FIRST_NAMES, 7);
    const [first, second] = rng.sample(LABELS.city.pool, 2) as [string, string];
    const teams = rng.sample([first, first, first, second, second, rng.pick([first, second])], 6);
    const scores = Array.from({ length: 19 }, (_, i) => i + 2);
    const [a, b, c, d] = rng.sample(scores, 4) as [number, number, number, number];
    const visible = rng.sample([a, a, b, b, c, d], 6);
    return {
      tables: [
        {
          name: 'players',
          columns: [
            { name: 'id', type: 'integer' },
            { name: 'name', type: 'text' },
            { name: 'team', type: 'text' },
            { name: 'score', type: 'integer' },
          ],
          rows: visible.map((score, i) => [i + 1, names[i]!, teams[i]!, score]),
          hiddenRows: [[7, names[6]!, first, Math.max(a, b, c, d)]],
        },
      ],
      data: {},
    };
  },

  /**
   * Employees, with their manager's id. One runs the company, two report to them, and three
   * report to those two. One of the three earns more than their manager. The hidden rows add
   * someone else without a manager, and someone who earns exactly what their manager does. `boss`
   * runs the company, and `worker` is two steps below.
   */
  'employees-and-managers': (rng) => {
    const names = rng.sample(FIRST_NAMES, 8);
    const [boss, a, b, ...others] = rng.sample([1, 2, 3, 4, 5, 6], 6) as [
      number,
      number,
      number,
      ...number[],
    ];
    const salaryA = rng.int(50, 58);
    const salaryB = rng.int(70, 78);
    const people = [
      { id: boss, manager: null, salary: rng.int(85, 99) },
      { id: a, manager: boss, salary: salaryA },
      { id: b, manager: boss, salary: salaryB },
      { id: others[0]!, manager: a, salary: salaryA + rng.int(2, 9) },
      { id: others[1]!, manager: b, salary: rng.int(40, 49) },
      { id: others[2]!, manager: rng.pick([a, b]), salary: rng.int(30, 39) },
    ].sort((x, y) => x.id - y.id);
    return {
      tables: [
        {
          name: 'employees',
          columns: [
            { name: 'id', type: 'integer' },
            { name: 'name', type: 'text' },
            { name: 'manager_id', type: 'integer' },
            { name: 'salary', type: 'integer' },
          ],
          rows: people.map(({ id, manager, salary }) => [id, names[id - 1]!, manager, salary]),
          hiddenRows: [
            [7, names[6]!, null, rng.int(85, 99)],
            [8, names[7]!, a, salaryA],
          ],
        },
      ],
      data: { boss: names[boss - 1]!, worker: names[others[0]! - 1]! },
    };
  },

  /**
   * Orders, each for some of one product by one customer. One customer ordered `product` twice.
   * The hidden rows add a customer and a product without orders, and another order of `product`.
   */
  'customers-orders-products': (rng) => {
    const names = rng.sample(FIRST_NAMES, 4);
    const items = rng.sample(LABELS.fruit.pool, 4);
    const [a, b, c] = rng.sample([1, 2, 3], 3) as [number, number, number];
    const [x, y, z] = rng.sample([1, 2, 3], 3) as [number, number, number];
    const orders = rng.sample(
      [
        [a, x],
        [a, x],
        [b, x],
        [b, y],
        [c, z],
      ],
      5,
    );
    const prices = rng.sample([1, 2, 3, 4, 5, 6], 4).map((n) => n + rng.pick([0, 0.25, 0.5]));
    return {
      tables: [
        {
          name: 'customers',
          columns: [
            { name: 'id', type: 'integer' },
            { name: 'name', type: 'text' },
          ],
          rows: names.slice(0, 3).map((name, i) => [i + 1, name]),
          hiddenRows: [[4, names[3]!]],
        },
        {
          name: 'products',
          columns: [
            { name: 'id', type: 'integer' },
            { name: 'name', type: 'text' },
            { name: 'price', type: 'real' },
          ],
          rows: items.slice(0, 3).map((item, i) => [i + 1, item, prices[i]!]),
          hiddenRows: [[4, items[3]!, prices[3]!]],
        },
        {
          name: 'orders',
          columns: [
            { name: 'id', type: 'integer' },
            { name: 'customer_id', type: 'integer' },
            { name: 'product_id', type: 'integer' },
            { name: 'quantity', type: 'integer' },
          ],
          rows: orders.map(([customer, item], i) => [i + 1, customer!, item!, rng.int(2, 9)]),
          hiddenRows: [[6, c, x, rng.int(2, 9)]],
        },
      ],
      data: { product: items[x - 1]! },
    };
  },

  /**
   * Two tables with the same columns. Someone is in both. Two cities are in both, and each table
   * has a city of its own twice. The hidden rows add a city, and put the customers' own in both.
   */
  'customers-and-suppliers': (rng) => {
    const names = rng.sample(FIRST_NAMES, 10);
    const [both, alsoBoth, customersOnly, suppliersOnly, added] = rng.sample(
      LABELS.city.pool,
      5,
    ) as [string, string, string, string, string];
    const customerCities = rng.sample([both, both, alsoBoth, customersOnly, customersOnly], 5);
    const supplierCities = rng.sample([both, alsoBoth, suppliersOnly, suppliersOnly], 4);
    /* The first customer is also a supplier. */
    const supplierNames = rng.sample([names[0]!, ...names.slice(5, 8)], 4);
    const columns = [
      { name: 'name', type: 'text' },
      { name: 'city', type: 'text' },
    ] as const;
    return {
      tables: [
        {
          name: 'customers',
          columns,
          rows: customerCities.map((city, i) => [names[i]!, city]),
          hiddenRows: [[names[8]!, added]],
        },
        {
          name: 'suppliers',
          columns,
          rows: supplierCities.map((city, i) => [supplierNames[i]!, city]),
          hiddenRows: [[names[9]!, customersOnly]],
        },
      ],
      data: {},
    };
  },

  /** What was sold on each of five days in a row, not in order. The hidden row is the next day, and `next` and `last` come after it. */
  'daily-sales': (rng) => {
    const first = rng.int(1, 20);
    const day = (i: number) => `2026-03-${String(first + i).padStart(2, '0')}`;
    const amounts = rng.sample(
      Array.from({ length: 50 }, (_, i) => i + 10),
      6,
    );
    return {
      tables: [
        {
          name: 'sales',
          columns: [
            { name: 'sold_on', type: 'text' },
            { name: 'amount', type: 'integer' },
          ],
          rows: rng.sample([0, 1, 2, 3, 4], 5).map((i) => [day(i), amounts[i]!]),
          hiddenRows: [[day(5), amounts[5]!]],
        },
      ],
      data: {
        next: { day: day(6), amount: rng.int(10, 59) },
        last: { day: day(7), amount: rng.int(10, 59) },
      },
    };
  },

  /**
   * Files named like `report-12.pdf`. Two visible names start with `word`, a dash and exactly two
   * characters, and one of them ends in `.ext`. Another has `word` later on. The hidden rows add a
   * name that starts with `ext` but ends in something else, and one more match for each pattern.
   */
  files: (rng) => {
    const [word, another] = rng.sample(
      ['report', 'photo', 'invoice', 'budget', 'draft', 'menu'],
      2,
    ) as [string, string];
    const [ext, otherExt] = rng.sample(['pdf', 'jpg', 'csv', 'txt', 'png'], 2) as [string, string];
    const two = rng.sample(
      Array.from({ length: 90 }, (_, i) => i + 10),
      5,
    );
    const names = rng.sample(
      [
        `${word}-${two[0]!}.${ext}`,
        `${word}-${rng.int(1, 9)}.${ext}`,
        `${word}-${rng.int(100, 999)}.${ext}`,
        `${word}-${two[1]!}.${otherExt}`,
        `old-${word}-${two[2]!}.${otherExt}`,
        `${another}-${two[3]!}.${ext}`,
        `${another}-${rng.int(1, 9)}.${otherExt}`,
      ],
      7,
    );
    const sizes = rng.sample(
      Array.from({ length: 90 }, (_, i) => i + 10),
      9,
    );
    return {
      tables: [
        {
          name: 'files',
          columns: [
            { name: 'id', type: 'integer' },
            { name: 'name', type: 'text' },
            { name: 'size', type: 'integer' },
          ],
          rows: names.map((name, i) => [i + 1, name, sizes[i]!]),
          hiddenRows: [
            [8, `${ext}-${another}.${otherExt}`, sizes[7]!],
            [9, `${word}-${two[4]!}.${ext}`, sizes[8]!],
          ],
        },
      ],
      data: { word, ext },
    };
  },

  /**
   * People with a mobile number, a landline, both or neither. The hidden rows add one more with
   * both and one more with neither.
   */
  'phone-numbers': (rng) => {
    const names = rng.sample(FIRST_NAMES, 7);
    const numbers = rng.sample(
      Array.from({ length: 90 }, (_, i) => `555-01${i + 10}`),
      8,
    );
    const visible = rng.sample(
      [
        [numbers[0]!, numbers[1]!],
        [numbers[2]!, null],
        [null, numbers[3]!],
        [null, numbers[4]!],
        [null, null],
      ],
      5,
    );
    return {
      tables: [
        {
          name: 'people',
          columns: [
            { name: 'name', type: 'text' },
            { name: 'mobile', type: 'text' },
            { name: 'landline', type: 'text' },
          ],
          rows: visible.map(([mobile, landline], i) => [names[i]!, mobile!, landline!]),
          hiddenRows: [
            [names[5]!, numbers[5]!, numbers[6]!],
            [names[6]!, null, null],
          ],
        },
      ],
      data: {},
    };
  },

  /** People, some with a nickname. Without one, it is either missing or an empty text. */
  nicknames: (rng) => {
    const names = rng.sample(FIRST_NAMES, 7);
    const words = rng.sample(WORDS, 3);
    const nicknames = rng.sample([words[0]!, words[1]!, null, '', ''], 5);
    return {
      tables: [
        {
          name: 'people',
          columns: [
            { name: 'id', type: 'integer' },
            { name: 'name', type: 'text' },
            { name: 'nickname', type: 'text' },
          ],
          rows: nicknames.map((nickname, i) => [i + 1, names[i]!, nickname]),
          hiddenRows: [
            [6, names[5]!, words[2]!],
            [7, names[6]!, null],
          ],
        },
      ],
      data: {},
    };
  },

  /** Sensor readings, where the number `missing` means there wasn't one. */
  'sensor-readings': (rng) => {
    const missing = rng.pick([-1, -99, 999]);
    const sensors = rng.sample(WORDS, 7);
    const values = rng.sample(
      Array.from({ length: 40 }, (_, i) => i + 10),
      4,
    );
    const visible = rng.sample([values[0]!, values[1]!, values[2]!, missing, missing], 5);
    return {
      tables: [
        {
          name: 'readings',
          columns: [
            { name: 'sensor', type: 'text' },
            { name: 'reading', type: 'integer' },
          ],
          rows: visible.map((reading, i) => [sensors[i]!, reading]),
          hiddenRows: [
            [sensors[5]!, values[3]!],
            [sensors[6]!, missing],
          ],
        },
      ],
      data: { missing },
    };
  },

  /** Products with a price and the one before it. Some prices haven't changed. */
  'old-prices': (rng) => {
    const names = rng.sample(LABELS.fruit.pool, 7);
    const prices = names.map(() => rng.int(2, 20) + rng.pick([0, 0.25, 0.5]));
    const changes = [...rng.sample([0, 0, 1, 2, -1], 5), 0, 3];
    const rows = names.map((name, i) => [name, prices[i]!, prices[i]! + changes[i]!]);
    return {
      tables: [
        {
          name: 'products',
          columns: [
            { name: 'name', type: 'text' },
            { name: 'price', type: 'real' },
            { name: 'old_price', type: 'real' },
          ],
          rows: rows.slice(0, 5),
          hiddenRows: rows.slice(5),
        },
      ],
      data: {},
    };
  },

  /** Cars, with the miles they drove and the gallons they used. Electric ones used 0. */
  cars: (rng) => {
    const names = rng.sample(WORDS, 6);
    const gallons = [...rng.sample([0, rng.int(2, 5), rng.int(6, 9), rng.int(10, 12)], 4), 0, 8];
    const rows = names.map((name, i) => [name, rng.int(10, 60) * 10, gallons[i]!]);
    return {
      tables: [
        {
          name: 'cars',
          columns: [
            { name: 'name', type: 'text' },
            { name: 'miles', type: 'real' },
            { name: 'gallons', type: 'integer' },
          ],
          rows: rows.slice(0, 4),
          hiddenRows: rows.slice(4),
        },
      ],
      data: {},
    };
  },

  /**
   * Usernames, and emails in mixed case. Two visible emails are the same but for their case. Some
   * usernames are exactly `limit` characters long, and others are longer or shorter.
   */
  signups: (rng) => {
    const limit = rng.pick([5, 6]);
    const ofLength = (length: number) => WORDS.filter((word) => word.length === length);
    const [short, exact, long] = [limit - 1, limit, limit + 1].map(ofLength) as [
      string[],
      string[],
      string[],
    ];
    const exactNames = rng.sample(exact, 3);
    const usernames = rng.sample(
      [rng.pick(short), exactNames[0]!, exactNames[1]!, ...rng.sample(long, 2)],
      5,
    );
    const [twice, ...others] = rng.sample(FIRST_NAMES, 5) as [string, ...string[]];
    const emails = rng.sample(
      [
        `${twice}@Mail.com`,
        `${twice.toLowerCase()}@mail.com`,
        ...others.slice(0, 3).map((name) => `${name}@mail.com`),
      ],
      5,
    );
    return {
      tables: [
        {
          name: 'signups',
          columns: [
            { name: 'id', type: 'integer' },
            { name: 'username', type: 'text' },
            { name: 'email', type: 'text' },
          ],
          rows: usernames.map((username, i) => [i + 1, username, emails[i]!]),
          hiddenRows: [[6, exactNames[2]!, `${others[3]!.toUpperCase()}@mail.com`]],
        },
      ],
      data: { limit },
    };
  },

  /**
   * How many questions each student got right, and how many minutes they took. The share they got
   * right never comes out even in decimals, and nothing is halfway when rounded to one decimal, so
   * the way it's calculated can't change the result. The hidden row got everything right.
   */
  'quiz-results': (rng) => {
    const names = rng.sample(FIRST_NAMES, 5);
    const minutes = () =>
      (rng.int(5, 30) * 100 + rng.int(1, 8) * 10 + rng.pick([2, 3, 7, 8])) / 100;
    return {
      tables: [
        {
          name: 'results',
          columns: [
            { name: 'student', type: 'text' },
            { name: 'correct', type: 'integer' },
            { name: 'questions', type: 'integer' },
            { name: 'minutes', type: 'real' },
          ],
          rows: names.slice(0, 4).map((name) => {
            /* No common factor with 7, 11 or 13, whatever the number of right answers. */
            const questions = rng.pick([7, 11, 13]);
            return [name, rng.int(2, questions - 1), questions, minutes()];
          }),
          hiddenRows: [[names[4]!, 9, 9, minutes()]],
        },
      ],
      data: {},
    };
  },

  /** No tables, for queries that make up their own rows: a start, a step and an end. */
  'number-steps': (rng) => {
    const step = rng.int(2, 9);
    return {
      tables: [],
      data: { last: rng.int(5, 12), step, end: step * rng.int(5, 9) },
    };
  },
} satisfies Record<string, (rng: Rng) => TableData>;

export type TableGeneratorName = keyof typeof tableGenerators;
export const TABLE_GENERATOR_NAMES = Object.keys(tableGenerators) as TableGeneratorName[];

export function generateTables(name: TableGeneratorName, rng: Rng): TableData {
  return tableGenerators[name](rng);
}
