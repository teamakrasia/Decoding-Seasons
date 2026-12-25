// @title Between Builds (Cutscene)
// @bpm 80
// @bars 12
// @tail 2
// @lufs -14
// @output cutscene.mp3
// @key F major
//
// Decoding Seasons — intro and post-level cutscene underscore. Soft, curious story bed:
// mallets/celesta melody, warm pad, gentle plucked ostinato, quiet bass, no drums.
// 12 bars (~36 s), loops cleanly under dialogue.
// Every mini-notation string is one complete double-quoted literal (never split with `+`).

setcpm(80 / 4)

/* ------------------------------------------------------------ harmony */
const ch = "<[f3,a3,c4] [e3,g3,c4] [f3,a3,d4] [f3,bb3,d4] [f3,bb3,d4] [g3,c4,e4] [e3,a3,c4] [f3,a3,d4] [f3,bb3,d4] [f3,a3,c4] [g3,bb3,d4] [g3,c4,e4]>"

/* ------------------------------------------------------------- melody */
const mel = "<[a4@2 c5 f5@2 c5@2 a4] [g4@2 c5 e5@2 c5@2 g4] [a4@2 d5 f5@2 e5@2 d5] [bb4@2 d5 f5@2 ~ d5 bb4] [d5@2 f5 bb5@2 f5@2 d5] [e5@2 g5 c6@2 g5@2 e5] [c5@2 e5 a5@2 g5@2 e5] [f5@2 e5 d5@2 a4@2 d5] [bb4@2 d5 f5@2 g5@2 f5] [a5@2 f5 c5@2 f5@2 a5] [g5@2 d5 bb4@2 d5@2 g5] [c6@2 g5 e5@2 g5@2 c6]>"

const arp = "<[f3 c4 f4 c4 f3 c4 f4 c4] [e3 c4 g4 c4 e3 c4 g4 c4] [f3 c4 a4 c4 f3 c4 a4 c4] [f3 bb3 d4 bb3 f3 bb3 d4 bb3] [f3 bb3 d4 bb3 f3 bb3 d4 bb3] [g3 c4 e4 c4 g3 c4 e4 c4] [e3 a3 c4 a3 e3 a3 c4 a3] [f3 a3 d4 a3 f3 a3 d4 a3] [f3 bb3 d4 bb3 f3 bb3 d4 bb3] [f3 a3 c4 a3 f3 a3 c4 a3] [g3 bb3 d4 bb3 g3 bb3 d4 bb3] [g3 c4 e4 c4 g3 c4 e4 c4]>"

/* --------------------------------------------------------- instruments */
const pad = (p) =>
  note(p).s("supersaw").lpf(1000).lpq(0.45).attack(0.65).decay(0.4).sustain(0.82).release(1.4)
    .gain(0.2).orbit(3).room(0.52).roomsize(3.0).roomfade(2.8)

const celesta = (p) =>
  note(p).s("sine").fm(1.15).fmh(2.7).attack(0.006).decay(0.55).sustain(0.04).release(0.16)
    .gain(0.5).orbit(2).room(0.46).roomsize(2.6).roomfade(2.4)
    .delay(0.22).delayfeedback(0.34).delaysync(3 / 16)

const pluck = (p) =>
  note(p).s("triangle").lpf(1600).attack(0.01).decay(0.2).sustain(0.06).release(0.08)
    .gain(0.26).orbit(4).room(0.4).roomsize(2.4).roomfade(2.2)
    .delay(0.16).delayfeedback(0.28).delaysync(3 / 16)

const bass = (p, rhythm) =>
  note(p).s("triangle").lpf(470).lpq(0.7).attack(0.03).decay(0.3).sustain(0.52).release(0.24)
    .gain(0.76).struct(rhythm)

/* -------------------------------------------------------------- layers */
const padLayer = pad(ch)
const melLayer = celesta(mel)
const arpLayer = pluck(arp)
const roots = "<f2 e2 f2 bb2 bb2 c2 a2 d2 bb2 f2 g2 c2>"
const bassLayer = bass(roots, "x ~ ~ ~ ~ ~ x ~")

/* ----------------------------------------------------------------- mix */
stack(padLayer, melLayer, arpLayer, bassLayer).postgain(0.84)
