import { decimalText, type Value } from '@/languages/shared/values';

const MAX_INT = 2 ** 31 - 1;
/** Map.of takes no more than this many entries. */
const MAX_MAP_OF = 10;

/**
 * Writes a value as Java code. Collections can't be changed or hold null, and a map has no
 * fixed order: an exercise that needs otherwise wraps or builds its own.
 */
export function javaLiteral(value: Value): string {
  if (value === null) {
    return 'null';
  }
  switch (typeof value) {
    case 'string':
      return stringLiteral(value);
    case 'boolean':
      return String(value);
    case 'number':
      if (!Number.isSafeInteger(value)) {
        throw new RangeError(`${value} is not an integer; wrap decimals with decimal()`);
      }
      return Math.abs(value) > MAX_INT ? `${value}L` : String(value);
  }
  if (!('kind' in value)) {
    return `List.of(${items(value)})`;
  }
  switch (value.kind) {
    case 'decimal':
      return decimalText(value.value);
    case 'tuple':
      if (value.items.length !== 2) {
        throw new Error('Java only has a literal for tuples of two, as Map.entry');
      }
      return `Map.entry(${items(value.items)})`;
    case 'map':
      if (value.entries.length > MAX_MAP_OF) {
        throw new Error(`Map.of takes at most ${MAX_MAP_OF} entries`);
      }
      return `Map.of(${items(value.entries.flat())})`;
  }
}

function items(values: readonly Value[]): string {
  if (values.includes(null)) {
    throw new Error("Java's List.of, Map.of and Map.entry can't hold null");
  }
  return values.map(javaLiteral).join(', ');
}

function stringLiteral(text: string): string {
  const body = text
    .replaceAll('\\', '\\\\')
    .replaceAll('"', '\\"')
    .replaceAll('\n', '\\n')
    .replaceAll('\t', '\\t')
    .replaceAll('\r', '\\r');
  return `"${body}"`;
}
