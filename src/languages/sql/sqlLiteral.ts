import { decimalText, type Value } from '@/languages/shared/values';

/** Writes a value as SQL. A list is written the way `IN` takes it: `('a', 'b')`. */
export function sqlLiteral(value: Value): string {
  if (value === null) {
    return 'NULL';
  }
  switch (typeof value) {
    case 'string':
      return `'${value.replaceAll("'", "''")}'`;
    case 'boolean':
      throw new Error('Tables have no true/false columns, so SQL drills have no use for one');
    case 'number':
      if (!Number.isSafeInteger(value)) {
        throw new RangeError(`${value} is not an integer; wrap decimals with decimal()`);
      }
      return String(value);
  }
  if (!('kind' in value)) {
    if (value.length === 0) {
      throw new Error("Standard SQL doesn't allow an empty list");
    }
    return `(${value.map(sqlLiteral).join(', ')})`;
  }
  if (value.kind === 'decimal') {
    return decimalText(value.value);
  }
  throw new Error(`SQL has no literal for a ${value.kind}`);
}
