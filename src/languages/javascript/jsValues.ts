import { keyText, objectLiteral, textLiteral } from '@/languages/javascript/jsLiteral';

/* Compares the values two runs produced, and shows them in messages. */

type Fields = Record<string, unknown>;

const isObject = (value: unknown): value is object => typeof value === 'object' && value !== null;

/** The name of an object's class. Each run declares its own classes, so only names can match. */
function className(value: object): string {
  const prototype = Object.getPrototypeOf(value) as object | null;
  return prototype === null ? 'Object' : (prototype.constructor?.name ?? 'Object');
}

/**
 * Whether two values are equal in content. The order of an object's keys doesn't matter, nor
 * the order of a Map or Set.
 */
export function same(expected: unknown, actual: unknown): boolean {
  if (typeof expected === 'function') {
    throw new Error("Functions can't be compared; check what calling them gives instead");
  }
  if (typeof expected === 'number' && typeof actual === 'number') {
    const whole = Number.isInteger(expected) && Number.isInteger(actual);
    const margin = 1e-9 * Math.max(1, Math.abs(expected));
    /* 0.1 + 0.2 may be written another way. NaN only equals NaN. */
    return (
      expected === actual ||
      (!whole && Math.abs(expected - actual) <= margin) ||
      Object.is(expected, actual)
    );
  }
  if (!isObject(expected) || !isObject(actual)) {
    return expected === actual;
  }
  if (className(expected) !== className(actual)) {
    return false;
  }
  if (Array.isArray(expected) && Array.isArray(actual)) {
    return expected.length === actual.length && expected.every((item, i) => same(item, actual[i]));
  }
  if (expected instanceof Map && actual instanceof Map) {
    return (
      expected.size === actual.size &&
      [...expected].every(([key, value]) => actual.has(key) && same(value, actual.get(key)))
    );
  }
  if (expected instanceof Set && actual instanceof Set) {
    return expected.size === actual.size && [...expected].every((item) => actual.has(item));
  }
  if (expected instanceof Error && actual instanceof Error) {
    return expected.name === actual.name && expected.message === actual.message;
  }
  const keys = Object.keys(expected);
  return (
    keys.length === Object.keys(actual).length &&
    keys.every(
      (key) =>
        Object.hasOwn(actual, key) && same((expected as Fields)[key], (actual as Fields)[key]),
    )
  );
}

/** Whether a value is a Node Buffer. By a method, since a build can rename the class. */
export const isBuffer = (value: unknown): value is Uint8Array =>
  value instanceof Uint8Array && 'readUInt8' in value;

const MAX_DEPTH = 5;

/** A value as code, or close to it: `[1, 2]`, `{ name: 'Ana' }`, `Set(1) { 'a' }`. */
export function show(value: unknown, depth = 0): string {
  if (typeof value === 'string') {
    return textLiteral(value);
  }
  if (typeof value === 'function') {
    return /^class\b/.test(String(value)) ?
        `class ${value.name}`
      : `function ${value.name}`.trimEnd();
  }
  if (typeof value === 'bigint') {
    return `${value}n`;
  }
  if (!isObject(value)) {
    return Object.is(value, -0) ? '0' : String(value);
  }
  if (depth > MAX_DEPTH) {
    return '…';
  }
  const inner = (item: unknown) => show(item, depth + 1);
  if (Array.isArray(value)) {
    return `[${Array.from(value, inner).join(', ')}]`;
  }
  if (value instanceof Error) {
    return `${value.name}: ${value.message}`;
  }
  if (value instanceof Promise) {
    return 'a Promise';
  }
  if (isBuffer(value)) {
    return `a Buffer of ${value.length} bytes`;
  }
  if (value instanceof Date || value instanceof RegExp) {
    return String(value);
  }
  if (value instanceof Map) {
    return collection(
      'Map',
      value.size,
      [...value].map((entry) => entry.map(inner).join(' => ')),
    );
  }
  if (value instanceof Set) {
    return collection('Set', value.size, [...value].map(inner));
  }
  const text = objectLiteral(Object.entries(value).map(([k, v]) => [keyText(k), inner(v)]));
  const name = className(value);
  return name === 'Object' ? text : `${name} ${text}`;
}

const collection = (name: string, size: number, items: string[]) =>
  `${name}(${size}) {${items.length === 0 ? '' : ` ${items.join(', ')} `}}`;

const MAX_SHOWN = 200;

/** `show`, cut short to fit in a message. */
export function brief(value: unknown): string {
  const text = show(value);
  return text.length <= MAX_SHOWN ? text : `${text.slice(0, MAX_SHOWN - 1)}…`;
}
