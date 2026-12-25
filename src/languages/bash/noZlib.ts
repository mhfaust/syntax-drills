/* Stands in for node:zlib in the browser (see vite.config.ts), where just-bash's gzip can't work. */

function unavailable(): never {
  throw new Error('gzip is not available here');
}

export const constants = {};
export const gunzipSync = unavailable;
export const gzipSync = unavailable;
