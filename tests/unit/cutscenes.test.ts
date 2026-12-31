import { describe, expect, it } from 'vitest';
import { CUTSCENES, SPEAKERS, chatFor, scenesAfter, type Beat } from '@/content/cutscenes';
import { SaveManager, type StorageLike } from '@/systems/SaveManager';

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe('seen cutscenes', () => {
  it('persist across instances without duplicates', () => {
    const storage = memoryStorage();
    const first = new SaveManager(storage);
    expect(first.hasSeen('intro')).toBe(false);
    first.markSeen('intro');
    first.markSeen('intro');

    const second = new SaveManager(storage);
    expect(second.hasSeen('intro')).toBe(true);
    expect(second.snapshot.seenScenes).toEqual(['intro']);
  });

  it('keeps progress from a save made before cutscenes existed', () => {
    const storage = memoryStorage();
    storage.setItem('decoding-seasons.save.v1', JSON.stringify({ version: 1, unlocked: ['1-1', '1-2'] }));
    const save = new SaveManager(storage);
    expect(save.isUnlocked('1-2')).toBe(true);
    expect(save.hasSeen('intro')).toBe(false);
  });

  it('are cleared by deleting data but not by resetting scores', () => {
    const save = new SaveManager(memoryStorage());
    save.markSeen('intro');
    save.resetScores();
    expect(save.hasSeen('intro')).toBe(true);
    save.reset();
    expect(save.hasSeen('intro')).toBe(false);
  });
});

describe('cutscene script', () => {
  it('only uses known speakers, and every beat does something', () => {
    for (const [id, beats] of Object.entries(CUTSCENES) as Array<[string, Beat[]]>) {
      for (const beat of beats) {
        expect(Boolean(beat.say) || Boolean(beat.effects?.length), id).toBe(true);
        if (beat.say) expect(SPEAKERS[beat.say[0]], id).toBeTruthy();
      }
    }
  });
});

describe('story after a level', () => {
  it('adds a story beat after the 1-2, 1-4 and 1-5 chats', () => {
    expect(scenesAfter('1-2')).toEqual(['chat-1-2', 'first-contact']);
    expect(scenesAfter('1-4')).toEqual(['chat-1-4', 'echo']);
    expect(scenesAfter('1-5')).toEqual(['chat-1-5', 'drop']);
    expect(scenesAfter('1-1')).toEqual(['chat-1-1']);
    expect(scenesAfter('2-1')).toEqual(['epilogue', 'ending']);
  });
});

describe('post-level chats', () => {
  it('cover the five seasons and nothing else', () => {
    for (const level of ['1-1', '1-2', '1-3', '1-4', '1-5']) {
      expect(chatFor(level)).toBe(`chat-${level}`);
    }
    expect(chatFor('2-1')).toBeUndefined();
  });
});

describe('the ending', () => {
  it('ends on a held THE END card', () => {
    expect(CUTSCENES.ending.at(-1)).toEqual({ effects: ['the-end'], hold: true });
  });
});
