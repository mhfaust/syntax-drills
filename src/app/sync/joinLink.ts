/** A link that fills in a sync code. The part after # is never sent to the server. */
export function joinLink(origin: string, code: string): string {
  return `${origin}/sync#code=${code}`;
}

/**
 * What a join link has in place of a code, which may be damaged, or null if the address isn't a
 * join link.
 */
export function readJoinLink(href: string): string | null {
  const { pathname, hash } = new URL(href);
  return /^\/sync\/?$/.test(pathname) ? new URLSearchParams(hash.slice(1)).get('code') : null;
}
