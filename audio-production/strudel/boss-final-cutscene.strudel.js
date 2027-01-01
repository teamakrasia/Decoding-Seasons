// @title The Error Surges (Boss Final Form)
// @bpm 140
// @bars 24
// @tail 2
// @lufs -14
// @output boss-final-cutscene.mp3
// @key D minor / Phrygian
//
// Decoding Seasons - 1 HP final-form transition (boss-last-hp). The arena breaks apart
// into all five seasons at once. Fast, tense build: pulsing low synth bass, crisp
// glitch/stutter percussion, rising dissonant chiptune arpeggios, sharp dramatic hits.
// 24 bars (~41 s), loopable. Built-in synth/noise only (offline renderer compatible).
// Every mini-notation string is one complete double-quoted literal (never split with `+`).

setcpm(140 / 4)

const form = (intro, a, b, a2, brk, fin) =>
  arrange([4, intro], [4, a], [4, b], [4, a2], [4, brk], [4, fin])

/* ------------------------------------------------------------ harmony */
const chIntro = "<[d2,d3] [d2,d3] [eb2,eb3] [d2,d3]>"
const chA = "<[d2,d3] [eb2,eb3] [d2,d3] [a1,a2]>"
const chB = "<[bb1,bb2] [c2,c3] [d2,d3] [eb2,eb3]>"
const chA2 = "<[d2,d3] [eb2,eb3] [f2,f3] [a1,a2]>"
const chBrk = "<[d2,d3] [d2,d3] [eb2,eb3] [a1,a2]>"
const chFin = "<[d2,d3] [f2,f3] [eb2,eb3] [a1,a2]>"

/* -------------------------------------------------------------- riffs */
const arpIntro = "<[d4 f4 a4 d5 a4 f4 d4 f4] [d4 f4 a4 d5 a4 f4 d4 f4] [eb4 g4 bb4 eb5 bb4 g4 eb4 g4] [d4 f4 a4 d5 c5 a4 f4 d4]>"
const arpA = "<[d4 f4 a4 d5 a4 f4 d4 f4] [eb4 g4 bb4 eb5 bb4 g4 eb4 g4] [d4 f4 a4 d5 a4 f4 d4 f4] [a3 c#4 e4 a4 e4 c#4 a3 c#4]>"
const arpB = "<[bb3 d4 f4 bb4 f4 d4 bb3 d4] [c4 e4 g4 c5 g4 e4 c4 e4] [d4 f4 a4 d5 a4 f4 d4 f4] [eb4 g4 bb4 eb5 bb4 g4 eb4 g4]>"
const arpA2 = "<[d4 f4 a4 d5 f5 d5 a4 f4] [eb4 g4 bb4 eb5 g5 eb5 bb4 g4] [f4 a4 c5 f5 c5 a4 f4 a4] [a3 c#4 e4 a4 c#5 a4 e4 c#4]>"
const arpBrk = "<[d5 ~ a4 ~ d5 ~ f5 ~] [d5 ~ a4 ~ eb5 ~ d5 ~] [eb5 ~ bb4 ~ eb5 ~ g5 ~] [a4 ~ c#5 ~ e5 ~ a5 ~]>"
const arpFin = "<[d5 f5 a5 d6 a5 f5 d5 f5] [f5 a5 c6 f6 c6 a5 f5 a5] [eb5 g5 bb5 eb6 bb5 g5 eb5 g5] [a4 c#5 e5 a5 c#6 a5 e5 c#5]>"

/* --------------------------------------------------------- instruments */
const bass = (p) =>
  note(p).s("sawtooth").lpf(260).lpq(3).attack(0.01).decay(0.12).sustain(0.7).release(0.08)
    .gain(0.62).orbit(4)

const pulseBass = (p) =>
  note(p).s("pulse").lpf(420).attack(0.005).decay(0.08).sustain(0.45).release(0.04)
    .gain(0.18).orbit(4)

const arpSynth = (p) =>
  note(p).s("square").lpf(2200).lpq(1.2).attack(0.003).decay(0.08).sustain(0.18).release(0.04)
    .gain(0.2).orbit(2).room(0.18).roomsize(1.2)
    .delay(0.12).delayfeedback(0.18).delaysync(1 / 16)

const rise = (p) =>
  note(p).s("supersaw").lpf(sine.range(900, 3200).slow(4)).lpq(2).attack(0.08).decay(0.2).sustain(0.5).release(0.3)
    .gain(0.11).orbit(3).room(0.28).roomsize(1.8).roomfade(1.4)

const hit = (p) =>
  note(p).s("sawtooth").lpf(900).attack(0.001).decay(0.18).sustain(0.08).release(0.12)
    .gain(0.1).orbit(3).room(0.2).roomsize(1.2)

const kick = (p) =>
  s(p).gain(0.34).orbit(1).room(0.04).roomsize(0.6)

const snare = (p) =>
  s(p).crush(3).hpf(900).lpf(5200).attack(0.001).decay(0.08).sustain(0).release(0.03)
    .gain(0.12).orbit(1).room(0.1).roomsize(0.8)

const hat = (p) =>
  s(p).crush(4).hpf(4500).lpf(9000).attack(0.001).decay(0.025).sustain(0).release(0.01)
    .gain(0.09).orbit(1).pan(sine.range(0.35, 0.65).fast(2))

const glitch = (p) =>
  s(p).crush(2).hpf(700).lpf(6000).attack(0.001).decay(0.04).sustain(0).release(0.02)
    .gain(0.06).orbit(1).pan(sine.range(0.2, 0.8).fast(3))

/* -------------------------------------------------------------- layers */
const bassLayer = bass(form(chIntro, chA, chB, chA2, chBrk, chFin)).struct("x ~ x ~ x ~ x ~")
const pulseLayer = pulseBass(form(chIntro, chA, chB, chA2, chBrk, chFin)).struct("x*8")
const arpLayer = arpSynth(form(arpIntro, arpA, arpB, arpA2, arpBrk, arpFin))
const riseLayer = rise(form("<[d3,f3,a3] [d3,f3,a3] [eb3,g3,bb3] [d3,f3,a3]>", "<[d3,f3,a3] [eb3,g3,bb3] [d3,f3,a3] [a2,c#3,e3]>", "<[bb2,d3,f3] [c3,e3,g3] [d3,f3,a3] [eb3,g3,bb3]>", "<[d3,f3,a3] [eb3,g3,bb3] [f3,a3,c4] [a2,c#3,e3]>", "<[d3,f3,a3] [d3,f3,a3] [eb3,g3,bb3] [a2,c#3,e3]>", "<[d3,f3,a3] [f3,a3,c4] [eb3,g3,bb3] [a2,c#3,e3]>"))
const hitLayer = hit(form("<d4 ~ ~ ~ ~ ~ ~ ~>", "<d4 ~ ~ ~ a4 ~ ~ ~>", "<bb4 ~ ~ ~ c5 ~ ~ ~>", "<d5 ~ ~ ~ a4 ~ ~ ~>", "<d5 ~ ~ ~ d5 ~ ~ ~>", "<d5 ~ a4 ~ eb5 ~ a4 ~>"))

const kickLayer = kick(form("sbd ~ ~ ~ sbd ~ ~ ~", "sbd ~ ~ ~ sbd ~ ~ ~", "sbd ~ ~ ~ sbd ~ ~ ~", "sbd ~ ~ ~ sbd ~ ~ ~", "sbd ~ ~ ~ sbd ~ sbd ~", "sbd ~ ~ ~ sbd ~ ~ ~"))
const snareLayer = snare(form("~ ~ ~ ~ white ~ ~ ~", "~ ~ ~ ~ white ~ ~ ~", "~ ~ ~ ~ white ~ ~ [white ~]", "~ ~ ~ ~ white ~ ~ ~", "~ ~ white ~ ~ ~ white ~", "~ ~ ~ ~ white ~ [white white] ~"))
const hatLayer = hat(form("white*8", "white*8", "white*8", "white*8", "white*4", "white*8"))
const glitchLayer = glitch(form("~ [pink ~] ~ ~ ~ ~ [white ~] ~", "~ [pink ~] ~ white ~ ~ [white ~] ~", "[pink ~] ~ [white ~] ~ ~ [pink ~] ~ white", "~ [pink white] ~ ~ [white ~] ~ [pink ~] ~", "pink ~ white ~ pink ~ white ~", "[pink white] ~ [white pink] ~ [pink ~] white [white pink] ~"))

/* ----------------------------------------------------------------- mix */
stack(bassLayer, pulseLayer, arpLayer, riseLayer, hitLayer, kickLayer, snareLayer, hatLayer, glitchLayer).postgain(0.62)
