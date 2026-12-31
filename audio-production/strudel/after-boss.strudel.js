// @title The Code Holds (After Boss)
// @bpm 78
// @bars 24
// @tail 2
// @lufs -14
// @output after-boss.mp3
// @key F major
//
// Decoding Seasons - post-boss epilogue underscore (Garbage Collector, after the fight).
// Gentle relief, quiet warmth, bittersweet resolution. The storm broke and the code holds.
// Soft warm Rhodes-like chords, airy celesta arpeggio nodding to Spring,
// gentle low bass hum resolving boss dissonance. Intimate, unhurried.
// 24 bars (~74 s), loops cleanly and bridges naturally into ending.mp3.
// Built-in synth/noise only (offline renderer compatible).
// Every mini-notation string is one complete double-quoted literal (never split with `+`).

setcpm(78 / 4)

/* ------------------------------------------------------------ harmony */
const ch = "<[f3,a3,c4,e4] [f3,a3,c4,e4] [a2,c3,e3,a3] [bb2,d3,f3,a3] [c3,e3,g3,bb3] [f3,a3,c4,e4] [d3,f3,a3,c4] [g2,bb2,d3,f3] [c3,e3,g3,c4] [f3,a3,c4,e4] [a2,c3,e3,a3] [bb2,d3,f3,a3] [c3,e3,g3,bb3] [f3,a3,c4,e4] [bb2,d3,f3,a3] [c3,e3,g3,c4] [f3,a3,c4,e4] [a2,c3,e3,a3] [bb2,d3,f3,a3] [c3,e3,g3,bb3] [d3,f3,a3,c4] [bb2,d3,f3,a3] [c3,e3,g3,c4] [f3,a3,c4,e4]>"

/* ------------------------------------------------------------- melody */
const mel = "<[c5@2 ~ e5 ~ a4@2 ~] [~ a4@2 ~ c5@2 ~ f5] [e5@2 ~ c5 ~ a4@2 ~] [d5@2 ~ f5 ~ bb4@2 ~] [e5@2 ~ g5 ~ c5@2 ~] [f5@2 ~ a5 ~ c5@2 ~] [d5@2 ~ f5 ~ a4@2 ~] [g4@2 ~ bb4 ~ d5@2 ~] [c5@2 ~ e5 ~ g5@2 ~] [a5@2 ~ f5 ~ c5@2 ~] [e5@2 ~ c5 ~ a4@2 ~] [d5@2 ~ f5 ~ bb4@2 ~] [e5@2 ~ c5 ~ g4@2 ~] [f5@2 ~ a4 ~ c5@2 ~] [d5@2 ~ f5 ~ a5@2 ~] [g5@2 ~ e5 ~ c5@2 ~] [a5@2 ~ f5 ~ c5@2 ~] [e5@2 ~ c5 ~ a4@2 ~] [d5@2 ~ f5 ~ bb4@2 ~] [e5@2 ~ g5 ~ c5@2 ~] [f5@2 ~ d5 ~ a4@2 ~] [d5@2 ~ f5 ~ bb4@2 ~] [c5@2 ~ e5 ~ g4@2 ~] [f4@2 ~ a4 ~ c5@2 ~]>"

/* --------------------------------------------------------------- arp */
const arp = "<[f4 c5 f5 c5 a4 c5 f5 c5] [f4 c5 f5 c5 a4 c5 f5 c5] [e4 a4 c5 a4 e5 a4 c5 a4] [d4 bb4 d5 bb4 f5 bb4 d5 bb4] [e4 c5 e5 c5 g5 c5 e5 c5] [f4 c5 f5 c5 a4 c5 f5 c5] [d4 a4 d5 a4 f5 a4 d5 a4] [d4 bb4 d5 bb4 g4 bb4 d5 bb4] [e4 c5 e5 c5 g4 c5 e5 c5] [f4 c5 f5 c5 a5 c5 f5 c5] [e4 a4 c5 a4 e5 a4 c5 a4] [d4 bb4 d5 bb4 f5 bb4 d5 bb4] [e4 c5 e5 c5 g5 c5 e5 c5] [f4 c5 f5 c5 a4 c5 f5 c5] [d4 bb4 d5 bb4 f5 bb4 d5 bb4] [e4 c5 e5 c5 g4 c5 e5 c5] [f4 c5 f5 c5 a4 c5 f5 c5] [e4 a4 c5 a4 e5 a4 c5 a4] [d4 bb4 d5 bb4 f5 bb4 d5 bb4] [e4 c5 e5 c5 g5 c5 e5 c5] [d4 a4 d5 a4 f5 a4 d5 a4] [d4 bb4 d5 bb4 f4 bb4 d5 bb4] [e4 c5 e5 c5 g4 c5 e5 c5] [f4 c5 f5 c5 a4 c5 f5 c5]>"

/* --------------------------------------------------------- instruments */
const rhodes = (p) =>
  note(p).s("sine").fm(0.6).fmh(2).attack(0.35).decay(0.3).sustain(0.6).release(1.8)
    .lpf(1800).gain(0.32).orbit(3).room(0.55).roomsize(3.0).roomfade(2.8)

const piano = (p) =>
  note(p).s("triangle").velocity(0.45).attack(0.02).decay(0.45).sustain(0.2).release(1.2)
    .lpf(3200).gain(0.28).orbit(2).room(0.5).roomsize(2.8).roomfade(2.4)
    .delay(0.18).delayfeedback(0.2).delaysync(3 / 16)

const celesta = (p) =>
  note(p).s("sine").fm(1.1).fmh(2.6).lpf(4200).attack(0.01).decay(0.6).sustain(0.03).release(0.8)
    .gain(0.18).orbit(2).room(0.58).roomsize(2.8).roomfade(2.6)
    .delay(0.16).delayfeedback(0.22).delaysync(1 / 4)

const bass = (p) =>
  note(p).s("sine").lpf(320).attack(0.6).decay(0.2).sustain(0.75).release(1.4)
    .gain(0.34).orbit(4).room(0.22).roomsize(1.6).roomfade(1.4)

const air = (p) =>
  s(p).lpf(900).hpf(300).gain(0.012).orbit(4).room(0.35).roomsize(1.8)

/* -------------------------------------------------------------- layers */
const chordLayer = rhodes(ch)
const melLayer = piano(mel)
const arpLayer = celesta(arp)
const bassLayer = bass("<f2 f2 a1 bb1 c2 f2 d2 g1 c2 f2 a1 bb1 c2 f2 bb1 c2 f2 a1 bb1 c2 d2 bb1 c2 f2>")
const airLayer = air("pink")

/* ----------------------------------------------------------------- mix */
stack(chordLayer, melLayer, arpLayer, bassLayer, airLayer).postgain(0.84)
