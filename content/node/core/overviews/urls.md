`URL` takes a web address apart, and `URLSearchParams` works with its query, the part after `?`. Both are
always there, in Node and in browsers, so you don't have to import them.

## Forms

```js form
const url = new URL(text);
const target = new URL(link, base); // a link on the page at base
url.host;
url.pathname;
url.searchParams.get(name); // or null
url.searchParams.set(name, value);
url.href; // the whole address as text
new URLSearchParams({ name: value }).toString();
URL.canParse(text);
```

## Examples

```js
const url = new URL('https://shop.example/items/lamp?color=dark%20red&page=2');

url.host; // → 'shop.example'
url.pathname; // → '/items/lamp'
url.searchParams.get('color'); // → 'dark red'
url.searchParams.get('size'); // → null

url.searchParams.set('page', 3);
url.href; // → 'https://shop.example/items/lamp?color=dark+red&page=3'
```

```js
new URL('intro', 'https://docs.example/guide/start').href; // → 'https://docs.example/guide/intro'
new URL('/about', 'https://docs.example/guide/start').href; // → 'https://docs.example/about'

new URLSearchParams({ q: 'salt & pepper' }).toString(); // → 'q=salt+%26+pepper'
URL.canParse('not an address'); // → false
```

## Common slips

- `new URL('/about')` throws an error. A link without a host needs a base.
- Values from `searchParams` are text, or `null` if they aren't there.
- Don't build a query with `+` or a template literal: `&`, `?` and spaces in a value would break it.
- `set` replaces a value, and `append` adds another with the same name.
- A relative link replaces the last part of the base, unless the base ends in `/`.
