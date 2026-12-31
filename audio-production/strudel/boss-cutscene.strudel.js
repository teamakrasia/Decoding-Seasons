// @title The Error Speaks (Boss Cutscene)
// @bpm 86
// @bars 24
// @tail 2
// @lufs -14
// @output boss-cutscene.mp3
// @key A minor
//
// Decoding Seasons - boss cutscene underscore (boss-intro / boss-last-hp / definition).
// Tense, lonely, broken-machine melancholy for The Error (an unfinished season in Core.dll).
// Low analog-synth drone, sparse detuned music-box motif that hesitates/skips a beat,
// subtle bitcrushed glitch/vinyl tick texture. No heavy drums; headroom for dialogue.
// 24 bars (~67 s), loops cleanly. Built-in synth/noise only (offline renderer compatible).
// Every mini-notation string is one complete double-quoted literal (never split with `+`).

setcpm(86 / 4)

/* ------------------------------------------------------------ harmony */
const ch = "<[a1,e2,a2] [a1,e2,a2] [f1,c2,f2] [e1,b1,e2] [a1,e2,a2] [a1,e2,a2] [d2,a2,d3] [e1,b1,e2] [a1,e2,a2] [a1,e2,a2] [f1,c2,f2] [e1,b1,e2] [a1,e2,a2] [c2,g2,c3] [d2,a2,d3] [e1,b1,e2] [a1,e2,a2] [a1,e2,a2] [f1,c2,f2] [e1,b1,e2] [a1,e2,a2] [d2,a2,d3] [f1,c2,f2] [e1,b1,e2]>"

/* ------------------------------------------------------------- melody */
// Sparse fragile music-box phrases. Rests create hesitation / skipped beats.
const mel = "<~ ~ ~ ~ [a4@2 ~ c5 ~ e5@2 ~ ~] [~ b4@2 ~ c5@2 ~ a4 ~] [~ ~ e5@2 ~ c5@2 ~ ~] [~ b4@2 ~ ~ g4@2 ~ a4] [a4@2 ~ c5 ~ e5@2 ~ ~] [~ g4@2 ~ a4@2 ~ ~ b4] [~ ~ c5@2 ~ a4@2 ~ ~] [~ b4@2 ~ ~ ~ g#4@2 a4] [~ ~ ~ ~ a4@2 ~ c5 ~] [~ e5@2 ~ ~ c5@2 ~ b4] [~ ~ a4@2 ~ g4@2 ~ ~] [~ a4@2 ~ ~ ~ ~ ~ e4] [a4@2 ~ c5 ~ e5@2 ~ ~] [~ b4@2 ~ c5@2 ~ a4 ~] [~ ~ e5@2 ~ c5@2 ~ ~] [~ b4@2 ~ ~ g4@2 ~ a4] [~ ~ ~ ~ a4@2 ~ c5 ~] [~ e5@2 ~ ~ c5@2 ~ b4] [~ ~ a4@2 ~ f4@2 ~ ~] [~ g4@2 ~ ~ ~ e4@2 a4]>"

/* --------------------------------------------------------- instruments */
const drone = (p) =>
  note(p).s("sawtooth").lpf(420).lpq(2).lpenv(1.1).attack(0.9).decay(0.3).sustain(0.84).release(1.8)
    .gain(0.16).orbit(3).room(0.62).roomsize(3.2).roomfade(3.0)

const droneSub = (p) =>
  note(p).s("triangle").lpf(260).attack(1.0).decay(0.2).sustain(0.9).release(2.0)
    .gain(0.08).orbit(3).room(0.35).roomsize(2.4).roomfade(2.2)

const musicBox = (p) =>
  note(p).s("sine").fm(1.2).fmh(2.8).lpf(2800).attack(0.008).decay(0.95).sustain(0.03).release(0.4)
    .gain(0.5).orbit(2).room(0.52).roomsize(2.8).roomfade(2.6)
    .delay(0.2).delayfeedback(0.28).delaysync(3 / 16)

const celesta = (p) =>
  note(p).s("sine").fm(0.9).fmh(3.2).lpf(2400).attack(0.01).decay(0.7).sustain(0.02).release(0.32)
    .gain(0.2).orbit(2).room(0.55).roomsize(2.8).roomfade(2.6)
    .delay(0.18).delayfeedback(0.22).delaysync(1 / 4)

const glitch = (p) =>
  s(p).crush(4).lpf(1800).hpf(500).gain(0.032).orbit(4).room(0.18).roomsize(1.2)
    .pan(sine.range(0.3, 0.7).slow(3))

const tick = (p) =>
  s(p).crush(5).hpf(3000).lpf(6500).attack(0.001).decay(0.03).sustain(0).release(0.01)
    .gain(0.03).orbit(4).room(0.2).roomsize(1.0)

/* -------------------------------------------------------------- layers */
const droneLayer = drone(ch)
const droneSubLayer = droneSub("<a0 a0 f0 e0 a0 a0 d1 e0 a0 a0 f0 e0 a0 c1 d1 e0 a0 a0 f0 e0 a0 d1 f0 e0>")
const melLayer = musicBox(mel)
const celestaLayer = celesta("<~ ~ ~ ~ ~ ~ ~ ~ ~ [~ e4 ~ ~ ~ c5 ~ ~] ~ ~ ~ [~ ~ a4 ~ ~ ~ g4 ~] ~ ~ ~ ~ ~ [~ e4 ~ ~ ~ c5 ~ ~] ~ ~ ~ [~ ~ a4 ~ ~ ~ ~ ~]>")
const glitchLayer = glitch("<~ [pink ~] ~ ~ ~ ~ [pink ~] ~ ~ ~ ~ [pink ~] ~ [~ pink] ~ ~ ~ [pink ~] ~ ~ ~ ~ [pink ~] ~ ~ ~ ~ [pink ~] ~ [~ pink] ~ ~ ~ [pink ~] ~ [pink ~] ~ ~ [pink ~] ~ ~ ~ ~ [pink ~] ~ [~ pink] ~ ~>")
const tickLayer = tick("<~ ~ ~ white ~ ~ ~ ~ ~ ~ white ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ white ~ ~ ~ ~ white ~ ~ ~ ~ ~ ~ ~ white ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ white ~ ~ ~ ~>")

/* ----------------------------------------------------------------- mix */
stack(droneLayer, droneSubLayer, melLayer, celestaLayer, glitchLayer, tickLayer).postgain(0.84)
