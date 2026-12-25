// @title Season Compiled (Level Clear)
// @bpm 120
// @bars 8
// @tail 2
// @lufs -14
// @output result-clear.mp3
// @key C major
//
// Decoding Seasons — Level Clear result screen. Short bright fanfare: glockenspiel + flute
// lead, square doubling, mallet arpeggio, warm pad, light percussion. 8 bars (~16 s),
// loop-friendly for lingering on the result screen.
// Every mini-notation string is one complete double-quoted literal (never split with `+`).

setcpm(120 / 4)

/* ------------------------------------------------------------ harmony */
const ch = "<[c4,e4,g4] [b3,d4,g4] [a3,c4,f4] [b3,d4,g4] [c4,e4,g4] [a3,c4,f4] [b3,d4,g4] [c4,e4,g4]>"

/* ------------------------------------------------------------- melody */
const mel = "<[c5 e5 g5 c6@2 g5 e5 g5] [b5@2 g5@2 d5 e5 g5 b5] [a5@2 f5@2 c5 f5 a5@2] [g5@2 d5@2 g5@4] [e6@2 c6@2 g5 c6 e6@2] [f6@2 c6@2 a5 c6 f6@2] [g6@2 d6@2 b5 d6 g6@2] [c6@2 g5@2 e5 g5 c6@2]>"

const introMel = "<[c6@2 g5@2 e5 g5 c6@2] [b5@2 d6@2 g6@4] [a5@2 c6@2 f6@4] [g5@2 b5@2 d6@2 g6@2]>"

const arp = "<[c4 e4 g4 e4 c5 e4 g4 e4] [b3 d4 g4 d4 b4 d4 g4 d4] [a3 c4 f4 c4 a4 c4 f4 c4] [g3 b3 d4 b3 g4 b3 d4 b3] [c4 e4 g4 e4 c5 e4 g4 e4] [a3 c4 f4 c4 a4 c4 f4 c4] [g3 b3 d4 b3 g4 b3 d4 b3] [c4 e4 g4 e4 c5 e4 g4 e4]>"

/* --------------------------------------------------------- instruments */
const pad = (p) =>
  note(p).s("supersaw").lpf(1500).lpq(0.5).attack(0.12).decay(0.25).sustain(0.8).release(0.45)
    .gain(0.22).orbit(3).room(0.4).roomsize(2.4).roomfade(2.2)

const bell = (p) =>
  note(p).s("sine").fm(1.5).fmh(2.7).attack(0.004).decay(0.45).sustain(0).release(0.12)
    .gain(0.56).orbit(4).room(0.45).roomsize(2.6).roomfade(2.4)
    .delay(0.2).delayfeedback(0.3).delaysync(3 / 16)

const flute = (p) =>
  note(p).s("triangle").attack(0.025).decay(0.1).sustain(0.68).release(0.14)
    .vib(5).vibmod(0.1).lpf(3800).gain(0.68).orbit(2).room(0.32).roomsize(2.2).roomfade(2.0)
    .delay(0.16).delayfeedback(0.27).delaysync(3 / 16)

const chip = (p) =>
  note(p).s("square").attack(0.005).decay(0.07).sustain(0.34).release(0.06)
    .lpf(4000).gain(0.32).orbit(2).room(0.28).roomsize(2.1).roomfade(1.9)
    .delay(0.14).delayfeedback(0.24).delaysync(3 / 16)

const mallet = (p) =>
  note(p).s("sine").attack(0.005).decay(0.18).sustain(0).release(0.05)
    .gain(0.52).orbit(4).room(0.34).roomsize(2.2).roomfade(2.0)
    .delay(0.14).delayfeedback(0.26).delaysync(3 / 16)

const bass = (p, rhythm) =>
  note(p).s("triangle").lpf(640).attack(0.01).decay(0.16).sustain(0.58).release(0.09)
    .gain(0.62).struct(rhythm)

const kick = (rhythm) => s("sbd").struct(rhythm).decay(0.19).penv(26).gain(0.32)

const hats = (p) => p.decay(0.03).sustain(0).hpf(7200)

const snare = (rhythm, gain = 1.1) =>
  stack(
    s("white").struct(rhythm).decay(0.075).sustain(0).hpf(1100).lpf(5600).gain(gain),
    note("d3").struct(rhythm).s("triangle").decay(0.055).sustain(0).gain(0.7),
  )

/* -------------------------------------------------------------- layers */
const padLayer = pad(ch)
const introLayer = bell(arrange([4, introMel], [4, silence]))
const bellLayer = bell(ch)
const fluteLayer = flute(mel)
const chipLayer = chip(mel)
const arpLayer = mallet(arp)

const roots = "<c2 g2 f2 g2 c2 f2 g2 c2>"
const bassLayer = bass(roots, "x ~ ~ x ~ x ~ ~")

const kickLayer = kick("x ~ ~ ~ x ~ ~ x")
const hatLayer = hats(s("white*8").gain("0.9 0.48 0.7 0.48 0.9 0.48 0.7 0.58"))
const snareLayer = snare("~ ~ x ~ ~ ~ x ~", 1.2)

/* ----------------------------------------------------------------- mix */
stack(padLayer, introLayer, bellLayer, fluteLayer, chipLayer, arpLayer, bassLayer, kickLayer, hatLayer, snareLayer).postgain(0.64)
