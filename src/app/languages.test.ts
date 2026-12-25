import { describe, expect, it, vi } from 'vitest';
import { createLanguages } from '@/app/languages';
import type { LanguageModule } from '@/core/ports/language';

function fakeModule(id: string) {
  const load = vi.fn(async () => {});
  const module: LanguageModule = {
    content: {
      languageId: id,
      languageName: id,
      packId: 'core',
      version: 1,
      skills: [],
      templates: [],
      idioms: [],
    },
    runtime: {
      languageId: id,
      load,
      instantiate: () => Promise.reject(new Error('unused')),
      grade: () => Promise.reject(new Error('unused')),
    },
  };
  return { load, create: vi.fn(async () => module) };
}

describe('createLanguages', () => {
  it('loads only the language asked for, once, and starts its runtime', async () => {
    const a = fakeModule('a');
    const b = fakeModule('b');
    const languages = createLanguages({
      a: { name: 'A', load: a.create },
      b: { name: 'B', load: b.create },
    });
    expect(languages.ids).toEqual(['a', 'b']);
    expect(languages.available).toEqual([
      { id: 'a', name: 'A' },
      { id: 'b', name: 'B' },
    ]);

    const first = await languages.load('a');
    expect(first.content.languageId).toBe('a');
    expect(await languages.load('a')).toBe(first);
    expect(a.create).toHaveBeenCalledTimes(1);
    expect(a.load).toHaveBeenCalledTimes(1);
    expect(b.create).not.toHaveBeenCalled();
  });

  it('opens a language without starting its runtime', async () => {
    const a = fakeModule('a');
    const languages = createLanguages({ a: { name: 'A', load: a.create } });
    const opened = await languages.open('a');
    expect(opened.content.languageId).toBe('a');
    expect(a.load).not.toHaveBeenCalled();

    expect(await languages.load('a')).toBe(opened);
    expect(a.create).toHaveBeenCalledTimes(1);
    expect(a.load).toHaveBeenCalledTimes(1);
  });

  it('retries a language that failed to load', async () => {
    const a = fakeModule('a');
    a.create.mockRejectedValueOnce(new Error('offline'));
    const languages = createLanguages({ a: { name: 'A', load: a.create } });
    await expect(languages.load('a')).rejects.toThrow('offline');
    expect((await languages.load('a')).content.languageId).toBe('a');
  });
});
