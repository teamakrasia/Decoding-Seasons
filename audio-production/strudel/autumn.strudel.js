// @title Windward (1-4 Autumn)
// @bpm 112
// @bars 32
// @tail 2
// @lufs -14
// @output level-autumn.mp3
// @key F major
//
// Decoding Seasons — Autumn stage. Breezy, playful, lightly swung: reed/woodwind lead,
// accordion-like chord comping, plucked ostinato, soft percussion. Highs are kept modest so
// wind-gust SFX read clearly over the music.
// Form: intro 4 · A 8 · B 8 · A2 8 · turnaround 4.
// Every mini-notation string is one complete double-quoted literal (never split with `+`).

setcpm(112 / 4)

const form = (intro, a, b, a2, turn) => arrange([4, intro], [8, a], [8, b], [8, a2], [4, turn])

/* ------------------------------------------------------------ harmony */
const chA = "<[f3,a3,c4] [f3,bb3,d4] [g3,c4,e4] [f3,a3,d4] [f3,a3,c4] [f3,bb3,d4] [g3,bb3,d4] [g3,c4,e4]>"
const chB = "<[f3,bb3,d4] [g3,c4,e4] [e3,a3,c4] [f3,a3,d4] [f3,bb3,d4] [g3,c4,e4] [f3,a3,c4] [g3,c4,e4]>"
const chT = "<[f3,bb3,d4] [g3,c4,e4] [f3,a3,c4] [g3,c4,e4]>"

/* ------------------------------------------------------------- melody */
const melA = "<[a4 c5 f5@2 e5 f5 g5 a5] [bb5@2 a5@2 f5 d5 f5@2] [g5@2 e5@2 c5 d5 e5 f5] [d5@2 a5@2 f5@2 d5 e5] [a4 c5 f5@2 e5 f5 g5 a5] [bb5@2 d6@2 c6 bb5 a5 bb5] [g5@2 bb5@2 a5 g5 d5 g5] [e5@2 g5@2 c6@2 bb5 g5]>"

const melB = "<[d6@2 bb5@2 f5 bb5 d6@2] [e6@2 c6@2 g5 c6 e6@2] [c6@2 a5@2 e5 a5 c6@2] [d6@2 a5@2 f5 a5 d6@2] [f6@2 d6@2 bb5 d6 f6@2] [e6@2 c6@2 g5 c6 e6@2] [f6@2 c6@2 a5 c6 f6@2] [e6@2 d6@2 c6@2 bb5@2]>"

const melA2 = "<[a4 c5 f5@2 e5 [f5 g5] a5 f5] [bb5@2 a5@2 f5 [g5 a5] bb5 f5] [g5@2 e5@2 c5 d5 e5 f5] [d5@2 a5@2 f5@2 d5 e5] [a4 c5 f5@2 e5 [f5 g5] a5 c6] [bb5@2 d6@2 c6 bb5 a5 bb5] [g5@2 bb5@2 a5 g5 d5 g5] [e5@2 g5@2 c6@2 bb5 g5]>"

const melT = "<[d6@2 bb5@2 f5@2 d5@2] [e5@2 g5@2 c6@2 g5@2] [f5@2 a5@2 c6@2 a5@2] [g5@2 e5@2 c5@2 e5@2]>"

/* ----------------------------------------------- plucked ostinato */
const arpA = "<[f4 a4 c5 a4 f4 a4 c5 a4] [f4 bb4 d5 bb4 f4 bb4 d5 bb4] [g4 c5 e5 c5 g4 c5 e5 c5] [f4 a4 d5 a4 f4 a4 d5 a4] [f4 a4 c5 a4 f4 a4 c5 a4] [f4 bb4 d5 bb4 f4 bb4 d5 bb4] [g4 bb4 d5 bb4 g4 bb4 d5 bb4] [g4 c5 e5 c5 g4 c5 e5 c5]>"

const arpB = "<[f4 bb4 d5 bb4 f4 bb4 d5 bb4] [g4 c5 e5 c5 g4 c5 e5 c5] [e4 a4 c5 a4 e4 a4 c5 a4] [f4 a4 d5 a4 f4 a4 d5 a4] [f4 bb4 d5 bb4 f4 bb4 d5 bb4] [g4 c5 e5 c5 g4 c5 e5 c5] [f4 a4 c5 a4 f4 a4 c5 a4] [g4 c5 e5 c5 g4 c5 e5 c5]>"

const arpT = "<[bb3 f4 d5 f4] [c4 g4 e5 g4] [f4 c5 a5 c5] [c4 g4 e5 g4]>"

/* --------------------------------------------------------- instruments */
const reed = (p) =>
  note(p).s("triangle").attack(0.045).decay(0.12).sustain(0.7).release(0.18)
    .vib(4.8).vibmod(0.12).lpf(3100).gain(0.7).orbit(2).room(0.34).roomsize(2.2).roomfade(2.0)
    .delay(0.16).delayfeedback(0.26).delaysync(3 / 16)

const whistle = (p) =>
  note(p).s("pulse").attack(0.02).decay(0.1).sustain(0.32).release(0.1)
    .lpf(2100).lpq(0.8).gain(0.24).orbit(2).room(0.3).roomsize(2.1).roomfade(1.9)
    .delay(0.15).delayfeedback(0.24).delaysync(3 / 16)

const accordion = (p, rhythm) =>
  note(p).s("supersaw").lpf(1450).lpq(0.5).attack(0.055).decay(0.18).sustain(0.72).release(0.22)
    .gain(0.22).orbit(3).room(0.34).roomsize(2.4).roomfade(2.2).struct(rhythm)

const pad = (p) =>
  note(p).s("sawtooth").lpf(950).lpq(0.4).attack(0.5).decay(0.4).sustain(0.8).release(1.1)
    .gain(0.14).orbit(3).room(0.42).roomsize(2.4).roomfade(2.2)

const pluck = (p) =>
  note(p).s("sine").attack(0.005).decay(0.19).sustain(0).release(0.05)
    .gain(0.56).orbit(4).room(0.34).roomsize(2.2).roomfade(2.0)
    .delay(0.15).delayfeedback(0.26).delaysync(3 / 16)

const bass = (p, rhythm) =>
  note(p).s("triangle").lpf(560).lpq(0.8).attack(0.012).decay(0.2).sustain(0.55).release(0.12)
    .gain(0.6).struct(rhythm)

const kick = (rhythm) => s("sbd").struct(rhythm).decay(0.2).penv(24).gain(0.3)

const hats = (p) => p.decay(0.035).sustain(0).hpf(6600)

const brush = (rhythm, gain = 0.8) =>
  s("white").struct(rhythm).decay(0.08).sustain(0).hpf(800).lpf(2400).gain(gain)

/* -------------------------------------------------------------- layers */
const padLayer = pad(form(chA, chA, chB, chA, chT))
const compA = accordion(form(chA, chA, chB, chA, chT), form("x ~ ~ ~ x ~ ~ ~", "x ~ ~ x ~ ~ x ~", "x ~ ~ x ~ ~ x ~", "x ~ ~ x ~ ~ x ~", "x ~ ~ ~ x ~ ~ ~")).swingBy(0.15, 4)
const reedLayer = reed(form(silence, melA, melB, melA2, melT)).swingBy(0.15, 4)
const whistleLayer = whistle(form(silence, silence, melB, melA2, silence)).swingBy(0.15, 4)
const pluckLayer = pluck(form(arpA, arpA, arpB, arpA, arpT)).swingBy(0.15, 4)

const rootsA = "<f2 bb2 c2 d2 f2 bb2 g2 c2>"
const rootsB = "<bb2 c2 a2 d2 bb2 c2 f2 c2>"
const rootsT = "<bb2 c2 f2 c2>"
const bassLayer = bass(
  form(silence, rootsA, rootsB, rootsA, rootsT),
  form(silence, "x ~ ~ x ~ ~ x ~", "x ~ x ~ x ~ x ~", "x ~ ~ x ~ ~ x ~", "x ~ ~ ~ x ~ ~ ~"),
).swingBy(0.15, 4)

const kickLayer = kick(form(silence, "x ~ ~ ~ x ~ ~ ~", "x ~ ~ ~ x ~ ~ x", "x ~ ~ ~ x ~ ~ ~", "x ~ ~ ~ x ~ ~ ~"))
const hatA = hats(s("white*8").gain("0.82 0.46 0.66 0.46 0.82 0.46 0.66 0.54"))
const hatB = hats(s("white*8").gain("0.94 0.54 0.76 0.54 0.94 0.54 0.76 0.62"))
const hatLayer = form(silence, hatA, hatB, hatA, hatA).swingBy(0.15, 4)
const brushLayer = form(
  silence,
  brush("~ ~ x ~ ~ ~ x ~", 0.68),
  brush("~ ~ x ~ ~ ~ x ~", 0.78),
  brush("~ ~ x ~ ~ x x ~", 0.8),
  brush("~ ~ x ~ ~ ~ x ~", 0.55),
).swingBy(0.15, 4)

/* ----------------------------------------------------------------- mix */
stack(padLayer, compA, reedLayer, whistleLayer, pluckLayer, bassLayer, kickLayer, hatLayer, brushLayer).postgain(0.84)
