// @title Patch Not Responding (Game Over)
// @bpm 84
// @bars 8
// @tail 2
// @lufs -14
// @output result-gameover.mp3
// @key A minor
//
// Decoding Seasons — Game Over result screen. Gentle downbeat: soft pad, electric-piano
// melody, sparse celesta answers, quiet bass and a muted slow heartbeat kick. 8 bars (~23 s).
// Every mini-notation string is one complete double-quoted literal (never split with `+`).

setcpm(84 / 4)

/* ------------------------------------------------------------ harmony */
const ch = "<[a3,c4,e4] [a3,c4,f4] [g3,c4,e4] [g3,b3,d4] [a3,c4,e4] [a3,c4,f4] [a3,d4,f4] [g#3,b3,e4]>"

/* ------------------------------------------------------------- melody */
const mel = "<[e5@2 ~ d5 c5 b4@2 ~ a4] [c5@2 a4@2 f4 a4 c5@2] [e5@2 c5@2 g4 c5 e5@2] [d5@2 b4@2 g4@2 ~ d5] [e5@2 d5 c5 b4 a4@2 ~] [a4@2 c5@2 f5@2 e5 d5] [d5@2 a4@2 f4 a4 d5@2] [e5@2 b4@2 g#4@2 ~ b4]>"

const answers = "<[~ ~ ~ ~ a5@2 ~ g5 e5] [~ ~ ~ ~ c6@2 ~ a5 f5] [~ ~ ~ ~ g5@2 ~ e5 c5] [~ ~ ~ ~ b4@2 ~ d5 b4] [~ ~ ~ ~ a5@2 ~ g5 e5] [~ ~ ~ ~ c6@2 ~ a5 f5] [~ ~ ~ ~ d5@2 ~ a4 f4] [~ ~ ~ ~ b4@2 ~ g#4 e4]>"

/* --------------------------------------------------------- instruments */
const pad = (p) =>
  note(p).s("supersaw").lpf(880).lpq(0.45).attack(0.5).decay(0.4).sustain(0.82).release(1.25)
    .gain(0.24).orbit(3).room(0.5).roomsize(3.0).roomfade(2.8)

const ep = (p) =>
  note(p).s("sine").fm(0.7).fmh(2).attack(0.014).decay(0.42).sustain(0.14).release(0.26)
    .lpf(2400).gain(0.66).orbit(2).room(0.4).roomsize(2.5).roomfade(2.3)
    .delay(0.18).delayfeedback(0.3).delaysync(3 / 16)

const celesta = (p) =>
  note(p).s("sine").fm(1.2).fmh(2.7).attack(0.005).decay(0.4).sustain(0).release(0.12)
    .gain(0.36).orbit(4).room(0.5).roomsize(2.8).roomfade(2.6)
    .delay(0.22).delayfeedback(0.34).delaysync(3 / 16)

const bass = (p, rhythm) =>
  note(p).s("triangle").lpf(460).lpq(0.7).attack(0.03).decay(0.32).sustain(0.5).release(0.24)
    .gain(0.55).struct(rhythm)

const heartbeat = (rhythm) => s("sbd").struct(rhythm).decay(0.3).penv(16).lpf(190).gain(0.18)

/* -------------------------------------------------------------- layers */
const padLayer = pad(ch)
const epLayer = ep(mel)
const celestaLayer = celesta(answers)
const roots = "<a2 f2 c2 g2 a2 f2 d2 e2>"
const bassLayer = bass(roots, "x ~ ~ ~ x ~ ~ ~")
const kickLayer = heartbeat("x ~ ~ ~ ~ ~ ~ ~")

/* ----------------------------------------------------------------- mix */
stack(padLayer, epLayer, celestaLayer, bassLayer, kickLayer).postgain(0.86)
