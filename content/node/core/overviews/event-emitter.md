An `EventEmitter` tells other code that something happened. `on` adds a listener, a function to call
each time, and `emit` calls all of them.

## Forms

```js form
import { EventEmitter, once } from 'node:events';

const emitter = new EventEmitter();
emitter.on('name', listener); // every time
emitter.once('name', listener); // only the next time
emitter.off('name', listener); // stop
emitter.emit('name', value);
const [first] = await once(emitter, 'name'); // wait for the next one
```

## Examples

```js
import { EventEmitter } from 'node:events';

const shop = new EventEmitter();
const log = [];
const greet = (name) => log.push(`Hi ${name}`);

shop.on('visit', greet);
shop.once('visit', () => log.push('First visit!'));

shop.emit('visit', 'Ana'); // → true
shop.emit('visit', 'Ben'); // → true
log; // → ['Hi Ana', 'First visit!', 'Hi Ben']

shop.off('visit', greet);
shop.emit('visit', 'Chen'); // → false
```

`emit` gives `true` if anyone was listening. A class can be an emitter itself:

```js
import { EventEmitter } from 'node:events';

class Timer extends EventEmitter {
  finish(seconds) {
    this.emit('done', seconds);
  }
}

const timer = new Timer();
const times = [];
timer.on('done', (seconds) => times.push(seconds));
timer.finish(3);
times; // → [3]
```

## Common slips

- Listen before you emit. A listener added later doesn't hear what came before it.
- `off` needs the same function you gave `on`, so keep it in a variable.
- Emitting `error` when nothing listens for it throws the error.
- `await once(...)` gives an array of what was sent, so write `const [value] = ...`.
- Listeners run right away, one after another, before `emit` returns.
