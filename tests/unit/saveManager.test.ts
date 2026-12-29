import { afterEach, describe, expect, it, vi } from 'vitest';
import { SaveManager, type StorageLike } from '@/systems/SaveManager';

function memoryStorage(): StorageLike & { dump: () => Map<string, string> } {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
    dump: () => data,
  };
}

function stubCoarsePointer(): void {
  vi.stubGlobal('window', {
    matchMedia: (query: string) => ({ matches: query === '(pointer: coarse)' }),
  });
}

describe('SaveManager', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('defaults graphics to high on desktop', () => {
    expect(new SaveManager(memoryStorage()).settings.graphics).toBe('high');
  });

  it('defaults graphics to low on touch-first devices', () => {
    stubCoarsePointer();
    expect(new SaveManager(memoryStorage()).settings.graphics).toBe('low');
  });

  it('migrates an old phone save that used the old High default to Low', () => {
    stubCoarsePointer();
    const storage = memoryStorage();
    storage.setItem(
      'decoding-seasons.save.v1',
      JSON.stringify({
        version: 1,
        unlocked: ['1-1'],
        best: {},
        settings: { music: true, sfx: true, graphics: 'high' },
        seenScenes: [],
      }),
    );
    expect(new SaveManager(storage).settings.graphics).toBe('low');
  });

  it('keeps an explicit High choice on a touch device', () => {
    stubCoarsePointer();
    const storage = memoryStorage();
    const first = new SaveManager(storage);
    first.setGraphics('high');
    expect(new SaveManager(storage).settings.graphics).toBe('high');
  });

  it('starts with only the first level unlocked', () => {
    const save = new SaveManager(memoryStorage());
    expect(save.isUnlocked('1-1')).toBe(true);
    expect(save.isUnlocked('1-2')).toBe(false);
  });

  it('persists unlocks across instances', () => {
    const storage = memoryStorage();
    const first = new SaveManager(storage);
    first.unlock('1-2');

    const second = new SaveManager(storage);
    expect(second.isUnlocked('1-2')).toBe(true);
  });

  it('keeps the best values, never the worst', () => {
    const save = new SaveManager(memoryStorage());
    save.recordBest('1-1', { coins: 10, score: 500 });
    save.recordBest('1-1', { coins: 4, score: 900 });

    expect(save.bestFor('1-1')).toEqual({ coins: 10, score: 900 });
  });

  it('resets to defaults', () => {
    const save = new SaveManager(memoryStorage());
    save.unlock('1-2');
    save.recordBest('1-1', { coins: 5, score: 50 });
    save.reset();

    expect(save.isUnlocked('1-2')).toBe(false);
    expect(save.bestFor('1-1')).toBeUndefined();
  });

  it('survives corrupt JSON', () => {
    const storage = memoryStorage();
    storage.setItem('decoding-seasons.save.v1', '{not json');
    const save = new SaveManager(storage);
    expect(save.isUnlocked('1-1')).toBe(true);
  });

  it('discards saves from an unknown version', () => {
    const storage = memoryStorage();
    storage.setItem('decoding-seasons.save.v1', JSON.stringify({ version: 99, unlocked: ['1-9'] }));
    const save = new SaveManager(storage);
    expect(save.isUnlocked('1-9')).toBe(false);
  });

  it('works with no storage at all (SSR / tests)', () => {
    const save = new SaveManager(null);
    expect(save.isUnlocked('1-1')).toBe(true);
    save.unlock('1-2');
    expect(save.isUnlocked('1-2')).toBe(true);
  });

  it('unlockAll unlocks every provided level id and persists', () => {
    const storage = memoryStorage();
    const first = new SaveManager(storage);
    first.unlockAll(['1-1', '1-2', '1-3']);

    const second = new SaveManager(storage);
    expect(second.isUnlocked('1-1')).toBe(true);
    expect(second.isUnlocked('1-2')).toBe(true);
    expect(second.isUnlocked('1-3')).toBe(true);
  });

  it('resetSeenScenes clears seen cutscenes without wiping progress', () => {
    const storage = memoryStorage();
    const first = new SaveManager(storage);
    first.unlock('1-2');
    first.recordBest('1-1', { coins: 5, score: 50 });
    first.markSeen('intro');
    first.markSeen('chat-1-1');
    expect(first.hasSeen('intro')).toBe(true);

    first.resetSeenScenes();

    expect(first.hasSeen('intro')).toBe(false);
    expect(first.hasSeen('chat-1-1')).toBe(false);
    expect(first.isUnlocked('1-2')).toBe(true);
    expect(first.bestFor('1-1')).toEqual({ coins: 5, score: 50 });

    const second = new SaveManager(storage);
    expect(second.hasSeen('intro')).toBe(false);
    expect(second.isUnlocked('1-2')).toBe(true);
  });
});
