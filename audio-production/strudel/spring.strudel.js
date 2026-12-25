// @title First Thaw (1-1 Spring)
// @bpm 116
// @bars 32
// @tail 2
// @lufs -14
// @output level-spring.mp3
// @key G major
//
// Decoding Seasons — Spring stage. Hopeful, bouncy, easygoing: mallet ostinato, flute lead,
// soft chiptune doubling, light percussion. Intro 4 · A 8 · B 8 · A2 8 · turnaround 4.
// Every mini-notation string is one complete double-quoted literal (never split with `+`).

setcpm(116 / 4)

const form = (intro, a, b, a2, turn) => arrange([4, intro], [8, a], [8, b], [8, a2], [4, turn])

/* ------------------------------------------------------------ harmony */
const chA = "<[g3,b3,d4] [f#3,a3,d4] [g3,b3,e4] [g3,c4,e4] [g3,b3,d4] [g3,c4,e4] [a3,c4,e4,g4] [a3,d4,f#4]>"
const chB = "<[g3,c4,e4] [a3,d4,f#4] [g3,b3,e4] [f#3,b3,d4] [g3,c4,e4] [a3,d4,f#4] [g3,b3,d4] [a3,d4,f#4]>"
const chT = "<[g3,c4,e4] [a3,d4,f#4] [g3,b3,e4] [a3,d4,f#4]>"

/* ------------------------------------------------------------- melody */
const melA = "<[d5 g5 b5@2 a5@2 g5 d5] [a5@2 f#5@2 e5 d5 e5 f#5] [g5@2 e5@2 b4 e5 g5@2] [e5@2 g5@2 c6@2 b5 g5] [d5 g5 b5@2 a5@2 g5 d5] [e5@2 g5 e5 c5 e5 g5@2] [a5@2 g5 e5@2 c5 d5 e5] [d5@2 f#5@2 a5@2 f#5@2]>"

const melB = "<[e5 g5 c6@2 b5@2 g5 e5] [f#5 a5 d6@2 c6@2 a5 f#5] [g5 b5 e6@2 d6@2 b5 g5] [f#5 b5 d6@2 c6@2 b5 a5] [e5 g5 c6@2 b5@2 g5 e5] [f#5 a5 d6@2 e6@2 d6 a5] [b5@2 d6@2 b5 g5 a5 b5] [a5@2 f#5@2 a5@2 d6@2]>"

const melA2 = "<[d5 g5 b5@2 [a5 b5] a5 g5 d5] [a5@2 f#5@2 e5 [f#5 g5] f#5 e5] [g5@2 e5@2 b4 e5 [g5 a5] g5] [e5@2 g5@2 c6@2 b5 g5] [d5 g5 b5@2 [a5 b5] a5 g5 d5] [e5@2 g5@2 e5 c5 [d5 e5] g5] [a5@2 g5 e5@2 c5 d5 e5] [d5@2 f#5@2 a5@2 f#5@2]>"

const melT = "<[e5@2 g5@2 c6@4] [f#5@2 a5@2 d6@4] [b5@2 g5@2 e5@4] [d5@2 f#5@2 a5@2 d6@2]>"

const bellIntro = "<[d5 g5 b5@2 a5@2 g5 d5] [a5@2 f#5@2 e5 d5 e5 f#5] [g5@2 e5@2 b4 e5 g5@2] [e5@2 g5@2 c6@2 b5 g5]>"

/* ----------------------------------------------- arpeggios & ostinati */
const arpA = "<[g4 b4 d5 b4 g4 b4 d5 b4] [f#4 a4 d5 a4 f#4 a4 d5 a4] [e4 g4 b4 g4 e4 g4 b4 g4] [e4 g4 c5 g4 e4 g4 c5 g4] [g4 b4 d5 b4 g4 b4 d5 b4] [e4 g4 c5 g4 e4 g4 c5 g4] [a4 c5 e5 c5 a4 c5 e5 c5] [d4 f#4 a4 f#4 d4 f#4 a4 f#4]>"

const arpB = "<[e4 g4 c5 g4 e4 g4 c5 g4] [d4 f#4 a4 f#4 d4 f#4 a4 f#4] [e4 g4 b4 g4 e4 g4 b4 g4] [b3 d4 f#4 d4 b3 d4 f#4 d4] [e4 g4 c5 g4 e4 g4 c5 g4] [d4 f#4 a4 f#4 d4 f#4 a4 f#4] [g4 b4 d5 b4 g4 b4 d5 b4] [d4 f#4 a4 f#4 d4 f#4 a4 f#4]>"

const arpT = "<[e4 g4 c5 g4] [d4 f#4 a4 f#4] [e4 g4 b4 g4] [d4 f#4 a4 d5]>"

/* --------------------------------------------------------- instruments */
const pad = (p) =>
  note(p).s("supersaw").lpf(1400).lpq(0.5).attack(0.45).decay(0.35).sustain(0.82).release(1.05)
    .gain(0.2).orbit(3).room(0.4).roomsize(2.4).roomfade(2.2)

const flute = (p) =>
  note(p).s("triangle").attack(0.03).decay(0.12).sustain(0.7).release(0.15)
    .vib(5.2).vibmod(0.1).lpf(3600).gain(0.72).orbit(2).room(0.3).roomsize(2.1).roomfade(1.9)
    .delay(0.15).delayfeedback(0.26).delaysync(3 / 16)

const chip = (p) =>
  note(p).s("square").attack(0.006).decay(0.08).sustain(0.38).release(0.07)
    .lpf(3800).gain(0.36).orbit(2).room(0.28).roomsize(2.1).roomfade(1.9)
    .delay(0.15).delayfeedback(0.26).delaysync(3 / 16)

const mallet = (p) =>
  note(p).s("sine").attack(0.006).decay(0.2).sustain(0).release(0.06)
    .gain(0.62).orbit(4).room(0.35).roomsize(2.2).roomfade(2.0)
    .delay(0.16).delayfeedback(0.28).delaysync(3 / 16)

const bell = (p) =>
  note(p).s("sine").attack(0.008).decay(0.42).sustain(0).release(0.1)
    .gain(0.65).orbit(4).room(0.38).roomsize(2.2).roomfade(2.0)
    .delay(0.18).delayfeedback(0.3).delaysync(3 / 16)

const bass = (p, rhythm) =>
  note(p).s("triangle").lpf(660).attack(0.01).decay(0.18).sustain(0.6).release(0.1)
    .gain(0.68).struct(rhythm)

const kick = (rhythm) => s("sbd").struct(rhythm).decay(0.2).penv(26).gain(0.32)

const hats = (p) => p.decay(0.03).sustain(0).hpf(7100)

const snare = (rhythm, gain = 1.0) =>
  stack(
    s("white").struct(rhythm).decay(0.075).sustain(0).hpf(1100).lpf(5600).gain(gain),
    note("d3").struct(rhythm).s("triangle").decay(0.055).sustain(0).gain(0.65),
  )

/* -------------------------------------------------------------- layers */
const padLayer = pad(form(chA, chA, chB, chA, chT))
const bellLayer = bell(form(bellIntro, silence, silence, silence, silence))
const fluteLayer = flute(form(silence, melA, melB, melA2, melT))
const chipLayer = chip(form(silence, silence, melB, melA2, silence))
const arpLayer = mallet(form(arpA, arpA, arpB, arpA, arpT))

const rootsA = "<g2 d2 e2 c2 g2 c2 a2 d2>"
const rootsB = "<c2 d2 e2 b1 c2 d2 g2 d2>"
const rootsT = "<c2 d2 e2 d2>"
const bassLayer = bass(
  form(silence, rootsA, rootsB, rootsA, rootsT),
  form(silence, "x ~ ~ x ~ x ~ ~", "x ~ x ~ x ~ x ~", "x ~ ~ x ~ x ~ x", "x ~ ~ ~ x ~ ~ ~"),
)

const kickLayer = kick(form(silence, "x ~ ~ ~ x ~ ~ ~", "x ~ ~ x ~ ~ x ~", "x ~ ~ ~ x ~ x ~", "x ~ ~ ~ x ~ ~ ~"))
const hatA = hats(s("white*8").gain("1.0 0.55 0.82 0.55 1.0 0.55 0.82 0.68"))
const hatB = hats(s("white*16").gain("1.1 0.45 0.76 0.52 0.95 0.45 0.76 0.58 1.1 0.45 0.76 0.52 0.95 0.52 0.84 0.66"))
const hatT = hats(s("white*8").gain("0.78 0.44 0.64 0.44 0.78 0.44 0.64 0.54"))
const hatLayer = form(silence, hatA, hatB, hatA, hatT)
const snareLayer = form(
  silence,
  snare("~ ~ x ~ ~ ~ x ~", 0.96),
  snare("~ ~ x ~ ~ ~ x x", 1.12),
  snare("~ ~ x ~ ~ ~ x ~", 1.08),
  snare("~ ~ x ~ ~ ~ x ~", 0.74),
)

/* ----------------------------------------------------------------- mix */
stack(padLayer, bellLayer, fluteLayer, chipLayer, arpLayer, bassLayer, kickLayer, hatLayer, snareLayer).postgain(0.78)
