import { decimalText, type Value } from '@/languages/shared/values';

/** Writes a value as Python code, exactly as Python's own repr() does. */
export function pythonLiteral(value: Value): string {
  if (value === null) {
    return 'None';
  }
  switch (typeof value) {
    case 'string':
      return stringLiteral(value);
    case 'boolean':
      return value ? 'True' : 'False';
    case 'number':
      if (!Number.isSafeInteger(value)) {
        throw new RangeError(`${value} is not an integer; wrap decimals with decimal()`);
      }
      return String(value);
  }
  if (!('kind' in value)) {
    return `[${value.map(pythonLiteral).join(', ')}]`;
  }
  switch (value.kind) {
    case 'decimal':
      return decimalText(value.value);
    case 'tuple':
      return `(${value.items.map(pythonLiteral).join(', ')}${value.items.length === 1 ? ',' : ''})`;
    case 'map':
      return `{${value.entries.map(([k, v]) => `${pythonLiteral(k)}: ${pythonLiteral(v)}`).join(', ')}}`;
  }
}

/** Single quotes, unless only double quotes avoid an escape. */
function stringLiteral(text: string): string {
  const quote = text.includes("'") && !text.includes('"') ? '"' : "'";
  const body = text
    .replaceAll('\\', '\\\\')
    .replaceAll('\n', '\\n')
    .replaceAll('\t', '\\t')
    .replaceAll('\r', '\\r')
    .replaceAll(quote, `\\${quote}`);
  return quote + body + quote;
}
