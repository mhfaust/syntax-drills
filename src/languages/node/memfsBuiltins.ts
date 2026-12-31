import { Buffer } from 'buffer/index.js';

/*
 * Stands in for the Node modules that memfs, the drills' file system, imports in the browser (see
 * vite.config.ts). It isn't used in Node, where memfs gets the real ones.
 */

export { Buffer };
/* memfs has its own names for these two. */
export const bufferFrom = Buffer.from;
export const bufferAllocUnsafe = Buffer.allocUnsafe;

export const URL = globalThis.URL;

/** memfs inherits from these for file streams, which no drill creates. */
export class Readable {}
export class Writable {}
