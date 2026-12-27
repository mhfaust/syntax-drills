import { createDecipheriv, createHmac, hkdfSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { deriveKeys, hideId, open, seal, toBase64Url } from '@/adapters/sync/envelope';
import { newSyncCode, readSyncCode, withCheck } from '@/adapters/sync/syncCode';
import { makeAttempt } from '@/core/engine/testFixtures';

/*
 * If a test with fixed values fails, don't update the values: everyone who syncs would be locked
 * out of their history. See ENVELOPE_VERSION.
 */
const CODE = withCheck(Array.from({ length: 22 }, (_, i) => i));
const attempt = makeAttempt({ templateId: 't/loop-a', id: '01KD0000000000000000000000' });

describe('fixed values', () => {
  it('the code', () => {
    expect(CODE).toBe('0123-4567-89AB-CDEF-GHJK-MN67');
    expect(readSyncCode(CODE)).toBe(CODE);
  });

  it('the access token and hidden id', async () => {
    const keys = await deriveKeys(CODE);
    expect(keys.accessToken).toBe('n__Y1ynSntfN1yATBofn7A9XXP7nIY5_605TProBdkE');
    expect(await hideId(attempt.id, keys)).toBe('X1LdNPumLCQf71TL_Dg_Q-9kxtjIU334vzw7TAaYHvo');
  });

  it('an attempt encrypted earlier still opens', async () => {
    const opened = await open(
      {
        v: 1,
        id: 'gxaJ0NEim4xcPibYzrGblrUY6e1NxBqzVzMaR6A81G0',
        nonce: 'AAAAAAAAAAAAAAAA',
        data: '4zhDTvkPKnvBZvd2LeudZOlKfHQev22A-_K78fXsQhlyzIZwMxMP7XszMLoTzHy0hA_uuesGXN7aRf4n8bXY12eDujLt-9Xb6hNqUnNlkUCc1oNM0AtEt527yHTDn6NhUrX37Ldtys9e-dPh-fEJvukgpIP8rXw_DLXPd8722ka1HYyBRgNtF4glqmYKkO6I8_i_OGhkiYQA1hi6ahuybiVNYNT2Ta_yRbr7S6iaKMPA_tFpPFnOD8bmVO0KqwG-obvYbG3uB1ZNccZeen6STOS57x7dABWv9I-KIpyKQp93TWKhXWa_VAZuy2DWNa5yxTGWZx8IBWxPgwrmmKBCO2Av2xUlSsbj6v_MEpHJBlw6AZ88pnW2HeaOVB1oe9LN4fupbiskosLrn1nZH4i-qqrutUWSx6sLE18v-UYseiaVpplTv1y8C4oQlKh7u8lCQ4NXofanUxPigQWnc3KqG5HZpCQp0zOSEl_yuHtq5cnbZ4_ssJjKSUGSAcD9-mY89nY71Uh-h3ZL_3EGL4ayQ3KIVaT17QgNqLrKrwKyMeXV8S4SR-TLCzuD_q291Q10PvcL3vqc0sW-FbJuCD0O4tibVcHqctY8nDhBMFgIK7jFoM-8ln5DQ3pJqUoWzuv7i9QnkxFxk0CuESJoQD-yRB9aIXW71990LCBlvKXGcGHxuZjpZfOmRbCwhR23JEiviLDbyHOw533bD4aL_dd7h1enADzVbEzXXWvk38_i5QvvMCEeP9INHjBLbjjuznSjaK1xfvW_4961Xpkrky6z9ijSd6-mqSMo2LWYOVIPmwYf4Jcg5lRaxWiq_1aLxH6LVXOBJVgLBjJpPhkI2bwoVOR_zb937JF0enbRo7F5Qxw7j8rbOyMT3javCQhFlxux_UwObZr_j6MOrLhQ1UQw8ZFBVqcPg_MkrlnGrtgExBETpGmYZ0VGG3IMp_gEkFdjwbuWfDXEoY6sOr-kLUmTUS3iMajFt5Rod74ijoXjyNNVjDBxVXwgo1Px0jNmo-jZzm2HwO58pSHZmEj1Qbokj1_SqvRDAEIoj3PTXGH7PE7VbQ1897W_ta4F5n2tKoXnwtsdzWwE6_zzIqvdZF8SbNdm3fqLyf7sgOvNR4TCSMk3Sm83ZgKWL8jJR9QBcNTtf9dKW8a3r6fTQROsvoU_hpGnTJOiRhVKhd1KGnzmnw5I24VxosMHz-pK61vKSuLKlkzbxfWXs-8lXwzXa3s974WTs7__e551nHLzNzZlYHWtMu_a44uENMht8bdUhevNw3_u39fD5d_SYZ0l3JAEHcnGamIvpnO9dNCtL4QCtNsWJ3efweJJLIIuiPy8-6lixhlmgOf8YHi9FGt-SYxUXnPVYlkYCkwqAD7zQfyKPac',
      },
      await deriveKeys(CODE),
    );
    expect(opened).toEqual({ id: 'fixed' });
  });
});

it('matches the design, worked out separately with Node', async () => {
  const keys = await deriveKeys(CODE);
  const derive = (label: string) =>
    Buffer.from(hkdfSync('sha256', CODE.replaceAll('-', ''), '', `syntax-drills/v1/${label}`, 32));
  expect(keys.accessToken).toBe(derive('access-token').toString('base64url'));

  const sealed = await seal(attempt, keys);
  expect(sealed.id).toBe(
    createHmac('sha256', derive('id-key')).update(attempt.id).digest('base64url'),
  );
  const data = Buffer.from(sealed.data, 'base64url');
  const decipher = createDecipheriv(
    'aes-256-gcm',
    derive('encryption-key'),
    Buffer.from(sealed.nonce, 'base64url'),
  );
  decipher.setAAD(Buffer.from(`1:${sealed.id}`));
  decipher.setAuthTag(data.subarray(-16));
  const plain = Buffer.concat([decipher.update(data.subarray(0, -16)), decipher.final()]);
  expect(plain.length).toBe(1024);
  const { learnerId: _, ...content } = attempt;
  expect(JSON.parse(plain.toString())).toEqual(content);
});

describe('sealing', () => {
  it('hides the size, up to the next KB, and never repeats itself', async () => {
    const keys = await deriveKeys(CODE);
    const short = await seal({ ...attempt, finalCode: 'x' }, keys);
    const longer = await seal({ ...attempt, finalCode: 'x'.repeat(200) }, keys);
    const long = await seal({ ...attempt, finalCode: 'x'.repeat(1024) }, keys);
    expect(longer.data.length).toBe(short.data.length);
    expect(long.data.length).toBeGreaterThan(short.data.length);
    const again = await seal({ ...attempt, finalCode: 'x' }, keys);
    expect(again.id).toBe(short.id);
    expect(again.nonce).not.toBe(short.nonce);
    expect(again.data).not.toBe(short.data);
  });

  it('keeps every character', async () => {
    const keys = await deriveKeys(CODE);
    const finalCode = 'print("héllo 🎉")\n\t';
    expect(await open(await seal({ ...attempt, finalCode }, keys), keys)).toMatchObject({
      finalCode,
    });
  });

  it('cannot be opened if anything was changed, or with another code', async () => {
    const keys = await deriveKeys(CODE);
    const sealed = await seal(attempt, keys);
    const other = await seal({ ...attempt, id: 'other' }, keys);
    await expect(open({ ...sealed, id: other.id }, keys)).rejects.toThrow();
    await expect(open({ ...sealed, v: 2 }, keys)).rejects.toThrow();
    await expect(open({ ...sealed, nonce: other.nonce }, keys)).rejects.toThrow();
    await expect(open({ ...sealed, data: other.data }, keys)).rejects.toThrow();
    await expect(open(sealed, await deriveKeys(newSyncCode()))).rejects.toThrow();
  });
});

it('writes base64url without padding', () => {
  expect(toBase64Url(new Uint8Array([251, 255, 254, 1]))).toBe('-__-AQ');
});
