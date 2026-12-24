/*
 * The plain data a generator can produce, for each language to write in its own syntax.
 *
 * A JavaScript number is always an integer here. Decimals are wrapped with `decimal`,
 * because JavaScript can't tell 12.0 from 12, and other languages print and type them
 * differently. Maps are entry lists, so they keep their order whatever the keys are.
 */
export type Value =
  | string
  | number
  | boolean
  | null
  | readonly Value[]
  | { kind: 'decimal'; value: number }
  | { kind: 'tuple'; items: readonly Value[] }
  | { kind: 'map'; entries: readonly (readonly [Value, Value])[] };

/** What a generator returns: values by name, optionally grouped ({{label.many}}). */
export type Data = { [name: string]: Value | { [field: string]: Value } };

export const decimal = (value: number): Value => ({ kind: 'decimal', value });
export const tuple = (...items: Value[]): Value => ({ kind: 'tuple', items });
export const map = (entries: readonly (readonly [Value, Value])[]): Value => ({
  kind: 'map',
  entries,
});

/** 12 → '12.0', 4.5 → '4.5': the shortest form that reads back as the same decimal. */
export function decimalText(value: number): string {
  const size = Math.abs(value);
  if (!Number.isFinite(value) || (size !== 0 && (size < 1e-4 || size >= 1e16))) {
    /* Languages start to disagree here (1e-05, 1.0E-5), and no drill needs it. */
    throw new RangeError(`${value} is out of range for a drill`);
  }
  return Number.isInteger(value) ? `${value}.0` : String(value);
}
