import { SAVE_KEY } from '@/config/game';
import { isTouchFirst } from '@/systems/device';

/** Minimal storage interface so the save system is testable in Node. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface BestEntry {
  coins: number;
  score: number;
}

export interface SaveSettings {
  music: boolean;
  sfx: boolean;
  /** Low strips costly scenery, particles, shadows, glow and tone mapping. */
  graphics: 'high' | 'low';
}

export interface SaveData {
  version: 1;
  /** Level ids the player may enter. */
  unlocked: string[];
  /** Personal bests per level id. */
  best: Record<string, BestEntry>;
  /** User settings (sound toggles). */
  settings: SaveSettings;
  /** Cutscene ids already watched or skipped. */
  seenScenes: string[];
  /** Internal: true once the player explicitly chose High or Low graphics. */
  graphicsChosen?: boolean;
}

const DEFAULT_UNLOCKED = ['1-1'];

/**
 * Touch-first devices default to Low so phones start with a playable frame
 * rate. Desktop keeps High; either can be overridden in Settings.
 */
function defaultGraphics(): SaveSettings['graphics'] {
  return isTouchFirst() ? 'low' : 'high';
}

function defaultSettings(): SaveSettings {
  return { music: true, sfx: true, graphics: defaultGraphics() };
}

function defaultSave(): SaveData {
  return {
    version: 1,
    unlocked: [...DEFAULT_UNLOCKED],
    best: {},
    settings: defaultSettings(),
    seenScenes: [],
    graphicsChosen: false,
  };
}

function detectStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined') return null;
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

/**
 * Progress persistence. Deliberately boring: one JSON blob, one version field.
 *
 * If you add fields later, bump `version` and extend `migrate()` so old saves
 * keep working instead of silently resetting player progress.
 */
export class SaveManager {
  private data: SaveData;

  constructor(private storage: StorageLike | null = detectStorage()) {
    this.data = this.load();
  }

  private load(): SaveData {
    if (!this.storage) return defaultSave();
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      return this.migrate(JSON.parse(raw) as Partial<SaveData>);
    } catch {
      return defaultSave();
    }
  }

  private migrate(raw: Partial<SaveData>): SaveData {
    if (raw.version !== 1) return defaultSave();
    const rawSettings = (raw as Partial<SaveData>).settings as Partial<SaveSettings> | undefined;
    const defaults = defaultSettings();
    const graphicsChosen = raw.graphicsChosen === true;
    // Older saves always stored (and defaulted to) High on phones. Until the
    // player actively picks a quality, let touch devices fall back to Low.
    const graphics = graphicsChosen
      ? rawSettings?.graphics === 'low'
        ? 'low'
        : 'high'
      : rawSettings?.graphics === 'low'
        ? 'low'
        : defaults.graphics;
    return {
      version: 1,
      unlocked:
        Array.isArray(raw.unlocked) && raw.unlocked.length > 0
          ? [...new Set([...DEFAULT_UNLOCKED, ...raw.unlocked])]
          : [...DEFAULT_UNLOCKED],
      best: raw.best && typeof raw.best === 'object' ? raw.best : {},
      seenScenes: Array.isArray(raw.seenScenes) ? raw.seenScenes : [],
      settings: {
        music: typeof rawSettings?.music === 'boolean' ? rawSettings.music : defaults.music,
        sfx: typeof rawSettings?.sfx === 'boolean' ? rawSettings.sfx : defaults.sfx,
        graphics,
      },
      graphicsChosen,
    };
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // Private mode / quota — progress simply will not persist.
    }
  }

  get snapshot(): SaveData {
    return {
      version: this.data.version,
      unlocked: [...this.data.unlocked],
      best: { ...this.data.best },
      settings: { ...this.data.settings },
      seenScenes: [...this.data.seenScenes],
      graphicsChosen: this.data.graphicsChosen,
    };
  }

  get settings(): SaveSettings {
    return { ...this.data.settings };
  }

  setMusic(enabled: boolean): void {
    this.data.settings.music = enabled;
    this.persist();
  }

  setSfx(enabled: boolean): void {
    this.data.settings.sfx = enabled;
    this.persist();
  }

  setGraphics(quality: SaveSettings['graphics']): void {
    this.data.settings.graphics = quality;
    this.data.graphicsChosen = true;
    this.persist();
  }

  resetScores(): void {
    this.data.best = {};
    this.persist();
  }

  resetSeenScenes(): void {
    this.data.seenScenes = [];
    this.persist();
  }

  isUnlocked(levelId: string): boolean {
    return this.data.unlocked.includes(levelId);
  }

  unlock(levelId: string): void {
    if (this.isUnlocked(levelId)) return;
    this.data.unlocked.push(levelId);
    this.persist();
  }

  /** Unlock every provided level id (used by the Level Select unlock-all shortcut). */
  unlockAll(levelIds: string[]): void {
    let changed = false;
    for (const id of levelIds) {
      if (!this.isUnlocked(id)) {
        this.data.unlocked.push(id);
        changed = true;
      }
    }
    if (changed) this.persist();
  }

  hasSeen(sceneId: string): boolean {
    return this.data.seenScenes.includes(sceneId);
  }

  markSeen(sceneId: string): void {
    if (this.hasSeen(sceneId)) return;
    this.data.seenScenes.push(sceneId);
    this.persist();
  }

  bestFor(levelId: string): BestEntry | undefined {
    return this.data.best[levelId];
  }

  recordBest(levelId: string, entry: BestEntry): void {
    const previous = this.data.best[levelId];
    this.data.best[levelId] = {
      coins: Math.max(previous?.coins ?? 0, entry.coins),
      score: Math.max(previous?.score ?? 0, entry.score),
    };
    this.persist();
  }

  reset(): void {
    this.data = defaultSave();
    this.persist();
  }
}

export const save = new SaveManager();
