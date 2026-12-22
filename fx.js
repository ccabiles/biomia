// Particles and shapes drawn on the canvas over the arena.
const FX = (() => {
  const cv = document.getElementById("fx"), x = cv.getContext("2d");
  let W = 0, H = 0, parts = [], shapes = [], speed = 1, ambient = null, last = 0;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const R = (a, b) => a + Math.random() * (b - a), T = Math.PI * 2;
  new ResizeObserver(() => { const d = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); }).observe(cv);
  const poly = (...n) => { x.beginPath(); for (let i = 0; i < n.length; i += 2) x.lineTo(n[i], n[i + 1]); x.closePath(); x.fill(); };
  const dot = (r, a = 0, b = 0) => { x.beginPath(); x.arc(a, b, r, 0, T); x.fill(); };
  // Each kind: how one particle looks, at size s
  const LOOK = {
    drop: s => { x.beginPath(); x.moveTo(0, -s * 1.6); x.quadraticCurveTo(s * 1.4, s * .4, 0, s); x.quadraticCurveTo(-s * 1.4, s * .4, 0, -s * 1.6); x.fill(); x.fillStyle = "#fff"; dot(s * .22, -s * .3, s * .1); },
    dust: s => dot(s),
    pixel: s => { x.rotate(0); x.fillRect(-s, -s, s * 2, s * 2); },
    leaf: s => { x.beginPath(); x.moveTo(-s * 1.6, 0); x.quadraticCurveTo(0, -s * 1.2, s * 1.6, 0); x.quadraticCurveTo(0, s * 1.2, -s * 1.6, 0); x.fill(); },
    spine: s => poly(s * 3, 0, -s * 1.6, -s * .55, -s * 1.6, s * .55),
    flake: s => { x.lineWidth = Math.max(1, s * .28); x.strokeStyle = x.fillStyle; for (let i = 0; i < 3; i++) { x.rotate(T / 6); x.beginPath(); x.moveTo(-s, 0); x.lineTo(s, 0); x.stroke(); } },
    shard: s => { poly(0, -s * 2, s * .7, 0, 0, s * 1.3, -s * .7, 0); x.fillStyle = "#ffffff99"; poly(0, -s * 2, -s * .7, 0, 0, 0); },
    star: s => { const n = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? s * .45 : s; n.push(Math.cos(i * T / 10) * r, Math.sin(i * T / 10) * r); } poly(...n); },
    berry: s => { dot(s); x.fillStyle = "#ffffffaa"; dot(s * .28, -s * .3, -s * .35); x.fillStyle = "#3d7a2a"; poly(-s * .3, -s * .9, s * .5, -s * 1.5, s * .3, -s * .8); },
    bubble: s => { x.globalAlpha *= .35; dot(s); x.globalAlpha *= 2.4; x.lineWidth = 1.5; x.strokeStyle = "#fff"; x.beginPath(); x.arc(0, 0, s, 0, T); x.stroke(); x.fillStyle = "#fff"; dot(s * .2, -s * .35, -s * .35); },
    mud: s => { dot(s); dot(s * .6, s * .8, s * .3); dot(s * .5, -s * .7, s * .4); },
    glow: s => { const g = x.createRadialGradient(0, 0, 0, 0, 0, s * 2); g.addColorStop(0, "#fff"); g.addColorStop(.3, x.fillStyle); g.addColorStop(1, "transparent"); x.fillStyle = g; dot(s * 2); },
    feather: s => { x.beginPath(); x.ellipse(0, 0, s * 2, s * .55, 0, 0, T); x.fill(); x.strokeStyle = "#ffffff88"; x.lineWidth = 1; x.beginPath(); x.moveTo(-s * 2.4, 0); x.lineTo(s * 2, 0); x.stroke(); }
  };
  function emit(kind, px, py, n, o = {}) {
    if (calm.matches) return;
    const {a = 0, spread = T, v = [80, 320], g = 500, life = [.4, .9], s = [3, 7], c = ["#fff"], spin = 6, drag = 1, box = 0} = o;
    for (let i = 0; i < n && parts.length < 700; i++) {
      const an = a + R(-spread / 2, spread / 2), vel = R(...v), l = R(...life);
      parts.push({kind, x: px + R(-box, box), y: py + R(-box, box), vx: Math.cos(an) * vel, vy: Math.sin(an) * vel, g, l, l0: l, s: R(...s), r: R(0, T), vr: R(-spin, spin), c: c[Math.random() * c.length | 0], drag, aim: o.aim});
    }
  }
  // draw(ctx, t) is called with t going from 0 to 1 over ms
  const shape = (ms, draw) => { if (!calm.matches) shapes.push({t: 0, ms, draw}); };
  const ring = (px, py, r, c, ms = 450, w = 10) => shape(ms, (x, t) => { x.globalAlpha = 1 - t; x.strokeStyle = c; x.lineWidth = w * (1 - t) + 1; x.beginPath(); x.arc(px, py, r * (1 - (1 - t) ** 3), 0, T); x.stroke(); });
  const bolt = (x1, y1, x2, y2, c, ms = 380) => shape(ms, (x, t) => { for (const [w, col] of [[11, c], [3.5, "#fff"]]) { x.globalAlpha = 1 - t * t; x.strokeStyle = col; x.lineWidth = w; x.lineJoin = "round"; x.beginPath(); x.moveTo(x1, y1); for (let i = 1; i < 8; i++) { const k = i / 8, j = Math.sin(i * 7.3 + (t * 12 | 0) * 2.1) * 26; x.lineTo(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k + j); } x.lineTo(x2, y2); x.stroke(); } });
  const slash = (px, py, s, c, dir = 1, n = 3, ms = 320) => shape(ms, (x, t) => { x.translate(px, py); x.scale(dir, 1); x.rotate(.55); x.globalAlpha = 1 - t ** 3; x.fillStyle = c; const k = Math.min(1, t * 2.4); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * s * .34; x.beginPath(); x.moveTo(o, -s); x.quadraticCurveTo(o + s * .3, -s + s * k, o, -s + 2 * s * k); x.quadraticCurveTo(o + s * .13, -s + s * k, o, -s); x.fill(); } });
  const flash = (c, a = .6, ms = 260) => shape(ms, (x, t) => { x.globalAlpha = a * (1 - t); x.fillStyle = c; x.fillRect(0, 0, W, H); });
  const night = ms => shape(ms, (x, t) => { x.globalAlpha = Math.sin(t * Math.PI) ** .5 * .72; x.fillStyle = "#070b2c"; x.fillRect(0, 0, W, H); x.fillStyle = "#fff7cf"; x.beginPath(); x.arc(W / 2, H * .24, 38, 0, T); x.fill(); });
  const jaws = (px, py, s, c, ms = 420) => shape(ms, (x, t) => { const g = t < .4 ? 1 - t / .4 : 0; x.translate(px, py); x.globalAlpha = t > .7 ? (1 - t) / .3 : 1; x.fillStyle = c; for (const d of [-1, 1]) for (let i = -2; i <= 2; i++) { const o = i * s * .36, y = d * s * (.15 + g * .9), h = s * (i ? .55 : .7); poly(o - s * .17, y + d * h, o + s * .17, y + d * h, o, y - d * s * .1); } });
  const roots = (px, py, s, c, ms = 700) => shape(ms, (x, t) => { const k = t < .35 ? 1 - (1 - t / .35) ** 3 : t > .75 ? (1 - t) / .25 : 1; x.fillStyle = c; for (let i = -3; i <= 3; i++) { const o = i * s * .3, h = s * (1.7 - Math.abs(i) * .28) * k, b = i * -s * .1; x.beginPath(); x.moveTo(px + o - s * .11, py); x.quadraticCurveTo(px + o, py - h * .6, px + o + b, py - h); x.quadraticCurveTo(px + o + s * .1, py - h * .5, px + o + s * .11, py); x.fill(); } });
  const spikes = (x1, x2, py, s, c, ms = 700) => shape(ms, (x, t) => { for (let i = 0; i < 9; i++) { const q = i / 8, k = Math.max(0, Math.min(1, (t - q * .4) * 8)) * (t > .8 ? (1 - t) / .2 : 1), px = x1 + (x2 - x1) * q, h = s * (.5 + q * 1.1) * k; x.fillStyle = c; poly(px - s * .2, py, px + s * .2, py, px + s * .08, py - h); x.fillStyle = "#ffffff99"; poly(px - s * .2, py, px, py, px + s * .08, py - h); } });
  const beam = (x1, y1, x2, y2, c, ms = 500) => shape(ms, (x, t) => { const w = Math.sin(t * Math.PI) * 46; x.globalAlpha = .9; for (const [k, col] of [[1, c], [.45, "#fff"]]) { x.fillStyle = col; poly(x1, y1 - 3, x2, y2 - w * k, x2, y2 + w * k, x1, y1 + 3); } });
  const tornado = (x1, x2, py, h, c, ms = 900) => shape(ms, (x, t) => { const px = x1 + (x2 - x1) * Math.min(1, t * 1.35); x.globalAlpha = t > .8 ? (1 - t) * 5 : .85; x.lineCap = "round"; for (let i = 0; i < 9; i++) { const k = i / 8; x.strokeStyle = i % 2 ? "#ffffffcc" : c; x.lineWidth = 4 + k * 4; x.beginPath(); x.ellipse(px + Math.sin(t * 22 + i) * 9, py - h * k, 12 + k * h * .34, 4 + k * h * .07, 0, t * 40 + i, t * 40 + i + 4.4); x.stroke(); } });
  // Something thrown in an arc; resolves nothing, just draws
  const lob = (kind, x1, y1, x2, y2, up, s, c, ms) => shape(ms, (x, t) => { x.translate(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - Math.sin(t * Math.PI) * up); x.rotate(t * 9); x.fillStyle = c; LOOK[kind](s); });

  // A creature beaming in: landing pad, column of light with rings of data, then the bolt itself.
  // t runs 0 to 1, land = when the bolt hits the ground, p = where the creature stands
  function warp(x, t, land, p, tint) {
    const clamp = v => Math.max(0, Math.min(1, v)), w = Math.max(70, p.w), y = p.floor - 4, open = 1 - (1 - clamp(t / .14)) ** 3, shut = clamp((t - land) / .34), oval = (r, py = y) => { x.beginPath(); x.ellipse(p.x, py, Math.max(.1, r), Math.max(.1, r * .24), 0, 0, T); };
    x.globalCompositeOperation = "lighter"; x.lineCap = "butt";
    // Column of light, narrowing away after the landing
    const cw = w * .4 * open * (1 - shut) ** 2;
    if (cw > 1) {
      const g = x.createLinearGradient(p.x - cw, 0, p.x + cw, 0); g.addColorStop(0, "#5ce1ff00"); g.addColorStop(.18, "#5ce1ff88"); g.addColorStop(.5, "#c9f7ff55"); g.addColorStop(.82, "#5ce1ff88"); g.addColorStop(1, "#5ce1ff00");
      x.globalAlpha = .9; x.fillStyle = g; x.fillRect(p.x - cw, 0, cw * 2, y);
      x.lineWidth = 4; x.strokeStyle = "#d6faff"; for (let i = 0; i < 6; i++) { const q = (t * 2.6 + i / 6) % 1; x.globalAlpha = .75 * Math.sin(q * Math.PI); oval(cw * .85, q * y); x.stroke(); }
    }
    // Landing pad: glowing disc with spinning segments
    const fade = 1 - clamp((t - .72) / .28); x.globalAlpha = .5 * open * fade; x.fillStyle = "#38c8ff"; oval(w * .5 * open); x.fill();
    x.globalAlpha = open * fade; x.lineWidth = 5; for (const [r, d, c] of [[.56, 1, "#8df0ff"], [.4, -1, "#fff"]]) { x.strokeStyle = c; x.setLineDash([w * .14, w * .07]); x.lineDashOffset = t * w * 2 * d; oval(w * r * open); x.stroke(); } x.setLineDash([]);
    // The bolt drops, then bursts against the ground
    const k = clamp((t - land * .5) / (land * .5));
    if (k > 0 && k < 1) { const by = -p.h * .4 + (y + p.h * .4) * k ** 1.6, bw = w * .11, tail = p.h * 1.3, g = x.createLinearGradient(0, by - tail, 0, by); g.addColorStop(0, "#5ce1ff00"); g.addColorStop(.6, tint); g.addColorStop(1, "#fff"); x.globalAlpha = 1; x.fillStyle = g; x.beginPath(); x.roundRect(p.x - bw, by - tail, bw * 2, tail, bw); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.roundRect(p.x - bw * .5, by - tail * .55, bw, tail * .55, bw * .5); x.fill(); }
    const b = clamp((t - land) / .36);
    if (b > 0 && b < 1) { const e = 1 - (1 - b) ** 3; x.globalAlpha = 1 - b; x.strokeStyle = "#fff"; x.lineWidth = 12 * (1 - b) + 1; oval(w * (.3 + e * .85)); x.stroke(); const r = p.h * .75, g = x.createRadialGradient(p.x, y - p.h * .3, 0, p.x, y - p.h * .3, r); g.addColorStop(0, "#ffffff"); g.addColorStop(.35, "#5ce1ff99"); g.addColorStop(1, "#5ce1ff00"); x.globalAlpha = (1 - b) ** 2 * .85; x.fillStyle = g; x.fillRect(p.x - r, y - p.h * .3 - r, r * 2, r * 2); }
  }

  const AIR = {
    desert: ["dust", 5, {a: 0, spread: .3, v: [60, 170], g: 0, life: [2, 4], s: [1, 2.4], c: ["#ffe3b0"]}], savanna: ["dust", 2, {a: -.3, spread: .8, v: [10, 40], g: 0, life: [3, 5], s: [1, 2.4], c: ["#fff3b8"]}],
    rainforest: ["leaf", 1, {a: 1.4, spread: .8, v: [30, 60], g: 0, life: [5, 8], s: [3, 5], spin: 2, c: ["#7ccf6a", "#c6e36a"]}], mangrove: ["glow", 1, {v: [6, 24], g: 0, life: [3, 5], s: [2, 4], c: ["#f6ff9a"]}],
    boreal: ["flake", 3, {a: 1.3, spread: .4, v: [40, 90], g: 0, life: [5, 8], s: [2, 4], c: ["#fff"]}], tundra: ["flake", 4, {a: .5, spread: .3, v: [90, 190], g: 0, life: [3, 5], s: [1.5, 3], c: ["#fff"]}],
    arctic: ["flake", 5, {a: 1.5, spread: .4, v: [40, 100], g: 0, life: [4, 7], s: [2, 4], c: ["#fff"]}], marine: ["bubble", 2, {a: -Math.PI / 2, spread: .3, v: [40, 90], g: 0, life: [4, 7], s: [3, 8], c: ["#bff3ff"]}]
  };
  // Freeze-frame on a big hit: everything stops while a burst flashes at the point of impact
  const held = {until: 0, from: 0, x: 0, y: 0, r: 0};
  function hold(ms, px, py, r) { held.from = performance.now(); held.until = held.from + ms; held.x = px; held.y = py; held.r = r; }
  function impact(now) {
    const t = Math.min(1, Math.max(0, (now - held.from) / (held.until - held.from))), k = .55 + .45 * (1 - (1 - t) ** 3); x.save(); x.translate(held.x, held.y); x.rotate(.2);
    for (const [q, c, a] of [[1, "#ffd21f", .85], [.62, "#ffffff", .95]]) { x.globalAlpha = a; x.fillStyle = c; x.beginPath(); for (let i = 0; i < 24; i++) { const an = i * T / 24, rr = held.r * q * k * (i % 2 ? .36 : i % 4 ? .72 : 1); x.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } x.closePath(); x.fill(); }
    x.restore();
  }
  let tick = 0, looks = {}, weather = null, power = 0, clock = 0, drops = 0; // a challenge fades in and out over everything
  function frame(now) {
    requestAnimationFrame(frame);
    const gap = Math.min(1, (now - last) / 1000 || 0), real = Math.min(.05, gap), dt = now < held.until ? 0 : real * speed; last = now;
    if (!W) return;
    tick += real;
    if (ambient && tick > .35) { tick = 0; const [k, n, o] = AIR[ambient]; for (let i = 0; i < n; i++) emit(k, R(-60, W), ambient === "marine" ? H * R(.6, 1) : R(-20, H * .7), 1, o); }
    x.clearRect(0, 0, W, H);
    parts = parts.filter(p => (p.l -= dt) > 0);
    for (const p of parts) {
      p.vy += p.g * dt; p.vx *= p.drag ** (dt * 60); p.vy *= p.drag ** (dt * 60); p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      x.save(); x.translate(p.x, p.y); x.rotate(p.aim ? Math.atan2(p.vy, p.vx) : p.r); x.globalAlpha = Math.min(1, p.l / p.l0 * 2.2); x.fillStyle = p.c; LOOK[p.kind](p.s); x.restore();
    }
    if (weather) {
      power = Math.max(0, Math.min(1, power + gap * (weather.on ? 1.1 : -1.6))); clock += gap; drops += gap;
      const e = power * power * (3 - 2 * power), burst = weather.on && !calm.matches && drops > .033; if (burst) drops = 0;
      x.save(); looks[weather.id](x, W, H, calm.matches ? 1 : clock, e, burst); x.restore();
      if (!weather.on && !power) weather = null;
    }
    shapes = shapes.filter(s => (s.t += dt * 1000 / s.ms) < 1);
    for (const s of shapes) { x.save(); s.draw(x, s.t); x.restore(); }
    if (now < held.until) impact(now);
  }
  requestAnimationFrame(frame);
  return {emit, shape, warp, hold, ring, bolt, slash, flash, night, jaws, roots, spikes, beam, tornado, lob, R, setSpeed: v => speed = v, setLooks: l => looks = l, setWeather(id) { if (id) { weather = {id, on: true}; power = clock = 0; } else if (weather) weather.on = false; }, setAir: a => ambient = a, clear: () => { parts = []; shapes = []; weather = null; }};
})();
