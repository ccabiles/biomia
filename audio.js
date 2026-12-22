// All sound. Music and effects are played by a small built-in synthesizer; only the
// announcer is recorded (voice/*.mp3).
const Sound = (() => {
  let ctx, master, musicBus, fxBus, verb, noiseBuf, hitBus, gtrBus, timer, song = null, step = 0, nextT = 0, fighting = false, arena = "savanna";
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
    // Power chords get their own overdrive, with the harsh top rolled off like a guitar speaker
    gtrBus = ctx.createWaveShaper(); gtrBus.curve = curve; const cab = ctx.createBiquadFilter(), gg = ctx.createGain(); cab.type = "lowpass"; cab.frequency.value = 3000; gg.gain.value = .16; gtrBus.connect(cab).connect(gg).connect(musicBus);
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

  // Several oscillators sharing one filter and one envelope: a rich sound that stays cheap on slow computers
  function voice(t, f, d, peak, parts, {bus = musicBus, a = .004, lp, vib, send = 0} = {}) {
    let e = env(t, a, peak, d, bus); if (send) { const g = ctx.createGain(); g.gain.value = send; e.connect(g).connect(verb); }
    if (lp) { const q = ctx.createBiquadFilter(); q.type = "lowpass"; q.frequency.setValueAtTime(lp[0], t); q.frequency.exponentialRampToValueAtTime(lp[1], t + a + d); q.connect(e); e = q; }
    let l; if (vib) { l = ctx.createOscillator(); const g = ctx.createGain(); l.frequency.value = vib[0]; g.gain.value = vib[1]; l.connect(g); l.start(t); l.stop(t + a + d); l = g; }
    for (const [ratio, type, amount] of parts) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f * ratio; if (l) l.connect(o.frequency); if (amount === 1) o.connect(e); else { const g = ctx.createGain(); g.gain.value = amount; o.connect(g).connect(e); } o.start(t); o.stop(t + a + d + .02); }
  }

  // ---- Music: fast arcade themes, one per arena ----
  const M = o => ({bus: musicBus, ...o});
  const INST = {
    // Main tune: a bright, slightly detuned synth lead with vibrato on long notes
    lead: (t, f, d, v) => voice(t, f, d, .1 * v, [[.995, "sawtooth", 1], [1.005, "sawtooth", 1], [1, "square", .7]], {a: .006, lp: [Math.min(9000, f * 9), f * 3.5], vib: d > .28 && [6, f * .012], send: .3}),
    // Each arena doubles the tune with its own color
    pluck: (t, f, d, v) => tone(t, f, f, .22, .2 * v, "sawtooth", M({lp: [f * 9, f * 1.3], a: .002})),
    marimba: (t, f, d, v) => { tone(t, f, f, .25, .3 * v, "sine", M({a: .002})); tone(t, f * 4, f * 4, .06, .13 * v, "sine", M({a: .001})); },
    flute: (t, f, d, v) => { tone(t, f, f, d, .17 * v, "triangle", M({a: .02, vib: [6, f * .012]})); noise(t, f * 2, f * 2, .08, .05 * v, "bandpass", M({q: 3})); },
    bell: (t, f, d, v) => { tone(t, f * 2, f * 2, .5, .1 * v, "sine", M({a: .002})); tone(t, f * 5.4, f * 5.4, .14, .045 * v, "sine", M({a: .001})); tone(t, f * 2, f * 2, .5, .06 * v, "sine", {bus: verb}); },
    brass: (t, f, d, v) => voice(t, f, d, .1 * v, [[.994, "sawtooth", 1], [1.006, "sawtooth", 1]], {a: .02, lp: [f * 7, f * 2.4]}),
    harp: (t, f, d, v) => { tone(t, f, f, .35, .22 * v, "triangle", M({a: .002})); tone(t, f * 2, f * 2, .15, .07 * v, "square", M({a: .001, lp: [4000, 900]})); },
    // Slap bass, and power chords through the overdrive
    bass: (t, f, d, v) => { voice(t, f, d, .3 * v, [[1, "sawtooth", 1], [1, "sine", .8]], {lp: [f * 14, f * 2.2]}); noise(t, 2600, 1500, .02, .07 * v, "bandpass", M({})); },
    chord: (t, f, d, v) => voice(t, f, d, .15 * v, [[1, "sawtooth", 1], [1.4983, "sawtooth", 1], [2, "sawtooth", 1]], {bus: gtrBus, lp: [3600, 1500]})
  };
  const DRUM = {
    k: t => { tone(t, 190, 44, .17, .75, "sine", M({a: .001})); noise(t, 3500, 1200, .015, .16, "bandpass", M({})); },
    s: t => { noise(t, 3200, 1700, .15, .42, "bandpass", M({q: .5})); tone(t, 260, 165, .1, .3, "triangle", M({a: .001})); noise(t, 2600, 1500, .16, .1, "bandpass", {bus: verb}); },
    h: (t, v = 1) => noise(t, 8500, 9500, .03, .13 * v, "highpass", M({a: .001})), o: t => noise(t, 8000, 7000, .13, .12, "highpass", M({a: .002})),
    c: t => { noise(t, 6500, 4200, 1.1, .26, "highpass", M({a: .002})); noise(t, 4200, 2500, .5, .12, "bandpass", M({q: .5})); },
    1: t => tom(t, 260), 2: t => tom(t, 190), 3: t => tom(t, 130),
    w: t => tone(t, 1300, 950, .04, .16, "square", M({a: .001, lp: [5000, 2000]})), g: t => { tone(t, 420, 330, .1, .24, "sine", M({a: .001})); noise(t, 1800, 1200, .02, .08, "bandpass", M({})); }, G: t => tone(t, 230, 160, .16, .32, "sine", M({a: .001})),
    b: t => { for (const f of [2100, 3170]) tone(t, f, f, .08, .04, "square", M({a: .001})); }, T: t => { tone(t, 100, 50, .4, .6, "sine", M({a: .002})); noise(t, 400, 150, .12, .2, "lowpass", M({})); }, x: t => noise(t, 5200, 4200, .05, .15, "bandpass", M({q: 2}))
  };
  const tom = (t, f) => { tone(t, f, f * .5, .18, .5, "sine", M({a: .001})); noise(t, 1500, 700, .03, .12, "bandpass", M({})); };
  // One character is one sixteenth note, 16 to a bar. Tunes: 0-9 then a-e are steps up the scale, "-" holds, "." rests.
  // Bass: 0 is the chord's root, 4 its fifth, 6 its seventh, 8 the octave. Form: A, A with another ending, B, B.
  const SONGS = {
    desert: {bpm: 150, root: 50, scale: [0,1,4,5,7,8,10], color: "pluck", A: "4.454.3.2-.2345-|4.432.1.0---0123|1.123.4.5-.54321|0--0.0120---4567", end: "0--0.7.7-------.", B: "7-7.8.7.6-6.5.6.|7-..7898767-5-..|8.8.7.7.6.6.5.4.|4567454323432123", chA: [0,0,1,0], chB: [6,3,1,0],
      kick: "k..k..k.k..k..k.", snare: "....s.......s..s", hat: "h.hhh.hhh.hhh.ho", perc: "G..g..g.G.g.g.gg", bass: "0.00.0800.00.846", stab: "x..x..x.....x.x."},
    savanna: {bpm: 144, root: 53, scale: [0,2,4,5,7,9,11], color: "marimba", A: "4.4.5.4-..2.0.2.|3.3.5.7-..5.3.5.|4.4.6.8-..6.4.6.|7--5.4.2.0--.012", end: "7--7.7-----.0124", B: "9-.9.8.7-.7.5.7.|5-.5.7.5-.3.5.3.|4-.4.5.7-.9.7.5.|8---..8.9.8.7.6.", chA: [0,3,4,0], chB: [5,3,0,4],
      kick: "k..k..k...k.k...", snare: "....s..s....s...", hat: "h.h.h.h.h.h.h.o.", perc: "g.Gg.gG.g.Gg.gGG", bass: "0..8.04.0..8.048", stab: "..x..x....x..x.."},
    rainforest: {bpm: 152, root: 45, scale: [0,2,3,5,7,9,10], color: "flute", A: "7..7..5.7.8.7.5.|4--.2.4.5-4-2.0.|7..7..9.a.9.7.5.|7-----..4.5.7.9.", end: "7--7--7-----4579", B: "8--8--9-8-6-4-6-|7--7--8-7-5-3-5-|6--6--7-6-4-2-4-|8.8.888.9.9.999.", chA: [0,0,3,0], chB: [4,3,2,2],
      kick: "k..k..k.k..k..k.", snare: "....s.....s.s...", hat: "hhh.hhh.hhh.hhho", perc: "G.gGg.G.gGg.G.gg", bass: "0..0..8.0.60.8.4", stab: "x.....x...x....."},
    mangrove: {bpm: 138, root: 40, scale: [0,2,3,5,7,8,10], up: 12, color: "harp", A: "7.76.7..4.45.4.2|0..2.4..5.4.2.4.|7.79.7..5.57.5.4|8-8.6-6.4-..4567", end: "8-8.9-9.7-----..", B: "a-.a9.7.9-.97.5.|7-.75.3.5-5-7-9-|c-.cb.9.b-.b9.7.|8.9.b.d.b-9-8-6-", chA: [0,0,5,0], chB: [3,3,5,4],
      kick: "k..k....k.k..k..", snare: "....s..s.s..s..s", hat: "h.hhh.hhh.hhh.ho", perc: "w..w..w...w.w...", bass: "0.08.0.80.08.648", stab: "....x.......x..x"},
    boreal: {bpm: 146, root: 50, scale: [0,2,3,5,7,8,10], color: "flute", A: "0.0.2.4-4.5.4.2.|5.5.7.9-9.7.5.7.|6.6.8.a-a.8.6.8.|7--.7.6.4---.245", end: "7-----7.b-----..", B: "a--8--7-a--8--7-|8--6--4-6-7-8-6-|9--7--6-4-6-7-9-|8--8--6-8.9.a.b.", chA: [0,5,6,0], chB: [3,6,0,4],
      kick: "k...k.k.k...k.k.", snare: "....s.......s.s.", hat: "h.hhh.hhh.hhh.hh", perc: "b...b...b...b.b.", bass: "0.000.080.000.84", stab: "x.....x.x.....x."},
    tundra: {bpm: 160, root: 43, scale: [0,2,3,5,7,8,10], up: 12, color: "brass", A: "7-7.7.5.7.9.7.5.|4-4.4.2.4.5.4.2.|5-5.5.4.5.7.9.7.|8--6--8-6.7.8.a.", end: "8--8--8-b-------", B: "9---7---9.a.b.9.|a---8---a.b.c.a.|b--9--7-9.7.5.4.|8.8.8.8.b.b.b.b.", chA: [0,0,5,4], chB: [5,6,0,4],
      kick: "k.k...k.k.k...k.", snare: "....s.......s...", hat: "h.h.h.h.h.h.h.h.", perc: "T.....T.T.....TT", bass: "0000.0000000.084", stab: "x.x...x.x.x...x."},
    arctic: {bpm: 148, root: 47, scale: [0,2,4,6,7,9,11], color: "bell", A: "4.7.9.7.4.7.9.b.|5.8.a.8.5.8.a.c.|b-9-7-9-5---4.5.|8---6-8-9---8.6.", end: "8-9-b---b-b-....", B: "c--b--a-8--a--c-|b--9--8-6--8--b-|9--7--5-7--9--c-|a.a.b.b.c.c.d.d.", chA: [0,1,5,4], chB: [1,4,5,4],
      kick: "k...k...k...k...", snare: "....s.......s..s", hat: "..o...o...o...o.", perc: "b.bb.bb.b.bb.bb.", bass: "..08..08..08..84", stab: "x..x..x..x..x.x."},
    marine: {bpm: 142, root: 51, scale: [0,2,4,5,7,9,11], color: "harp", A: "7.6.4.2.4-.45.4.|5.4.2.0.2-.24.5.|7.5.3.5.7-.79.7.|8--6.4.6.8---...", end: "8--8.9.b-----...", B: "c-.a.9.7-.7.9.a.|b-.9.8.6-.6.8.9.|b.9.6.4.6.9.b.9.|c--b--9-7.9.a.b.", chA: [0,5,3,4], chB: [3,4,2,5],
      kick: "k..k..k.k.k..k..", snare: "....s.......s...", hat: "h.hhh.hhh.hhh.ho", perc: "x..x..x...x..x..", bass: "0..80.8.0..84.68", stab: "..x...x...x..x.."}
  };
  const FILLS = ["....s...s.s.ssss", "s.ss1.112.223.33", "....s.11.22.33ss"];
  const hz = m => 440 * 2 ** ((m - 69) / 12), note = (s, deg, up = 0) => hz(s.root + up + s.scale[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7));
  function playStep(s, n, t, len) { // n counts sixteenth notes
    const all = n / 16 | 0, bar = all % 16, i = n % 16, part = bar >> 2, q = bar % 4, B = part > 1, lap = (all / 16 | 0) % 2, fill = q === 3 && i >= 4, tight = danger && fighting;
    s.bars ||= {A: s.A.split("|"), B: s.B.split("|")};
    const line = part === 1 && q === 3 ? s.end : s.bars[B ? "B" : "A"][q], ch = s[B ? "chB" : "chA"][q], key = lap * 2 + (tight ? 1 : 0), v = fighting ? 1 : .8;
    // Drums: steady backbeat, a fill into every new section, a crash on the first beat
    if (i === 0 && q === 0) DRUM.c(t);
    if (fill && part % 2 === 1 || fill && fighting && i >= 8) { DRUM[FILLS[(part + lap * 2) % 3][i]]?.(t); if (i % 4 === 0) DRUM.k(t); }
    else { DRUM[s.kick[i]]?.(t); DRUM[s.snare[i]]?.(t); DRUM[s.perc[i]]?.(t); }
    if (tight) DRUM.h(t, i % 4 ? .6 : 1); else DRUM[s.hat[i]]?.(t);
    // Bass and chords
    if (s.bass[i] !== ".") { const k = +s.bass[i]; INST.bass(t, note(s, ch + (k === 8 ? 7 : k), key - (s.root > 47 ? 12 : 0)), len * .95, i % 4 ? .8 : 1); }
    if (s.stab[i] === "x") INST.chord(t, note(s, ch, key + (s.root > 47 ? 0 : 12)), len * (B ? 1.8 : 1.1), fighting ? 1 : .6);
    // Tune, doubled by the arena's own instrument, with a harmony on the second lap and in every B section
    const at = "0123456789abcde".indexOf(line[i]);
    if (at >= 0) {
      let d = 1; while (line[i + d] === "-") d++; const up = key + 12 + (s.up || 0), long = d * len * (d > 1 ? 1 : .85);
      INST.lead(t, note(s, at, up), long, v); INST[s.color](t, note(s, at, up + (B ? 0 : 12)), long, .7 * v);
      if (B || lap) INST.lead(t, note(s, at - 2, up), long, .45 * v);
    } else if (fighting && line[i] === "." && i % 2) INST[s.color](t, note(s, ch + [0, 2, 4, 7][(i >> 1) % 4], key + 12 + (s.up || 0)), len, .3); // sparkle in the gaps
  }
  let danger = false;
  function schedule() {
    if (!ctx || ctx.state !== "running") return;
    if (!on.music) { nextT = ctx.currentTime + .1; return; }
    if (nextT < ctx.currentTime) nextT = ctx.currentTime + .05;
    const s = SONGS[arena];
    while (nextT < ctx.currentTime + .22) { const len = 15 / (s.bpm * (fighting ? danger ? 1.16 : 1.04 : .94)); playStep(s, step++, nextT, len); nextT += len; }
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
    setArena(a) { if (a !== arena) { arena = a; step = 0; } }, setFight(f) { if (f && !fighting) step = 0; fighting = f; danger = false; }, setDanger(d) { danger = d; },
    toggle(k) { on[k] = !on[k]; try { localStorage.setItem("biomia-sound", JSON.stringify(on)); } catch {} if (ctx) ramp(k === "music" ? musicBus : fxBus, on[k] ? VOL[k] : 0, .1); return on[k]; },
    // Used only for checking sound offline
    async _render(what, secs) { const keep = [ctx, master, musicBus, fxBus, verb, noiseBuf, hitBus, gtrBus], o = new OfflineAudioContext(1, 44100 * secs, 44100); build(o); musicBus.gain.value = VOL.music; fxBus.gain.value = VOL.fx; what({WEATHER, playPower, SONGS, playStep, POWER, setF: f => fighting = f, o}); const b = await o.startRendering(); [ctx, master, musicBus, fxBus, verb, noiseBuf, hitBus, gtrBus] = keep; return b.getChannelData(0); }
  };
})();
