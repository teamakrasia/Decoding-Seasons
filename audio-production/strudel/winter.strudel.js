// @title Still Air (1-5 Winter)
// @bpm 108
// @bars 32
// @tail 2
// @lufs -14
// @output level-winter.mp3
// @key E minor
//
// Decoding Seasons — Winter stage. Crisp, twinkly, tense-calm: glockenspiel bells over a cool
// supersaw pad, minimal bass, sparse high shimmer, very light percussion. Airy spacing.
// Form: intro 4 · A 8 · B 8 · A2 8 · turnaround 4.
// Every mini-notation string is one complete double-quoted literal (never split with `+`).

setcpm(108 / 4)

const form = (intro, a, b, a2, turn) => arrange([4, intro], [8, a], [8, b], [8, a2], [4, turn])

/* ------------------------------------------------------------ harmony */
const chA = "<[e3,g3,b3] [e3,g3,c4] [d3,g3,b3] [d3,a3,d4] [e3,g3,b3] [e3,a3,c4] [e3,g3,c4] [d#3,f#3,b3]>"
const chB = "<[e3,g3,c4] [d3,a3,d4] [e3,g3,b3] [e3,g3,b3] [e3,g3,c4] [d3,a3,d4] [d3,g3,b3] [d#3,f#3,b3]>"
const chT = "<[e3,g3,c4] [d3,a3,d4] [e3,g3,b3] [d#3,f#3,b3]>"

/* -------------------------------------------------------------- bells */
const bellIntro = "<[b5@2 e6@2 ~ d6 b5 ~] [g6@2 e6@2 c6@4] [d6@2 b5@2 g5 a5] [b5@2 a5@2 f#5 b5]>"

const melA = "<[b5@2 e6@2 ~ d6 b5 ~] [c6@2 g5@2 e6@2 ~ d6] [d6@2 b5@2 g5 a5 b5@2] [a5@2 d6@2 f#6@2 ~ e6] [e6@2 b5@2 ~ g5 b5 d6] [c6@2 a5@2 e5 g5 a5 c6] [e6@2 c6@2 g5 a5 b5 c6] [b5@2 f#5@2 d#5 f#5 b5@2]>"

const melB = "<[e6 g6 e6 c6 ~ g5 c6 ~] [d6 f#6 d6 a5 ~ f#5 a5 ~] [e6 b5 g5 b5 e6@2 ~ d6] [g6@2 e6@2 b5@2 ~ g5] [c6 e6 g6 e6 ~ c6 e6 ~] [d6 f#6 a6 f#6 ~ d6 a5 ~] [g6@2 d6@2 b5 d6 g6@2] [f#6@2 d#6@2 b5@2 ~ f#5]>"

const melA2 = "<[b5@2 e6@2 [d6 e6] d6 b5 ~] [c6@2 g5@2 e6@2 [d6 c6] ~] [d6@2 b5@2 g5 [a5 b5] b5@2] [a5@2 d6@2 f#6@2 [e6 f#6] ~] [e6@2 b5@2 [g5 a5] b5 d6 e6] [c6@2 a5@2 e5 g5 a5 c6] [e6@2 c6@2 g5 [a5 b5] c6@2] [b5@2 f#5@2 d#5 f#5 b5@2]>"

const melT = "<[e6@2 c6@2 g5@4] [d6@2 a5@2 d5@4] [b5@2 g5@2 e5@4] [f#5@2 d#5@2 b4@2 f#5@2]>"

/* ------------------------------------------------------- icy shimmer */
const shimmerA = "<[~ ~ e7 ~ ~ b6 ~ ~] [~ g6 ~ ~ d7 ~ ~ ~] [~ ~ b6 ~ ~ d7 ~ ~] [~ a6 ~ ~ f#7 ~ ~ ~] [~ ~ e7 ~ ~ b6 ~ ~] [~ c7 ~ ~ a6 ~ ~ ~] [~ ~ g6 ~ ~ c7 ~ ~] [~ b6 ~ ~ f#6 ~ ~ ~]>"

const shimmerB = "<[~ g6 ~ c7 ~ ~ e7 ~] [~ ~ d7 ~ a6 ~ ~ f#7] [~ e7 ~ ~ b6 ~ g6 ~] [~ ~ d7 ~ b6 ~ ~ ~] [~ e7 ~ g6 ~ ~ c7 ~] [~ ~ a6 ~ d7 ~ ~ f#7] [~ ~ b6 ~ g6 ~ d7 ~] [~ f#6 ~ ~ b6 ~ ~ ~]>"

/* --------------------------------------------------------- instruments */
const pad = (p) =>
  note(p).s("supersaw").lpf(900).lpq(0.45).attack(0.8).decay(0.5).sustain(0.82).release(1.6)
    .gain(0.24).orbit(3).room(0.55).roomsize(3.2).roomfade(3.0)

const glock = (p) =>
  note(p).s("sine").fm(1.6).fmh(2.7).attack(0.004).decay(0.62).sustain(0).release(0.2)
    .gain(0.55).orbit(4).room(0.5).roomsize(2.8).roomfade(2.6)
    .delay(0.25).delayfeedback(0.36).delaysync(3 / 8)

const glockIntro = (p) =>
  note(p).s("sine").fm(1.3).fmh(2.7).attack(0.004).decay(0.7).sustain(0).release(0.25)
    .gain(0.48).orbit(4).room(0.55).roomsize(3.0).roomfade(2.8)
    .delay(0.3).delayfeedback(0.4).delaysync(3 / 8)

const shimmer = (p) =>
  note(p).s("sine").attack(0.01).decay(0.22).sustain(0).release(0.1)
    .gain(0.055).orbit(2).room(0.65).roomsize(3.4).roomfade(3.2)
    .delay(0.4).delayfeedback(0.46).delaysync(3 / 8)

const bass = (p, rhythm) =>
  note(p).s("triangle").lpf(480).lpq(0.7).attack(0.04).decay(0.4).sustain(0.55).release(0.32)
    .gain(0.55).struct(rhythm)

const kick = (rhythm) => s("sbd").struct(rhythm).decay(0.26).penv(18).lpf(200).gain(0.2)

const hats = (p) => p.decay(0.03).sustain(0).hpf(8600)

const iceTick = (rhythm) =>
  s("white").struct(rhythm).decay(0.022).sustain(0).hpf(6000).lpf(9000).gain(0.85)

/* -------------------------------------------------------------- layers */
const padLayer = pad(form(chA, chA, chB, chA, chT))
const bellLayer = glock(form(silence, melA, melB, melA2, melT))
const introBellLayer = glockIntro(form(bellIntro, silence, silence, silence, silence))
const shimmerLayer = shimmer(form(shimmerA, silence, shimmerB, shimmerA, silence))

const rootsA = "<e2 c2 g2 d2 e2 a2 c2 b1>"
const rootsB = "<c2 d2 e2 e2 c2 d2 g2 b1>"
const rootsT = "<c2 d2 e2 b1>"
const bassLayer = bass(
  form(silence, rootsA, rootsB, rootsA, rootsT),
  form(silence, "x ~ ~ ~ ~ ~ x ~", "x ~ ~ ~ x ~ ~ x", "x ~ ~ ~ ~ ~ x ~", "x ~ ~ ~ ~ ~ ~ ~"),
)

const kickLayer = kick(form(silence, "x ~ ~ ~ ~ ~ x ~", "x ~ ~ ~ ~ ~ x ~", "x ~ ~ ~ x ~ ~ ~", "x ~ ~ ~ ~ ~ ~ ~"))
const hatA = hats(s("white*8").gain("0.13 0.08 0.11 0.08 0.13 0.08 0.11 0.1"))
const hatB = hats(s("white*8").gain("0.16 0.1 0.13 0.1 0.16 0.1 0.13 0.12"))
const hatLayer = form(silence, silence, hatA, hatB, hatA)
const tickLayer = iceTick(form(silence, silence, "~ ~ x ~ ~ ~ x ~", "~ x ~ ~ x ~ ~ ~", silence))

/* ----------------------------------------------------------------- mix */
stack(padLayer, bellLayer, introBellLayer, shimmerLayer, bassLayer, kickLayer, hatLayer, tickLayer).postgain(0.86)
