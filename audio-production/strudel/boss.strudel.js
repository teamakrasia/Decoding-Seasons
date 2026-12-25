// @title The Error (2-1 Boss)
// @bpm 138
// @bars 40
// @tail 2
// @lufs -14
// @output boss.mp3
// @key D minor (Phrygian colour)
//
// Decoding Seasons — final boss. Glitchy, aggressive chiptune/synth: pulse riff, square
// arpeggio, sawtooth bass, four-on-the-floor sbd kick, noisy snare/hats and bytebeat glitch.
// Form: intro 4 · A 8 · B 8 · A2 8 · half-time glitch break 4 · intense finale 8.
// Every mini-notation string is one complete double-quoted literal (never split with `+`).

setcpm(138 / 4)

const form6 = (intro, a, b, a2, brk, fin) =>
  arrange([4, intro], [8, a], [8, b], [8, a2], [4, brk], [8, fin])

/* ------------------------------------------------------------ harmony */
const chA = "<[d3,f3,a3] [eb3,g3,bb3] [d3,f3,a3] [eb3,g3,bb3] [f3,a3,c4] [eb3,g3,bb3] [d3,f3,a3] [a2,c#3,e3]>"
const chB = "<[bb2,d3,f3] [c3,e3,g3] [d3,f3,a3] [eb3,g3,bb3] [bb2,d3,f3] [c3,e3,g3] [a2,c#3,e3] [a2,c#3,e3]>"
const chBreak = "<[d3,f3,a3] [eb3,g3,bb3] [d3,f3,a3] [a2,c#3,e3]>"
const chFinale = "<[d3,f3,a3] [f3,a3,c4] [eb3,g3,bb3] [d3,f3,a3] [bb2,d3,f3] [c3,e3,g3] [a2,c#3,e3] [a2,c#3,e3]>"

/* -------------------------------------------------------------- riffs */
const introLead = "<[d5 ~ d5 eb5 ~ d5 f5 ~] [eb5 ~ eb5 f5 ~ eb5 g5 ~] [d5 ~ d5 eb5 ~ f5 eb5 d5] [eb5 ~ d5 ~ a4 ~ a4 ~]>"

const riffA = "<[d5 eb5 d5 f5 d5 eb5 d5 a4] [eb5 f5 eb5 g5 eb5 f5 eb5 bb4] [d5 eb5 d5 f5 d5 eb5 d5 a4] [bb5 a5 g5 f5 eb5 d5 c5 bb4] [f5 a5 c6 a5 f5 a5 g5 f5] [eb5 g5 bb5 g5 eb5 g5 f5 eb5] [d5 f5 a5 d6 a5 f5 d5 a4] [a4 c#5 e5 a5 e5 c#5 a4 e4]>"

const riffB = "<[bb5@2 a5 bb5 d6 c6 bb5@2] [c6@2 bb5 c6 e6 d6 c6@2] [d6@2 c6 d6 f6 e6 d6@2] [eb6@2 d6 eb6 g6 f6 eb6@2] [bb5@2 a5 bb5 d6 c6 bb5@2] [c6@2 bb5 c6 e6 d6 c6@2] [a5@2 c#6 e6 c#6 a5@2 e5] [e6@2 c#6@2 a5@2 e5@2]>"

const riffA2 = "<[d5 eb5 d5 f5 [d5 eb5] d5 eb5 a4] [eb5 f5 eb5 g5 [eb5 f5] eb5 f5 bb4] [d5 eb5 d5 f5 [d5 eb5] d5 eb5 a4] [bb5 a5 g5 f5 [eb5 d5] c5 bb4 eb5] [f5 a5 c6 a5 [f5 a5] g5 f5 c5] [eb5 g5 bb5 g5 [eb5 g5] f5 eb5 bb4] [d5 f5 a5 d6 [a5 f5] d5 f5 a4] [a4 c#5 e5 a5 [e5 c#5] a4 c#5 e5]>"

const breakLead = "<[d5@2 f5@2 a5@2 d6@2] [eb5@2 g5@2 bb5@2 eb6@2] [d6@2 a5@2 f5@2 d5@2] [a4@2 c#5@2 e5@2 a5@2]>"

const finaleRiff = "<[d6 a5 d6 f6 d6 a5 d6 eb6] [f6 c6 f6 a6 g6 f6 c6 a5] [eb6 bb5 eb6 g6 f6 eb6 d6 eb6] [d6 a5 d6 f6 a6 d6 a5 d6] [bb5 f5 bb5 d6 c6 bb5 a5 bb5] [c6 g5 c6 e6 d6 c6 bb5 c6] [a5 e5 a5 c#6 e6 c#6 a5 e5] [a5 c#6 e6 a6 e6 c#6 a5 e5]>"

/* --------------------------------------------------------- instruments */
const lead = (p) =>
  note(p).s("pulse").attack(0.004).decay(0.09).sustain(0.3).release(0.05)
    .lpf(3200).lpq(1.2).gain(0.58).orbit(2).room(0.22).roomsize(2.0).roomfade(1.8)
    .delay(0.16).delayfeedback(0.28).delaysync(3 / 16)

const arp = (chords) =>
  note(chords).s("square").attack(0.003).decay(0.055).sustain(0.12).release(0.03)
    .lpf(2600).lpq(0.9).gain(0.34).orbit(2).room(0.2).roomsize(2.0).roomfade(1.8)
    .delay(0.12).delayfeedback(0.22).delaysync(3 / 16)
    .arp("0 1 2 1 0 1 2 1 0 1 2 1 0 1 2 1")

const pad = (p) =>
  note(p).s("supersaw").lpf(1050).lpq(0.5).attack(0.22).decay(0.3).sustain(0.78).release(0.55)
    .gain(0.25).orbit(3).room(0.32).roomsize(2.2).roomfade(2.0)

const bass = (p, rhythm) =>
  note(p).s("sawtooth").lpf(520).lpq(1.0).attack(0.006).decay(0.13).sustain(0.42).release(0.06)
    .gain(0.34).struct(rhythm)

const kick = (rhythm) => s("sbd").struct(rhythm).decay(0.18).penv(34).gain(0.32)

const hats = (p) => p.decay(0.024).sustain(0).hpf(7400)

const snare = (rhythm, gain = 1.5) =>
  stack(
    s("white").struct(rhythm).decay(0.075).sustain(0).hpf(1000).lpf(5200).gain(gain),
    note("d3").struct(rhythm).s("triangle").decay(0.05).sustain(0).gain(0.8),
  )

const glitch = (p, rhythm, expr) =>
  note(p).s("bytebeat").n(expr).struct(rhythm).attack(0.001).decay(0.055).sustain(0.1).release(0.015)
    .lpf(3800).lpq(1.5).gain(0.14).orbit(4).room(0.15).roomsize(1.8).roomfade(1.6)

const crash4 = s("white").mask("<1 0 0 0>").decay(0.5).sustain(0).hpf(3200).lpf(10000).gain(0.68).room(0.3)
const crash8 = s("white").mask("<1 0 0 0 0 0 0 0>").decay(0.5).sustain(0).hpf(3200).lpf(10000).gain(0.68).room(0.3)

/* -------------------------------------------------------------- layers */
const pads = pad(form6(chA, chA, chB, chA, chBreak, chFinale))
const leads = lead(form6(introLead, riffA, riffB, riffA2, breakLead, finaleRiff))
const arpLayer = arp(form6(silence, silence, chB, chA, chBreak, chFinale))
const crashLayer = form6(crash4, crash8, crash8, crash8, silence, crash8)

const rootsA = "<d2 eb2 d2 eb2 f2 eb2 d2 a1>"
const rootsB = "<bb1 c2 d2 eb2 bb1 c2 a1 a1>"
const rootsBreak = "<d2 eb2 d2 a1>"
const rootsFinale = "<d2 f2 eb2 d2 bb1 c2 a1 a1>"
const bassLayer = bass(
  form6(silence, rootsA, rootsB, rootsA, rootsBreak, rootsFinale),
  form6(
    "x ~ ~ x ~ ~ x ~",
    "x x ~ x x ~ x x",
    "x x ~ x x ~ x x",
    "x ~ x x ~ x x ~",
    "x ~ ~ ~ x ~ ~ ~",
    "x x x x ~ x x x",
  ),
)

const kickLayer = kick(
  form6(
    "x ~ ~ ~ x ~ ~ ~",
    "x ~ x ~ x ~ x ~",
    "x ~ x ~ x ~ x x",
    "x ~ x ~ x ~ x ~",
    "x ~ ~ ~ x ~ ~ ~",
    "x ~ x x x ~ x ~",
  ),
)
const snareLayer = form6(
  silence,
  snare("~ ~ x ~ ~ ~ x ~", 1.6),
  snare("~ ~ x ~ ~ x x ~", 1.72),
  snare("~ ~ x ~ ~ ~ x x", 1.66),
  snare("~ ~ ~ ~ x ~ ~ ~", 1.32),
  snare("~ ~ x ~ x x x ~", 1.82),
)
const hatIntro = hats(s("white*8").gain("0.8 0.44 0.64 0.44 0.8 0.44 0.64 0.54"))
const hatA = hats(s("white*16").gain("0.92 0.4 0.66 0.44 0.82 0.4 0.66 0.48 0.92 0.4 0.66 0.44 0.82 0.44 0.76 0.54"))
const hatB = hats(s("white*16").gain("1.0 0.44 0.74 0.48 0.88 0.44 0.74 0.5 1.0 0.44 0.74 0.48 0.88 0.48 0.8 0.58"))
const hatBreak = hats(s("white*8").gain("0.6 0.34 0.48 0.34 0.6 0.34 0.48 0.38"))
const hatLayer = form6(hatIntro, hatA, hatB, hatA, hatBreak, hatB)

const glitchLayer = glitch(
  "d3",
  form6(
    "x ~ x ~ ~ x x ~",
    "x ~ x ~ x ~ x ~",
    "x ~ x x ~ x ~ x",
    "x ~ x ~ x ~ x ~",
    "x ~ ~ x ~ ~ x x",
    "x x ~ x x ~ x x",
  ),
  "<1 4 1 5 1 4 1 6>",
)

/* ----------------------------------------------------------------- mix */
stack(
  pads,
  leads,
  arpLayer,
  crashLayer,
  bassLayer,
  kickLayer,
  snareLayer,
  hatLayer,
  glitchLayer,
).postgain(0.8)
