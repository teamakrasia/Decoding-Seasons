// @title Low Tide (1-2 Summer)
// @bpm 124
// @bars 32
// @tail 2
// @lufs -14
// @output level-summer.mp3
// @key D major
//
// Decoding Seasons — Summer stage (water is draining). Sunny but a little urgent: marimba
// ostinato, steel-drum lead, pulse synth doubling, driving kick/hats/bass.
// Form: intro 4 · A 8 · B 8 · A2 8 · break/turnaround 4.
// Every mini-notation string is one complete double-quoted literal (never split with `+`).

setcpm(124 / 4)

const form = (intro, a, b, a2, turn) => arrange([4, intro], [8, a], [8, b], [8, a2], [4, turn])

/* ------------------------------------------------------------ harmony */
const chA = "<[a3,d4,f#4] [a3,c#4,e4] [f#3,b3,d4] [g3,b3,d4] [a3,d4,f#4] [g3,b3,d4] [g3,b3,e4] [a3,c#4,e4]>"
const chB = "<[g3,b3,d4] [a3,c#4,e4] [f#3,a3,c#4] [f#3,b3,d4] [g3,b3,d4] [a3,c#4,e4] [a3,d4,f#4] [a3,c#4,e4]>"
const chT = "<[g3,b3,d4] [a3,c#4,e4] [f#3,a3,c#4] [a3,c#4,e4]>"

/* ------------------------------------------------------------- melody */
const melA = "<[f#5 a5 d6@2 a5@2 f#5 a5] [e5 a5 c#6@2 a5@2 e5 a5] [f#5 b5 d6@2 b5@2 f#5 b5] [g5 b5 d6@2 b5@2 g5 b5] [f#5 a5 d6@2 e6@2 d6 a5] [b5@2 d6@2 b5 g5 a5 b5] [g5 b5 e6@2 d6@2 b5 g5] [a5@2 c#6@2 e6@2 c#6@2]>"

const melB = "<[d6 b5 g5 b5 d6@2 b5@2] [e6 c#6 a5 c#6 e6@2 c#6@2] [f#5 a5 c#6 a5 f#5@2 a5@2] [f#6 d6 b5 d6 f#6@2 d6@2] [d6 b5 g5 b5 d6@2 e6@2] [e6 c#6 a5 c#6 e6@2 f#6@2] [f#6 d6 a5 d6 f#6@2 d6@2] [e6@2 d6@2 c#6@2 a5@2]>"

const melA2 = "<[f#5 a5 d6@2 [e6 d6] a5 f#5 a5] [e5 a5 c#6@2 [d6 c#6] a5 e5 a5] [f#5 b5 d6@2 [e6 d6] b5 f#5 b5] [g5 b5 d6@2 [e6 d6] b5 g5 b5] [f#5 a5 d6@2 e6@2 d6 a5] [b5@2 d6@2 b5 g5 a5 b5] [g5 b5 e6@2 [f#6 e6] d6 b5 g5] [a5@2 c#6@2 e6@2 a6@2]>"

const melT = "<[d6@2 b5@2 g5@4] [e6@2 c#6@2 a5@4] [c#6@2 a5@2 f#5@4] [a5@2 c#6@2 e6@2 a5@2]>"

const introMel = "<[d6@2 a5@2 f#5@2 a5@2] [e6@2 a5@2 c#6@2 a5@2] [f#6@2 d6@2 b5@2 d6@2] [g6@2 d6@2 b5@2 g5@2]>"

/* ----------------------------------------------- arpeggios & ostinati */
const arpA = "<[d4 f#4 a4 f#4 d5 f#4 a4 f#4] [c#4 e4 a4 e4 c#5 e4 a4 e4] [b3 d4 f#4 d4 b4 d4 f#4 d4] [g3 b3 d4 b3 g4 b3 d4 b3] [d4 f#4 a4 f#4 d5 f#4 a4 f#4] [g3 b3 d4 b3 g4 b3 d4 b3] [e4 g4 b4 g4 e4 g4 b4 g4] [a3 c#4 e4 c#4 a4 c#4 e4 c#4]>"

const arpB = "<[g3 b3 d4 b3 g4 b3 d4 b3] [a3 c#4 e4 c#4 a4 c#4 e4 c#4] [f#3 a3 c#4 a3 f#4 a3 c#4 a3] [b3 d4 f#4 d4 b4 d4 f#4 d4] [g3 b3 d4 b3 g4 b3 d4 b3] [a3 c#4 e4 c#4 a4 c#4 e4 c#4] [d4 f#4 a4 f#4 d5 f#4 a4 f#4] [a3 c#4 e4 c#4 a4 c#4 e4 c#4]>"

const arpT = "<[g3 d4 b4 d4 g3 d4 b4 d4] [a3 e4 c#5 e4 a3 e4 c#5 e4] [f#3 c#4 a4 c#4 f#3 c#4 a4 c#4] [a3 e4 c#5 e4 a3 e4 c#5 e4]>"

/* --------------------------------------------------------- instruments */
const pad = (p) =>
  note(p).s("supersaw").lpf(1500).lpq(0.5).attack(0.4).decay(0.32).sustain(0.8).release(0.95)
    .gain(0.2).orbit(3).room(0.36).roomsize(2.3).roomfade(2.1)

const steel = (p) =>
  note(p).s("triangle").fm(1.4).fmh(2).attack(0.008).decay(0.26).sustain(0.12).release(0.12)
    .lpf(4200).gain(0.8).orbit(2).room(0.3).roomsize(2.1).roomfade(1.9)
    .delay(0.16).delayfeedback(0.27).delaysync(3 / 16)

const synthLead = (p) =>
  note(p).s("pulse").attack(0.006).decay(0.1).sustain(0.3).release(0.06)
    .lpf(2700).lpq(1.2).gain(0.36).orbit(2).room(0.24).roomsize(2.0).roomfade(1.8)
    .delay(0.14).delayfeedback(0.25).delaysync(3 / 16)

const marimba = (p) =>
  note(p).s("sine").attack(0.005).decay(0.17).sustain(0).release(0.05)
    .gain(0.58).orbit(4).room(0.32).roomsize(2.2).roomfade(2.0)
    .delay(0.14).delayfeedback(0.26).delaysync(3 / 16)

const steelIntro = (p) =>
  note(p).s("triangle").fm(1.2).fmh(2).attack(0.008).decay(0.22).sustain(0.08).release(0.1)
    .lpf(3600).gain(0.6).orbit(4).room(0.36).roomsize(2.2).roomfade(2.0)
    .delay(0.18).delayfeedback(0.3).delaysync(3 / 16)

const bass = (p, rhythm) =>
  note(p).s("triangle").lpf(620).lpq(0.8).attack(0.008).decay(0.14).sustain(0.58).release(0.08)
    .gain(0.5).struct(rhythm)

const kick = (rhythm) => s("sbd").struct(rhythm).decay(0.19).penv(28).gain(0.34)

const hats = (p) => p.decay(0.028).sustain(0).hpf(7800)

const snare = (rhythm, gain = 1.2) =>
  stack(
    s("white").struct(rhythm).decay(0.075).sustain(0).hpf(1100).lpf(5600).gain(gain),
    note("d3").struct(rhythm).s("triangle").decay(0.055).sustain(0).gain(0.7),
  )

/* -------------------------------------------------------------- layers */
const padLayer = pad(form(chA, chA, chB, chA, chT))
const introLayer = steelIntro(form(introMel, silence, silence, silence, silence))
const steelLayer = steel(form(silence, melA, melB, melA2, melT))
const synthLayer = synthLead(form(silence, silence, melB, melA2, silence))
const marLayer = marimba(form(arpA, arpA, arpB, arpA, arpT))

const rootsA = "<d2 c#2 b1 g2 d2 g2 e2 a2>"
const rootsB = "<g2 a2 f#2 b1 g2 a2 d2 a2>"
const rootsT = "<g2 a2 f#2 a2>"
const bassLayer = bass(
  form(silence, rootsA, rootsB, rootsA, rootsT),
  form(silence, "x ~ x x ~ x ~ x", "x x ~ x x ~ x x", "x ~ x x ~ x ~ x", "x ~ ~ x ~ ~ x ~"),
)

const kickLayer = kick(form(silence, "x ~ ~ x ~ ~ x ~", "x ~ x ~ x ~ x x", "x ~ ~ x ~ ~ x x", "x ~ ~ ~ x ~ ~ ~"))
const hatA = hats(s("white*16").gain("0.86 0.36 0.62 0.4 0.76 0.36 0.62 0.44 0.86 0.36 0.62 0.4 0.76 0.4 0.68 0.5"))
const hatB = hats(s("white*16").gain("0.98 0.42 0.7 0.46 0.86 0.42 0.7 0.5 0.98 0.42 0.7 0.46 0.86 0.46 0.76 0.56"))
const hatT = hats(s("white*8").gain("0.68 0.36 0.55 0.36 0.68 0.36 0.55 0.44"))
const hatLayer = form(silence, hatA, hatB, hatA, hatT)
const snareLayer = form(
  silence,
  snare("~ ~ x ~ ~ ~ x ~", 1.12),
  snare("~ ~ x ~ ~ ~ x ~", 1.3),
  snare("~ ~ x ~ ~ x x ~", 1.36),
  snare("~ ~ x ~ ~ ~ x ~", 0.8),
)

/* ----------------------------------------------------------------- mix */
stack(padLayer, introLayer, steelLayer, synthLayer, marLayer, bassLayer, kickLayer, hatLayer, snareLayer).postgain(0.82)
