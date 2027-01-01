#!/usr/bin/env node
/**
 * Offline music renderer for Decoding Seasons.
 *
 * Pipeline (Option A — Strudel only, no Tone.js):
 *   1. Each track is an original composition in `audio-production/strudel/*.strudel.js`
 *      with a small metadata header (`// @bpm`, `// @bars`, `// @output`, ...).
 *   2. The source is evaluated with Strudel's transpiler and rendered offline with
 *      Strudel's own WebAudio engine (`renderPatternAudio`, OfflineAudioContext) inside
 *      headless Chromium driven by Playwright.
 *   3. The WAV is analysed in Node (sample rate/channels, clipping, unintended silence,
 *      loop seam, ITU-R BS.1770-style integrated loudness), normalized toward ~-14 LUFS
 *      with a hard peak ceiling, and encoded to MP3 with `@breezystack/lamejs`.
 *   4. Each MP3 is decoded back with Chromium's `decodeAudioData` as a final sanity check,
 *      then copied into `public/audio/`.
 *
 * Usage:
 *   npm run audio                  # render every track
 *   npm run audio -- --only menu   # render selected tracks (comma separated ids)
 *   npm run audio -- --verify      # only decode-verify the existing public/audio files
 *
 * The script is self-contained and offline: it uses only Strudel's built-in synth/noise
 * engines (no samples, soundfonts, network, or AI audio services).
 */
import { chromium } from '@playwright/test';
import { Mp3Encoder } from '@breezystack/lamejs';
import http from 'node:http';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_DIR = join(ROOT, 'audio-production', 'strudel');
const CORES = ['sine', 'triangle', 'square', 'sawtooth', 'pulse', 'supersaw', 'sbd', 'goabd', 'bytebeat', 'white', 'pink', 'brown', 'crackle', 'z_sine', 'z_sawtooth', 'z_square', 'z_tan', 'z_noise', 'z_triangle', 'zzfx'];
const TARGET_LUFS = -14;
const PEAK_CEILING = 0.97; // about -0.26 dBFS
const LIMITER_CEILING = 0.85; // headroom for MP3 inter-sample ringing after decode
const LIMITER_LOOKAHEAD_MS = 10;
const LIMITER_RELEASE_MS = 90;
const MAX_LIMITER_REDUCTION_DB = 6; // warn when the master limiter works harder than this
const SAMPLE_RATE = 44100;
const MP3_KBPS = 128;
const DEFAULT_TAIL_BARS = 2;
const MAX_SILENT_FRACTION = 0.03;
const MAX_SILENT_RUN_SEC = 1.5;

// Preferred render order (metadata lives in each source file header).
const TRACK_ORDER = [
  'menu',
  'spring',
  'summer',
  'rainy',
  'autumn',
  'winter',
  'boss',
  'boss-cutscene',
  'boss-final-cutscene',
  'boss-defeat-cutscene',
  'after-boss',
  'result-clear',
  'result-gameover',
  'cutscene',
];

/* ------------------------------------------------------------------ args */

function parseArgs(argv) {
  const args = { verify: false, only: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--verify') args.verify = true;
    else if (arg === '--only') args.only = (argv[++i] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    else if (arg.startsWith('--only=')) args.only = arg.slice('--only='.length).split(',').map((s) => s.trim()).filter(Boolean);
  }
  return args;
}

/* --------------------------------------------------------------- metadata */

function parseMeta(source, file) {
  const meta = { id: file.replace(/\.strudel\.js$/, '') };
  for (const line of source.split(/\r?\n/)) {
    const match = /^\s*\/\/\s*@(\w+)\s+(.+?)\s*$/.exec(line);
    if (match) meta[match[1]] = match[2];
  }
  const bpm = Number(meta.bpm);
  const bars = Number(meta.bars);
  const tail = meta.tail !== undefined ? Number(meta.tail) : DEFAULT_TAIL_BARS;
  const targetLufs = meta.lufs !== undefined ? Number(meta.lufs) : TARGET_LUFS;
  if (!Number.isFinite(bpm) || bpm <= 0) throw new Error(`${file}: missing/invalid "// @bpm"`);
  if (!Number.isFinite(bars) || bars <= 0) throw new Error(`${file}: missing/invalid "// @bars"`);
  if (!Number.isFinite(tail) || tail < 0) throw new Error(`${file}: invalid "// @tail"`);
  if (!meta.output) throw new Error(`${file}: missing "// @output <file.mp3>"`);
  return {
    ...meta,
    bpm,
    bars,
    tail,
    targetLufs,
    cps: bpm / 240, // one cycle = one 4/4 bar
    seconds: (bars * 240) / bpm,
    // Extra silent cycles rendered after the loop body; their ring-out is folded into the loop start.
    tailSeconds: (tail * 240) / bpm,
    sourcePath: join(SOURCE_DIR, file),
    outputPath: join(ROOT, 'public', 'audio', meta.output),
  };
}

function loadTracks() {
  if (!existsSync(SOURCE_DIR)) throw new Error(`Missing source directory: ${SOURCE_DIR}`);
  const files = readdirSync(SOURCE_DIR).filter((f) => f.endsWith('.strudel.js'));
  const tracks = new Map();
  for (const file of files) {
    const source = readFileSync(join(SOURCE_DIR, file), 'utf8');
    const meta = parseMeta(source, file);
    if (!meta.output) continue;
    meta.code = source;
    tracks.set(meta.id, meta);
  }
  const ordered = [];
  for (const id of TRACK_ORDER) if (tracks.has(id)) ordered.push(tracks.get(id));
  for (const [id, track] of tracks) if (!TRACK_ORDER.includes(id)) ordered.push(track);
  return ordered;
}

/* ------------------------------------------------------------- browser site */

const ENTRY_JS = String.raw`
import * as strudel from './index.mjs';

Object.assign(globalThis, strudel);
if (strudel.miniAllStrings) strudel.miniAllStrings();
await strudel.registerSynthSounds();

// Tempo is metadata-driven in the offline renderer; pattern files call setcpm for strudel.cc.
globalThis.setcpm = () => {};
globalThis.setcps = () => {};
globalThis.setCpm = () => {};
globalThis.setCps = () => {};

function evalPattern(code) {
  const { output } = strudel.transpiler(code, { emitMiniLocations: false });
  const fn = new Function('"use strict";' + output);
  return fn();
}

window.__ready = false;

window.analyzeTrack = async ({ code, bars }) => {
  const pattern = await evalPattern(code);
  if (!pattern || typeof pattern.queryArc !== 'function') {
    throw new Error('Source did not evaluate to a Strudel Pattern');
  }
  const haps = pattern.queryArc(0, bars).filter((hap) => hap.hasOnset());
  const sounds = new Set();
  const cycles = new Set();
  let minNote = Infinity;
  let maxNote = -Infinity;
  let noteCount = 0;
  let minGain = Infinity;
  let maxGain = -Infinity;
  for (const hap of haps) {
    const value = hap.value ?? {};
    if (typeof value.s === 'string') sounds.add(value.s);
    if (value.note !== undefined && Number.isFinite(Number(value.note))) {
      const note = Number(value.note);
      minNote = Math.min(minNote, note);
      maxNote = Math.max(maxNote, note);
      noteCount += 1;
    }
    if (value.gain !== undefined && Number.isFinite(Number(value.gain))) {
      minGain = Math.min(minGain, Number(value.gain));
      maxGain = Math.max(maxGain, Number(value.gain));
    }
    cycles.add(Math.floor(hap.whole.begin.valueOf()));
  }
  const silentCycles = [];
  for (let bar = 0; bar < bars; bar += 1) if (!cycles.has(bar)) silentCycles.push(bar);
  return {
    events: haps.length,
    sounds: [...sounds].sort(),
    noteCount,
    minNote: Number.isFinite(minNote) ? minNote : null,
    maxNote: Number.isFinite(maxNote) ? maxNote : null,
    minGain: Number.isFinite(minGain) ? minGain : null,
    maxGain: Number.isFinite(maxGain) ? maxGain : null,
    silentCycles,
  };
};

window.renderTrack = async ({ code, cps, bars, tail, sampleRate, name, maxPolyphony }) => {
  const pattern = await evalPattern(code);
  if (!pattern || typeof pattern.queryArc !== 'function') {
    throw new Error('Source did not evaluate to a Strudel Pattern');
  }
  // Play the loop body for "bars" cycles, then "tail" cycles of silence so reverb/delay
  // tails ring out without new onsets. The renderer folds that tail into the loop start.
  const rendered = tail > 0 ? strudel.arrange([bars, pattern], [tail, strudel.silence]) : pattern;
  // renderPatternAudio triggers an <a download> click. Capture the WAV blob instead.
  let captured = null;
  const origCreate = URL.createObjectURL.bind(URL);
  const origClick = HTMLAnchorElement.prototype.click;
  URL.createObjectURL = (blob) => {
    captured = blob;
    return origCreate(blob);
  };
  HTMLAnchorElement.prototype.click = function () {};
  try {
    await strudel.renderPatternAudio(rendered, cps, 0, bars + tail, sampleRate, maxPolyphony, false, name);
  } finally {
    HTMLAnchorElement.prototype.click = origClick;
    URL.createObjectURL = origCreate;
  }
  if (!captured) throw new Error('renderPatternAudio did not produce a WAV blob');
  const bytes = new Uint8Array(await captured.arrayBuffer());
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
};

window.decodeMp3 = async (base64) => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const ctx = new OfflineAudioContext(2, 1, 44100);
  const buffer = await ctx.decodeAudioData(bytes.buffer);
  let peak = 0;
  for (let c = 0; c < buffer.numberOfChannels; c += 1) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i += 1) {
      const abs = Math.abs(data[i]);
      if (abs > peak) peak = abs;
    }
  }
  return {
    duration: buffer.duration,
    channels: buffer.numberOfChannels,
    sampleRate: buffer.sampleRate,
    peak,
  };
};

window.__ready = true;
`;

const INDEX_HTML = `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Decoding Seasons — audio renderer</title></head>
  <body><script type="module" src="./entry.js"></script></body>
</html>`;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
};

async function openRenderPage(tempDir) {
  const siteDir = join(tempDir, 'site');
  mkdirSync(siteDir, { recursive: true });
  const webDist = join(ROOT, 'node_modules', '@strudel', 'web', 'dist');
  if (!existsSync(webDist)) throw new Error('Missing @strudel/web. Run `npm install` first.');
  cpSync(webDist, siteDir, { recursive: true });
  writeFileSync(join(siteDir, 'entry.js'), ENTRY_JS);
  writeFileSync(join(siteDir, 'index.html'), INDEX_HTML);

  const server = http.createServer((req, res) => {
    try {
      const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const file = join(siteDir, rel);
      if (!file.startsWith(siteDir) || !existsSync(file) || statSync(file).isDirectory()) {
        res.writeHead(404);
        res.end('not found');
        return;
      }
      res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
      res.end(readFileSync(file));
    } catch (error) {
      res.writeHead(500);
      res.end(String(error));
    }
  });
  await new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  const { port } = server.address();
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') pageErrors.push(message.text());
  });
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 });

  return {
    page,
    pageErrors,
    async close() {
      await browser.close();
      await new Promise((resolveClose) => server.close(resolveClose));
    },
  };
}

/* ---------------------------------------------------------------- WAV I/O */

function parseWav(buffer) {
  if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Not a RIFF/WAVE file');
  }
  let offset = 12;
  let fmt = null;
  let data = null;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString('ascii', offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (id === 'fmt ') {
      fmt = {
        audioFormat: buffer.readUInt16LE(start),
        channels: buffer.readUInt16LE(start + 2),
        sampleRate: buffer.readUInt32LE(start + 4),
        bitsPerSample: buffer.readUInt16LE(start + 14),
      };
    } else if (id === 'data') {
      data = buffer.subarray(start, Math.min(buffer.length, start + size));
    }
    offset = start + size + (size % 2);
  }
  if (!fmt || !data) throw new Error('WAV missing fmt/data chunk');
  if (fmt.audioFormat !== 1 || fmt.bitsPerSample !== 16) {
    throw new Error(`Unsupported WAV format: ${fmt.audioFormat}/${fmt.bitsPerSample}-bit`);
  }
  const frames = Math.floor(data.length / (fmt.channels * 2));
  const channels = Array.from({ length: fmt.channels }, () => new Float32Array(frames));
  for (let i = 0; i < frames; i += 1) {
    for (let c = 0; c < fmt.channels; c += 1) {
      channels[c][i] = data.readInt16LE((i * fmt.channels + c) * 2) / 32768;
    }
  }
  return { sampleRate: fmt.sampleRate, channels };
}

function writeWavFloat(channels, sampleRate) {
  // 32-bit float WAV is not needed; this writes 16-bit PCM for debugging only.
  const frames = channels[0].length;
  const numChannels = channels.length;
  const dataSize = frames * numChannels * 2;
  const out = Buffer.alloc(44 + dataSize);
  out.write('RIFF', 0, 'ascii');
  out.writeUInt32LE(36 + dataSize, 4);
  out.write('WAVE', 8, 'ascii');
  out.write('fmt ', 12, 'ascii');
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(numChannels, 22);
  out.writeUInt32LE(sampleRate, 24);
  out.writeUInt32LE(sampleRate * numChannels * 2, 28);
  out.writeUInt16LE(numChannels * 2, 32);
  out.writeUInt16LE(16, 34);
  out.write('data', 36, 'ascii');
  out.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < frames; i += 1) {
    for (let c = 0; c < numChannels; c += 1) {
      const clamped = Math.max(-1, Math.min(1, channels[c][i]));
      out.writeInt16LE(Math.round(clamped * 32767), 44 + (i * numChannels + c) * 2);
    }
  }
  return out;
}

/* ------------------------------------------------------- audio measurement */

function toDecibels(linear) {
  return linear > 0 ? 20 * Math.log10(linear) : -Infinity;
}

function measurePeak(channels) {
  let peak = 0;
  let clipped = 0;
  for (const data of channels) {
    for (let i = 0; i < data.length; i += 1) {
      const abs = Math.abs(data[i]);
      if (abs > peak) peak = abs;
      if (abs >= 0.999) clipped += 1;
    }
  }
  return { peak, clipped };
}

/** ITU-R BS.1770-style integrated loudness (K-weighting + 400 ms gating blocks). */
function measureLufs(channels, sampleRate) {
  const n = channels[0].length;

  // Stage 1: high-shelf pre-filter (approx. +4 dB above ~1.7 kHz), Stage 2: high-pass (~38 Hz).
  const shelf = biquadHighShelf(sampleRate, 1681.974450955533, 0.7071752369554196, 3.999843853973347);
  const highpass = biquadHighPass(sampleRate, 38.13547087602444, 0.5003270373238773);
  const filtered = channels.map((data) => filterBiquad(filterBiquad(data, shelf), highpass));

  const blockSize = Math.round(sampleRate * 0.4);
  const hop = Math.round(sampleRate * 0.1);
  const blocks = [];
  for (let start = 0; start + blockSize <= n; start += hop) {
    let sum = 0;
    for (const data of filtered) {
      for (let i = start; i < start + blockSize; i += 1) sum += data[i] * data[i];
    }
    const meanSquare = sum / blockSize; // L + R channel weights are 1.0 each
    blocks.push(meanSquare);
  }
  const loudnessOf = (meanSquare) => -0.691 + 10 * Math.log10(Math.max(meanSquare, 1e-12));
  const absGated = blocks.filter((ms) => loudnessOf(ms) > -70);
  if (absGated.length === 0) return { lufs: -Infinity, blocks: 0 };
  const average = (list) => list.reduce((sum, ms) => sum + ms, 0) / list.length;
  const absMean = average(absGated);
  const relThreshold = loudnessOf(absMean) - 10;
  const relGated = absGated.filter((ms) => loudnessOf(ms) > relThreshold);
  const finalMean = average(relGated.length ? relGated : absGated);
  return { lufs: loudnessOf(finalMean), blocks: blocks.length };
}

function biquadHighShelf(sampleRate, frequency, q, gainDb) {
  const A = Math.pow(10, gainDb / 40);
  const w0 = (2 * Math.PI * frequency) / sampleRate;
  const alpha = Math.sin(w0) / (2 * q);
  const cos = Math.cos(w0);
  const beta = 2 * Math.sqrt(A) * alpha;
  const b0 = A * (A + 1 + (A - 1) * cos + beta);
  const b1 = -2 * A * (A - 1 + (A + 1) * cos);
  const b2 = A * (A + 1 + (A - 1) * cos - beta);
  const a0 = A + 1 - (A - 1) * cos + beta;
  const a1 = 2 * (A - 1 - (A + 1) * cos);
  const a2 = A + 1 - (A - 1) * cos - beta;
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

function biquadHighPass(sampleRate, frequency, q) {
  const w0 = (2 * Math.PI * frequency) / sampleRate;
  const alpha = Math.sin(w0) / (2 * q);
  const cos = Math.cos(w0);
  const b0 = (1 + cos) / 2;
  const b1 = -(1 + cos);
  const b2 = (1 + cos) / 2;
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

function filterBiquad(data, [b0, b1, b2, a1, a2]) {
  const out = new Float32Array(data.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < data.length; i += 1) {
    const x0 = data[i];
    const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    out[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return out;
}

function measureSilence(channels, sampleRate) {
  const n = channels[0].length;
  const windowSize = Math.round(sampleRate * 0.25);
  let total = 0;
  let silent = 0;
  let longestSilentRun = 0;
  let currentRun = 0;
  for (let start = 0; start + windowSize <= n; start += windowSize) {
    let sum = 0;
    for (const data of channels) {
      for (let i = start; i < start + windowSize; i += 1) sum += data[i] * data[i];
    }
    const rms = Math.sqrt(sum / (windowSize * channels.length));
    total += 1;
    if (rms < 0.001) {
      // -60 dBFS RMS
      silent += 1;
      currentRun += 1;
      longestSilentRun = Math.max(longestSilentRun, currentRun);
    } else {
      currentRun = 0;
    }
  }
  return { silentFraction: total ? silent / total : 0, longestSilentSec: (longestSilentRun * windowSize) / sampleRate };
}

function measureSeam(channels, sampleRate) {
  const n = channels[0].length;
  const edge = Math.round(sampleRate * 0.05);
  let startEnergy = 0;
  let endEnergy = 0;
  let jump = 0;
  for (const data of channels) {
    for (let i = 0; i < edge; i += 1) {
      startEnergy += data[i] * data[i];
      endEnergy += data[n - 1 - i] * data[n - 1 - i];
    }
    jump = Math.max(jump, Math.abs(data[0] - data[n - 1]));
  }
  return {
    startRmsDb: toDecibels(Math.sqrt(startEnergy / (edge * channels.length))),
    endRmsDb: toDecibels(Math.sqrt(endEnergy / (edge * channels.length))),
    boundaryJump: jump,
  };
}

function biquadLowPass(sampleRate, frequency, q) {
  const w0 = (2 * Math.PI * frequency) / sampleRate;
  const alpha = Math.sin(w0) / (2 * q);
  const cos = Math.cos(w0);
  const b0 = (1 - cos) / 2;
  const b1 = 1 - cos;
  const b2 = (1 - cos) / 2;
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

function bandPercentages(channels, sampleRate) {
  const low = channels.map((data) => filterBiquad(data, biquadLowPass(sampleRate, 200, 0.7071)));
  const high = channels.map((data) => filterBiquad(data, biquadHighPass(sampleRate, 2000, 0.7071)));
  const energy = (list) => {
    let sum = 0;
    for (const data of list) for (let i = 0; i < data.length; i += 1) sum += data[i] * data[i];
    return sum / Math.max(1, list.length * list[0].length);
  };
  const total = energy(channels);
  const lowEnergy = energy(low);
  const highEnergy = energy(high);
  const midEnergy = Math.max(0, total - lowEnergy - highEnergy);
  const sum = lowEnergy + midEnergy + highEnergy || 1;
  return {
    lowPct: (lowEnergy / sum) * 100,
    midPct: (midEnergy / sum) * 100,
    highPct: (highEnergy / sum) * 100,
    bassPct: (lowEnergy / Math.max(total, 1e-12)) * 100,
  };
}

function measureBarRms(channels, sampleRate, bars, secondsPerBar) {
  const result = [];
  for (let bar = 0; bar < bars; bar += 1) {
    const start = Math.round(bar * secondsPerBar * sampleRate);
    const end = Math.min(channels[0].length, Math.round((bar + 1) * secondsPerBar * sampleRate));
    let sum = 0;
    let count = 0;
    for (const data of channels) {
      for (let i = start; i < end; i += 1) {
        sum += data[i] * data[i];
        count += 1;
      }
    }
    result.push(toDecibels(Math.sqrt(sum / Math.max(count, 1))));
  }
  return result;
}

function applyGain(channels, gain) {
  for (const data of channels) {
    for (let i = 0; i < data.length; i += 1) data[i] *= gain;
  }
}

/**
 * Transparent offline lookahead peak limiter.
 * - Computes the gain needed to keep the maximum of every `look`-sample window under `ceiling`.
 * - Holds gain reduction with a slow release.
 * - Averages the gain curve over the preceding lookahead window so the attack ramps smoothly
 *   down before the peak instead of stepping.
 * Returns the maximum gain reduction in dB (approx.) and the number of samples clamped at the end.
 */
function limitPeaks(channels, ceiling, sampleRate, lookaheadMs, releaseMs) {
  const n = channels[0].length;
  const look = Math.max(1, Math.round((sampleRate * lookaheadMs) / 1000));
  const releaseCoef = Math.exp(-1 / Math.max(1, (sampleRate * releaseMs) / 1000));

  // Peak across channels at each sample.
  const peaks = new Float32Array(n);
  for (let c = 0; c < channels.length; c += 1) {
    const data = channels[c];
    for (let i = 0; i < n; i += 1) {
      const abs = Math.abs(data[i]);
      if (abs > peaks[i]) peaks[i] = abs;
    }
  }

  // Required gain for the future window [i, i + look] (sliding-window maximum via monotonic deque).
  const required = new Float32Array(n);
  const deque = new Int32Array(n);
  let head = 0;
  let tail = 0;
  for (let i = n - 1; i >= 0; i -= 1) {
    while (head < tail && peaks[deque[tail - 1]] <= peaks[i]) tail -= 1;
    deque[tail] = i;
    tail += 1;
    while (deque[head] > i + look) head += 1;
    const windowMax = peaks[deque[head]];
    required[i] = windowMax > ceiling ? ceiling / windowMax : 1;
  }

  // Apply instant attack / slow release to the gain curve.
  const held = new Float32Array(n);
  let current = 1;
  let maxReduction = 1;
  for (let i = 0; i < n; i += 1) {
    const target = required[i];
    if (target < current) current = target;
    else current = target + (current - target) * releaseCoef;
    held[i] = current;
    if (current < maxReduction) maxReduction = current;
  }

  // Smooth attacks with a causal boxcar average over the lookahead window.
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i += 1) prefix[i + 1] = prefix[i] + held[i];
  let clamped = 0;
  for (let c = 0; c < channels.length; c += 1) {
    const data = channels[c];
    for (let i = 0; i < n; i += 1) {
      const from = Math.max(0, i - look);
      const gain = (prefix[i + 1] - prefix[from]) / (i - from + 1);
      let y = data[i] * gain;
      if (y > ceiling) {
        y = ceiling;
        clamped += 1;
      } else if (y < -ceiling) {
        y = -ceiling;
        clamped += 1;
      }
      data[i] = y;
    }
  }
  return { maxReductionDb: toDecibels(maxReduction), clamped };
}

/**
 * Master a raw loop: iteratively apply gain and the lookahead limiter until the integrated
 * loudness reaches the target (within ~0.1 LU) while sample peaks stay under LIMITER_CEILING.
 */
function masterToTarget(original, targetLufs) {
  let gain = 1;
  let channels = null;
  let limiter = { maxReductionDb: 0, clamped: 0 };
  let lufs = -Infinity;
  for (let pass = 0; pass < 12; pass += 1) {
    channels = original.map((data) => Float32Array.from(data));
    applyGain(channels, gain);
    limiter = limitPeaks(channels, LIMITER_CEILING, SAMPLE_RATE, LIMITER_LOOKAHEAD_MS, LIMITER_RELEASE_MS);
    lufs = measureLufs(channels, SAMPLE_RATE).lufs;
    const diff = targetLufs - lufs;
    if (Math.abs(diff) < 0.1) break;
    if (gain > 16) break; // safety cap (+24 dB)
    gain *= Math.pow(10, diff / 20);
  }
  return { channels, gain, lufs, limiter };
}

/**
 * Fold the rendered ring-out tail back onto the start of the loop, so release/reverb/delay
 * tails that cross the loop boundary continue naturally when the track repeats.
 */
function foldLoopTail(rendered, loopFrames) {
  return rendered.map((data) => {
    const loop = new Float32Array(loopFrames);
    loop.set(data.subarray(0, Math.min(loopFrames, data.length)));
    for (let i = loopFrames; i < data.length; i += 1) {
      const target = i - loopFrames;
      if (target < loopFrames) loop[target] += data[i];
    }
    return loop;
  });
}

/* ------------------------------------------------------------ MP3 encoding */

function encodeMp3(channels, sampleRate) {
  if (channels.length !== 2) throw new Error(`Expected stereo audio, got ${channels.length} channels`);
  const left = new Int16Array(channels[0].length);
  const right = new Int16Array(channels[1].length);
  for (let i = 0; i < left.length; i += 1) {
    left[i] = Math.max(-32768, Math.min(32767, Math.round(channels[0][i] * 32767)));
    right[i] = Math.max(-32768, Math.min(32767, Math.round(channels[1][i] * 32767)));
  }
  const encoder = new Mp3Encoder(2, sampleRate, MP3_KBPS);
  const chunks = [];
  const blockSize = 1152;
  for (let i = 0; i < left.length; i += blockSize) {
    const l = left.subarray(i, Math.min(left.length, i + blockSize));
    const r = right.subarray(i, Math.min(right.length, i + blockSize));
    const encoded = encoder.encodeBuffer(l, r);
    if (encoded.length > 0) chunks.push(Buffer.from(encoded));
  }
  const flushed = encoder.flush();
  if (flushed.length > 0) chunks.push(Buffer.from(flushed));
  return Buffer.concat(chunks);
}

/* ------------------------------------------------------------------ render */

async function renderTrack(track, page, tempDir) {
  const startedAt = Date.now();
  console.log(`\n[${track.id}] rendering ${track.bars} bars @ ${track.bpm} BPM (${track.seconds.toFixed(2)} s)…`);

  const analysis = await page.evaluate(
    (params) => window.analyzeTrack(params),
    { code: track.code, bars: track.bars },
  );
  const unknownSounds = analysis.sounds.filter((sound) => !CORES.includes(sound) && !['sin', 'tri', 'sqr', 'saw'].includes(sound));
  if (unknownSounds.length > 0) {
    throw new Error(`[${track.id}] uses sounds that are not built-in synths/noise: ${unknownSounds.join(', ')}`);
  }
  if (analysis.events === 0) throw new Error(`[${track.id}] produced no events`);
  console.log(
    `[${track.id}] events ${analysis.events}; sounds: ${analysis.sounds.join(', ')}` +
      (analysis.noteCount ? `; notes ${analysis.minNote}–${analysis.maxNote}` : ''),
  );
  if (analysis.silentCycles.length > 0) {
    console.log(`[${track.id}] WARNING: bars with no onsets: ${analysis.silentCycles.join(', ')}`);
  }

  const renderStart = Date.now();
  const base64 = await page.evaluate(
    (params) => window.renderTrack(params),
    { code: track.code, cps: track.cps, bars: track.bars, tail: track.tail, sampleRate: SAMPLE_RATE, name: track.id, maxPolyphony: 128 },
  );
  const wavBuffer = Buffer.from(base64, 'base64');
  writeFileSync(join(tempDir, `${track.id}.wav`), wavBuffer);
  const parsed = parseWav(wavBuffer);
  if (parsed.sampleRate !== SAMPLE_RATE || parsed.channels.length !== 2) {
    throw new Error(`[${track.id}] unexpected WAV format: ${parsed.sampleRate} Hz, ${parsed.channels.length} ch`);
  }
  const expectedFrames = Math.round(track.seconds * SAMPLE_RATE);
  const tailFrames = Math.round(track.tailSeconds * SAMPLE_RATE);
  if (Math.abs(parsed.channels[0].length - (expectedFrames + tailFrames)) > SAMPLE_RATE * 0.05) {
    throw new Error(
      `[${track.id}] rendered length ${(parsed.channels[0].length / SAMPLE_RATE).toFixed(2)} s does not match ` +
        `bars+tail (${((expectedFrames + tailFrames) / SAMPLE_RATE).toFixed(2)} s)`,
    );
  }
  const rawChannels = foldLoopTail(parsed.channels, expectedFrames);
  console.log(
    `[${track.id}] rendered ${(wavBuffer.length / 1024 / 1024).toFixed(1)} MB WAV in ${((Date.now() - renderStart) / 1000).toFixed(1)} s ` +
      `(${((expectedFrames + tailFrames) / SAMPLE_RATE).toFixed(2)} s incl. ${track.tail} tail bar(s); loop ${(rawChannels[0].length / SAMPLE_RATE).toFixed(2)} s)`,
  );

  const prePeak = measurePeak(rawChannels);
  const preLufs = measureLufs(rawChannels, SAMPLE_RATE);
  const silence = measureSilence(rawChannels, SAMPLE_RATE);
  if (prePeak.clipped > 0) {
    console.log(`[${track.id}] WARNING: raw render has ${prePeak.clipped} clipped samples before mastering (reduce source gains)`);
  }

  // Master toward the loudness target with a smooth lookahead limiter; peaks stay under ceiling.
  const mastered = masterToTarget(rawChannels, track.targetLufs);
  const channels = mastered.channels;
  const masterGainDb = toDecibels(mastered.gain);
  const postPeak = measurePeak(channels);
  const postLufs = { lufs: mastered.lufs };
  const seam = measureSeam(channels, SAMPLE_RATE);
  const bands = bandPercentages(channels, SAMPLE_RATE);
  const barRms = measureBarRms(channels, SAMPLE_RATE, track.bars, track.seconds / track.bars);
  const output = encodeMp3(channels, SAMPLE_RATE);

  const stagingPath = join(tempDir, track.output);
  writeFileSync(stagingPath, output);
  const decoded = await page.evaluate((data) => window.decodeMp3(data), output.toString('base64'));
  if (Math.abs(decoded.duration - track.seconds) > 0.25) {
    throw new Error(
      `[${track.id}] decoded MP3 duration ${decoded.duration.toFixed(2)} s does not match expected ${track.seconds.toFixed(2)} s`,
    );
  }
  if (decoded.channels !== 2 || decoded.sampleRate !== SAMPLE_RATE) {
    throw new Error(`[${track.id}] decoded MP3 format unexpected: ${decoded.channels} ch @ ${decoded.sampleRate} Hz`);
  }

  // Only publish after the render + checks pass, so original assets survive until verified.
  mkdirSync(dirname(track.outputPath), { recursive: true });
  writeFileSync(track.outputPath, output);

  const peakDb = toDecibels(postPeak.peak);
  const decodedPeakDb = toDecibels(decoded.peak ?? 0);
  const quietestBar = barRms.indexOf(Math.min(...barRms));
  const loudestBar = barRms.indexOf(Math.max(...barRms));
  const warnings = [];
  if (Math.abs(postLufs.lufs - track.targetLufs) > 1.0) {
    warnings.push(`loudness ${postLufs.lufs.toFixed(1)} LUFS is more than 1 LU from target ${track.targetLufs}`);
  }
  if (silence.silentFraction > MAX_SILENT_FRACTION || silence.longestSilentSec > MAX_SILENT_RUN_SEC) {
    warnings.push(
      `possible unintended silence: ${(silence.silentFraction * 100).toFixed(1)}% quiet windows, longest run ${silence.longestSilentSec.toFixed(2)} s`,
    );
  }
  if (Math.max(...barRms) - Math.min(...barRms) > 18) {
    warnings.push(`wide bar-to-bar RMS spread: ${Math.min(...barRms).toFixed(1)}–${Math.max(...barRms).toFixed(1)} dBFS`);
  }
  if (decoded.peak > PEAK_CEILING) {
    warnings.push(`decoded MP3 peak ${decodedPeakDb.toFixed(2)} dBFS is above the ${toDecibels(PEAK_CEILING).toFixed(2)} dBFS ceiling target`);
  }
  console.log(
    `[${track.id}] loudness ${preLufs.lufs.toFixed(1)} → ${postLufs.lufs.toFixed(1)} LUFS ` +
      `(target ${track.targetLufs}; master gain ${masterGainDb >= 0 ? '+' : ''}${masterGainDb.toFixed(1)} dB, ` +
      `limiter max reduction ${Math.abs(mastered.limiter.maxReductionDb).toFixed(1)} dB, clamped ${mastered.limiter.clamped}); ` +
      `peak ${peakDb.toFixed(2)} dBFS (decoded ${decodedPeakDb.toFixed(2)} dBFS, raw clipped samples: ${prePeak.clipped}); ` +
      `silence ${(silence.silentFraction * 100).toFixed(1)}% (longest ${silence.longestSilentSec.toFixed(2)} s)`,
  );
  console.log(
    `[${track.id}] bands low/mid/high ${bands.lowPct.toFixed(0)}/${bands.midPct.toFixed(0)}/${bands.highPct.toFixed(0)}% ` +
      `(raw low-energy share ${bands.bassPct.toFixed(0)}%); bar RMS ${Math.min(...barRms).toFixed(1)}–${Math.max(...barRms).toFixed(1)} dBFS ` +
      `(quietest #${quietestBar + 1}, loudest #${loudestBar + 1}); seam jump ${seam.boundaryJump.toFixed(5)}, ` +
      `start/end RMS ${seam.startRmsDb.toFixed(1)}/${seam.endRmsDb.toFixed(1)} dBFS`,
  );
  console.log(
    `[${track.id}] wrote ${track.output} (${(output.length / 1024).toFixed(0)} KB), decoded ${decoded.duration.toFixed(2)} s ` +
      `stereo @ ${decoded.sampleRate} Hz in ${((Date.now() - startedAt) / 1000).toFixed(1)} s`,
  );
  for (const warning of warnings) console.log(`[${track.id}] WARNING: ${warning}`);
  return {
    id: track.id,
    output: track.output,
    bytes: output.length,
    duration: decoded.duration,
    lufs: postLufs.lufs,
    peakDb,
    decodedPeakDb,
    masterGainDb,
    limiterReductionDb: Math.abs(mastered.limiter.maxReductionDb),
    clampedSamples: mastered.limiter.clamped,
    clippedSamples: prePeak.clipped,
    silentFraction: silence.silentFraction,
    longestSilentSec: silence.longestSilentSec,
    seamJump: seam.boundaryJump,
    bands,
    warnings,
    events: analysis.events,
  };
}

async function verifyOutputs(tracks, page) {
  console.log('\nVerifying existing public/audio outputs (Chromium decodeAudioData):');
  let failures = 0;
  for (const track of tracks) {
    if (!existsSync(track.outputPath)) {
      console.log(`  FAIL ${track.output}: missing`);
      failures += 1;
      continue;
    }
    const bytes = readFileSync(track.outputPath);
    try {
      const decoded = await page.evaluate((data) => window.decodeMp3(data), bytes.toString('base64'));
      const peakDb = toDecibels(decoded.peak ?? 0);
      const ok =
        Math.abs(decoded.duration - track.seconds) <= 0.25 &&
        decoded.channels === 2 &&
        decoded.sampleRate === SAMPLE_RATE &&
        (decoded.peak ?? 0) <= 0.999;
      console.log(
        `  ${ok ? 'OK  ' : 'FAIL'} ${track.output}: ${(bytes.length / 1024).toFixed(0)} KB, decoded ${decoded.duration.toFixed(2)} s ` +
          `(expected ${track.seconds.toFixed(2)} s), ${decoded.channels} ch @ ${decoded.sampleRate} Hz, decoded peak ${peakDb.toFixed(2)} dBFS`,
      );
      if (!ok) failures += 1;
    } catch (error) {
      console.log(`  FAIL ${track.output}: decode error: ${error.message}`);
      failures += 1;
    }
  }
  if (failures > 0) throw new Error(`${failures} audio verification failure(s)`);
}

/* -------------------------------------------------------------------- main */

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const allTracks = loadTracks();
  if (allTracks.length === 0) throw new Error('No .strudel.js tracks found');
  const tracks = args.only ? allTracks.filter((track) => args.only.includes(track.id)) : allTracks;
  if (args.only && tracks.length !== args.only.length) {
    const known = new Set(allTracks.map((t) => t.id));
    const missing = args.only.filter((id) => !known.has(id));
    throw new Error(`Unknown track id(s): ${missing.join(', ')}. Known: ${[...known].join(', ')}`);
  }

  const tempDir = mkdtempSync(join(tmpdir(), 'decoding-seasons-audio-'));
  const renderer = await openRenderPage(tempDir);
  try {
    if (args.verify) {
      await verifyOutputs(tracks, renderer.page);
      return;
    }
    const results = [];
    for (const track of tracks) {
      results.push(await renderTrack(track, renderer.page, tempDir));
      if (renderer.pageErrors.length > 0) {
        const errors = renderer.pageErrors.splice(0);
        console.log(`[${track.id}] browser console errors: ${errors.join(' | ')}`);
      }
    }
    console.log('\nSummary:');
    for (const r of results) {
      console.log(
        `  ${r.output.padEnd(22)} ${r.duration.toFixed(1).padStart(6)} s  ${r.lufs.toFixed(1).padStart(6)} LUFS  ` +
          `peak ${r.peakDb.toFixed(1).padStart(5)}/${r.decodedPeakDb.toFixed(1).padStart(5)} dBFS (src/mp3)  ` +
          `lim -${r.limiterReductionDb.toFixed(1)} dB  ${(r.bytes / 1024).toFixed(0).padStart(4)} KB  ` +
          `bands ${r.bands.lowPct.toFixed(0)}/${r.bands.midPct.toFixed(0)}/${r.bands.highPct.toFixed(0)}%  ` +
          `events ${String(r.events).padStart(5)}  silence ${(r.silentFraction * 100).toFixed(1)}%` +
          `${r.warnings.length ? `  WARNINGS ${r.warnings.length}` : ''}`,
      );
    }
  } finally {
    await renderer.close();
    rmSync(tempDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
