import Phaser from 'phaser';
import { save } from '@/systems/SaveManager';
import { MUSIC, MUSIC_VOLUME, musicForLevel } from '@/core/musicMap';

export { MUSIC, MUSIC_ASSETS, MUSIC_VOLUME, musicForLevel, musicVolumeForLevel } from '@/core/musicMap';
export type { MusicKey } from '@/core/musicMap';

export type SfxKey =
  | 'jump'
  | 'click'
  | 'hit'
  | 'stomp'
  | 'boss-attack'
  | 'boss-hit'
  | 'pickup'
  | 'level-clear'
  | 'defeat'
  | 'land'
  | 'spring'
  | 'shield-block'
  | 'shield-break'
  | 'hurt'
  | 'enemy-shoot'
  | 'wind-gust'
  | 'drink-water'
  | 'drink-coffee'
  | 'powerup'
  | 'boss-phase'
  | 'boss-defeat'
  | 'menu-move'
  | 'pause'
  | 'unpause'
  | 'npc-talk'
  | 'meter-warn'
  | 'goal'
  | 'bump'
  | 'leak-drop'
  | 'race-whoosh'
  | 'null-dash'
  | 'dash'
  | 'wall-jump'
  | 'grapple-attach'
  | 'grapple-release'
  | 'attack'
  | 'attack-hit'
  | 'pogo'
  | 'enemy-defeat'
  | 'break';

type Tone = {
  freq: number;
  endFreq?: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
  attack?: number;
  release?: number;
  delay?: number;
  /** Play a filtered white-noise layer instead of an oscillator. */
  noise?: boolean;
  /** Filter type for noise layers (default `bandpass`). */
  filter?: BiquadFilterType;
  /** Filter resonance for noise layers. */
  q?: number;
};

const SFX: Record<SfxKey, Tone | Tone[]> = {
  jump: { freq: 420, endFreq: 760, duration: 0.12, type: 'square', gain: 0.06 },
  click: { freq: 880, endFreq: 660, duration: 0.045, type: 'square', gain: 0.03 },
  hit: [
    { freq: 180, endFreq: 70, duration: 0.16, type: 'sawtooth', gain: 0.07 },
    { freq: 90, endFreq: 40, duration: 0.12, type: 'square', gain: 0.03, delay: 0.01 },
  ],
  stomp: { freq: 220, endFreq: 90, duration: 0.1, type: 'square', gain: 0.06 },
  'boss-attack': [
    { freq: 140, endFreq: 520, duration: 0.18, type: 'sawtooth', gain: 0.05 },
    { freq: 520, endFreq: 120, duration: 0.12, type: 'triangle', gain: 0.03, delay: 0.08 },
  ],
  'boss-hit': [
    { freq: 120, endFreq: 55, duration: 0.2, type: 'square', gain: 0.07 },
    { freq: 260, endFreq: 120, duration: 0.08, type: 'sawtooth', gain: 0.04 },
  ],
  pickup: [
    { freq: 660, endFreq: 990, duration: 0.07, type: 'square', gain: 0.04 },
    { freq: 990, endFreq: 1320, duration: 0.09, type: 'square', gain: 0.035, delay: 0.05 },
  ],
  'level-clear': [
    { freq: 523, endFreq: 659, duration: 0.12, type: 'square', gain: 0.045 },
    { freq: 659, endFreq: 784, duration: 0.12, type: 'square', gain: 0.045, delay: 0.1 },
    { freq: 784, endFreq: 1046, duration: 0.22, type: 'square', gain: 0.05, delay: 0.2 },
  ],
  defeat: [
    { freq: 392, endFreq: 220, duration: 0.18, type: 'sawtooth', gain: 0.05 },
    { freq: 220, endFreq: 110, duration: 0.28, type: 'sawtooth', gain: 0.05, delay: 0.14 },
  ],
  // ---- Phase 6 additions: feel / feedback -----------------------------------
  land: [
    { freq: 150, endFreq: 62, duration: 0.1, type: 'triangle', gain: 0.055, attack: 0.004 },
    { freq: 90, endFreq: 48, duration: 0.07, type: 'sine', gain: 0.04, delay: 0.005 },
  ],
  spring: [
    { freq: 260, endFreq: 560, duration: 0.15, type: 'triangle', gain: 0.06 },
    { freq: 560, endFreq: 940, duration: 0.11, type: 'sine', gain: 0.035, delay: 0.05 },
    { freq: 140, endFreq: 90, duration: 0.08, type: 'sine', gain: 0.035 },
  ],
  'shield-block': [
    { freq: 1320, endFreq: 1760, duration: 0.14, type: 'triangle', gain: 0.04 },
    { freq: 1760, endFreq: 1320, duration: 0.16, type: 'sine', gain: 0.028, delay: 0.03 },
    { freq: 3200, endFreq: 2400, duration: 0.08, noise: true, filter: 'bandpass', q: 6, gain: 0.02 },
  ],
  'shield-break': [
    { freq: 880, endFreq: 140, duration: 0.24, type: 'sawtooth', gain: 0.055 },
    { freq: 1600, endFreq: 320, duration: 0.13, type: 'square', gain: 0.03, delay: 0.02 },
    { freq: 2400, endFreq: 500, duration: 0.22, noise: true, filter: 'bandpass', q: 2.5, gain: 0.035 },
    { freq: 100, endFreq: 48, duration: 0.2, type: 'sine', gain: 0.05 },
  ],
  hurt: [
    { freq: 330, endFreq: 110, duration: 0.22, type: 'sawtooth', gain: 0.06 },
    { freq: 170, endFreq: 72, duration: 0.2, type: 'square', gain: 0.035, delay: 0.03 },
  ],
  'enemy-shoot': [
    { freq: 960, endFreq: 460, duration: 0.09, type: 'square', gain: 0.035 },
    { freq: 1400, endFreq: 700, duration: 0.06, type: 'triangle', gain: 0.022, delay: 0.01 },
  ],
  'wind-gust': [
    { freq: 320, endFreq: 980, duration: 0.6, noise: true, filter: 'bandpass', q: 0.9, gain: 0.055, attack: 0.2, release: 0.2 },
    { freq: 140, endFreq: 210, duration: 0.5, type: 'sine', gain: 0.028, attack: 0.16 },
  ],
  'drink-water': [
    { freq: 420, endFreq: 560, duration: 0.07, type: 'sine', gain: 0.032 },
    { freq: 560, endFreq: 760, duration: 0.09, type: 'sine', gain: 0.032, delay: 0.06 },
    { freq: 300, endFreq: 230, duration: 0.1, type: 'sine', gain: 0.026, delay: 0.14 },
  ],
  'drink-coffee': [
    { freq: 330, endFreq: 440, duration: 0.12, type: 'triangle', gain: 0.036 },
    { freq: 440, endFreq: 660, duration: 0.12, type: 'triangle', gain: 0.036, delay: 0.09 },
    { freq: 880, endFreq: 1320, duration: 0.18, type: 'sine', gain: 0.026, delay: 0.18 },
  ],
  powerup: [
    { freq: 523, endFreq: 659, duration: 0.09, type: 'triangle', gain: 0.042 },
    { freq: 659, endFreq: 784, duration: 0.09, type: 'triangle', gain: 0.042, delay: 0.06 },
    { freq: 784, endFreq: 1046, duration: 0.11, type: 'triangle', gain: 0.044, delay: 0.12 },
    { freq: 1046, endFreq: 1318, duration: 0.18, type: 'sine', gain: 0.034, delay: 0.18 },
  ],
  'boss-phase': [
    { freq: 110, endFreq: 330, duration: 0.36, type: 'sawtooth', gain: 0.05 },
    { freq: 220, endFreq: 660, duration: 0.3, type: 'square', gain: 0.03, delay: 0.05 },
    { freq: 700, endFreq: 3200, duration: 0.4, noise: true, filter: 'highpass', q: 0.7, gain: 0.035, attack: 0.08 },
  ],
  'boss-defeat': [
    { freq: 560, endFreq: 60, duration: 0.5, type: 'sawtooth', gain: 0.06 },
    { freq: 880, endFreq: 110, duration: 0.36, type: 'square', gain: 0.032, delay: 0.05 },
    { freq: 2400, endFreq: 250, duration: 0.5, noise: true, filter: 'lowpass', q: 0.8, gain: 0.05, delay: 0.02 },
  ],
  'menu-move': { freq: 720, endFreq: 620, duration: 0.03, type: 'triangle', gain: 0.022 },
  pause: [
    { freq: 520, endFreq: 360, duration: 0.08, type: 'triangle', gain: 0.035 },
    { freq: 260, endFreq: 200, duration: 0.1, type: 'sine', gain: 0.03, delay: 0.02 },
  ],
  unpause: [
    { freq: 360, endFreq: 520, duration: 0.08, type: 'triangle', gain: 0.035 },
    { freq: 200, endFreq: 260, duration: 0.1, type: 'sine', gain: 0.03, delay: 0.02 },
  ],
  'npc-talk': [
    { freq: 660, endFreq: 760, duration: 0.05, type: 'square', gain: 0.028 },
    { freq: 880, endFreq: 880, duration: 0.045, type: 'triangle', gain: 0.024, delay: 0.065 },
  ],
  'meter-warn': [
    { freq: 1040, endFreq: 880, duration: 0.09, type: 'square', gain: 0.028 },
    { freq: 1040, endFreq: 880, duration: 0.09, type: 'square', gain: 0.024, delay: 0.13 },
  ],
  goal: [
    { freq: 320, endFreq: 960, duration: 0.28, noise: true, filter: 'bandpass', q: 1.1, gain: 0.05, attack: 0.05 },
    { freq: 196, endFreq: 392, duration: 0.22, type: 'triangle', gain: 0.04 },
  ],
  bump: { freq: 120, endFreq: 68, duration: 0.055, type: 'sine', gain: 0.038 },
  // Phase 2 enemy cues.
  'leak-drop': [
    { freq: 210, endFreq: 88, duration: 0.15, type: 'sine', gain: 0.045 },
    { freq: 720, endFreq: 260, duration: 0.09, noise: true, filter: 'bandpass', q: 3, gain: 0.022 },
  ],
  'race-whoosh': [
    { freq: 700, endFreq: 2400, duration: 0.2, noise: true, filter: 'bandpass', q: 2.2, gain: 0.026, attack: 0.05, release: 0.08 },
    { freq: 520, endFreq: 840, duration: 0.12, type: 'triangle', gain: 0.014 },
  ],
  'null-dash': [
    { freq: 760, endFreq: 190, duration: 0.12, type: 'square', gain: 0.032 },
    { freq: 1900, endFreq: 520, duration: 0.12, noise: true, filter: 'highpass', q: 1.2, gain: 0.022 },
  ],
  // Movement & action combat cues.
  dash: [
    { freq: 520, endFreq: 180, duration: 0.13, noise: true, filter: 'bandpass', q: 1.4, gain: 0.04 },
    { freq: 760, endFreq: 320, duration: 0.1, type: 'triangle', gain: 0.025 },
  ],
  'wall-jump': [
    { freq: 380, endFreq: 700, duration: 0.11, type: 'square', gain: 0.05 },
    { freq: 190, endFreq: 320, duration: 0.08, type: 'triangle', gain: 0.03, delay: 0.01 },
  ],
  'grapple-attach': [
    { freq: 640, endFreq: 1320, duration: 0.08, type: 'triangle', gain: 0.045 },
    { freq: 1600, endFreq: 900, duration: 0.06, type: 'square', gain: 0.022, delay: 0.02 },
  ],
  'grapple-release': [
    { freq: 920, endFreq: 360, duration: 0.1, type: 'triangle', gain: 0.038 },
  ],
  attack: [
    { freq: 300, endFreq: 760, duration: 0.07, noise: true, filter: 'bandpass', q: 2, gain: 0.04 },
    { freq: 520, endFreq: 240, duration: 0.06, type: 'triangle', gain: 0.028, delay: 0.015 },
  ],
  'attack-hit': [
    { freq: 210, endFreq: 78, duration: 0.13, type: 'sawtooth', gain: 0.062 },
    { freq: 1400, endFreq: 520, duration: 0.08, noise: true, filter: 'bandpass', q: 1.8, gain: 0.032 },
  ],
  pogo: [
    { freq: 360, endFreq: 820, duration: 0.12, type: 'triangle', gain: 0.055 },
    { freq: 180, endFreq: 480, duration: 0.1, type: 'square', gain: 0.03, delay: 0.01 },
  ],
  'enemy-defeat': [
    { freq: 520, endFreq: 120, duration: 0.22, type: 'square', gain: 0.05 },
    { freq: 1600, endFreq: 420, duration: 0.18, noise: true, filter: 'bandpass', q: 1.2, gain: 0.03, delay: 0.03 },
  ],
  break: [
    { freq: 240, endFreq: 70, duration: 0.18, noise: true, filter: 'lowpass', q: 0.9, gain: 0.055 },
    { freq: 120, endFreq: 52, duration: 0.15, type: 'sawtooth', gain: 0.045 },
  ],
};

/* ------------------------------------------------------------------ music */

const FADE_OUT_MS = 320;
const FADE_IN_MS = 480;
const MUTE_FADE_MS = 160;

let currentMusicKey: string | null = null;
let currentMusic: Phaser.Sound.BaseSound | null = null;
let desiredMusicKey: string | null = null;
let desiredMusicVolume: number = MUSIC_VOLUME.level;

interface FadeState {
  from: number;
  to: number;
  startedAt: number;
  duration: number;
  onDone?: () => void;
}

const fades = new Map<Phaser.Sound.BaseSound, FadeState>();
/** Tracks being faded out after a switch; stopped and destroyed when the fade ends. */
const retiring = new Set<Phaser.Sound.BaseSound>();
let fadeTimer: number | null = null;

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function getSoundVolume(sound: Phaser.Sound.BaseSound): number {
  const volume = (sound as unknown as { volume?: number }).volume;
  return typeof volume === 'number' ? volume : 0;
}

function setSoundVolume(sound: Phaser.Sound.BaseSound, volume: number): void {
  const next = Math.max(0, Math.min(1, volume));
  const s = sound as unknown as { setVolume?: (value: number) => void; volume?: number };
  if (typeof s.setVolume === 'function') s.setVolume(next);
  else s.volume = next;
}

function stepFades(): void {
  const now = nowMs();
  for (const [sound, fade] of [...fades]) {
    const t = fade.duration <= 0 ? 1 : Math.min(1, Math.max(0, (now - fade.startedAt) / fade.duration));
    setSoundVolume(sound, fade.from + (fade.to - fade.from) * t);
    if (t >= 1) {
      fades.delete(sound);
      fade.onDone?.();
    }
  }
  if (fades.size === 0 && fadeTimer !== null) {
    window.clearInterval(fadeTimer);
    fadeTimer = null;
  }
}

/**
 * Linear volume fade driven by a module-level timer, so it keeps running when
 * the scene that started the music shuts down or is paused.
 */
function fadeSound(
  sound: Phaser.Sound.BaseSound,
  to: number,
  duration: number,
  onDone?: () => void,
): void {
  stepFades();
  const from = getSoundVolume(sound);
  if (Math.abs(from - to) < 0.002) {
    fades.delete(sound);
    setSoundVolume(sound, to);
    onDone?.();
    if (fades.size === 0 && fadeTimer !== null) {
      window.clearInterval(fadeTimer);
      fadeTimer = null;
    }
    return;
  }
  fades.set(sound, { from, to, startedAt: nowMs(), duration, onDone });
  if (fadeTimer === null) fadeTimer = window.setInterval(stepFades, 40);
}

function destroySound(sound: Phaser.Sound.BaseSound): void {
  fades.delete(sound);
  retiring.delete(sound);
  try {
    sound.stop();
  } catch {
    /* ignore */
  }
  try {
    sound.destroy();
  } catch {
    /* ignore */
  }
}

/** Fade the current track out, then stop and destroy it. */
function retireCurrentMusic(): void {
  const old = currentMusic;
  currentMusic = null;
  currentMusicKey = null;
  if (!old) return;
  // A rapid second switch: finish any still-fading track immediately.
  for (const stale of [...retiring]) destroySound(stale);
  retiring.add(old);
  fadeSound(old, 0, FADE_OUT_MS, () => destroySound(old));
}

/* ------------------------------------------------------------------- sfx */

const noiseBuffers = new WeakMap<AudioContext, AudioBuffer>();

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.5), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    noiseBuffers.set(ctx, buffer);
  }
  return buffer;
}

function getContext(scene: Phaser.Scene): AudioContext | null {
  const sound = scene.sound as unknown as { context?: AudioContext };
  const ctx = sound?.context;
  return ctx && typeof ctx.createOscillator === 'function' ? ctx : null;
}

export function unlockAudio(scene: Phaser.Scene): void {
  const sound = scene.sound as unknown as { unlock?: () => void; locked?: boolean; context?: AudioContext };
  if (sound?.locked) sound.unlock?.();
  const ctx = getContext(scene);
  if (ctx?.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
  }
  // If music was requested while locked/disabled, retry.
  if (desiredMusicKey && save.settings.music) {
    playMusic(scene, desiredMusicKey, desiredMusicVolume);
  }
}

function playTone(ctx: AudioContext, tone: Tone): void {
  const startAt = ctx.currentTime + (tone.delay ?? 0);
  const gain = ctx.createGain();
  const volume = Math.max(0.0002, tone.gain ?? 0.05);
  const attack = tone.attack ?? 0.005;
  const release = tone.release ?? 0.04;
  const duration = Math.max(0.02, tone.duration);

  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(volume, startAt + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  gain.connect(ctx.destination);

  if (tone.noise) {
    const source = ctx.createBufferSource();
    source.buffer = getNoiseBuffer(ctx);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = tone.filter ?? 'bandpass';
    filter.Q.setValueAtTime(tone.q ?? 0.8, startAt);
    filter.frequency.setValueAtTime(Math.max(40, tone.freq), startAt);
    if (tone.endFreq) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, tone.endFreq), startAt + duration);
    }
    source.connect(filter);
    filter.connect(gain);
    source.start(startAt, Math.random() * 0.5);
    source.stop(startAt + duration + release);
    return;
  }

  const osc = ctx.createOscillator();
  osc.type = tone.type ?? 'square';
  osc.frequency.setValueAtTime(Math.max(40, tone.freq), startAt);
  if (tone.endFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, tone.endFreq), startAt + duration);
  }
  osc.connect(gain);
  osc.start(startAt);
  osc.stop(startAt + duration + release);
}

export function playSfx(scene: Phaser.Scene, key: SfxKey): void {
  if (!save.settings.sfx) return;
  const ctx = getContext(scene);
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
  }
  const def = SFX[key];
  const tones = Array.isArray(def) ? def : [def];
  for (const tone of tones) playTone(ctx, tone);
}

/* ----------------------------------------------------------------- music */

export function stopMusic(): void {
  if (currentMusic) destroySound(currentMusic);
  currentMusic = null;
  for (const sound of [...retiring]) destroySound(sound);
  retiring.clear();
  if (fades.size === 0 && fadeTimer !== null) {
    window.clearInterval(fadeTimer);
    fadeTimer = null;
  }
  currentMusicKey = null;
}

/**
 * Play (or cross-fade to) a music track. Requests for the track that is already
 * current are a no-op so scene changes never restart it. Respects the music
 * setting; a disabled track is paused and resumed by `applyMusicSetting`.
 */
export function playMusic(scene: Phaser.Scene, key: string, volume: number = MUSIC_VOLUME.level): void {
  desiredMusicKey = key;
  desiredMusicVolume = volume;

  if (!save.settings.music) {
    applyMusicSetting(scene);
    return;
  }

  if (currentMusicKey === key && currentMusic) {
    if (!currentMusic.isPlaying) {
      const m = currentMusic as unknown as { isPaused?: boolean; resume?: () => void };
      try {
        if (m.isPaused) {
          m.resume?.();
        } else {
          setSoundVolume(currentMusic, 0);
          currentMusic.play({ loop: true, volume: 0 });
        }
      } catch {
        // Autoplay lock; unlockAudio will retry.
      }
    }
    fadeSound(currentMusic, volume, FADE_IN_MS);
    return;
  }

  if (currentMusic) retireCurrentMusic();

  if (!scene.cache.audio.exists(key)) return;

  try {
    const music = scene.sound.add(key, { loop: true, volume: 0 });
    currentMusic = music;
    currentMusicKey = key;
    (music as unknown as { setMute?: (v: boolean) => void }).setMute?.(false);
    setSoundVolume(music, 0);
    music.play({ loop: true, volume: 0 });
    fadeSound(music, volume, FADE_IN_MS);
  } catch {
    // Autoplay lock; retry on next gesture.
  }
}

/** The last requested track; lets an overlay restore the music underneath it. */
export function currentMusicRequest(): { key: string; volume: number } | null {
  return desiredMusicKey ? { key: desiredMusicKey, volume: desiredMusicVolume } : null;
}

export function applyMusicSetting(scene: Phaser.Scene): void {
  if (!desiredMusicKey) return;
  if (!save.settings.music) {
    if (currentMusic?.isPlaying) {
      const music = currentMusic;
      fadeSound(music, 0, MUTE_FADE_MS, () => {
        if (currentMusic === music && !save.settings.music && music.isPlaying) {
          try {
            music.pause();
          } catch {
            /* ignore */
          }
        }
      });
    }
    return;
  }
  playMusic(scene, desiredMusicKey, desiredMusicVolume);
}
