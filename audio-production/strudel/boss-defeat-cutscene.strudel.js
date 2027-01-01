// @title Hush (Boss Defeat / Definition)
// @bpm 76
// @bars 24
// @tail 2
// @lufs -14
// @output boss-defeat-cutscene.mp3
// @key F major
//
// Decoding Seasons - post-defeat dialogue underscore (definition). Patch gives The Error
// a name (Hush) and turns a fight into understanding. Slow, quiet, calm/emotional:
// soft felt-piano / music-box melody, warm sustained synth pad, gentle resolving chords.
// No heavy drums. 24 bars (~76 s), loopable. Built-in synth/noise only (offline renderer compatible).
// Every mini-notation string is one complete double-quoted literal (never split with `+`).

setcpm(76 / 4)

/* ------------------------------------------------------------ harmony */
const ch = "<[f3,a3,c4] [f3,a3,c4] [g3,bb3,d4] [a3,c4,e4] [bb2,d3,f3,a3] [f3,a3,c4] [c3,e3,g3,bb3] [f3,a3,c4] [d3,f3,a3,c4] [bb2,d3,f3,a3] [c3,e3,g3,c4] [f3,a3,c4] [f3,a3,c4] [g3,bb3,d4] [a3,c4,e4] [bb2,d3,f3,a3] [f3,a3,c4] [c3,e3,g3,bb3] [d3,f3,a3,c4] [bb2,d3,f3,a3] [g2,bb2,d3,f3] [c3,e3,g3,bb3] [f3,a3,c4] [f3,a3,c4]>"

/* ------------------------------------------------------------- melody */
// Soft music-box / felt-piano melody: simple, naming a quiet thing.
const mel = "<[c5@2 ~ a4 ~ f4@2 ~] [~ a4@2 ~ c5@2 ~ ~] [d5@2 ~ bb4 ~ g4@2 ~] [e5@2 ~ c5 ~ a4@2 ~] [d5@2 ~ f5 ~ d5@2 ~] [c5@2 ~ a4 ~ f4@2 ~] [bb4@2 ~ g4 ~ e4@2 ~] [f4@3 ~ ~ ~ a4@2] [a4@2 ~ c5 ~ f5@2 ~] [d5@2 ~ bb4 ~ f4@2 ~] [g4@2 ~ c5 ~ e5@2 ~] [f5@2 ~ c5 ~ a4@2 ~] [c5@2 ~ a4 ~ f4@2 ~] [~ a4@2 ~ c5@2 ~ ~] [d5@2 ~ bb4 ~ g4@2 ~] [e5@2 ~ c5 ~ a4@2 ~] [d5@2 ~ f5 ~ d5@2 ~] [c5@2 ~ a4 ~ f4@2 ~] [bb4@2 ~ g4 ~ e4@2 ~] [f4@3 ~ ~ ~ a4@2] [a4@2 ~ c5 ~ d5@2 ~] [bb4@2 ~ g4 ~ c5@2 ~] [a4@3 ~ ~ ~ ~ ~] [f4@4 ~ ~ ~ ~]>"

/* --------------------------------------------------------- instruments */
const pad = (p) =>
  note(p).s("sine").fm(0.4).fmh(2).attack(0.8).decay(0.4).sustain(0.78).release(2.0)
    .lpf(1400).gain(0.2).orbit(3).room(0.62).roomsize(3.2).roomfade(3.0)

const padWarm = (p) =>
  note(p).s("triangle").attack(1.0).decay(0.3).sustain(0.82).release(2.2)
    .lpf(900).gain(0.08).orbit(3).room(0.55).roomsize(3.0).roomfade(2.8)

const musicBox = (p) =>
  note(p).s("sine").fm(1.4).fmh(3.0).attack(0.01).decay(1.1).sustain(0.02).release(0.5)
    .lpf(3200).gain(0.28).orbit(2).room(0.56).roomsize(2.8).roomfade(2.8)
    .delay(0.2).delayfeedback(0.26).delaysync(3 / 16)

const piano = (p) =>
  note(p).s("triangle").attack(0.02).decay(0.5).sustain(0.18).release(1.4)
    .lpf(2600).gain(0.16).orbit(2).room(0.5).roomsize(2.6).roomfade(2.4)
    .delay(0.16).delayfeedback(0.18).delaysync(1 / 4)

const bass = (p) =>
  note(p).s("sine").lpf(280).attack(0.7).decay(0.2).sustain(0.78).release(1.6)
    .gain(0.24).orbit(4).room(0.2).roomsize(1.4).roomfade(1.2)

const air = (p) =>
  s(p).lpf(800).hpf(300).gain(0.01).orbit(4).room(0.35).roomsize(1.8)

/* -------------------------------------------------------------- layers */
const padLayer = pad(ch)
const padWarmLayer = padWarm("<[f2,c3] [f2,c3] [g2,d3] [a2,e3] [bb2,f3] [f2,c3] [c3,g3] [f2,c3] [d3,a3] [bb2,f3] [c3,g3] [f2,c3] [f2,c3] [g2,d3] [a2,e3] [bb2,f3] [f2,c3] [c3,g3] [d3,a3] [bb2,f3] [g2,d3] [c3,g3] [f2,c3] [f2,c3]>")
const melLayer = musicBox(mel)
const pianoLayer = piano("<~ ~ ~ ~ [f4@2 ~ a4 ~ c5@2 ~] ~ ~ ~ ~ [d4@2 ~ f4 ~ bb4@2 ~] ~ ~ ~ ~ ~ [f4@2 ~ a4 ~ c5@2 ~] ~ ~ ~ ~ [d4@2 ~ f4 ~ bb4@2 ~] ~ ~ ~>")
const bassLayer = bass("<f2 f2 g2 a2 bb1 f2 c2 f2 d2 bb1 c2 f2 f2 g2 a2 bb1 f2 c2 d2 bb1 g1 c2 f2 f2>")
const airLayer = air("pink")

/* ----------------------------------------------------------------- mix */
stack(padLayer, padWarmLayer, melLayer, pianoLayer, bassLayer, airLayer).postgain(0.84)
