import type { StoredAttempt } from '@/core/model/attemptFormat';

/*
 * Encrypts attempts in the browser, so the server can't read them (see docs/sync-design.md).
 * Changing any of this locks people out of their synced history. It needs a new ENVELOPE_VERSION,
 * and a way to still open the old ones.
 */
export const ENVELOPE_VERSION = 1;
const PADDED_TO = 1024;

export type SyncKeys = {
  /** Proves to the server that this browser may use the vault. */
  accessToken: string;
  /** These two never leave the browser. */
  encryptionKey: CryptoKey;
  idKey: CryptoKey;
};

/** An encrypted attempt, as the server gets it. */
export type Envelope = { v: number; id: string; nonce: string; data: string };

const utf8 = new TextEncoder();

/** `code` has to be in its usual form (see syncCode.ts). */
export async function deriveKeys(code: string): Promise<SyncKeys> {
  const secret = await crypto.subtle.importKey(
    'raw',
    utf8.encode(code.replaceAll('-', '')),
    'HKDF',
    false,
    ['deriveBits', 'deriveKey'],
  );
  const from = (label: string) => ({
    name: 'HKDF',
    hash: 'SHA-256',
    salt: new Uint8Array(),
    info: utf8.encode(`syntax-drills/v1/${label}`),
  });
  const [token, encryptionKey, idKey] = await Promise.all([
    crypto.subtle.deriveBits(from('access-token'), secret, 256),
    crypto.subtle.deriveKey(
      from('encryption-key'),
      secret,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    ),
    crypto.subtle.deriveKey(
      from('id-key'),
      secret,
      { name: 'HMAC', hash: 'SHA-256', length: 256 },
      false,
      ['sign'],
    ),
  ]);
  return { accessToken: toBase64Url(new Uint8Array(token)), encryptionKey, idKey };
}

/** The id the server gets. An attempt's own id says when it was made. */
export async function hideId(id: string, { idKey }: SyncKeys): Promise<string> {
  return toBase64Url(new Uint8Array(await crypto.subtle.sign('HMAC', idKey, utf8.encode(id))));
}

export async function seal(
  attempt: StoredAttempt,
  keys: SyncKeys,
  nonce = crypto.getRandomValues(new Uint8Array(12)),
): Promise<Envelope> {
  const id = await hideId(attempt.id, keys);
  const { learnerId: _, ...content } = attempt;
  const data = await crypto.subtle.encrypt(
    algorithm(nonce, ENVELOPE_VERSION, id),
    keys.encryptionKey,
    pad(utf8.encode(JSON.stringify(content))),
  );
  return {
    v: ENVELOPE_VERSION,
    id,
    nonce: toBase64Url(nonce),
    data: toBase64Url(new Uint8Array(data)),
  };
}

/** What was sealed, not checked further. Throws if it was changed, or sealed with another code. */
export async function open(envelope: Envelope, keys: SyncKeys): Promise<unknown> {
  const plain = await crypto.subtle.decrypt(
    algorithm(fromBase64Url(envelope.nonce), envelope.v, envelope.id),
    keys.encryptionKey,
    fromBase64Url(envelope.data),
  );
  return JSON.parse(new TextDecoder().decode(plain));
}

/* The version and id are authenticated too, so the server can't swap one item for another. */
function algorithm(iv: Uint8Array<ArrayBuffer>, version: number, id: string): AesGcmParams {
  return { name: 'AES-GCM', iv, additionalData: utf8.encode(`${version}:${id}`) };
}

/** Spaces after JSON change nothing, but hide how long the code in it was. */
function pad(json: Uint8Array): Uint8Array<ArrayBuffer> {
  const padded = new Uint8Array(Math.ceil(json.length / PADDED_TO) * PADDED_TO).fill(0x20);
  padded.set(json);
  return padded;
}

export function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}
