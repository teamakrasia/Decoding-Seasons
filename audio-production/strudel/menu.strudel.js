// @title A New Build (Main Menu)
// @bpm 108
// @bars 32
// @tail 2
// @lufs -14
// @output menu.mp3
// @key C major
//
// Decoding Seasons — shared menu theme (Title, Level Select, Tutorial, Settings, High Score).
// Form: 4-bar gentle intro · 8-bar A · 8-bar B · 8-bar A2 · 4-bar turnaround, then loops.
// One cycle = one 4/4 bar. Melody uses an eighth-note grid (bare note = 1 eighth, x@2 = quarter).
// Built-in Strudel synths/noise only: no samples, no soundfonts.
// Note: every mini-notation string is a single complete double-quoted literal — the Strudel
// transpiler parses each literal on its own, so never split a pattern with `+`.

setcpm(108 / 4)

// 32-bar song form shared by every layer: intro 4 · A 8 · B 8 · A2 8 · turnaround 4.
const form = (intro, a, b, a2, turn) => arrange([4, intro], [8, a], [8, b], [8, a2], [4, turn])

/* ------------------------------------------------------------ harmony */
// Voice-led pads: A = I–V6–vi–IV | I–IV–ii7–V, B = IV–V–iii–vi | IV–V–I–V.
const chA = "<[c4,e4,g4] [b3,d4,g4] [a3,c4,e4] [a3,c4,f4] [g3,c4,e4] [a3,c4,f4] [a3,c4,d4,f4] [b3,d4,g4]>"
const chB = "<[a3,c4,f4] [b3,d4,g4] [b3,e4,g4] [a3,c4,e4] [a3,c4,f4] [b3,d4,g4] [g3,c4,e4] [b3,d4,g4]>"
const chT = "<[a3,c4,e4] [a3,c4,f4] [g3,c4,e4] [b3,d4,g4]>"

/* ------------------------------------------------------------- melody */
// A: the central theme. Each bar totals 8 eighth-units.
const melA = "<[e5 g5 a5@2 g5@2 e5 d5] [d5@2 b4@2 d5 e5 g5@2] [a5@2 g5 e5@2 c5@2 e5] [f5@2 e5@2 d5@2 c5@2] [e5 g5 a5@2 g5@2 e5 d5] [c5@2 f5@2 a5@2 g5 f5] [f5@2 e5 d5@2 f5@2 e5] [d5@2 b4@2 d5@2 g5@2]>"

// B: brighter rising sequence over IV–V–iii–vi | IV–V–I–V.
const melB = "<[a5@2 c6@2 a5@2 f5@2] [b5@2 d6@2 b5@2 g5@2] [g5@2 b5@2 g5@2 e5@2] [a5@2 c6@2 b5@2 a5@2] [a5@2 c6@2 a5@2 f5@2] [b5@2 d6@2 b5@2 g5@2] [e6@2 d6@2 c6@2 g5@2] [d6@2 b5@2 g5@2 d5@2]>"

// A2: the theme again with 16th-note turns as a light variation.
const melA2 = "<[e5 g5 a5@2 [g5 a5] g5 e5 d5] [d5@2 b4@2 d5 e5 g5@2] [a5@2 [g5 a5] e5@2 c5@2 e5] [f5@2 e5@2 d5@2 c5@2] [e5 g5 a5@2 g5@2 e5 d5] [c5@2 f5@2 a5@2 g5 f5] [f5@2 e5 d5@2 f5@2 e5] [d5@2 b4@2 d5@2 g5@2]>"

// Turnaround: calm half-time reminder of the theme, landing on the D that leads back to bar 1.
const melT = "<[e5@2 c5@2 e5@2 a5@2] [f5@2 a5@2 g5@2 f5@2] [e5@2 g5@2 e5@2 c5@2] [d5@2 g5@2 d5@4]>"

// Intro: the theme's first phrase on soft bells, before the flute enters.
const bellIntro = "<[e5@2 g5@2 a5@2 g5@2] [d5@2 b4@2 d5@2 g5@2] [a5@2 g5@2 e5@2 c5@2] [f5@2 e5@2 d5@2 c5@2]>"

/* ----------------------------------------------- arpeggios & ostinati */
const arpA = "<[c4 e4 g4 e4 c5 e4 g4 e4] [b3 d4 g4 d4 b4 d4 g4 d4] [a3 c4 e4 c4 a4 c4 e4 c4] [a3 c4 f4 c4 a4 c4 f4 c4] [c4 e4 g4 e4 c5 e4 g4 e4] [a3 c4 f4 c4 a4 c4 f4 c4] [a3 d4 f4 d4 a4 d4 f4 d4] [g3 b3 d4 b3 g4 b3 d4 b3]>"

const arpB = "<[a3 c4 f4 c4 a4 c4 f4 c4] [b3 d4 g4 d4 b4 d4 g4 d4] [b3 e4 g4 e4 b4 e4 g4 e4] [a3 c4 e4 c4 a4 c4 e4 c4] [a3 c4 f4 c4 a4 c4 f4 c4] [b3 d4 g4 d4 b4 d4 g4 d4] [g3 c4 e4 c4 g4 c4 e4 c4] [b3 d4 g4 d4 b4 d4 g4 d4]>"

const arpT = "<[a3 c4 e4 a4] [a3 c4 f4 a4] [g3 c4 e4 g4] [b3 d4 g4 b4]>"

/* --------------------------------------------------------- instruments */
const pad = (p) =>
  note(p).s("supersaw").lpf(1200).lpq(0.5).attack(0.5).decay(0.4).sustain(0.85).release(1.2)
    .gain(0.22).orbit(3).room(0.45).roomsize(2.6).roomfade(2.4)

const flute = (p) =>
  note(p).s("triangle").attack(0.035).decay(0.12).sustain(0.72).release(0.16)
    .vib(5).vibmod(0.11).lpf(3400).gain(0.72).orbit(2).room(0.32).roomsize(2.2).roomfade(2.0)
    .delay(0.16).delayfeedback(0.28).delaysync(3 / 16)

const chip = (p) =>
  note(p).s("square").attack(0.008).decay(0.1).sustain(0.42).release(0.08)
    .lpf(3600).gain(0.4).orbit(2).room(0.32).roomsize(2.2).roomfade(2.0)
    .delay(0.16).delayfeedback(0.28).delaysync(3 / 16)

const mallet = (p) =>
  note(p).s("sine").attack(0.008).decay(0.24).sustain(0).release(0.08)
    .gain(0.68).orbit(4).room(0.4).roomsize(2.4).roomfade(2.2)
    .delay(0.2).delayfeedback(0.32).delaysync(3 / 16)

const bell = (p) =>
  note(p).s("sine").attack(0.01).decay(0.5).sustain(0).release(0.1)
    .gain(0.68).orbit(4).room(0.4).roomsize(2.4).roomfade(2.2)
    .delay(0.2).delayfeedback(0.32).delaysync(3 / 16)

const bass = (p, rhythm) =>
  note(p).s("triangle").lpf(640).attack(0.012).decay(0.2).sustain(0.62).release(0.12)
    .gain(0.72).struct(rhythm)

const kick = (rhythm) => s("sbd").struct(rhythm).decay(0.22).penv(24).gain(0.36)

const hats = (p) => p.decay(0.035).sustain(0).hpf(7200)

const snare = (rhythm, gain = 1.5) =>
  stack(
    s("white").struct(rhythm).decay(0.085).sustain(0).hpf(1000).lpf(5200).gain(gain),
    note("d3").struct(rhythm).s("triangle").decay(0.06).sustain(0).gain(0.8),
  )

/* -------------------------------------------------------------- layers */
// Harmony bed for the whole loop (first four bars of chA act as the intro).
const padLayer = pad(form(chA, chA, chB, chA, chT))

// Gentle intro bells, then the flute carries the melody.
const bellLayer = bell(form(bellIntro, silence, silence, silence, silence))
const fluteLayer = flute(form(silence, melA, melB, melA2, melT))

// Chiptune doubling lifts the B section and the varied A2 repeat.
const chipLayer = chip(form(silence, silence, melB, melA2, silence))

// Mallet arpeggio runs throughout; quarter-note unwind in the turnaround.
const arpLayer = mallet(form(arpA, arpA, arpB, arpA, arpT))

// Warm bass enters after the intro.
const rootsA = "<c2 g2 a2 f2 c2 f2 d2 g2>"
const rootsB = "<f2 g2 e2 a2 f2 g2 c2 g2>"
const rootsT = "<a2 f2 c2 g2>"
const bassLayer = bass(
  form(silence, rootsA, rootsB, rootsA, rootsT),
  form(silence, "x ~ ~ x ~ x ~ ~", "x ~ x ~ x ~ x ~", "x ~ ~ x ~ x ~ x", "x ~ ~ ~ x ~ ~ ~"),
)

// Light percussion: kick + brushed noise snare + soft hats.
const kickLayer = kick(form(silence, "x ~ ~ ~ x ~ ~ ~", "x ~ ~ x ~ ~ x ~", "x ~ ~ ~ x ~ x ~", "x ~ ~ ~ x ~ ~ ~"))
const hatA = hats(s("white*8").gain("1.0 0.55 0.82 0.55 1.0 0.55 0.82 0.7"))
const hatB = hats(s("white*16").gain("1.15 0.45 0.8 0.52 1.0 0.45 0.8 0.58 1.15 0.45 0.8 0.52 1.0 0.52 0.86 0.66"))
const hatT = hats(s("white*8").gain("0.8 0.45 0.68 0.45 0.8 0.45 0.68 0.56"))
const hatLayer = form(silence, hatA, hatB, hatA, hatT)
const snareLayer = form(
  silence,
  snare("~ ~ x ~ ~ ~ x ~", 1.68),
  snare("~ ~ x ~ ~ ~ x x", 1.75),
  snare("~ ~ x ~ ~ ~ x ~", 1.68),
  snare("~ ~ x ~ ~ ~ x ~", 1.22),
)

/* ----------------------------------------------------------------- mix */
stack(padLayer, bellLayer, fluteLayer, chipLayer, arpLayer, bassLayer, kickLayer, hatLayer, snareLayer).postgain(0.72)
