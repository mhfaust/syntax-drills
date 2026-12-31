/* The npm packages, not Node's own modules, which plain 'events' and 'buffer' would be in Node. */
declare module 'events/events.js' {
  import { EventEmitter } from 'node:events';
  export default EventEmitter;
}
declare module 'buffer/index.js' {
  export { Buffer } from 'node:buffer';
}
