// @title Slippery Steps (1-3 Rainy)
// @bpm 100
// @bars 32
// @tail 2
// @lufs -14
// @output level-rainy.mp3
// @key A minor
//
// Decoding Seasons — Rainy stage. Chill, cautious "watch your step": lo-fi pad, soft electric
// piano, muted drums, sparse high droplets. Deliberately few highs so rain/wind cues read.
// Form: intro 4 · A 8 · B 8 · A2 8 · turnaround 4.
// Every mini-notation string is one complete double-quoted literal (never split with `+`).

setcpm(100 / 4)

const form = (intro, a, b, a2, turn) => arrange([4, intro], [8, a], [8, b], [8, a2], [4, turn])

/* ------------------------------------------------------------ harmony */
const chA = "<[a3,c4,e4,g4] [a3,c4,e4,f4] [g3,b3,c4,e4] [g3,b3,d4] [a3,c4,e4,g4] [a3,c4,d4,f4] [a3,c4,e4,f4] [g3,b3,d4,e4]>"
const chB = "<[a3,c4,d4,f4] [a3,c4,e4,g4] [a3,c4,e4,f4] [g3,b3,d4] [a3,c4,d4,f4] [a3,c4,e4,g4] [a3,c4,e4,f4] [g3,b3,d4,e4]>"
const chT = "<[a3,c4,e4,f4] [g3,b3,d4] [g3,b3,d4,e4] [a3,c4,e4,g4]>"

/* ------------------------------------------------------------- melody */
const melA = "<[e5@2 ~ a4 c5 e5@2 ~ d5] [c5@2 a4@2 e5@2 c5@2] [g4@2 b4 d5 e5@2 ~ d5] [d5@2 b4@2 g4 a4 b4 d5] [e5@2 a5@2 g5 e5 d5 e5] [f5@2 e5@2 d5 c5 a4 c5] [e5@2 c5 a4 c5 e5@2 g5] [d5@2 e5@2 b4@2 ~ e5]>"

const melB = "<[d5 f5 a5@2 f5@2 e5 d5] [c5 e5 a5@2 g5@2 e5 c5] [a5@2 f5@2 c5 e5 f5 a5] [g5@2 d5@2 b4 d5 g5@2] [f5 a5 d6@2 a5@2 f5 e5] [e5 g5 c6@2 g5@2 e5 d5] [c6@2 a5@2 f5 g5 a5@2] [g5@2 e5@2 b4 e5 g5@2]>"

const melA2 = "<[e5@2 ~ a4 c5 [e5 d5] e5@2] [c5@2 a4@2 e5@2 ~ c5] [g4@2 b4 d5 e5@2 d5 c5] [d5@2 b4@2 g4 a4 b4 d5] [e5@2 a5@2 g5 e5 [d5 e5] a5] [f5@2 e5@2 d5 c5 a4 c5] [e5@2 c5 a4 c5 e5@2 g5] [d5@2 e5@2 b4@2 ~ e5]>"

const melT = "<[c5@2 e5@2 a5@4] [b4@2 d5@2 g5@4] [e5@2 g5@2 b5@4] [a5@2 e5@2 c5@2 a4@2]>"

/* ------------------------------------------------------------ droplets */
const dropA = "<[~ ~ e6 ~ ~ a5 ~ d6] [~ c6 ~ ~ e6 ~ ~ a5] [~ ~ g6 ~ ~ e6 ~ c6] [~ e6 ~ a5 ~ ~ d6 ~] [~ ~ e6 ~ a5 ~ g6 ~] [~ d6 ~ ~ c6 ~ e6 ~] [~ ~ a5 ~ e6 ~ ~ d6] [~ c6 ~ e6 ~ ~ a5 ~]>"

const dropB = "<[~ e6 ~ a5 ~ ~ d6 ~] [~ ~ c6 ~ e6 ~ ~ a5] [~ g6 ~ ~ c6 ~ e6 ~] [~ ~ d6 ~ a5 ~ e6 ~] [~ a5 ~ e6 ~ ~ c6 ~] [~ ~ g6 ~ d6 ~ a5 ~] [~ e6 ~ c6 ~ ~ d6 ~] [~ ~ a5 ~ e6 ~ c6 ~]>"

const dropT = "<[~ ~ e6 ~ ~ a5 ~ ~] [~ d6 ~ ~ ~ e6 ~ ~] [~ ~ c6 ~ ~ ~ a5 ~] [~ e6 ~ ~ d6 ~ ~ ~]>"

/* ----------------------------------------------- arpeggio & ostinato */
const arpA = "<[a3 c4 e4 c4] [a3 c4 f4 c4] [g3 c4 e4 c4] [g3 b3 d4 b3] [a3 c4 e4 c4] [a3 c4 d4 f4] [a3 c4 f4 c4] [g3 b3 d4 e4]>"
const arpB = "<[a3 c4 d4 f4] [a3 c4 e4 g4] [a3 c4 e4 f4] [g3 b3 d4 b3] [a3 c4 d4 f4] [a3 c4 e4 c4] [a3 c4 e4 f4] [g3 b3 d4 e4]>"
const arpT = "<[a3 c4 e4 f4] [g3 b3 d4 b3] [g3 b3 d4 e4] [a3 c4 e4 g4]>"

/* --------------------------------------------------------- instruments */
const pad = (p) =>
  note(p).s("supersaw").lpf(760).lpq(0.45).attack(0.65).decay(0.45).sustain(0.84).release(1.45)
    .gain(0.24).orbit(3).room(0.5).roomsize(3.0).roomfade(2.8)

const ep = (p) =>
  note(p).s("sine").fm(0.8).fmh(2).attack(0.012).decay(0.36).sustain(0.12).release(0.26)
    .lpf(2500).gain(0.68).orbit(2).room(0.38).roomsize(2.4).roomfade(2.2)
    .delay(0.17).delayfeedback(0.3).delaysync(3 / 16)

const epSoft = (p) =>
  note(p).s("triangle").lpf(1500).attack(0.02).decay(0.3).sustain(0.08).release(0.24)
    .gain(0.42).orbit(4).room(0.45).roomsize(2.6).roomfade(2.4)
    .delay(0.2).delayfeedback(0.34).delaysync(3 / 16)

const droplet = (p) =>
  note(p).s("sine").attack(0.004).decay(0.12).sustain(0).release(0.04)
    .gain(0.22).orbit(4).room(0.6).roomsize(3.2).roomfade(3.0)
    .delay(0.32).delayfeedback(0.42).delaysync(3 / 8)

const bass = (p, rhythm) =>
  note(p).s("triangle").lpf(430).lpq(0.7).attack(0.025).decay(0.28).sustain(0.52).release(0.22)
    .gain(0.55).struct(rhythm)

const kick = (rhythm) =>
  stack(
    s("sbd").struct(rhythm).decay(0.24).penv(20).lpf(240).gain(0.24),
  )

const hats = (p) => p.decay(0.04).sustain(0).hpf(6200).lpf(11000)

const brush = (rhythm, gain = 0.7) =>
  s("white").struct(rhythm).decay(0.085).sustain(0).hpf(650).lpf(2300).gain(gain)

/* -------------------------------------------------------------- layers */
const padLayer = pad(form(chA, chA, chB, chA, chT))
const epArpLayer = epSoft(form(arpA, arpA, arpB, arpA, arpT))
const epLayer = ep(form(silence, melA, melB, melA2, melT))
const dropLayer = droplet(form(dropA, dropA, dropB, dropA, dropT))

const rootsA = "<a2 f2 c2 g2 a2 d2 f2 e2>"
const rootsB = "<d2 a2 f2 g2 d2 a2 f2 e2>"
const rootsT = "<f2 g2 e2 a2>"
const bassLayer = bass(
  form(silence, rootsA, rootsB, rootsA, rootsT),
  form(silence, "x ~ ~ ~ ~ ~ x ~", "x ~ ~ ~ x ~ ~ ~", "x ~ ~ ~ ~ ~ x ~", "x ~ ~ ~ ~ ~ ~ ~"),
)

const kickLayer = kick(form(silence, "x ~ ~ ~ ~ ~ x ~", "x ~ ~ ~ ~ ~ x ~", "x ~ ~ ~ x ~ ~ ~", "x ~ ~ ~ ~ ~ ~ ~"))
const hatA = hats(s("white*8").gain("0.4 0.16 0.28 0.16 0.4 0.16 0.28 0.2"))
const hatB = hats(s("white*8").gain("0.48 0.2 0.32 0.2 0.48 0.2 0.32 0.24"))
const hatLayer = form(
  silence,
  hats(s("white*4").gain("0.32 0.16 0.24 0.16")),
  hatA,
  hatB,
  hatA,
  hats(s("white*4").gain("0.24 0.12 0.2 0.12")),
)
const brushLayer = form(
  silence,
  brush("~ ~ x ~ ~ ~ x ~", 0.78),
  brush("~ ~ x ~ ~ ~ x ~", 0.92),
  brush("~ ~ x ~ ~ x x ~", 0.96),
  brush("~ ~ x ~ ~ ~ x ~", 0.64),
)

/* ----------------------------------------------------------------- mix */
stack(padLayer, epArpLayer, epLayer, dropLayer, bassLayer, kickLayer, hatLayer, brushLayer).postgain(0.84)
