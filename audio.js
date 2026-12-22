// All sound. Music and effects are played by a small built-in synthesizer; only the
// announcer is recorded (voice/*.mp3).
const Sound = (() => {
  let ctx, master, musicBus, fxBus, verb, noiseBuf, hitBus, timer, song = null, step = 0, nextT = 0, fighting = false, arena = "savanna";
  const on = {music: true, fx: true}, voices = {};
  try { Object.assign(on, JSON.parse(localStorage.getItem("biomia-sound") || "{}")); } catch {}
  const VOL = {music: .5, fx: .8};

  function init() { // browsers only allow sound after a click or key press
    if (ctx) { if (ctx.state === "suspended" && !document.hidden) ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    build(new AC());
    timer = setInterval(schedule, 40); nextT = ctx.currentTime + .1;
    for (const k of ["3", "2", "1", "fight"]) load(k);
  }
  function build(c) {
    ctx = c;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = .9; master.connect(comp);
    musicBus = ctx.createGain(); musicBus.gain.value = on.music ? VOL.music : 0; musicBus.connect(master);
    fxBus = ctx.createGain(); fxBus.gain.value = on.fx ? VOL.fx : 0; fxBus.connect(master);
    // Hits run through overdrive for grit, plus one quick echo for size
    hitBus = ctx.createWaveShaper(); const curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) curve[i] = Math.tanh((i / 511.5 - 1) * 3.2); hitBus.curve = curve; hitBus.oversample = "2x";
    const hg = ctx.createGain(), echo = ctx.createDelay(.2), eg = ctx.createGain(); hg.gain.value = 1.4; echo.delayTime.value = .062; eg.gain.value = .22; hitBus.connect(hg).connect(fxBus); hg.connect(echo).connect(eg).connect(fxBus);
    const n = ctx.sampleRate; noiseBuf = ctx.createBuffer(1, n * 2, n); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = ctx.createBuffer(2, n * 2.4, n); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3.2; }
    verb = ctx.createConvolver(); verb.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .32; verb.connect(wet).connect(musicBus);
  }

  // ---- Building blocks ----
  let boost = 1, warp = null; // stretches a special-move sound to the speed of the animation
  const at = t => warp ? warp.b + (t - warp.b) * warp.k : t;
  const env = (t, a, peak, d, bus) => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak * boost, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.connect(bus); return g; };
  function tone(t, f0, f1, d, peak, type = "sine", {bus = fxBus, a = .005, lp, vib} = {}) {
    t = at(t); const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + a + d);
    if (vib) { const l = ctx.createOscillator(), g = ctx.createGain(); l.frequency.value = vib[0]; g.gain.value = vib[1]; l.connect(g).connect(o.frequency); l.start(t); l.stop(t + a + d); }
    let e = env(t, a, peak, d, bus); if (lp) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(lp[0], t); f.frequency.exponentialRampToValueAtTime(lp[1], t + a + d); f.connect(e); e = f; }
    o.connect(e); o.start(t); o.stop(t + a + d + .02);
  }
  function noise(t, f0, f1, d, peak, type = "bandpass", {q = 1, bus = fxBus, a = .004} = {}) {
    t = at(t); const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d);
    s.connect(f).connect(env(t, a, peak, d, bus)); s.start(t, Math.random()); s.stop(t + a + d + .02);
  }

  // ---- Music ----
  const INST = {
    pluck: (t, f, d, v) => { tone(t, f, f, .5, .2 * v, "sawtooth", {bus: musicBus, lp: [f * 7, f * 1.2]}); tone(t, f * 2, f * 2, .18, .07 * v, "triangle", {bus: verb}); },
    marimba: (t, f, d, v) => { tone(t, f, f, .42, .34 * v, "sine", {bus: musicBus, a: .002}); tone(t, f * 4, f * 4, .09, .1 * v, "sine", {bus: musicBus, a: .001}); tone(t, f, f, .3, .1 * v, "sine", {bus: verb}); },
    flute: (t, f, d, v) => { for (const b of [musicBus, verb]) tone(t, f, f, d * 1.05, .17 * v, "triangle", {bus: b, a: .05, vib: [5.2, f * .008]}); noise(t, f * 2, f * 2, .12, .025 * v, "bandpass", {bus: musicBus, q: 3}); },
    bell: (t, f, d, v) => { for (const [m, g, l] of [[1, .15, 1.8], [2.76, .055, 1.1], [5.4, .025, .5]]) for (const b of [musicBus, verb]) tone(t, f * m, f * m, l, g * v, "sine", {bus: b, a: .003}); },
    brass: (t, f, d, v) => { for (const x of [.996, 1.004]) tone(t, f * x, f * x, d, .085 * v, "sawtooth", {bus: musicBus, a: .04, lp: [f * 5, f * 1.8]}); tone(t, f, f, d, .06 * v, "sawtooth", {bus: verb, a: .05, lp: [f * 3, f]}); },
    harp: (t, f, d, v) => { tone(t, f, f, .9, .2 * v, "triangle", {bus: musicBus, a: .003}); tone(t, f, f, .7, .12 * v, "sine", {bus: verb}); },
    pad: (t, fs, d, v) => { for (const f of fs) for (const x of [.995, 1.005]) { tone(t, f * x, f * x, d * 1.1, .026 * v, "sawtooth", {bus: musicBus, a: .35, lp: [900, 600]}); tone(t, f * x, f * x, d, .014 * v, "sawtooth", {bus: verb, a: .4, lp: [1200, 700]}); } },
    bass: (t, f, d, v) => tone(t, f, f, d, .3 * v, "triangle", {bus: musicBus, a: .01})
  };
  const DRUM = {
    k: t => { tone(t, 130, 42, .2, .55, "sine", {bus: musicBus, a: .002}); }, t: t => { tone(t, 190, 95, .22, .32, "sine", {bus: musicBus, a: .002}); noise(t, 900, 400, .05, .08, "bandpass", {bus: musicBus}); },
    T: t => { tone(t, 95, 48, .5, .6, "sine", {bus: musicBus, a: .003}); noise(t, 300, 120, .18, .2, "lowpass", {bus: verb}); }, s: t => { noise(t, 2200, 1500, .13, .22, "bandpass", {bus: musicBus, q: .6}); tone(t, 220, 150, .09, .12, "triangle", {bus: musicBus}); },
    h: t => noise(t, 7500, 8500, .045, .07, "highpass", {bus: musicBus}), x: t => noise(t, 5200, 4200, .07, .08, "bandpass", {bus: musicBus, q: 2}), r: t => tone(t, 1250, 900, .04, .11, "square", {bus: musicBus, a: .001}), b: t => { for (const f of [3300, 4700, 6100]) tone(t, f, f, .1, .018, "square", {bus: musicBus, a: .001}); }
  };
  // Melodies: 8 bars of 8 half-beats. Numbers are scale steps, "-" holds, "." rests.
  const SONGS = {
    desert: {bpm: 104, root: 50, scale: [0,1,4,5,7,8,10], chords: [0,0,1,0,3,0,6,0], lead: "pluck", second: "flute", mel: "4 - 5 4 3 2 3 - |4 5 4 3 2 1 0 - |1 - 2 3 4 3 2 1 |0 - - - . 4 5 6 |7 - 6 5 6 5 4 - |4 5 4 3 2 - 4 - |6 5 4 3 2 1 2 3 |0 - - - . . . . ", drums: "k..r..k.t..r.r..", fight: "k.hrk.htk.hrt.tt", bass: "x...x.x.", pad: 1},
    savanna: {bpm: 112, root: 53, scale: [0,2,4,5,7,9,11], chords: [0,3,4,0,5,3,4,0], lead: "marimba", second: "flute", mel: "4 . 4 5 4 2 0 . |3 . 5 7 5 3 . . |4 . 6 8 6 4 . 4 |2 - 0 - . . 0 1 |2 . 4 5 7 5 4 . |5 - 3 - 0 1 3 . |4 6 4 3 1 . 4 . |0 - - - . . . . ", drums: "k.xxt.x.k.xxt.tx", fight: "kxxtkxtxkxxtttsx", bass: "x..x..x.", arp: "marimba"},
    rainforest: {bpm: 100, root: 45, scale: [0,2,3,5,7,9,10], chords: [0,3,0,6,2,3,6,0], lead: "flute", second: "marimba", mel: "7 - - 8 9 - 8 7 |5 - 7 - 5 - 3 - |4 - - 5 7 - 4 2 |3 - 1 - - - . . |9 - 8 - 7 - 6 - |5 - 7 - 10 - 9 - |8 - 6 - 5 - 3 - |4 - - - - - . . ", drums: "k..xr.x.k..xr.xx", fight: "k.xtk.xtk.xttrtx", bass: "x.x..x..", arp: "marimba"},
    mangrove: {bpm: 88, root: 40, scale: [0,2,3,5,7,8,10], chords: [0,0,3,0,5,3,4,0], lead: "harp", second: "pluck", mel: "7 . 6 . 4 - . 2 |3 . 2 . 0 - - . |5 . 7 . 8 . 7 5 |4 - - - . . . . |9 - 7 . 5 . 7 . |8 - 7 . 5 - 3 . |4 . 6 . 8 . 6 4 |7 - - - . . . . ", drums: "k...x..xk.k.x..r", fight: "k.xxs.xkk.xxs.tt", bass: "x..xx...", pad: 1, up: 12},
    boreal: {bpm: 92, root: 50, scale: [0,2,3,5,7,8,10], chords: [0,5,2,6,3,0,4,0], lead: "flute", second: "bell", mel: "4 - 2 - 4 5 4 - |7 - 5 - 4 - 2 - |4 - 6 - 8 - 6 4 |5 - 3 - 1 - . . |3 - 5 - 7 - 8 - |9 - 7 - 4 - 2 - |6 - 5 4 3 - 1 - |0 - - - - - . . ", drums: "b.b.b.b.b.b.b.b.", fight: "k.b.s.b.k.k.s.bs", bass: "x...x...", pad: 1, up: 12},
    tundra: {bpm: 98, root: 43, scale: [0,2,3,5,7,8,10], chords: [0,5,6,0,3,5,4,0], lead: "brass", second: "flute", mel: "0 - - 2 4 - - 4 |5 - 4 2 0 - 2 - |1 - 3 - 6 - 5 - |4 - - - . . 4 5 |7 - - 7 5 - 3 - |5 - 7 - 9 - 7 - |8 - 6 - 4 - 6 - |7 - - - - - . . ", drums: "T.......T...t...", fight: "T.t.T.ttT.t.sTtt", bass: "x..xx.x.", pad: 1, up: 12},
    arctic: {bpm: 78, root: 47, scale: [0,2,4,6,7,9,11], chords: [0,1,0,4,5,1,4,0], lead: "bell", second: "flute", mel: "4 - - 7 - - 9 - |8 - - 5 - - . . |4 - 6 - 7 - 9 - |11 - - - 8 - . . |9 - - 7 - - 5 - |3 - 5 - 8 - - - |6 - 8 - 4 - - - |7 - - - - - . . ", drums: "b.......b...b...", fight: "T..bs..bT.T.s.bb", bass: "x.......", pad: 1, up: 12},
    marine: {bpm: 84, root: 51, scale: [0,2,4,5,7,9,11], chords: [0,5,3,4,2,5,1,4], lead: "bell", second: "harp", mel: "6 - 4 - 2 - 4 - |7 - 6 - 4 - - - |5 - 7 - 9 - 7 - |8 - - - 6 - . . |8 - 6 - 4 - 6 - |9 - 7 - 5 - - - |3 - 5 - 7 - 8 - |6 - - - 4 - . . ", drums: "k.....x.k.....x.", fight: "k.x.s.x.kkx.s.xx", bass: "x.....x.", pad: 1, arp: "harp"}
  };
  const hz = m => 440 * 2 ** ((m - 69) / 12), note = (s, deg, up = 0) => hz(s.root + up + s.scale[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7));
  function playStep(s, n, t, len) { // n counts sixteenth notes
    const bar = (n / 16 | 0) % 16, b = bar % 8, i = n % 16, ch = s.chords[b], pass2 = bar >= 8;
    const dr = (fighting ? s.fight : s.drums)[i]; DRUM[dr]?.(t);
    if (i % 2 === 0) {
      const e = i / 2, mel = s.bars[b];
      if (/\d/.test(mel[e])) { let d = 1; while (mel[e + d] === "-") d++; INST[pass2 ? s.second : s.lead](t, note(s, +mel[e], 12 + (s.up || 0)), d * len * 2, 1); }
      if (s.bass[e] === "x" || fighting && e % 2 === 0) INST.bass(t, note(s, ch, s.root > 48 ? -12 : 0), len * 2.6, 1);
      if (s.arp) INST[s.arp](t, note(s, ch + [0, 2, 4, 7, 4, 2, 4, 2][e], 12), len, .32);
    }
    if (i === 0 && s.pad) INST.pad(t, [0, 2, 4].map(k => note(s, ch + k, 12)), len * 16, 1);
  }
  function schedule() {
    if (!ctx || ctx.state !== "running") return;
    if (!on.music) { nextT = ctx.currentTime + .1; return; }
    if (nextT < ctx.currentTime) nextT = ctx.currentTime + .05;
    const s = SONGS[arena]; s.bars ||= s.mel.split("|").map(b => b.trim().split(/\s+/));
    while (nextT < ctx.currentTime + .22) { const len = 15 / (s.bpm * (fighting ? 1.18 : 1)); playStep(s, step++, nextT, len); nextT += len; }
  }
  const ramp = (bus, v, s = .25) => { bus.gain.cancelScheduledValues(ctx.currentTime); bus.gain.setTargetAtTime(v, ctx.currentTime, s / 3); };

  // ---- Voices of the creatures: [pitch, growl] ----
  const CRY = {miratosaur:[95,.5], kookiki:[430,.1], fatiti:[190,.3], duneward:[130,.4], cactusan:0, anatosaur:[300,.3], platyroll:[120,.6], minhaha:[260,.7], dobingocat:[380,.3], sassyslath:[240,.9], liatosaur:[210,.3], kookoodo:[520,.4], chromakeko:[560,.2], bluffy:[340,.3], bikiki:[480,.2], branchill:[170,.6], sayakofish:[330,.8], pouchawk:[600,.5], deansfrog:[110,.8], verdospin:0, ponpon:[150,.3], albert:[160,.6], frostraig:[140,.8], presprincess:[410,.4], skillet:[450,.7], grory:0, luminox:[75,.9]};
  // Recorded voices: a = medium, b = small and bright, g = big and gruff. Each creature gets its own pitch.
  const PLANT = {cactusan: ["g", .8], verdospin: ["b", .72], grory: ["g", .66]};
  const voiceOf = id => { const c = CRY[id]; if (!c) return PLANT[id] || ["g", .75]; const [p, growl] = c, set = growl >= .5 ? "g" : p > 300 ? "b" : "a", mid = {a: 220, b: 450, g: 190}[set]; return [set, Math.max(.7, Math.min(1.4, (p / mid) ** .4))]; };
  const KINDS = {grunt: 4, hya: 2, yell: 2}; let lastTake = "";
  function vocal(id, kind, vol, delay = 0) {
    if (!ready()) return; const [set, rate] = voiceOf(id); let n; do n = 1 + Math.random() * KINDS[kind] | 0; while (kind === "grunt" && set + n === lastTake); lastTake = set + n; // never the same grunt twice running
    const asked = ctx.currentTime; load(`${kind}-${set}${n}`).then(b => {
      if (!b || !ready() || ctx.currentTime - asked > .5) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate * (.96 + Math.random() * .08); g.gain.value = vol; s.connect(g).connect(fxBus); s.start(Math.max(ctx.currentTime, asked + delay));
    });
    if (!CRY[id]) { const t = asked + delay; for (let i = 0; i < 5; i++) tone(t + i * .035, 150 + i * 14, 90, .05, .16, "square", {lp: [900, 300]}); noise(t, 2600, 1400, .28, .12, "bandpass", {q: .7}); } // plants also creak and rustle
  }
  const cry = (id, hurt) => vocal(id, hurt ? "grunt" : "hya", hurt ? 1.25 : .8);
  const yell = id => { vocal(id, "yell", 1.35); if (ctx && on.music) { ramp(musicBus, VOL.music * .3, .05); setTimeout(() => on.music && ramp(musicBus, VOL.music, .8), 1500); } };
  const loadVoices = id => { if (!ctx) return; const [set] = voiceOf(id); for (const k in KINDS) for (let n = 1; n <= KINDS[k]; n++) load(`${k}-${set}${n}`); };

  // ---- Blows ----
// Arcade-style hits are stacked: a sharp snap, a distorted crack, a falling thump, a deep boom, then what the body is made of.
  const BODY = {
    fur: (t, p) => noise(t, 900 * p, 260, .13, .9, "lowpass"),
    armor: (t, p) => { for (const [f, d] of [[1240, .22], [1870, .16], [2790, .1]]) tone(t, f * p, f * p * .985, d, .22, "square", {lp: [5200, 1500], a: .001}); },
    wet: (t, p) => { noise(t, 700 * p, 2400, .12, .8, "bandpass", {q: 2.5}); tone(t + .03, 300 * p, 900, .07, .35); tone(t + .08, 420 * p, 1200, .05, .22); },
    wood: (t, p) => { tone(t, 520 * p, 340, .07, .7, "triangle", {a: .001}); tone(t + .012, 830 * p, 610, .05, .4, "triangle", {a: .001}); noise(t + .05, 3500, 1800, .16, .25, "highpass"); },
    skin: (t, p) => noise(t, 2400 * p, 1200, .05, .9, "bandpass", {q: 1.2, a: .001})
  };
  const body = tags => BODY[["armor", "wood", "wet", "fur"].find(k => tags.includes(k === "wood" ? "plant" : k)) || "skin"];
  function hit(strength, weak, tags = [], ko = false) {
    if (!ready()) return; const t = ctx.currentTime, p = .92 + Math.random() * .16, big = strength > .8, bus = hitBus; // slight pitch change, so no two hits match
    if (weak) { tone(t, 620 * p, 300, .09, .45, "triangle", {bus, a: .001}); noise(t, 1500, 500, .09, .5, "bandpass", {bus}); body(tags)(t, p); return; }
    noise(t, 7000, 3000, .025, 1.1, "highpass", {bus, a: .001});
    noise(t + .004, 2300 * p, 650, big ? .15 : .09, big ? 1.5 : 1.15, "bandpass", {q: .8, bus, a: .001});
    tone(t, 330 * p, 52, big ? .2 : .13, big ? 1.3 : 1, "triangle", {bus, a: .001});
    tone(t, 130 * p, big ? 34 : 48, big ? .42 : .2, big ? 1.1 : .75, "sine", {a: .003});
    body(tags)(t + .008, p);
    if (big) { noise(t + .05, 1300, 90, .5, .75, "lowpass", {bus}); noise(t + .075, 3200 * p, 900, .09, .9, "bandpass", {bus, a: .001}); } // second crack, then rumble
    if (ko) { tone(t + .05, 210, 24, 1.5, .55, "sine", {a: .005}); noise(t + .05, 2600, 60, 1.5, .5, "lowpass", {bus}); tone(t + .05, 880, 70, 1.1, .22, "sawtooth", {lp: [3000, 200], vib: [9, 25]}); }
    if (big && on.music) { ramp(musicBus, VOL.music * .3, .03); setTimeout(() => on.music && ctx && ramp(musicBus, VOL.music, .4), ko ? 700 : 220); } // the music ducks so the blow stands out
  }
  const whoosh = (t, d = .3, g = .3) => noise(t, 400, 2600, d, g, "bandpass", {q: 1.4, a: d * .5}), many = (n, gap, fn) => { for (let i = 0; i < n; i++) fn(i * gap, i); };
  const POWER = {
    water: t => { noise(t, 500, 3000, .7, .35, "bandpass", {a: .3}); many(9, .07, (o, i) => tone(t + .25 + o, 500 + Math.random() * 700, 1300 + i * 60, .07, .14)); noise(t + .85, 3200, 500, .5, .5); },
    sand: t => { many(3, .16, o => noise(t + o, 3000, 1500, .12, .3)); noise(t + .45, 1200, 4500, .6, .4, "bandpass", {q: .5, a: .25}); },
    trap: t => { noise(t, 160, 420, .6, .7, "lowpass", {a: .2}); many(6, .08, o => tone(t + o, 70, 50, .07, .4, "square", {lp: [300, 120]})); tone(t + .5, 900, 180, .12, .4, "square", {lp: [2500, 400]}); },
    spine: t => { tone(t, 200, 500, .4, .2, "sawtooth", {lp: [600, 2500]}); many(10, .035, (o, i) => noise(t + .45 + o, 5000 - i * 150, 2500, .06, .25, "bandpass", {q: 4})); },
    dash: t => many(3, .23, o => whoosh(t + o, .2, .5)),
    roll: t => { many(16, .055, (o, i) => tone(t + o, 90 + i * 5, 60, .05, .35, "triangle")); noise(t, 200, 700, .95, .35, "lowpass", {a: .5}); },
    night: t => { tone(t, 220, 110, 1, .2, "sine", {a: .3, vib: [6, 8]}); tone(t, 233, 116, 1, .14, "sine", {a: .3}); many(3, .06, o => noise(t + .72 + o, 6500, 2500, .1, .4, "bandpass", {q: 3})); },
    bite: t => { noise(t, 4500, 6000, .45, .16, "highpass", {a: .3}); many(2, .13, o => { tone(t + .5 + o, 1500, 300, .05, .4, "square", {lp: [4000, 600]}); noise(t + .5 + o, 3000, 700, .07, .5); }); },
    punch: t => { whoosh(t, .2, .3); [.42, .62, .84].forEach((o, i) => { tone(t + o, 200 - i * 20, 55, .12 + i * .08, .7); noise(t + o, 1500, 400, .07, .5); }); },
    stab: t => { many(4, .15, o => whoosh(t + o, .13, .25)); tone(t + .62, 1800, 500, .16, .25, "sawtooth", {lp: [5000, 1000]}); },
    claw: t => { whoosh(t, .4, .3); many(3, .07, o => noise(t + .5 + o, 7000, 2200, .11, .5, "bandpass", {q: 2.5})); },
    swing: t => { tone(t, 260, 620, .5, .16, "sine", {a: .2, vib: [9, 20]}); whoosh(t + .1, .5, .45); noise(t + .62, 2600, 1200, .2, .35); },
    electric: t => { many(16, .045, (o, i) => { tone(t + o, 900 + Math.random() * 2400, 120, .045, .2, "sawtooth"); }); many(3, .11, o => { noise(t + .42 + o, 9000, 1200, .16, .5, "bandpass", {q: .5}); tone(t + .42 + o, 2400, 60, .16, .28, "sawtooth"); }); },
    throw: t => many(7, .075, (o, i) => { tone(t + .1 + o, 500 + i * 60, 900 + i * 60, .07, .22); noise(t + .52 + o, 900, 300, .07, .4, "lowpass"); tone(t + .52 + o, 320, 120, .06, .25); }),
    toxin: t => { tone(t, 140, 420, .5, .3, "sine", {a: .1}); many(12, .065, o => tone(t + .7 + o, 180 + Math.random() * 300, 480 + Math.random() * 400, .06, .2)); noise(t + .75, 700, 250, .3, .6, "lowpass"); },
    wind: t => { noise(t, 300, 1500, .8, .6, "bandpass", {q: 2.5, a: .5}); noise(t + .3, 700, 2600, .8, .35, "bandpass", {q: 5, a: .4}); },
    ice: t => { noise(t, 250, 900, .6, .4, "lowpass", {a: .4}); many(9, .04, (o, i) => tone(t + .55 + o, 1900 + i * 330 * (i % 2 ? 1 : .7), 1800 + i * 300, .3, .1, "sine")); noise(t + .6, 8000, 5000, .25, .3, "highpass"); },
    ram: t => { many(4, .14, o => { tone(t + o, 85, 45, .09, .6); noise(t + o, 500, 200, .06, .3, "lowpass"); }); tone(t + .62, 120, 28, .6, .9); noise(t + .62, 1800, 120, .4, .6, "lowpass"); },
    root: t => { noise(t, 90, 320, 1, .8, "lowpass", {a: .4}); many(12, .06, o => tone(t + .2 + o, 130 + Math.random() * 90, 70, .05, .26, "square", {lp: [800, 200]})); },
    flash: t => { tone(t, 180, 1900, .75, .22, "sine", {a: .5}); tone(t, 270, 2850, .75, .1, "triangle", {a: .5}); for (const f of [1046, 1318, 1568, 2093]) tone(t + .72, f, f, .7, .12); noise(t + .72, 9000, 3000, .4, .25, "highpass"); }
  };
  // Evens out loudness: noisy, breathy moves come out quieter than thumps
  const LOUD = {water: 1.8, sand: 2.4, trap: 1.4, spine: 4, dash: 4, roll: 1.6, night: 1.6, stab: 2.8, claw: 2.8, swing: 2.4, throw: 1.6, toxin: 1.6, wind: 3.6, ice: 1.5, root: 1.6};
  const playPower = (kind, t, vol = 1) => { boost = (LOUD[kind] || 1) * vol; try { POWER[kind](t); } finally { boost = 1; } };
  const power = (kind, pace = 1, vol = 1) => { if (!ready()) return; const t = ctx.currentTime + .02; warp = {b: t, k: 1 / pace}; try { playPower(kind, t, vol); } finally { warp = null; } };
  // Environmental challenges: a warning, then the sound of it
  const WEATHER = {
    heat: t => { tone(t, 180, 520, 2.4, .2, "sawtooth", {lp: [300, 2200], a: .8, vib: [6, 8]}); noise(t, 5000, 7000, 2.6, .12, "highpass", {a: .8}); },
    drought: t => { for (let i = 0; i < 9; i++) noise(t + i * .24, 2600 - i * 120, 700, .07, .5); tone(t, 220, 110, 2.4, .16, "triangle", {a: .4}); },
    sand: t => { noise(t, 700, 3800, 2.8, .7, "bandpass", {q: .4, a: 1}); noise(t + .4, 5000, 3000, 2.4, .3, "highpass", {a: .8}); },
    wind: t => { for (let i = 0; i < 3; i++) noise(t + i * .8, 350, 1300, 1.1, .7, "bandpass", {q: 2.5, a: .5}); },
    storm: t => { noise(t, 6000, 4000, 2.8, .14, "highpass", {a: .5}); for (const o of [.1, 1.5]) { noise(t + o, 7000, 500, .18, .8, "lowpass"); noise(t + o + .1, 300, 60, 1.5, 1, "lowpass", {a: .05}); } },
    flood: t => { noise(t, 200, 1800, 2.8, .8, "lowpass", {a: 1.1}); for (let i = 0; i < 14; i++) tone(t + .6 + i * .15, 400 + Math.random() * 500, 1200, .08, .12); },
    cold: t => { for (let i = 0; i < 2; i++) noise(t + i * 1.1, 900, 2400, 1.5, .6, "bandpass", {q: 4, a: .7}); for (let i = 0; i < 6; i++) tone(t + .5 + i * .3, 1900 + i * 210, 1900 + i * 210, .3, .07); },
    dark: t => { tone(t, 110, 41, 2.8, .5, "sawtooth", {lp: [500, 90], a: .3}); tone(t + .3, 155, 58, 2.4, .3, "triangle", {a: .4}); },
    salt: t => { noise(t, 400, 2600, 2.4, .6, "lowpass", {a: .8}); for (let i = 0; i < 12; i++) tone(t + .6 + i * .13, 2600 + Math.random() * 1500, 3000, .06, .09); },
    quake: t => { noise(t, 150, 70, 2.8, 1, "lowpass", {a: .3}); for (let i = 0; i < 16; i++) tone(t + i * .16, 62, 32, .14, .7); }
  };
  const weather = kind => { if (!ready()) return; const t = ctx.currentTime + .02; for (let i = 0; i < 4; i++) tone(t + i * .16, i % 2 ? 660 : 880, i % 2 ? 660 : 880, .12, .2, "square", {lp: [1800, 1500]}); WEATHER[kind](t + .5); };
  const step1 = () => { if (!ready()) return; const t = ctx.currentTime; tone(t, 120, 60, .07, .3); noise(t, 900, 300, .06, .2, "lowpass"); };
  const swish = () => ready() && whoosh(ctx.currentTime, .22, .22);
  // Beaming in: power-up hum, falling zap, thud, then a quick digital sparkle
  const enter = () => {
    if (!ready()) return; const t = ctx.currentTime, l = t + .46;
    tone(t, 140, 420, .2, .1, "sawtooth", {lp: [500, 2400]}); tone(t + .23, 2400, 180, .2, .16, "square", {lp: [6000, 900]}); noise(t + .2, 6000, 700, .24, .16);
    tone(l, 170, 42, .24, .55); noise(l, 2600, 300, .13, .3, "lowpass"); [784, 1047, 1319, 1760, 2093].forEach((f, i) => tone(l + .05 + i * .045, f, f, i === 4 ? .28 : .06, .09, "square", {lp: [5000, 2500]}));
  };
  const click = () => ready() && tone(ctx.currentTime, 660, 880, .06, .12, "triangle");
  const coin = () => { if (!ready()) return; const t = ctx.currentTime; [988, 1319, 1568, 2093].forEach((f, i) => tone(t + i * .08, f, f, i === 3 ? .5 : .12, .16, "square", {lp: [5000, 2000]})); };
  const miss = () => { if (!ready()) return; const t = ctx.currentTime; [392, 370, 349, 262].forEach((f, i) => tone(t + i * .17, f, f * .97, i === 3 ? .6 : .15, .2, "sawtooth", {lp: [1500, 500]})); };
  const beep = last => { if (!ready()) return; const t = ctx.currentTime; tone(t, last ? 880 : 440, last ? 880 : 440, last ? .5 : .18, .2, "square", {lp: [2600, 800]}); DRUMfx(t); };
  const DRUMfx = t => tone(t, 110, 40, .3, .6);
  function fanfare() { if (!ready()) return; const t = ctx.currentTime + .05; [[0, 523], [.13, 523], [.26, 523], [.39, 698], [.65, 587], [.78, 698], [.91, 880]].forEach(([o, f], i) => { for (const m of [1, 1.26, .5]) tone(t + o, f * m, f * m, i > 5 ? .8 : i === 3 ? .24 : .12, .1, "sawtooth", {lp: [3500, 1200], a: .01}); }); }

  // ---- Announcer ----
  const load = k => voices[k] ||= fetch(`voice/${k}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).catch(() => null);
  async function say(k, vol = 1.5) { if (!ready()) return; const asked = ctx.currentTime, b = await load(k); if (!b || !ready() || ctx.currentTime - asked > .8) return; const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = vol; s.buffer = b; s.connect(g).connect(fxBus); s.start(); if (on.music) { ramp(musicBus, VOL.music * .35, .1); setTimeout(() => on.music && ramp(musicBus, VOL.music, .6), b.duration * 800); } }

  const ready = () => ctx && on.fx && ctx.state === "running";
  document.addEventListener("visibilitychange", () => ctx && (document.hidden ? ctx.suspend() : ctx.resume()));
  for (const e of ["pointerup", "keydown", "click"]) addEventListener(e, init, true);
  return {
    on, cry, yell, loadVoices, hit, power, swish, footstep: step1, weather, click, enter, coin, miss, beep, fanfare, say, preload: k => ctx && load(k),
    setArena(a) { if (a !== arena) { arena = a; step = 0; } }, setFight(f) { fighting = f; },
    toggle(k) { on[k] = !on[k]; try { localStorage.setItem("biomia-sound", JSON.stringify(on)); } catch {} if (ctx) ramp(k === "music" ? musicBus : fxBus, on[k] ? VOL[k] : 0, .1); return on[k]; },
    // Used only for checking sound offline
    async _render(what, secs) { const keep = [ctx, master, musicBus, fxBus, verb, noiseBuf, hitBus], o = new OfflineAudioContext(1, 44100 * secs, 44100); build(o); musicBus.gain.value = VOL.music; fxBus.gain.value = VOL.fx; what({WEATHER, playPower, SONGS, playStep, POWER, setF: f => fighting = f, o}); const b = await o.startRendering(); [ctx, master, musicBus, fxBus, verb, noiseBuf, hitBus] = keep; return b.getChannelData(0); }
  };
})();
