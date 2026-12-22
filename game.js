{
const $ = id => document.getElementById(id), body = document.body, stage = $("stage");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const art = c => `creatures/${c.id}.webp`;
const state = {L: "albert", R: "bluffy", arena: "savanna", slot: "L"};
let run = 0, speed = 1, skipping = false, wakers = new Set(), viewing = 0;

// ---- Remember the matchup in the address, so a battle can be shared as a link ----
function readHash() {
  const m = location.hash.slice(1).match(/^([a-z]+)-vs-([a-z]+)-in-([a-z]+)$/);
  if (m && byId[m[1]] && byId[m[2]] && m[1] !== m[2] && arenaById[m[3]]) { [state.L, state.R, state.arena] = m.slice(1); return true; }
}
const hash = () => `${state.L}-vs-${state.R}-in-${state.arena}`;

// ---- Drawing ----
let drawn = "";
function draw() {
  if (drawn !== state.arena) {
    drawn = state.arena;
    $("scene").innerHTML = `<svg viewBox="0 0 1600 800" preserveAspectRatio="xMidYMax slice">${SCENES[drawn]}</svg>`;
    document.documentElement.style.setProperty("--ground", GROUND[drawn]);
    FX.clear(); FX.setAir(drawn);
  }
  for (const s of ["L", "R"]) {
    const c = byId[state[s]], f = $("f" + s), img = f.querySelector("img");
    if (img.getAttribute("src") !== art(c)) img.src = art(c);
    f.className = "fighter" + ((s === "L") === (c.face === "left") ? " flip" : "") + (c.tags.includes("fish") || state.arena === "marine" && !c.tags.includes("rooted") ? " swim" : "") + (state.slot === s ? " on" : "");
    f.setAttribute("aria-label", `${s === "L" ? "Left" : "Right"} fighter: ${c.name}. Select to change.`);
    f.firstElementChild.getAnimations().forEach(a => a.cancel());
    $("hud" + s).innerHTML = `<div class="top"><b>${c.name}</b><span></span></div><div class="bar"><i class="lag"></i><i class="hp"></i></div><button type="button" data-card="${c.id}">View card</button>`;
    setHP(s, c.hp);
  }
  $("arenas").innerHTML = ARENAS.map(a => `<button type="button" data-arena="${a.id}" aria-pressed="${a.id === state.arena}">${a.name}</button>`).join("");
  document.querySelectorAll("#roster button, #map button").forEach(b => { const on = [state.L, state.R].includes(b.dataset.id); b.classList.toggle("picked", on); b.setAttribute("aria-pressed", on); });
  $("hint").textContent = `Choosing the ${state.slot === "L" ? "left" : "right"} fighter`;
  if (location.hash.slice(1) !== hash()) try { history.replaceState(null, "", "#" + hash()); } catch {}
}
function setHP(s, v) {
  const c = byId[state[s]], k = v / c.hp, hud = $("hud" + s);
  hud.querySelector("span").textContent = `${v} HP`;
  hud.querySelectorAll("i").forEach(i => i.style.transform = `scaleX(${k})`);
  hud.querySelector(".hp").className = "hp" + (k < .25 ? " low" : k < .55 ? " mid" : "");
}
function phase(p) { body.dataset.phase = p; }
function say(t) { const e = $("call"); e.textContent = t; e.classList.remove("pop"); void e.offsetWidth; e.classList.add("pop"); }

// ---- Time: every wait obeys the speed and skip buttons ----
const wait = ms => skipping ? Promise.resolve() : new Promise(r => { const done = () => { clearTimeout(t); wakers.delete(done); r(); }; const t = setTimeout(done, ms / speed); wakers.add(done); });
const after = (ms, fn) => { const id = run; wait(ms).then(() => id === run && !skipping && fn()); };

function place(s) {
  const o = stage.getBoundingClientRect(), r = $("f" + s).getBoundingClientRect(), img = $("f" + s).querySelector("img");
  const k = Math.min(r.width / (img.naturalWidth || 1), r.height / (img.naturalHeight || 1)), h = (img.naturalHeight || 1) * k, w = (img.naturalWidth || 1) * k, floor = r.bottom - o.top;
  return {x: r.left - o.left + r.width / 2, y: floor - h / 2, top: floor - h, floor, h, w};
}
const frames = (list, dist, d, h) => list.map(([x, y, r, sx, sy, op = 1]) => ({transform: `translate(${x * dist * d}px,${y * h}px) rotate(${r * d}deg) scale(${sx},${sy})`, opacity: op}));

function context(s, turn) {
  const foe = s === "L" ? "R" : "L", d = s === "L" ? 1 : -1, A = place(s), B = place(foe), D = Math.abs(B.x - A.x), mv = $("f" + s).firstElementChild, fmv = $("f" + foe).firstElementChild;
  const [kind, cols] = STUFF[turn.att.id];
  const play = (el, list, ms, easing, dir, h) => {
    if (skipping || calm.matches) return;
    el.getAnimations().forEach(a => a.cancel());
    const an = el.animate(frames(list, D, dir, h), {duration: ms / speed, fill: "forwards", easing: "linear"});
    an.effect.updateTiming({easing});
  };
  return {
    A, B, D, d, el: $("f" + s), up: -Math.PI / 2, aim: d > 0 ? 0 : Math.PI, wait, after,
    move(list, ms, easing = "ease-out") { play(mv, list, ms, easing, d, A.h); return wait(ms); },
    jump(f) { play(mv, [f, f], 1, "linear", d, A.h); },
    settle() { play(mv, [[0,0,0,1,1]], 1, "linear", d, A.h); },
    spray(n, o = {}) { if (!skipping) FX.emit(kind, B.x, B.y, n, {c: cols, box: 14, ...o}); },
    dust(n) { if (!skipping) FX.emit("dust", A.x, A.floor, n, {a: -Math.PI / 2 - d * .9, spread: 1.2, v: [50, 240], c: ["#ffffffaa", ...STUFF.duneward[1]]}); },
    hit({lift = 0, far = 0} = {}) {
      const f = $("f" + foe);
      setHP(foe, turn.left);
      if (skipping) return;
      f.classList.add("hurt"); after(130, () => f.classList.remove("hurt"));
      const n = document.createElement("div"); n.className = "num" + (turn.strong > 1.1 ? " strong" : turn.strong < .9 ? " weak" : ""); n.textContent = `-${turn.damage}`; n.style.left = B.x + "px"; n.style.top = Math.max(150, B.top) + "px"; stage.append(n); setTimeout(() => n.remove(), 900);
      if (turn.special) { stage.classList.remove("shake"); void stage.offsetWidth; stage.classList.add("shake"); }
      return react(turn.def, (l, ms) => { play(fmv, l, ms, "ease-out", d, B.h); return wait(ms); }, turn, lift, far, B);
    }
  };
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

// Opening clash: both rush in and their two materials burst together, different for every pair.
async function clash(L, R) {
  const turn = {att: L, def: R, left: R.hp, damage: 0}, a = context("L", turn), b = context("R", {...turn, att: R, def: L}), mx = (a.A.x + a.B.x) / 2, my = Math.min(a.A.y, a.B.y);
  const rush = (c, me) => c.move(me.tags.includes("rooted") ? [[0,0,0,1,1],[0,0,14,1.05,1],[0,0,-6,1,1],[0,0,0,1,1]] : me.tags.includes("light") ? [[0,-.7,0,1,1],[.3,-.2,14,1,1],[0,0,0,1,1]] : [[0,0,-6,1,1],[.3,-.06,8,1,1],[0,0,0,1,1]], 720, "ease-in-out");
  rush(a, L); rush(b, R); await wait(330);
  if (!skipping) for (const c of [L, R]) { const [k, cols] = STUFF[c.id]; FX.emit(k, mx, my, 26, {c: cols, v: [90, 420], s: [4, 10], g: 260, life: [.5, 1.2]}); }
  FX.ring(mx, my, 150, "#fff", 480, 14);
  await wait(560);
}

async function start() {
  const id = ++run; skipping = false; wakers.forEach(f => f());
  state.slot = ""; draw(); FX.clear(); phase("fight"); scrollTo({top: 0, behavior: calm.matches ? "auto" : "smooth"});
  const L = byId[state.L], R = byId[state.R], out = battle(L, R, state.arena);
  say(`${L.name} vs ${R.name}`);
  await wait(950); if (id !== run) return;
  await clash(L, R); if (id !== run) return;
  for (const t of out.turns) {
    const s = t.att === L ? "L" : "R", c = context(s, t), el = $("f" + s);
    if (!skipping) say(t.special ? `${t.att.move}!` : "");
    el.style.zIndex = 3;
    if (calm.matches) { c.hit(); await wait(700); } else await (t.special ? ATTACKS[t.att.id](c) : basicAttack(c, t.att));
    if (id !== run) return;
    setHP(s === "L" ? "R" : "L", t.left);
    await wait(t.left ? 330 : 100); el.style.zIndex = "";
    if (id !== run) return;
  }
  finish(out, id);
}

async function finish(out, id) {
  const w = out.winner === byId[state.L] ? "L" : "R", l = w === "L" ? "R" : "L", d = w === "L" ? 1 : -1;
  FX.setSpeed(1); skipping = false; document.querySelectorAll(".num").forEach(n => n.remove());
  const lose = $("f" + l), mv = lose.firstElementChild, win = $("f" + w).firstElementChild;
  for (const m of [mv, win]) m.getAnimations().forEach(a => a.cancel());
  for (const f of [lose, $("f" + w)]) f.classList.remove("hurt", "shift");
  setHP(l, 0); setHP(w, out.left);
  lose.classList.add("out");
  const fall = out.loser.tags.includes("rooted") ? [[0,0,0,1,1,1],[0,.06,8,1.05,.8,1],[0,.12,12,1.05,.62,.7]] : [[0,0,0,1,1,1],[.05,-.12,20,1,1,1],[.1,.02,82,.85,.85,.7]];
  mv.animate(frames(fall, 300, d, place(l).h), {duration: calm.matches ? 1 : 750 / speed, fill: "forwards", easing: "ease-in"});
  say(`${out.winner.name} wins!`);
  if (!calm.matches) {
    win.animate(frames([[0,0,0,1,1],[0,0,0,1.1,.85],[0,-.28,0,.95,1.08],[0,0,0,1.08,.9],[0,-.18,0,.97,1.05],[0,0,0,1,1]], 1, 1, place(w).h), {duration: 1000, easing: "ease-in-out"});
    const p = place(w), [k, c] = STUFF[out.winner.id]; FX.emit(k, p.x, p.y, 50, {a: -Math.PI / 2, spread: 2.4, v: [200, 560], c, s: [4, 10], life: [.8, 1.7]}); FX.emit("star", p.x, p.y, 16, {a: -Math.PI / 2, spread: 2.4, v: [200, 520], c: ["#ffd21f", "#fff"], s: [6, 12], life: [.8, 1.6]});
  }
  await new Promise(r => setTimeout(r, calm.matches ? 0 : 1300 / speed)); if (id !== run) return;
  $("winner").textContent = `${out.winner.name} wins`;
  $("why").innerHTML = out.reasons.map(t => `<li>${t}</li>`).join("");
  $("elsewhere").innerHTML = ARENAS.map(a => { const o = battle(byId[state.L], byId[state.R], a.id); return `<button type="button" data-arena="${a.id}" ${a.id === state.arena ? 'aria-current="true"' : ""}><img src="${art(o.winner)}" alt="">${a.name}<small>${o.winner.name} wins</small></button>`; }).join("");
  phase("result"); $("call").textContent = ""; $("result").focus({preventScroll: true});
}

function setup() { run++; skipping = true; wakers.forEach(f => f()); skipping = false; FX.clear(); state.slot = "L"; $("call").textContent = ""; phase("choose"); draw(); }

// ---- Card viewer ----
function openCard(id) {
  const c = byId[id]; viewing = CREATURES.indexOf(c);
  $("cardImg").src = `cards/${c.id}.webp`; $("cardImg").alt = `${c.name} card`;
  $("cardName").textContent = c.name; $("cardHome").textContent = `From ${arenaById[c.home].region} (${arenaById[c.home].name.toLowerCase()})`;
  // Zoom the small map in on the creature's home, without running past the map's edges.
  const zoom = 2.6, ratio = 2, tall = zoom * 1055 / 1491 * ratio, [mx, my] = c.map, keep = (v, max) => Math.max(0, Math.min(max, v));
  const layer = $("cardMap").firstElementChild; layer.style.left = `${-100 * keep(mx / 100 * zoom - .5, zoom - 1)}%`; layer.style.top = `${-100 * keep(my / 100 * tall - .5, tall - 1)}%`;
  $("cardPin").src = art(c); $("cardPin").style.left = mx + "%"; $("cardPin").style.top = my + "%";
  $("cardStats").innerHTML = [["Power", c.power, c.power * 10, "#f0372b"], ["Guard", c.guard, c.guard * 10, "#1f6fe0"], ["Speed", c.speed, c.speed * 10, "#ffb400"]].map(([n, v, p, col]) => `<span>${n}</span><i style="--v:${p}%;--c:${col}"></i><b>${v}</b>`).join("");
  $("cardTraits").innerHTML = c.traits.map(t => `<li>${t}</li>`).join(""); $("cardMove").textContent = `Special move: ${c.move}`;
  if (!$("card").open) $("card").showModal();
}
const turnCard = n => openCard(CREATURES[(viewing + n + 27) % 27].id);

// ---- Controls ----
$("roster").innerHTML = CREATURES.map(c => `<button type="button" data-id="${c.id}"><img src="${art(c)}" alt="" loading="lazy">${c.name}</button>`).join("");
$("map").insertAdjacentHTML("beforeend", CREATURES.map(c => `<button type="button" data-id="${c.id}" style="left:${c.map[0]}%;top:${c.map[1]}%"><img src="${art(c)}" alt="" loading="lazy"><span>${c.name}</span></button>`).join(""));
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
  const s = state.slot, o = s === "L" ? "R" : "L";
  if (state[o] === id) state[o] = state[s];
  state[s] = id; state.slot = o; draw();
});
for (const s of ["L", "R"]) $("f" + s).addEventListener("click", () => { if (body.dataset.phase !== "choose") setup(); state.slot = s; draw(); });
stage.addEventListener("click", e => { const b = e.target.closest("[data-card]"); if (b) openCard(b.dataset.card); });
$("arenas").addEventListener("click", e => { const a = e.target.closest("button")?.dataset.arena; if (a) { state.arena = a; draw(); $("arenas").querySelector(`[data-arena=${a}]`).focus(); } });
$("elsewhere").addEventListener("click", e => { const a = e.target.closest("button")?.dataset.arena; if (a) { state.arena = a; start(); } });
$("shuffle").addEventListener("click", () => { const pick = l => l[Math.random() * l.length | 0]; state.L = pick(CREATURES).id; do state.R = pick(CREATURES).id; while (state.R === state.L); state.arena = pick(ARENAS).id; draw(); });
$("go").addEventListener("click", start); $("replay").addEventListener("click", start);
$("again").addEventListener("click", () => { setup(); $("go").focus({preventScroll: true}); });
$("speed").addEventListener("click", e => { speed = speed === 1 ? 2 : 1; FX.setSpeed(speed); e.target.setAttribute("aria-pressed", speed === 2); e.target.textContent = speed === 2 ? "Normal speed" : "Double speed"; });
$("skip").addEventListener("click", () => { skipping = true; wakers.forEach(f => f()); FX.clear(); });
$("cardX").addEventListener("click", () => $("card").close());
$("cardPrev").addEventListener("click", () => turnCard(-1)); $("cardNext").addEventListener("click", () => turnCard(1));
$("card").addEventListener("click", e => e.target === $("card") && $("card").close());
$("card").addEventListener("keydown", e => { if (e.key === "ArrowLeft") turnCard(-1); if (e.key === "ArrowRight") turnCard(1); });
addEventListener("hashchange", () => { if (location.hash.slice(1) !== hash() && readHash()) setup(); });
readHash(); draw();
}
