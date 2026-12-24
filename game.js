{
const $ = id => document.getElementById(id), body = document.body, stage = $("stage");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const art = c => `creatures/${c.id}.webp`, other = s => s === "L" ? "R" : "L", out = s => s === "L" ? -1 : 1;
const state = {L: "albert", R: "bluffy", arena: "savanna", slot: "L"};
const PACE = {normal: .74, double: 1.5}; // battle speed; lower is slower
let intro = false, versus = false; // true while the title screen is up, and during the two-player mode
let run = 0, speed = PACE.normal, skipping = false, wakers = new Set();

// ---- Remember the matchup in the address, so a battle can be shared as a link ----
function readHash() {
  const m = location.hash.slice(1).match(/^([a-z]+)-vs-([a-z]+)-in-([a-z]+)$/);
  if (m && byId[m[1]] && byId[m[2]] && m[1] !== m[2] && arenaById[m[3]]) { [state.L, state.R, state.arena] = m.slice(1); return true; }
}
const hash = () => `${state.L}-vs-${state.R}-in-${state.arena}`;

// ---- Where the creatures stand, and the camera that keeps both in view ----
// Distances are in creature widths x 4. off = how far each has moved from its starting spot.
const Rig = window.Rig = {zoom: 1, pan: 0, ease: 1, off: {L: 0, R: 0}, half: 3.8, ppu: 80, at: s => out(s) * Rig.half + Rig.off[s]};
function pose() {
  const W = stage.clientWidth, s = $("fL").offsetWidth; if (!W || !s) return;
  Rig.ppu = s / 4; Rig.half = .23 * W / Rig.ppu;
  const l = Rig.at("L"), r = Rig.at("R"), moved = Rig.off.L || Rig.off.R;
  const pan = moved ? (l + r) / 2 : 0, zoom = moved ? Math.min(1, .485 * W / Rig.ppu / (Math.abs(r - l) / 2 + 2)) : 1, k = Rig.ease; // ease: 1 follows at once, 0 holds the camera still
  Rig.pan += (pan - Rig.pan) * k; Rig.zoom += (zoom - Rig.zoom) * k;
  for (const k of ["L", "R"]) { const x = (Rig.at(k) - Rig.pan) * Rig.ppu * Rig.zoom - out(k) * .23 * W, t = moved ? `translateX(${x.toFixed(1)}px) scale(${Rig.zoom.toFixed(4)})` : ""; if ($("f" + k).style.transform !== t) $("f" + k).style.transform = t; }
}
new ResizeObserver(pose).observe(stage);

// ---- Entrance: a new pick beams down into the arena as a bolt of light ----
// If the arena is scrolled out of view, the creature waits and drops in once it can be seen.
const shown = {}, waiting = new Set(), turnOf = {L: 0, R: 0}; let inSight = true;
const DROP = 1150, LAND = .4; // total time in ms, and the moment it touches down
new IntersectionObserver(([e]) => { inSight = e.intersectionRatio > .45; if (inSight) [...waiting].forEach((s, i) => setTimeout(() => waiting.has(s) && enter(s), i * 260)); }, {threshold: [0, .45, .5, 1]}).observe(stage);
function release(s) { turnOf[s]++; waiting.delete(s); const mv = $("f" + s).firstElementChild; mv.style.opacity = ""; mv.getAnimations({subtree: true}).forEach(a => a.id === "enter" && a.cancel()); }
async function enter(s) {
  release(s); if (calm.matches) return;
  const mine = turnOf[s], f = $("f" + s), mv = f.firstElementChild, img = mv.firstElementChild, id = state[s], cols = STUFF[id][1];
  mv.style.opacity = 0;
  if (!inSight) return waiting.add(s);
  await Promise.race([img.decode().catch(() => {}), new Promise(r => setTimeout(r, 900))]);
  if (mine !== turnOf[s]) return;
  mv.style.opacity = ""; Sound.enter();
  const drop = f.offsetHeight * .38, o = {duration: DROP, id: "enter"}, pop = (offset, x, y, opacity = 1) => ({offset, opacity, transform: `translateY(${(1 - y) * drop}px) scale(${x},${y})`}); // feet stay on the ground
  mv.animate([pop(0, .2, 1.5, 0), pop(LAND, .2, 1.5, 0), pop(LAND + .01, .25, 1.45), pop(.52, 1.28, .66), pop(.65, .9, 1.13), pop(.78, 1.05, .95), pop(1, 1, 1)], o);
  const lit = "brightness(0) invert(1) drop-shadow(0 0 14px #5ce1ff)";
  img.animate([{offset: 0, filter: lit}, {offset: .6, filter: lit}, {offset: .6, filter: "brightness(7) invert(0) drop-shadow(0 0 14px #5ce1ff)"}, {offset: .8, filter: "brightness(1.7) invert(0) drop-shadow(0 0 10px #5ce1ff)"}, {offset: 1, filter: "brightness(1) invert(0) drop-shadow(0 0 0 #5ce1ff00)"}], o);
  const t0 = performance.now(); FX.shape(DROP * 1.6, x => { const t = (performance.now() - t0) / DROP; if (mine === turnOf[s] && t < 1) FX.warp(x, t, LAND, place(s), cols[0]); });
  setTimeout(() => {
    if (mine !== turnOf[s]) return; const p = place(s), up = {a: -Math.PI / 2, spread: 1.5, g: 380, life: [.4, 1]};
    FX.emit("pixel", p.x, p.floor - 8, 26, {...up, v: [140, 480], s: [3, 7], spin: 0, box: 18, c: ["#fff", "#5ce1ff", "#b8f4ff", ...cols]});
    FX.emit("dust", p.x, p.floor, 14, {...up, spread: 2.9, v: [80, 240], g: 60, s: [4, 9], c: ["#ffffff88"]}); Sound.cry(id);
  }, DROP * LAND);
}

// ---- Drawing ----
let drawn = "";
const face = (s, away) => $("f" + s).classList.toggle("flip", ((s === "L") === (byId[state[s]].face === "left")) !== !!away);
function draw() {
  if (drawn !== state.arena) {
    drawn = state.arena; stage.dataset.arena = drawn;
    $("scene").innerHTML = `<svg viewBox="0 0 1600 800" preserveAspectRatio="xMidYMax slice">${SCENES[drawn]}</svg>`;
    document.documentElement.style.setProperty("--ground", GROUND[drawn]);
    FX.clear(); FX.setAir(drawn); window.World?.set(drawn); Sound.setArena(drawn);
  }
  Rig.off.L = Rig.off.R = 0; const fresh = [];
  for (const s of ["L", "R"]) {
    const c = byId[state[s]], f = $("f" + s), img = f.querySelector("img");
    if (img.getAttribute("src") !== art(c)) img.src = art(c);
    if (shown[s] !== c.id) { shown[s] = c.id; fresh.push(s); }
    f.className = "fighter" + (c.tags.includes("fish") || state.arena === "marine" && !c.tags.includes("rooted") ? " swim" : "") + (state.slot === s ? " on" : ""); face(s);
    f.setAttribute("aria-label", `${s === "L" ? "Left" : "Right"} fighter: ${c.name}. Select to change.`);
    f.firstElementChild.getAnimations().forEach(a => a.id === "enter" || a.cancel());
    $("hud" + s).innerHTML = `<div class="top"><b>${c.name}</b><span></span></div><div class="bar"><i class="lag"></i><i class="hp"></i></div><button type="button" data-card="${s}">View card</button>`;
    setHP(s, c.hp);
  }
  pose(); fresh.forEach((s, i) => { release(s); if (!calm.matches) $("f" + s).firstElementChild.style.opacity = 0; const n = turnOf[s]; setTimeout(() => n === turnOf[s] && enter(s), i * 260); }); // two at once land one after the other
  $("arenas").innerHTML = ARENAS.map(a => `<button type="button" data-arena="${a.id}" aria-pressed="${a.id === state.arena}">${a.name}</button>`).join("");
  document.querySelectorAll("#roster button, #map button").forEach(b => { const on = [state.L, state.R].includes(b.dataset.id); b.classList.toggle("picked", on); b.setAttribute("aria-pressed", on); b.dataset.pick = state.L === b.dataset.id ? "Left" : state.R === b.dataset.id ? "Right" : ""; });
  $("hint").textContent = `Choosing the ${state.slot === "L" ? "left" : "right"} fighter`;
  if (!intro && !versus && location.hash.slice(1) !== hash()) try { history.replaceState(null, "", "#" + hash()); } catch {}
  for (const s of ["L", "R"]) if (!$("card" + s).hidden) fillCard(s);
}
function setHP(s, v) {
  const c = byId[state[s]], k = v / c.hp, hud = $("hud" + s);
  hud.querySelector("span").textContent = `${v} HP`;
  hud.querySelectorAll("i").forEach(i => i.style.transform = `scaleX(${k})`);
  if (body.dataset.phase === "fight" && v && k <= .3) Sound.setDanger(true); // the music speeds up when someone is nearly out
  hud.querySelector(".hp").className = "hp" + (k < .25 ? " low" : k < .55 ? " mid" : "");
}
function phase(p) { if (p === "fight") { release("L"); release("R"); } body.dataset.phase = p; Sound.setFight(p === "fight"); pose(); }
function say(t, count) { const e = $("call"); e.textContent = t; e.className = count ? "count" : ""; void e.offsetWidth; e.classList.add("pop"); }
const tell = t => { if (!skipping) $("story").textContent = t; };

// ---- Time: every wait obeys the speed and skip buttons ----
let slow = 1, fallen = null; // slow motion for the final blow, and the fall it causes
const live = new Set(); let frozen = 0, paused = [];
const wait = ms => skipping ? Promise.resolve() : new Promise(r => {
  const now = performance.now(), w = {end: now + ms / (speed * slow) + Math.max(0, frozen - now), done() { clearTimeout(w.t); wakers.delete(w.done); live.delete(w); r(); }};
  w.t = setTimeout(w.done, w.end - now); wakers.add(w.done); live.add(w);
});
// Freeze-frame: movement, particles and every pending wait stop together for a moment, then carry on.
const FREEZE = {special: 130, ko: 280}; // milliseconds
const KO = {ms: 2800, slow: .38}; // how long the final fall takes, and how slowly everything else moves meanwhile
function freeze(ms, p) {
  if (skipping || calm.matches) return; ms /= Math.max(1, speed);
  const now = performance.now(); frozen = now + ms; FX.hold(ms, p.x, p.y, Math.max(p.w, p.h) * .62);
  for (const w of live) { w.end += ms; clearTimeout(w.t); w.t = setTimeout(w.done, w.end - now); }
  for (const a of stage.getAnimations({subtree: true})) if (a.playState === "running" && !a.effect.target.classList.contains("num")) { a.pause(); paused.push(a); }
  setTimeout(() => { for (const a of paused) if (a.playState === "paused") a.play(); paused = []; }, ms);
}
const after = (ms, fn) => { const id = run; wait(ms).then(() => id === run && !skipping && fn()); };

function place(s) {
  const o = stage.getBoundingClientRect(), r = $("f" + s).getBoundingClientRect(), img = $("f" + s).querySelector("img");
  const k = Math.min(r.width / (img.naturalWidth || 1), r.height / (img.naturalHeight || 1)), h = (img.naturalHeight || 1) * k, w = (img.naturalWidth || 1) * k, floor = r.bottom - o.top;
  return {x: r.left - o.left + r.width / 2, y: floor - h / 2, top: floor - h, floor, h, w};
}
const frames = (list, dist, d, h) => list.map(([x, y, r, sx, sy, op = 1]) => ({transform: `translate(${x * dist * d / Rig.zoom}px,${y * h / Rig.zoom}px) rotate(${r * d}deg) scale(${sx},${sy})`, opacity: op}));

function context(s, turn, dir) {
  const foe = other(s), d = dir || -out(s), A = place(s), B = place(foe), D = Math.abs(B.x - A.x), mv = $("f" + s).firstElementChild, fmv = $("f" + foe).firstElementChild;
  const [kind, cols] = STUFF[turn.att.id];
  const play = (el, list, ms, easing, dist, h) => {
    if (skipping || calm.matches) return;
    el.getAnimations().forEach(a => a.cancel());
    const a = el.animate(frames(list, dist, d, h), {duration: ms / (speed * slow), fill: "forwards", easing}); if (performance.now() < frozen) { a.pause(); paused.push(a); }
  };
  return {
    A, B, D, d, el: $("f" + s), up: -Math.PI / 2, aim: d > 0 ? 0 : Math.PI, wait, after,
    move(list, ms, easing = "ease-out") { play(mv, list, ms, easing, D, A.h); return wait(ms); },
    jump(f) { play(mv, [f, f], 1, "linear", D, A.h); },
    settle() { play(mv, [[0,0,0,1,1]], 1, "linear", D, A.h); },
    spray(n, o = {}) { if (!skipping) FX.emit(kind, B.x, B.y, n, {c: cols, box: 14, ...o}); },
    dust(n) { if (!skipping) FX.emit("dust", A.x, A.floor, n, {a: -Math.PI / 2 - d * .9, spread: 1.2, v: [50, 240], c: ["#ffffffaa", ...STUFF.duneward[1]]}); },
    hit({lift = 0, far = 0} = {}) {
      const f = $("f" + foe);
      setHP(foe, turn.left);
      if (skipping) return;
      const shove = (l, ms, easing = "ease-out") => { play(fmv, l, ms, easing, Math.min(D, stage.clientWidth * .5), B.h); return wait(ms); };
      if (turn.defense === "dodge") { // slips away: nothing lands
        label("Dodged!", B, "dodge"); tell(turn.why); Sound.dodge(); FX.emit("dust", B.x, B.floor, 12, {a: -Math.PI / 2, spread: 2.4, v: [60, 220], g: 80, c: ["#ffffffaa"]});
        return shove(turn.def.tags.includes("light") ? [[0,0,0,1,1,1],[.08,-.55,-10,.96,1.05,.8],[.05,-.5,6,1,1,.9],[0,0,0,1,1,1]] : [[0,0,0,1,1,1],[.2,-.3,14,.94,1.07,.7],[.26,0,0,1.1,.9,1],[.26,0,0,1,1,1],[0,0,0,1,1,1]], 760);
      }
      if (turn.defense === "parry") { // knocks the special move aside; the strike back follows in start()
        const x = B.x - d * B.w * .42; label("Parry!", B, "parry"); tell(turn.why); Sound.parry(); FX.ring(x, B.y, B.h * .75, "#8df0ff", 520, 14); FX.emit("star", x, B.y, 22, {v: [160, 520], c: ["#fff", "#8df0ff", "#ffd21f"], s: [4, 10]});
        const done = shove([[0,0,0,1,1],[-.09,-.03,-14,1.08,.97],[-.05,0,6,1.03,1],[0,0,0,1,1]], 560); freeze(FREEZE.special, {x, y: B.y, w: B.w * .7, h: B.h * .7}); return done;
      }
      if (turn.defense === "block" && turn.left) { label("Blocked!", B, "block"); if (!turn.note) tell(turn.why); Sound.block(); }
      Sound.hit(turn.special || !turn.left ? 1 : .5, turn.strong < .9 && turn.left > 0, turn.def.tags, !turn.left); if (turn.left) after(50, () => Sound.cry(turn.def.id, true)); else { yelled = true; setTimeout(() => Sound.yell(turn.def.id), 90); }
      f.classList.add("hurt"); after(130, () => f.classList.remove("hurt"));
      const n = document.createElement("div"); n.className = "num" + (turn.strong > 1.1 ? " strong" : turn.strong < .9 ? " weak" : ""); n.textContent = `-${turn.damage}`; n.style.left = B.x + "px"; n.style.top = Math.max(150, B.top) + "px"; n.style.animationDuration = 1.1 / speed + "s"; stage.append(n); setTimeout(() => n.remove(), 1100 / speed);
      if (turn.note) tell(turn.note);
      if (turn.special) { window.World?.shake(1); stage.classList.remove("shake"); void stage.offsetWidth; stage.classList.add("shake"); }
      if (!turn.left) { // final blow: everything drops into slow motion while the loser flies, lands and bounces
        slow = KO.slow; FX.setSpeed(speed * slow); fallen = topple(foe, KO.ms / Math.max(1, speed)); freeze(FREEZE.ko, B); return wait(900);
      }
      const rest = react(turn.def, (l, ms) => { play(fmv, l, ms, "ease-out", Math.min(D, stage.clientWidth * .5), B.h); return wait(ms); }, turn, lift, far, B);
      if (turn.special) freeze(FREEZE.special, B);
      return rest;
    }
  };
}

function label(text, p, kind) {
  const e = document.createElement("div"); e.className = `num word ${kind}`; e.textContent = text; e.style.left = p.x + "px"; e.style.top = Math.max(kind === "block" ? 105 : 150, p.top - (kind === "block" ? 52 : 0)) + "px"; e.style.animationDuration = 1.5 / speed + "s"; stage.append(e); setTimeout(() => e.remove(), 1500 / speed);
}

// After a parry the defender strikes back at once
async function riposte(s, t) {
  const id = run, c = context(s, {att: t.def, def: t.att, damage: t.riposte.damage, left: t.riposte.left, strong: 1, special: false, defense: "", note: ""}), el = $("f" + s), walk = canMove(t.def);
  $("f" + other(s)).firstElementChild.getAnimations().forEach(a => a.id === "fall" || a.cancel());
  tell(`${t.def.name} strikes back!`); Sound.cry(t.def.id); el.style.zIndex = 4;
  await c.move(walk ? [[0,0,0,1,1],[-.06,.02,-8,1.06,.93],[.7,-.08,8,1.05,.97]] : [[0,0,0,1,1],[0,0,-14,1.05,.96],[0,0,16,1.1,1.04]], 380, "ease-in"); if (id !== run) return;
  c.spray(18, {v: [90, 340]}); await c.hit(); if (id !== run) return;
  if (walk) await c.move([[.7,-.08,8,1.05,.97],[.3,-.2,-4,1,1],[0,0,0,1,1]], 300); el.style.zIndex = "";
}

// How the defender takes the blow depends on its own body. x > 0 is away from the attacker.
function react(c, move, turn, lift, far, B) {
  const t = c.tags, has = k => t.includes(k), soft = turn.strong < .9, big = turn.special ? 1 : .55;
  if (has("rooted")) return move([[0,0,0,1,1],[0,0,16 * big,1,.96],[0,0,-9 * big,1,1],[0,0,4,1,1],[0,0,0,1,1]], 520);
  if (soft) {
    FX.ring(B.x, B.y, B.h * .6, "#ffffff", 380, 8);
    if (has("inflate")) return move([[0,0,0,1,1],[.05,-.05,0,1.35,1.35],[0,0,0,1,1]], 520);
    if (c.id === "platyroll") return move([[0,0,0,1,1],[.05,0,180,.75,.75],[.05,0,360,.75,.75],[0,0,360,1,1]], 560);
    if (has("camo")) return move([[0,0,0,1,1,1],[.06,0,0,1,1,.2],[.04,0,0,1,1,.4],[0,0,0,1,1,1]], 540);
    if (has("light")) return move([[0,0,0,1,1],[.08,-.4,8,1.05,.95],[0,0,0,1,1]], 540);
    if (has("thickfur")) return move([[0,0,0,1,1],[.03,0,0,1.15,1.08],[0,0,-3,.97,1.02],[0,0,0,1,1]], 500);
    return move([[0,0,0,1,1],[.05,.02,-6,1.05,.92],[0,0,0,1,1]], 460);
  }
  if (lift) return move([[0,0,0,1,1],[.04,-.6,30,.95,1.08],[.06,0,0,1.15,.82],[0,0,0,1,1]], 680);
  if (has("fish")) return move([[0,0,0,1,1],[.16 * big,-.12,35,1,1],[.06,.02,-14,1,1],[0,0,0,1,1]], 560);
  if (has("light")) return move([[0,0,0,1,1],[.2 * big,-.35,200,1,1],[.08,-.1,360,1,1],[0,0,360,1,1]], 620);
  if (c.id === "platyroll" || c.id === "ponpon") return move([[0,0,0,1,1],[.2 * big,0,360,.9,.9],[0,0,0,1,1]], 640);
  const k = far ? .3 : .16 * big;
  return move([[0,0,0,1,1],[k,-.1 * big,18 * big,.96,1.03],[k,0,-6,1.05,.94],[0,0,0,1,1]], 540);
}

// ---- Running, chasing and luring. The camera pulls back as they spread out. ----
async function travel(to, ms) {
  const id = run, from = {...Rig.off}, movers = Object.keys(to).filter(s => Math.abs(to[s] - from[s]) > .05), hopping = movers.filter(s => !$("f" + s).classList.contains("out")); // a knocked-out creature stays down
  if (!movers.length) return;
  if (!skipping && !calm.matches) {
    const dur = ms / speed;
    for (const s of hopping) {
      const c = byId[state[s]], el = $("f" + s).firstElementChild, h = $("f" + s).offsetHeight, hops = Math.max(2, Math.round(ms / 210)), list = [];
      el.getAnimations().forEach(a => a.cancel());
      const roll = c.id === "platyroll" || c.id === "ponpon", fly = c.tags.includes("light"), swim = $("f" + s).classList.contains("swim"), way = Math.sign(to[s] - from[s]);
      for (let i = 0; i <= hops * 2; i++) { const up = i % 2, mid = i > 0 && i < hops * 2; list.push({transform: roll ? `rotate(${way * 360 * i / hops / 2 * Math.max(1, Math.round(hops / 3))}deg) scale(${mid ? .86 : 1})` : fly ? `translateY(${mid ? -h * (.3 + up * .08) : 0}px) rotate(${mid ? way * 8 : 0}deg)` : swim ? `translateY(${up * -h * .05}px) rotate(${mid ? way * (up ? 7 : 2) : 0}deg)` : `translateY(${-up * h * .11}px) rotate(${mid ? way * (up ? 7 : 3) : 0}deg) scale(${up ? 1 : 1.04},${up ? 1.03 : .94})`}); }
      el.animate(list, {duration: dur});
      if (!swim) for (let i = 0; i < hops; i++) after(i * ms / hops, () => { const p = place(s); if (!fly) { FX.emit("dust", p.x, p.floor, 5, {a: -Math.PI / 2 - way * .8, spread: 1, v: [40, 170], c: ["#ffffff99", "#e9cfa0aa"]}); Sound.footstep(); } else if (i % 2 === 0) Sound.swish(); }); else Sound.swish();
    }
    const t0 = performance.now();
    await new Promise(done => { const go = now => { const k = Math.min(1, Math.max(0, (now - t0) / dur)); if (skipping || id !== run || k >= 1) return done(); const e = k * k * (3 - 2 * k); for (const s of movers) Rig.off[s] = from[s] + (to[s] - from[s]) * e; pose(); requestAnimationFrame(go); }; requestAnimationFrame(go); });
  }
  if (id !== run) return;
  for (const s of movers) Rig.off[s] = to[s]; pose();
}
const canMove = c => !c.tags.includes("rooted"), sly = c => ["camo", "light", "fast"].some(t => c.tags.includes(t)) || c.speed >= 7;
async function maneuver(t, i) {
  if (i === 0 || skipping || calm.matches) return;
  const s = t.att.id === state.L ? "L" : "R", f = other(s), key = (CREATURES.indexOf(t.att) * 7 + CREATURES.indexOf(t.def) * 3 + i) % 4, id = run;
  if (t.special && canMove(t.att) && canMove(t.def) && (sly(t.att) ? key !== 1 : key === 0)) {
    tell(`${t.att.name} backs away to lure ${t.def.name} in…`); await travel({[s]: out(s) * 5}, 900); if (id !== run) return;
    await wait(200); tell(`${t.def.name} takes the bait!`); await travel({[f]: out(s) * 4}, 800);
  } else if (t.special && canMove(t.def)) {
    tell(`${t.def.name} makes a run for it!`); face(f, true); await travel({[f]: out(f) * 6.5}, 950); if (id !== run) return;
    if (canMove(t.att)) { tell(`${t.att.name} gives chase!`); await travel({[s]: out(f) * 4}, 750); } else { tell(`${t.att.name} can't follow, but it can still reach!`); await wait(500); }
    if (id === run) face(f);
  } else if (t.special) { tell(`${t.def.name} is rooted and can't run. ${t.att.name} ${canMove(t.att) ? "takes a run-up" : "takes aim"}…`); await (canMove(t.att) ? travel({[s]: out(s) * 3.2}, 700) : wait(600)); }
  else if (key === 2 && canMove(t.def)) { tell(`${t.def.name} jumps back to keep its distance`); await travel({[f]: out(f) * 2.6}, 480); }
  else tell(`${t.att.name} attacks`);
}

// Opening clash: both rush in and their two materials burst together, different for every pair.
async function clash(L, R) {
  const turn = {att: L, def: R, left: R.hp, damage: 0}, a = context("L", turn), b = context("R", {...turn, att: R, def: L}), mx = (a.A.x + a.B.x) / 2, my = Math.min(a.A.y, a.B.y);
  const rush = (c, me) => c.move(me.tags.includes("rooted") ? [[0,0,0,1,1],[0,0,14,1.05,1],[0,0,-6,1,1],[0,0,0,1,1]] : me.tags.includes("light") ? [[0,-.7,0,1,1],[.3,-.2,14,1,1],[0,0,0,1,1]] : [[0,0,-6,1,1],[.3,-.06,8,1,1],[0,0,0,1,1]], 720, "ease-in-out");
  if (!skipping) { Sound.cry(L.id); after(120, () => Sound.cry(R.id)); }
  rush(a, L); rush(b, R); await wait(330);
  if (!skipping) { Sound.hit(.8); for (const c of [L, R]) { const [k, cols] = STUFF[c.id]; FX.emit(k, mx, my, 26, {c: cols, v: [90, 420], s: [4, 10], g: 260, life: [.5, 1.2]}); } FX.ring(mx, my, 150, "#fff", 480, 14); }
  await wait(620);
}

// A rare environmental challenge: it changes the arena, then each creature copes or struggles.
async function challenge(hit, id) {
  const e = CHALLENGES[hit.id];
  FX.setWeather(hit.id);
  if (!skipping) { say(`${e.name}!`); $("call").classList.add("warn"); Sound.weather(hit.id); after(500, () => Sound.say(hit.id)); tell(`Environmental challenge! ${e.tell}`); window.World?.weather?.(hit.id); if (hit.id === "quake") stage.classList.add("rumble"); }
  await wait(1900); if (id !== run) return; $("call").textContent = "";
  for (const s of ["L", "R"]) {
    const c = byId[state[s]], k = hit.cope[c.id], n = hit.loss[c.id], f = $("f" + s), mv = f.firstElementChild, p = place(s);
    if (!skipping) {
      tell(k.why ? `${c.name}'s ${k.why}` : `${c.name} pushes through`);
      if (!calm.matches) { mv.getAnimations().forEach(a => a.cancel()); mv.animate(frames(k.level === "good" ? [[0,0,0,1,1],[0,0,0,1.08,.9],[0,-.2,0,.96,1.06],[0,0,0,1,1]] : [[0,0,0,1,1],[-.03,0,-9,1.05,.88],[.03,0,7,1.05,.86],[-.03,0,-7,1.05,.88],[0,0,0,1,1]], 300, 1, p.h), {duration: 900 / speed, easing: "ease-in-out"}); }
      if (k.level === "good") { FX.ring(p.x, p.y, p.h * .7, "#ffd21f", 700, 12); FX.emit("star", p.x, p.y, 12, {v: [100, 300], c: ["#ffd21f", "#fff"], s: [5, 10]}); Sound.cry(c.id); }
      else { Sound.cry(c.id, true); f.classList.add("hurt"); after(200, () => f.classList.remove("hurt")); }
      if (n) { const d = document.createElement("div"); d.className = "num"; d.textContent = `-${n}`; d.style.left = p.x + "px"; d.style.top = Math.max(150, p.top) + "px"; d.style.animationDuration = 1.1 / speed + "s"; stage.append(d); setTimeout(() => d.remove(), 1100 / speed); }
    }
    setHP(s, hit.left[c.id]); await wait(1500); if (id !== run) return;
  }
  stage.classList.remove("rumble");
}

// Before a battle, the player can predict who will win
let verdict = null;
// A button in the style of the logo, like Battle: gold letters on a blue plate with a leaf
function logoButton(b, emoji, word) {
  const n = word.length, id = b.id + "Word", clip = b.id + "Clip", W = (emoji ? 150 : 96) + n * 37, mid = (n - 1) / 2, each = f => [...word].map((_, i) => f((i - mid) / mid)).join(" ");
  const drop = [...word].map((_, i) => { const y = k => 9 * ((k - mid) / mid) ** 2; return (i ? y(i) - y(i - 1) : y(0)).toFixed(1); }).join(" ");
  const text = `x="${W / 2 + (emoji ? 34 : -4)}" y="86" dy="${drop}" rotate="${each(k => (k * 6).toFixed(1))}" text-anchor="middle"`, plate = `M30 20Q${W / 2} 4 ${W - 30} 20Q${W - 9} 24 ${W - 8} 44L${W - 12} 88Q${W - 14} 104 ${W - 34} 107Q${W / 2} 120 34 107Q14 104 12 88L8 44Q9 24 30 20Z`;
  b.setAttribute("aria-label", word);
  b.innerHTML = `<svg viewBox="0 0 ${W} 124" aria-hidden="true"><defs><text id="${id}" ${text}>${word}</text><clipPath id="${clip}"><text ${text}>${word}</text></clipPath></defs>
    <path d="${plate}" transform="translate(0 7)" fill="#020c3f"/><path d="${plate}" fill="url(#goBlue)" stroke="url(#goRim)" stroke-width="7"/>
    <path d="M31 28Q${W / 2} 13 ${W - 31} 28Q${W - 19} 31 ${W - 18} 43Q${W / 2} 25 18 43Q19 31 31 28Z" fill="#fff" opacity=".22"/>
    <use href="#${id}" y="5" fill="#010a3c" stroke="#010a3c" stroke-width="16"/><use href="#${id}" fill="#05197a" stroke="#05197a" stroke-width="12"/><use href="#${id}" x="1.5" y="3" fill="#f55c00" stroke="#f55c00" stroke-width="2"/><use href="#${id}" x="-1" y="-1.8" fill="#fff" stroke="#fff" stroke-width="2"/><use href="#${id}" fill="url(#goGold)"/>
    <g clip-path="url(#${clip})"><rect class="shine" x="-70" width="60" height="124" fill="url(#goShine)"/></g>
    ${emoji && `<text class="emoji" x="52" y="84" text-anchor="middle" transform="rotate(-8 52 66)">${emoji}</text>`}<use href="#goLeafShape" transform="translate(${W - 52} 40) scale(.9)"/></svg>`;
}
const chip = () => $("chip").lastElementChild.textContent = Score.streak ? `Streak ${Score.streak}: ${Score.score}` : "Badges";
function ask() {
  if (Score.known(state.L, state.R)) $("stake").textContent = "You've already seen these two fight during this streak, so this one is just for fun.";
  else $("stake").textContent = Score.streak ? `Streak: ${Score.streak}. A right answer earns ${Score.points(Score.streak + 1)} points.` : `A right answer earns ${Score.points(1)} points and starts a streak.`;
  for (const s of ["L", "R"]) $("guess").querySelector(`[data-side=${s}]`).innerHTML = `<img src="${art(byId[state[s]])}" alt="">${byId[state[s]].name}`;
  $("predict").dataset.step = "who"; $("predictH").textContent = "Who will win?"; $("back").textContent = Cup.playing ? "Back to bracket" : "Change fighters";
  closeCards(); state.slot = ""; draw(); phase("predict"); $("predict").focus({preventScroll: true}); $("predict").scrollIntoView({block: "nearest", behavior: calm.matches ? "auto" : "smooth"});
}
// Then they can say why, for bonus points
let asked = null;
function predict(s) {
  Sound.click(); const g = byId[state[s]], f = byId[state[other(s)]];
  if (Score.known(g.id, f.id)) return start(false, g.id);
  asked = {guess: g.id, ...whyOptions(g, f, state.arena)}; const list = asked.options.map(t => [Math.random(), t]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  $("predict").dataset.step = "why"; $("predictH").textContent = `Why will ${g.name} win?`; $("stake").textContent = `Which adaptation will matter most in the ${arenaById[state.arena].name.toLowerCase()} arena? Get both right for ${Score.BONUS} extra points.`;
  $("reasons").replaceChildren(...list.map(t => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.addEventListener("click", () => { Sound.click(); start(false, asked.guess, {pick: t, right: asked.right}); }); return b; }));
  $("predict").focus({preventScroll: true}); $("predict").scrollIntoView({block: "nearest", behavior: calm.matches ? "auto" : "smooth"});
}
function openBadges() { Score.badges($("badges")); if (!$("badges").open) $("badges").showModal(); $("badges").scrollTop = 0; }

let struckBy = null, yelled = false;
async function start(replay, guess, why) {
  struckBy = replay === true ? struckBy : rollChallenge(state.arena);
  const id = ++run; skipping = false; slow = 1; fallen = null; wakers.forEach(f => f());
  closeCards(); calmDown(); state.slot = ""; draw(); FX.clear(); FX.setSpeed(speed); phase("fight"); scrollTo({top: 0, behavior: calm.matches ? "auto" : "smooth"});
  const L = byId[state.L], R = byId[state.R], result = battle(L, R, state.arena, struckBy);
  verdict = Score.settle(guess, result, state.arena, why); if (replay !== true) Cup.record(result, guess);
  Cup.playing ? logoButton($("again"), "🏆", "Bracket") : logoButton($("again"), "🥊", "New battle");
  for (const k of [result.winner.id, `move-${L.id}`, `move-${R.id}`]) Sound.preload(k); yelled = false; Sound.loadVoices(L.id); Sound.loadVoices(R.id);
  tell(`${L.name} against ${R.name} in the ${arenaById[state.arena].name.toLowerCase()} arena`);
  for (const n of ["3", "2", "1"]) { if (!skipping) { say(n, true); Sound.beep(); Sound.say(n); } await wait(800 * speed); if (id !== run) return; }
  if (!skipping) { say("Fight!", true); Sound.beep(true); Sound.say("fight"); } await wait(850 * speed); if (id !== run) return;
  $("call").textContent = "";
  await clash(L, R); if (id !== run) return;
  for (const [i, t] of result.turns.entries()) {
    if (i === CHALLENGE_TURN && result.struck) { await challenge(result.struck, id); if (id !== run) return; }
    const s = t.att === L ? "L" : "R", el = $("f" + s);
    const m = matchup(t.att, t.def, state.arena).notes.sort((a, b) => Math.abs(b.m - 1) - Math.abs(a.m - 1))[0]; t.note = t.special && !t.defense && m ? m.text : "";
    if (!skipping) $("call").textContent = "";
    await maneuver(t, i); if (id !== run) return;
    // The name, the shout, the sound and the move all start together
    if (t.special && !skipping) { say(`${t.att.move}!`); Sound.say(`move-${t.att.id}`, 1.9); Sound.power(t.att.hit, speed, .7); }
    else if (!skipping) { Sound.swish(); after(60, () => i % 3 === 0 && Sound.cry(t.att.id)); }
    const c = context(s, t); el.style.zIndex = 3;
    if (calm.matches) { c.hit(); await wait(700); } else await (t.special ? ATTACKS[t.att.id](c) : basicAttack(c, t.att));
    if (id !== run) return;
    setHP(other(s), t.left);
    if (t.riposte) { if (skipping) setHP(s, t.riposte.left); else await riposte(other(s), t); if (id !== run) return; setHP(s, t.riposte.left); }
    await wait(t.special ? 620 : 300); el.style.zIndex = ""; if (id !== run) return;
    if (t.left) { await travel({L: 0, R: 0}, 520); if (id !== run) return; }
  }
  if (fallen && !skipping) { await fallen; if (id !== run) return; }
  finish(result, id);
}

// Knocked out: launched into the air, tumbles, bounces twice and comes to rest on the ground until the next battle.
// Distances are in percent of the creature's box, so it stays put when the arena changes size.
// Resolves when it has come to rest. With no time given, it is simply laid down.
const HOPS = [[0, .48, .36], [.48, .78, .19], [.78, .94, .065]]; // [start, end, height] of the flight and each bounce
function topple(s, ms = 0, dir) {
  const f = $("f" + s), el = f.firstElementChild, img = f.querySelector("img"), d = dir || out(s), nw = img.naturalWidth || 1, nh = img.naturalHeight || 1, k = 1 / Math.max(nw, nh), w = nw * k, h = nh * k;
  // Tall creatures end up on their side. Wide ones would look upright that way, so they roll onto their back.
  const end = (nw / nh > 1.095 ? 172 : 102) * d, top = .38 - h; // the box turns around a point 62% of the way down
  // Read the artwork's real outline, so it touches the ground exactly at every angle instead of hovering
  let pts = [[-w / 2, top], [w / 2, top], [-w / 2, .38], [w / 2, .38]];
  try {
    const n = 48, c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"); if (f.classList.contains("flip")) { g.translate(n, 0); g.scale(-1, 1); } g.drawImage(img, 0, 0, n, n);
    const px = g.getImageData(0, 0, n, n).data, solid = []; for (let i = 0; i < n * n; i++) if (px[i * 4 + 3] > 140) solid.push([((i % n + .5) / n - .5) * w, top + ((i / n | 0) + .5) / n * h]); if (solid.length) pts = solid;
  } catch {}
  const lie = (deg, z, up, push, squash) => {
    const a = deg * Math.PI / 180, C = Math.cos(a), N = Math.sin(a); let l = 9, r = -9, low = -9;
    for (const [px, py] of pts) { const x = (px * C - py * N) * z, y = (px * N + py * C) * z; if (x < l) l = x; if (x > r) r = x; if (y > low) low = y; }
    return `translate(${((push - (l + r) / 2) * 100).toFixed(2)}%,${((.38 - low * (1 - squash) - up) * 100).toFixed(2)}%) scale(${1 + squash * .7},${1 - squash}) rotate(${deg.toFixed(1)}deg) scale(${z})`;
  };
  const list = [];
  for (let i = 0; i <= 56; i++) {
    const t = i / 56, hop = HOPS.find(([a, b]) => t >= a && t < b), q = hop ? (t - hop[0]) / (hop[1] - hop[0]) : 0, up = hop ? 4 * q * (1 - q) * hop[2] : 0;
    // Most of the turn happens in the first flight, then it rocks slightly with each bounce
    const turn = t < .48 ? .93 * (t / .48) : t < .78 ? .93 + .11 * ((t - .48) / .3) : 1.04 - .04 * Math.min(1, (t - .78) / .15);
    const dent = HOPS.reduce((m, [, b, H]) => Math.max(m, (1 - Math.abs(t - b) / .035) * H * .5), 0);
    list.push({transform: lie(end * turn, 1 - .12 * Math.min(1, t * 2), up, d * .14 * Math.min(1, t / .78), dent)});
  }
  el.getAnimations().forEach(a => a.cancel());
  const time = calm.matches ? 0 : ms; el.animate(time ? list : list.slice(-1).concat(list.slice(-1)), {duration: time || 1, fill: "forwards", id: "fall"});
  if (!time) return Promise.resolve();
  const id = run, unit = time * speed * slow; // wait() divides by these again
  HOPS.forEach(([, b, H], n) => wait(unit * b).then(() => {
    if (id !== run || skipping) return; const p = place(s); Sound.thud(1 - n * .32);
    FX.emit("dust", p.x, p.floor - 6, 22 - n * 7, {a: -Math.PI / 2, spread: 2.9, v: [90, 330 - n * 80], g: 120, s: [5, 12 - n * 2], life: [.4, .9], c: ["#ffffff99", "#e9cfa0bb"]});
    if (n === 0) { window.World?.shake(1); stage.classList.remove("shake"); void stage.offsetWidth; stage.classList.add("shake"); }
  }));
  return wait(unit);
}

async function finish(res, id) {
  const w = res.winner === byId[state.L] ? "L" : "R", l = other(w);
  const rushed = skipping; if (rushed) { Rig.off.L = Rig.off.R = 0; pose(); }
  FX.setSpeed(1); skipping = false; document.querySelectorAll(".num").forEach(n => n.remove());
  const lose = $("f" + l), mv = lose.firstElementChild, win = $("f" + w).firstElementChild;
  win.getAnimations().forEach(a => a.cancel()); slow = 1;
  for (const f of [lose, $("f" + w)]) { f.classList.remove("hurt", "shift"); f.style.zIndex = ""; } face("L"); face("R");
  setHP(l, 0); setHP(w, res.left);
  lose.classList.add("out"); const lag = yelled ? 250 : 900; if (!yelled) Sound.yell(res.loser.id); // let the scream be heard before the fanfare
  if (rushed || !fallen) topple(l); // skipped: just lay it down
  say(`${res.winner.name} wins!`); tell(`${res.loser.name} is out of energy`); setTimeout(() => id === run && Sound.fanfare(), lag); setTimeout(() => id === run && Sound.say(res.winner.id), lag + 650);
  if (!calm.matches) {
    win.animate(frames([[0,0,0,1,1],[0,0,0,1.1,.85],[0,-.28,0,.95,1.08],[0,0,0,1.08,.9],[0,-.18,0,.97,1.05],[0,0,0,1,1]], 1, 1, place(w).h), {duration: 1100, easing: "ease-in-out"});
    const p = place(w), [k, c] = STUFF[res.winner.id]; FX.emit(k, p.x, p.y, 50, {a: -Math.PI / 2, spread: 2.4, v: [200, 560], c, s: [4, 10], life: [.8, 1.7]}); FX.emit("star", p.x, p.y, 16, {a: -Math.PI / 2, spread: 2.4, v: [200, 520], c: ["#ffd21f", "#fff"], s: [6, 12], life: [.8, 1.6]});
  }
  await new Promise(r => setTimeout(r, calm.matches ? 0 : 2300 + lag)); if (id !== run) return;
  await travel({L: 0, R: 0}, 1); mv.getAnimations().forEach(a => a.finish());
  $("winner").textContent = `${res.winner.name} wins`;
  $("twist").hidden = !res.struck;
  if (res.struck) { const usual = battle(byId[state.L], byId[state.R], state.arena).winner, n = CHALLENGES[res.struck.id].name.toLowerCase(); $("twist").textContent = usual === res.winner ? `Environmental challenge: ${n}. ${usual.name} would have won without it too.` : `Environmental challenge: ${n}. It changed the result! ${usual.name} would have won without it.`; }
  $("why").innerHTML = res.reasons.map(r => `<li>${r.text}</li>`).join("");
  Score.verdict($("verdict"), verdict, res); chip(); if (verdict?.kind === "right") Sound.coin(); if (verdict?.kind === "wrong") Sound.miss();
  calmDown(); phase("result"); $("call").textContent = ""; $("result").focus({preventScroll: true});
}

function calmDown() { FX.setWeather(null); window.World?.weather?.(null); stage.classList.remove("rumble"); }
function setup() { Cup.leave(); run++; calmDown(); chip(); skipping = true; wakers.forEach(f => f()); skipping = false; slow = 1; fallen = null; FX.clear(); FX.setSpeed(1); document.querySelectorAll(".num").forEach(n => n.remove()); for (const s of ["L", "R"]) $("f" + s).style.zIndex = ""; state.slot = "L"; $("call").textContent = ""; phase("choose"); draw(); }

function leaveBattle() { const back = Cup.playing; setup(); if (back) Cup.open(true); else $("go").focus({preventScroll: true}); }

// ---- Cards: one on each side, open one or both ----
let opener = null;
function fillCard(s) {
  const c = byId[state[s]], foe = byId[state[other(s)]], both = !$("card" + other(s)).hidden, picking = body.dataset.phase === "choose";
  // Zoom the small map in on the creature's home, without running past the map's edges.
  const zoom = 2.6, tall = zoom * 1055 / 1491 * 2, [mx, my] = c.map, keep = (v, max) => Math.max(0, Math.min(max, v));
  const rows = [["Power", "power", "#f0372b"], ["Guard", "guard", "#1f6fe0"], ["Speed", "speed", "#ffb400"]];
  $("card" + s).innerHTML = `<div class="bar2">${both ? "" : `<button type="button" class="cmp" data-act="compare">Compare with ${foe.name}</button>`}<button type="button" data-act="close">Close</button></div>
    <div class="body"><img class="art" src="cards/${c.id}.webp" alt="${c.name} card" width="720" height="1008"><div><h2>${c.name}</h2><p>From ${arenaById[c.home].region} (${arenaById[c.home].name.toLowerCase()})</p>
    <div class="where" aria-hidden="true"><div style="left:${-100 * keep(mx / 100 * zoom - .5, zoom - 1)}%;top:${-100 * keep(my / 100 * tall - .5, tall - 1)}%"><img src="map.webp" alt=""><img class="pin" src="${art(c)}" alt="" style="left:${mx}%;top:${my}%"></div></div>
    <div class="stats">${rows.map(([n, k, col]) => `<span>${n}</span><i style="--v:${c[k] * 10}%;--c:${col}"></i><b class="${both && c[k] > foe[k] ? "best" : ""}">${c[k]}</b>`).join("")}</div>
    <h3>Adaptations</h3><ul>${c.traits.map(t => `<li>${t}</li>`).join("")}</ul><p>Special move: ${c.move}</p>${picking ? '<div class="tools" style="margin-top:16px"><button type="button" data-act="prev">Previous</button><button type="button" data-act="next">Next</button></div>' : ""}</div></div>`;
}
function openCard(s) { if ($("cardL").hidden && $("cardR").hidden) opener = document.activeElement; $("card" + s).hidden = false; syncCards(); $("card" + s).querySelector("[data-act=close]").focus(); }
function closeCards(which = ["L", "R"]) { const was = which.some(s => !$("card" + s).hidden); for (const s of which) $("card" + s).hidden = true; syncCards(); if (was && $("cardL").hidden && $("cardR").hidden && opener?.isConnected) opener.focus({preventScroll: true}); }
function syncCards() { const both = !$("cardL").hidden && !$("cardR").hidden; for (const s of ["L", "R"]) { $("card" + s).classList.toggle("pair", both); if (!$("card" + s).hidden) fillCard(s); } }
for (const s of ["L", "R"]) $("card" + s).addEventListener("click", e => {
  const act = e.target.closest("[data-act]")?.dataset.act; if (!act) return;
  if (act === "close") closeCards([s]); else if (act === "compare") openCard(other(s));
  else { const step = act === "next" ? 1 : 26; let i = CREATURES.indexOf(byId[state[s]]); do i = (i + step) % 27; while (CREATURES[i].id === state[other(s)]); state[s] = CREATURES[i].id; draw(); $("card" + s).querySelector(`[data-act=${act}]`).focus(); }
});
addEventListener("keydown", e => { if (e.key === "Escape") closeCards(); });

// ---- Controls ----
// Each tile is a window onto the creature's home. --x slides the view so neighbours don't look alike.
$("roster").innerHTML = CREATURES.map((c, i) => `<button type="button" data-id="${c.id}" class="in-${c.home}" style="--x:${i * 37 % 101}%"><i style="background-image:url(homes/${c.home}.webp)"></i><img src="${art(c)}" alt="" loading="lazy"><span>${c.name}</span></button>`).join("");
$("map").insertAdjacentHTML("beforeend", CREATURES.map(c => `<button type="button" data-id="${c.id}" class="in-${c.home}" style="left:${c.map[0]}%;top:${c.map[1]}%"><img src="${art(c)}" alt="" loading="lazy"><span>${c.name}</span></button>`).join(""));
function view(v) {
  $("roster").hidden = v === "map"; $("mapBox").hidden = v !== "map";
  $("asGrid").setAttribute("aria-pressed", v !== "map"); $("asMap").setAttribute("aria-pressed", v === "map");
  try { localStorage.setItem("biomia-view", v); } catch {}
}
$("asGrid").addEventListener("click", () => view("grid")); $("asMap").addEventListener("click", () => view("map"));
let saved = "grid"; try { saved = localStorage.getItem("biomia-view") || saved; } catch {}
view(saved);
for (const box of ["roster", "map"]) $(box).addEventListener("click", e => {
  const id = e.target.closest("button")?.dataset.id; if (!id) return;
  const s = state.slot || "L", o = other(s);
  if (state[o] === id) state[o] = state[s];
  state[s] = id; state.slot = o; draw(); Sound.click();
});
for (const s of ["L", "R"]) $("f" + s).addEventListener("click", () => { if (body.dataset.phase === "predict") return $("predict").dataset.step === "who" && predict(s); if (body.dataset.phase !== "choose") setup(); state.slot = s; draw(); });
stage.addEventListener("click", e => { const b = e.target.closest("[data-card]"); if (b) openCard(b.dataset.card); });
$("arenas").addEventListener("click", e => { const a = e.target.closest("button")?.dataset.arena; if (a) { state.arena = a; draw(); Sound.click(); $("arenas").querySelector(`[data-arena=${a}]`).focus(); } });
$("guess").addEventListener("click", e => { const b = e.target.closest("button"); if (b) predict(b.dataset.side); });
$("watch").addEventListener("click", () => start()); $("back").addEventListener("click", leaveBattle); $("noWhy").addEventListener("click", () => start(false, asked.guess));
$("tourney").addEventListener("click", () => { Sound.click(); Cup.open(); });
Cup.onPlay(m => { state.L = m.L; state.R = m.R; state.arena = m.arena; ask(); scrollTo({top: 0}); });
$("chip").addEventListener("click", openBadges);
$("badges").addEventListener("click", e => {
  const b = e.target.closest("[data-do]"); if (e.target === $("badges") || b?.dataset.do === "close") return $("badges").close();
  if (b?.dataset.do !== "wipe") return; if (b.dataset.sure) { Score.wipe(); openBadges(); chip(); } else { b.dataset.sure = 1; b.textContent = "Really erase? This can't be undone"; }
});
$("shuffle").addEventListener("click", () => { const pick = l => l[Math.random() * l.length | 0]; state.L = pick(CREATURES).id; do state.R = pick(CREATURES).id; while (state.R === state.L); state.arena = pick(ARENAS).id; draw(); Sound.click(); });
$("go").addEventListener("click", ask); $("replay").addEventListener("click", () => start(true));
$("again").addEventListener("click", leaveBattle);
$("logo").addEventListener("click", () => { closeCards(); setup(); view("grid"); scrollTo({top: 0, behavior: calm.matches ? "auto" : "smooth"}); });
$("speed").addEventListener("click", e => { const fast = speed === PACE.normal; speed = fast ? PACE.double : PACE.normal; FX.setSpeed(speed * slow); e.target.setAttribute("aria-pressed", fast); e.target.textContent = fast ? "Normal speed" : "Double speed"; });
$("skip").addEventListener("click", () => { skipping = true; wakers.forEach(f => f()); FX.clear(); });
for (const [id, k] of [["music", "music"], ["effects", "fx"]]) { $(id).setAttribute("aria-pressed", Sound.on[k]); $(id).addEventListener("click", () => $(id).setAttribute("aria-pressed", Sound.toggle(k))); }
// ---- Card gallery ----
const flow = $("flow"), N = CREATURES.length; let mid = -1, playing = !calm.matches, hold = 0, inView = false;
// Three copies in a row, so the cards loop: whenever it rests outside the middle copy, it hops back by a whole set.
flow.innerHTML = [0, 1, 2].map(n => CREATURES.map(c => `<button type="button" data-id="${c.id}" ${n === 1 ? `aria-label="${c.name}: enlarge card"` : 'tabindex="-1" aria-hidden="true"'}><img src="cards/${c.id}.webp" alt="" width="720" height="1008" loading="lazy" draggable="false"></button>`).join("")).join("");
const slides = [...flow.children], cardW = () => slides[0].getBoundingClientRect().width;
let drag = null, glide = 0, goal = null, idle = 0, width = 0;
function turn3D() {
  const w = cardW(), c = flow.scrollLeft / w; if (!w) return;
  slides.forEach((b, i) => { const d = i - c, k = Math.max(-1, Math.min(1, d)), far = Math.abs(d); if (far > 7) return; b.firstChild.style.transform = `perspective(1000px) translateX(${-Math.sign(d) * Math.max(0, far - .5) * 34}%) translateZ(${-Math.min(far, 1) * 150 - far * 26}px) rotateY(${-k * 48}deg)`; b.style.zIndex = 50 - Math.round(far); });
  const m = Math.max(0, Math.min(3 * N - 1, Math.round(c))); if (m !== mid) { slides[mid]?.classList.remove("mid"); mid = m; slides[m].classList.add("mid"); $("gName").textContent = CREATURES[m % N].name; }
}
// How far to hop to be back in the middle copy
const hop = x => { const set = N * cardW(); return x < set * .75 ? set : x > set * 1.75 ? -set : 0; };
function rest() { if (drag || glide || !cardW()) return; const h = hop(flow.scrollLeft); if (h) { flow.style.scrollSnapType = "none"; flow.scrollLeft += h; turn3D(); flow.style.scrollSnapType = ""; } }
function stopGlide() { cancelAnimationFrame(glide); glide = 0; goal = null; }
// Coast to a card and settle exactly on it, slowing down smoothly
function glideTo(card, tau = 190) {
  stopGlide(); const w = cardW(); if (!w) return; goal = card;
  if (calm.matches) { flow.scrollLeft = card * w; goal = null; return; }
  let end = card * w, from = flow.scrollLeft; const t0 = performance.now(); flow.style.scrollSnapType = "none";
  const step = now => {
    const k = Math.exp(-Math.max(0, now - t0) / tau); let x = end + (from - end) * k; const h = hop(x);
    if (h) { end += h; from += h; x += h; goal += h > 0 ? N : -N; }
    if (Math.abs(end - x) < .6) { flow.scrollLeft = end; flow.style.scrollSnapType = ""; glide = 0; goal = null; return; }
    flow.scrollLeft = x; glide = requestAnimationFrame(step);
  };
  glide = requestAnimationFrame(step);
}
const slideBy = d => glideTo((goal ?? mid) + d);
flow.addEventListener("scroll", () => { turn3D(); clearTimeout(idle); idle = setTimeout(rest, 160); }, {passive: true});
new ResizeObserver(() => { const w = cardW(); if (w && Math.abs(w - width) > .1) { width = w; stopGlide(); flow.scrollLeft = (mid < 0 ? N : mid) * w; } turn3D(); }).observe(flow);

// Drag with the mouse or a pen and let go to flick. Fingers use the phone's own scrolling, which already has momentum.
flow.addEventListener("pointerdown", e => { stopGlide(); if (e.pointerType === "touch") { flow.style.scrollSnapType = ""; return; } if (e.button) return; drag = {id: e.pointerId, x0: e.clientX, from: flow.scrollLeft, moved: false, trail: [[e.timeStamp, e.clientX]]}; });
flow.addEventListener("pointermove", e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.moved) { if (Math.abs(e.clientX - drag.x0) < 5) return; drag.moved = true; flow.setPointerCapture(drag.id); flow.classList.add("dragging"); flow.style.scrollSnapType = "none"; }
  let x = drag.from - (e.clientX - drag.x0); const h = hop(x); if (h) { drag.from += h; x += h; }
  flow.scrollLeft = x; drag.trail.push([e.timeStamp, e.clientX]); while (drag.trail.length > 2 && e.timeStamp - drag.trail[0][0] > 90) drag.trail.shift();
});
let dragged = false;
function drop(e) {
  if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; flow.classList.remove("dragging"); if (!d.moved) { flow.style.scrollSnapType = ""; rest(); return; }
  dragged = true; setTimeout(() => dragged = false, 0); hold = Date.now() + 5000;
  const [t, x] = d.trail[0], [t2, x2] = d.trail[d.trail.length - 1], v = e.timeStamp - t2 > 70 ? 0 : (x - x2) / Math.max(8, t2 - t); // px per ms; 0 if the hand had stopped
  const tau = 420, w = cardW(), far = Math.max(-11, Math.min(11, v * tau / w)); glideTo(Math.round(flow.scrollLeft / w + far), Math.abs(far) > .6 ? tau : 190);
}
flow.addEventListener("pointerup", drop); flow.addEventListener("pointercancel", drop); addEventListener("pointerup", drop);
flow.addEventListener("wheel", () => { if (glide) { stopGlide(); flow.style.scrollSnapType = ""; } }, {passive: true});
new IntersectionObserver(e => inView = e[0].isIntersecting, {threshold: .4}).observe(flow);
for (const e of ["pointerdown", "wheel", "keydown", "pointermove"]) flow.addEventListener(e, () => hold = Date.now() + 5000, {passive: true});
setInterval(() => playing && inView && !document.hidden && Date.now() > hold && !$("big").open && $("cardL").hidden && $("cardR").hidden && !drag && slideBy(1), 2600);
$("all").innerHTML = CREATURES.map(c => `<button type="button" data-id="${c.id}" aria-label="${c.name}: enlarge card"><img src="cards/${c.id}.webp" alt="" width="720" height="1008" loading="lazy"></button>`).join("");
const enlarge = c => { const im = $("big").querySelector("img"); im.src = `cards/${c.id}.webp`; im.alt = c.name + " card"; $("big").showModal(); };
$("all").addEventListener("click", e => { const id = e.target.closest("button")?.dataset.id; if (id) enlarge(byId[id]); });
$("gAll").addEventListener("click", () => { const on = $("gallery").classList.toggle("grid"); $("all").hidden = !on; $("gAll").setAttribute("aria-pressed", on); $("gAll").textContent = on ? "Show carousel" : "Show all cards"; });
const playText = () => $("gPlay").textContent = playing ? "Pause" : "Play"; playText();
$("gPlay").addEventListener("click", () => { playing = !playing; hold = 0; playText(); });
$("gPrev").addEventListener("click", () => { hold = Date.now() + 5000; slideBy(-1); }); $("gNext").addEventListener("click", () => { hold = Date.now() + 5000; slideBy(1); });
flow.addEventListener("keydown", e => { const d = {ArrowLeft: -1, ArrowRight: 1}[e.key]; if (d) { e.preventDefault(); slideBy(d); } });
flow.addEventListener("click", e => { if (dragged) return; const i = slides.indexOf(e.target.closest("button")); if (i < 0) return; if (i !== mid) return glideTo(i); enlarge(CREATURES[i % N]); });
$("big").addEventListener("click", () => $("big").close());
$("gPick").addEventListener("click", e => { const s = e.target.dataset.side, id = CREATURES[mid % N].id; if (!s) return; if (state[other(s)] === id) state[other(s)] = state[s]; state[s] = id; state.slot = other(s); draw(); Sound.click(); Sound.cry(id); scrollTo({top: 0, behavior: calm.matches ? "auto" : "smooth"}); });

// ---- Title screen: the logo over the 3D arenas, which fade into one another ----
// Links to a matchup skip it. Start opens the arena that is showing.
const TITLE = {order: ["desert", "marine", "rainforest", "arctic", "savanna", "mangrove", "tundra", "boreal"], hold: 5200, fade: 2200}; // ms each arena stays, and how long a crossfade takes
let titleTimer = 0;
function titleArena(id) {
  state.arena = id; stage.dataset.arena = id; FX.setAir(id); window.World?.set(id, TITLE.fade);
  const old = [...$("scene").children]; $("scene").insertAdjacentHTML("beforeend", `<svg viewBox="0 0 1600 800" preserveAspectRatio="xMidYMax slice">${SCENES[id]}</svg>`); setTimeout(() => intro && old.forEach(e => e.remove()), TITLE.fade);
}
function openTitle() {
  intro = true; document.body.dataset.intro = ""; logoButton($("start"), "", "Start"); titleArena(TITLE.order[Math.random() * 8 | 0]);
  setTimeout(() => window.World || stage.classList.add("flat"), 3500); // no 3D here: show the drawn arenas instead
  if (!calm.matches) titleTimer = setInterval(() => document.hidden || titleArena(TITLE.order[(TITLE.order.indexOf(state.arena) + 1) % 8]), TITLE.hold + TITLE.fade);
}
function closeTitle() {
  if (!intro) return; intro = false; clearInterval(titleTimer); Sound.click();
  const open = () => { delete document.body.dataset.intro; stage.classList.remove("flat"); scrollTo(0, 0); draw(); $("go").focus({preventScroll: true}); };
  document.startViewTransition && !calm.matches ? document.startViewTransition(open) : open();
}
$("start").addEventListener("click", closeTitle);
addEventListener("keydown", e => { if (intro && !e.repeat && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); closeTitle(); } });

// ---- Two-player mode (versus.js), opened with a secret code on the title screen ----
const CODE = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"]; let typed = [], leaf = [], usual = speed;
function openVersus() {
  if (versus) return; intro = false; versus = true; clearInterval(titleTimer); typed = []; leaf = []; usual = speed; speed = 1; stage.classList.remove("flat"); body.dataset.vs = ""; delete body.dataset.intro; body.dataset.phase = "versus"; scrollTo(0, 0); draw(); Versus.open();
}
function closeVersus() { versus = false; speed = usual; Rig.ease = 1; delete body.dataset.vs; setup(); if (location.hash) history.replaceState(null, "", location.pathname + location.search); openTitle(); }
addEventListener("keydown", e => { if (!intro) return; typed = [...typed, e.key.length === 1 ? e.key.toLowerCase() : e.key].slice(-CODE.length); if (typed.join() === CODE.join()) { e.preventDefault(); openVersus(); } });
$("title").querySelector("img").addEventListener("click", e => { const r = e.target.getBoundingClientRect(); if ((e.clientX - r.left) / r.width < .74 || (e.clientY - r.top) / r.height > .5) return; leaf = [...leaf, e.timeStamp].slice(-5); if (leaf.length === 5 && leaf[4] - leaf[0] < 4000) openVersus(); });
Versus.wire({state, stage, Rig, calm, face, draw, pose, place, context, say, topple, freeze, label, wait, logoButton, FREEZE, KO, exit: closeVersus,
  slow(v) { slow = v; FX.setSpeed(v); }, fresh() { run++; skipping = true; wakers.forEach(f => f()); skipping = false; slow = 1; frozen = 0; paused = []; FX.clear(); FX.setAir(state.arena); FX.setSpeed(1); document.querySelectorAll(".num").forEach(n => n.remove()); }});

addEventListener("hashchange", () => { if (location.hash === "#versus") return openVersus(); if (versus) return; if (location.hash.slice(1) !== hash() && readHash()) intro ? closeTitle() : setup(); });
if (readHash()) { delete document.body.dataset.intro; draw(); } else { openTitle(); if (location.hash === "#versus") openVersus(); }
chip();
}
