import type { Value } from '@/languages/shared/values';

/** Writes a value as JavaScript code. A map becomes an object, and a tuple an array. */
export function jsLiteral(value: Value): string {
  if (value === null) {
    return 'null';
  }
  switch (typeof value) {
    case 'string':
      return textLiteral(value);
    case 'boolean':
      return String(value);
    case 'number':
      if (!Number.isSafeInteger(value)) {
        throw new RangeError(`${value} is not an integer; wrap decimals with decimal()`);
      }
      return String(value);
  }
  if (!('kind' in value)) {
    return `[${value.map(jsLiteral).join(', ')}]`;
  }
  switch (value.kind) {
    case 'decimal':
      return String(value.value);
    case 'tuple':
      return jsLiteral(value.items);
    case 'map':
      return objectLiteral(value.entries.map(([k, v]) => [objectKey(k), jsLiteral(v)]));
  }
}

function objectKey(key: Value): string {
  if (typeof key !== 'string' && typeof key !== 'number') {
    throw new Error('An object key must be text or an integer');
  }
  return keyText(String(key));
}

/** Single quotes, unless only double quotes avoid an escape. */
export function textLiteral(text: string): string {
  const quote = text.includes("'") && !text.includes('"') ? '"' : "'";
  const body = text
    .replaceAll('\\', '\\\\')
    .replaceAll('\n', '\\n')
    .replaceAll('\t', '\\t')
    .replaceAll('\r', '\\r')
    .replaceAll(quote, `\\${quote}`);
  return quote + body + quote;
}

/** A key as it's written in an object: quoted only when it has to be. */
export const keyText = (key: string) => (/^[A-Za-z_$][\w$]*$/.test(key) ? key : textLiteral(key));

export const objectLiteral = (entries: readonly (readonly [string, string])[]) =>
  entries.length === 0 ? '{}' : `{ ${entries.map(([k, v]) => `${k}: ${v}`).join(', ')} }`;
