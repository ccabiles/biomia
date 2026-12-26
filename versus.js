// Versus mode: two players, one screen, best of three rounds. The rules are in duel.js; this file handles the controls, screens and animation.
const Versus = (() => {
  const root = document.getElementById("vs"), body = document.body, $ = id => document.getElementById(id), SIDES = ["L", "R"], other = s => s === "L" ? "R" : "L";
  // Physical key positions, so other keyboard layouts work too
  const KEYS = {KeyA: ["L", "l"], KeyD: ["L", "r"], KeyW: ["L", "u"], KeyS: ["L", "b"], KeyF: ["L", "a"], KeyG: ["L", "p"], ArrowLeft: ["R", "l"], ArrowRight: ["R", "r"], ArrowUp: ["R", "u"], ArrowDown: ["R", "b"], KeyK: ["R", "a"], KeyL: ["R", "p"]};
  const PAD = {0: "u", 1: "b", 2: "a", 3: "p", 4: "b", 5: "b", 12: "u", 13: "b", 14: "l", 15: "r"};
  const HELP = {L: [["A D", "Move"], ["W", "Jump"], ["S", "Block"], ["F", "Attack"], ["G", "Special"]], R: [["← →", "Move"], ["↑", "Jump"], ["↓", "Block"], ["K", "Attack"], ["L", "Special"]]};
  const touch = matchMedia("(pointer: coarse)");
  let G, mode = "off", w = null, held = {L: {}, R: {}}, pads = {}, last = 0, hold = 0, match = 0, cursor = {L: 0, R: 8}, locked = {L: false, R: false}, wantPause = false, raf = 0, cry = 0;
  const el = {}; // parts of the score display

  // ---- Win streaks and the hall of fame. Saved in this browser only; streaks last until the tab is closed ----
  const Hall = (() => {
    const KEY = "biomia-hall", SIZE = 10, LEAST = 2, RUDE = "ASS FUC FUK FCK FUX SHT CUM DIK DIC COK TIT KKK NIG FAG SEX CNT WTF JIZ HOE SUK".split(" "); let list = [];
    try { list = JSON.parse(localStorage.getItem(KEY)) || []; } catch {} list = Array.isArray(list) ? list.filter(e => e && /^[A-Z]{3}$/.test(e.name) && e.wins > 0 && byId[e.with]).slice(0, SIZE) : [];
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {} };
    return {
      SIZE, rude: n => RUDE.includes(n), fits: n => n >= LEAST && (list.length < SIZE || n > list.at(-1).wins),
      add(name, wins, c) { const e = {name, wins, with: c}, i = list.findIndex(x => x.wins < wins); list.splice(i < 0 ? list.length : i, 0, e); list = list.slice(0, SIZE); save(); return e; }, // on a tie, whoever got there first stays ahead
      wipe() { list = []; save(); }, table: mine => list.length ? `<ol class="vsHall">${list.map((e, i) => `<li${e === mine ? ' class="mine"' : ""}><span>${i + 1}</span><img src="creatures/${e.with}.webp" alt="${byId[e.with].name}"><b>${e.name}</b><em>${e.wins} wins</em></li>`).join("")}</ol>` : `<p>No names yet. Win ${LEAST} or more matches in a row to get on the board.</p>`, empty: () => !list.length
    };
  })();
  // Playing alone: cpu is the difficulty, or null with two players. Wins against the CPU stay out of the hall of fame
  const LEVELS = [null, "easy", "medium", "hard"], title = l => l[0].toUpperCase() + l.slice(1); let cpu = null, brain = null;
  let streak = {L: {n: 0}, R: {n: 0}}, duo, signing = null, again = 0;
  try { const t = JSON.parse(sessionStorage.getItem("biomia-streak")); if (t && SIDES.every(s => Number.isInteger(t[s]?.n) && (!t[s].n || byId[t[s].c]))) streak = t; } catch {}
  duo = streak; const keep = () => { try { sessionStorage.setItem("biomia-streak", JSON.stringify(duo)); } catch {} };
  function rival(level) { cpu = level; streak = level ? {L: {n: 0}, R: {n: 0}} : duo; body.toggleAttribute("data-cpu", !!level); }
  const flame = s => streak[s].n > 1 ? `<span class="vsStreak" aria-label="${streak[s].n} wins in a row">🔥${streak[s].n}</span>` : "";
  // A streak is over: if it makes the top ten, that player signs with three letters
  async function endStreak(s) { const {n, c} = streak[s]; streak[s] = {n: 0}; keep(); if (cpu || !Hall.fits(n)) return; const name = await sign(s, n, c), e = Hall.add(name, n, c); Sound.fanfare(); await board(e); }
  function sign(s, n, c) {
    return new Promise(done => {
      panel(`<h2>New high score!</h2><p>Player ${s === "L" ? 1 : 2} won ${n} matches in a row with ${byId[c].name}. Sign your name:</p><div class="vsSign">${[0, 1, 2].map(i => `<div><button type="button" data-turn="u" data-i="${i}" aria-label="Letter ${i + 1}: next">▲</button><b>A</b><button type="button" data-turn="b" data-i="${i}" aria-label="Letter ${i + 1}: previous">▼</button></div>`).join("")}</div><p class="vsNote" aria-live="polite">${s === "L" ? "<kbd>W</kbd><kbd>S</kbd> change letter, <kbd>A</kbd><kbd>D</kbd> move, <kbd>F</kbd> confirm" : "<kbd>↑</kbd><kbd>↓</kbd> change letter, <kbd>←</kbd><kbd>→</kbd> move, <kbd>K</kbd> confirm"}</p>`, [["sign", "Done"]]);
      mode = "sign"; document.activeElement?.blur(); signing = {s, at: 0, l: [0, 0, 0], done}; letters();
    });
  }
  const letters = () => $("vsMenu").querySelectorAll(".vsSign>div").forEach((d, i) => { d.classList.toggle("on", i === signing.at); d.querySelector("b").textContent = String.fromCharCode(65 + signing.l[i]); });
  function turn(k) { const q = signing; if (!q) return; if (k === "u" || k === "b") q.l[q.at] = (q.l[q.at] + (k === "u" ? 1 : 25)) % 26; else if (k === "l" || k === "p") q.at = Math.max(0, q.at - 1); else if (k === "r") q.at = Math.min(2, q.at + 1); else if (k === "a") { if (q.at < 2) q.at++; else return signed(); } Sound.click(); letters(); }
  function signed() { const q = signing, name = String.fromCharCode(...q.l.map(n => 65 + n)); if (Hall.rude(name)) { $("vsMenu").querySelector(".vsNote").textContent = "Please choose different letters."; q.at = 0; letters(); return; } signing = null; Sound.coin(); q.done(name); }
  function board(mine) { return new Promise(done => { panel(`<h2>🏆 Hall of Fame</h2><p>Longest winning streaks on this device</p>${Hall.table(mine)}`, [["ok", mine ? "Continue" : "Close"], ...(mine || Hall.empty() ? [] : [["wipe", "Erase table"]])]); resume = () => { resume = null; $("vsMenu").hidden = true; done(); }; }); }
  async function hall() { const id = match; Sound.click(); await board(); if (id === match) { mode = "select"; document.activeElement?.blur(); } }
  // Leaving in the middle of a match ends the streak of whoever is behind, so nobody can dodge a loss
  async function leave(next, all) {
    const ends = all ? SIDES : []; if (!all && resume && w?.live) { const gap = w.L.wins - w.R.wins || w.L.hp - w.R.hp; if (gap) ends.push(gap < 0 ? "L" : "R"); }
    if (all) rival(null);
    resume = null; for (const s of ends) await endStreak(s); next();
  }

  // ---- Picture of the controls: a keyboard with both players' keys and hands. Keys light up when pressed ----
  const WORDS = {l: "Left", r: "Right", u: "Jump", b: "Block", a: "Attack", p: "Special"};
  function keyboard() {
    const U = 64, keys = []; // positions are in key widths
    const row = (y, x, list) => list.forEach(([code, text, w = 1]) => { keys.push([code, text, x, y, w]); x += w; }), abc = t => [...t].map(c => ["Key" + c, c]);
    row(0, 0, [["", "Tab", 1.5], ...abc("QWERTYUIOP"), ["", "["], ["", "]"], ["", "\\", 1.5]]); row(1, 0, [["", "Caps", 1.75], ...abc("ASDFGHJKL"), ["", ";"], ["", "'"], ["", "Enter", 2.25]]);
    row(2, 0, [["", "Shift", 2.25], ...abc("ZXCVBNM"), ["", ","], ["", "."], ["", "/"], ["", "Shift", 2.75]]); row(3, 0, [["", "", 1.5], ["", "", 1.25], ["", "", 1.25], ["", "Space", 6], ["", "", 1.25], ["", "", 1.25], ["", "", 2.5]]);
    row(2, 16.4, [["ArrowUp", "↑"]]); row(3, 15.4, [["ArrowLeft", "←"], ["ArrowDown", "↓"], ["ArrowRight", "→"]]);
    const caps = keys.map(([code, text, x, y, w]) => { const k = KEYS[code], cx = (x + w / 2) * U; return `<g class="${k ? "use " + k[0] : "idle"}"${k ? ` data-key="${k.join("")}"` : ""}><rect x="${x * U + 3}" y="${y * U + 3}" width="${w * U - 6}" height="${U - 6}" rx="10"/><text x="${cx}" y="${y * U + (k ? 27 : 38)}">${text}</text>${k ? `<text class="does" x="${cx}" y="${y * U + 46}">${WORDS[k[1]]}</text>` : ""}</g>`; }).join("");
    // A glove: fingertips, then the palm they join and the wrist
    const glove = (s, name, palm, tips) => { const [px, py] = palm, f = tips.map(([x, y, bx, by = py - .5]) => `M${x * U} ${y * U}L${bx * U} ${by * U}`).join(""), arm = `M${px * U} ${py * U}V${8.4 * U}`; return `<g class="glove ${s}"><g class="rim"><path d="${f}" stroke-width="44"/><path d="${arm}" stroke-width="122"/></g><g class="fill"><path d="${f}" stroke-width="34"/><path d="${arm}" stroke-width="112"/></g><path class="cuff" d="M${(px - .87) * U} ${(py + 1.35) * U}h${1.74 * U}" stroke-width="22"/><text x="${px * U}" y="${(py + .28) * U}">${name}</text></g>`; };
    const hands = glove("L", "Left", [2.95, 4.75], [[1.45, 2.75, 2.2], [2.25, 2.2, 2.6], [3.25, 2.2, 3.15], [4.25, 2.2, 3.7], [4.6, 3.95, 3.7, 4.8]]) + glove("L", "Right", [6.25, 4.75], [[5.25, 2.2, 5.6], [6.25, 2.2, 6.1], [7, 2.5, 6.6], [7.55, 3.1, 7], [5.35, 4.05, 5.6, 4.8]])
      + glove("R", "Left", [9.4, 4.75], [[8.1, 3.1, 8.7], [8.55, 2.5, 9], [9.25, 2.2, 9.4], [10.25, 2.2, 10], [10.7, 4.05, 10, 4.8]]) + glove("R", "Right", [16.95, 5.95], [[15.9, 4.18, 16.35], [16.9, 4.18, 16.85], [17.9, 4.18, 17.4], [18.6, 4.7, 17.7], [15.35, 5.1, 16.3, 5.9]]);
    return `<svg class="vsKeys" viewBox="-6 -4 1224 474" role="img" aria-label="Keyboard. Player 1: left hand on A, S and D, with W to jump; right hand on F to attack and G for the special. Player 2: left hand on K to attack and L for the special; right hand on the arrow keys.">${caps}${hands}</svg>`;
  }
  const ICON = {p: "⭐", u: "▲", a: "🥊", l: "◀", b: "🛡️", r: "▶"}, clusters = () => cpu ? [["L", [..."lbr"]], ["L", [..."uap"]]] : SIDES.map(s => [s, [..."pualbr"]]);
  const padPicture = () => `<div class="vsPads">${clusters().map(([s, ks], i) => `<div class="${s}"><h3>${cpu ? ["Left thumb", "Right thumb"][i] : `Player ${i + 1}`}</h3><div>${ks.map(k => `<span data-key="${s + k}">${ICON[k]}<small>${WORDS[k]}</small></span>`).join("")}</div></div>`).join("")}</div>`;
  function controls() {
    const from = mode, back = resume, t = touch.matches; try { sessionStorage.setItem("biomia-keys", 1); } catch {}
    panel(`<h2>${t ? "Your buttons" : "Where to put your hands"}</h2>${t ? (cpu ? "" : "<p>Player 1 uses the buttons on the left, Player 2 the ones on the right.</p>") + padPicture() : `<div class="vsWho"><b class="L">Player 1</b><b class="R">Player 2</b></div>${keyboard()}<p>Try your keys now: they light up when you press them.${cpu ? " Playing alone, you can use either side." : ""}</p><p class="vsSmall">Using a controller? Stick moves, <b>A</b> jumps, <b>B</b> blocks, <b>X</b> attacks, <b>Y</b> is your special.</p>`}`, [["ok", "Got it"]]);
    $("vsMenu").firstElementChild.classList.add("wide"); mode = "keys";
    resume = () => { resume = null; $("vsMenu").hidden = true; document.activeElement?.blur(); if (from === "select") { mode = "select"; return; } mode = "fight"; pause(); resume = back; };
  }

  // ---- Controls: keyboard, touch buttons and game controllers all end up in act() ----
  function act(s, k, down) {
    if (cpu && mode !== "keys") s = "L"; // alone, either set of keys works
    if (mode === "sign" && signing?.s === s) { clearTimeout(again); if (down && (k === "u" || k === "b")) { const go = () => { if (mode === "sign" && held[s][k]) { turn(k); again = setTimeout(go, 110); } }; again = setTimeout(go, 380); } } // hold to run through the letters
    if (down === !!held[s][k]) return; held[s][k] = down; if (mode === "keys") { root.querySelector(`[data-key="${s + k}"]`)?.classList.toggle("lit", down); if (down) Sound.click(); return; } if (!down) return;
    if (mode === "fight") { if ((k === "a" || k === "p") && w) Duel.press(w[s], k); }
    else if (mode === "select") choose(s, k); else if (mode === "talk") { if (k === "a") onward?.(); } else if (mode === "sign") { if (s === signing?.s) turn(k); } else if (mode === "menu") menu(k);
  }
  addEventListener("keydown", e => {
    if (mode === "off" || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === "Escape" || e.code === "KeyP") { e.preventDefault(); if (!e.repeat) mode === "fight" ? pause() : mode === "select" ? leave(close, true) : resume && resume(); return; }
    const k = KEYS[e.code]; if (!k) return; e.preventDefault(); if (!e.repeat) act(...k, true);
  });
  addEventListener("keyup", e => { const k = KEYS[e.code]; if (k && mode !== "off") act(...k, false); });
  const letGo = () => { held = {L: {}, R: {}}; };
  addEventListener("blur", () => { letGo(); if (mode === "fight") pause(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden && mode === "fight") pause(); });
  function pollPads() { // one controller plays the right side; two take a side each
    const list = [...(navigator.getGamepads?.() || [])].filter(p => p?.connected);
    list.slice(0, 2).forEach((p, i) => {
      const s = cpu ? "L" : list.length > 1 ? SIDES[i] : "R", now = {}; p.buttons.forEach((b, n) => { if (PAD[n] && b.pressed) now[PAD[n]] = true; }); const [x = 0, y = 0] = p.axes; if (x < -.5) now.l = true; if (x > .5) now.r = true; if (y < -.6) now.u = true; if (y > .6) now.b = true;
      const was = pads[p.index] || {}; for (const k of "lrubap") if (!!now[k] !== !!was[k]) act(s, k, !!now[k]);
      const st = !!p.buttons[9]?.pressed; if (st && !was.st) mode === "fight" ? pause() : resume && resume(); now.st = st; pads[p.index] = now;
    });
  }

  // ---- Choosing creatures ----
  const cols = () => getComputedStyle($("vsGrid")).gridTemplateColumns.split(" ").length;
  const bars = c => [["Power", c.power], ["Guard", c.guard], ["Speed", c.speed]].map(([n, v]) => `<li><span>${n}</span><i style="--v:${v * 10}%"></i></li>`).join("");
  function side(s) {
    const c = CREATURES[cursor[s]], n = s === "L" ? 1 : 2;
    return `<h2>${cpu && s === "R" ? `🤖 CPU: ${title(cpu)}` : `Player ${n}`} ${flame(s)}</h2><div class="vsArt"><img src="creatures/${c.id}.webp" alt=""></div><h3>${c.name}</h3><ul class="vsStats">${bars(c)}</ul><p class="vsPerk">${Duel.PERKS[Duel.perk(c)]}</p><p class="vsReady" aria-live="polite">${locked[s] ? "Ready!" : cpu && s === "R" ? "Picks after you" : touch.matches ? (s === "L" || locked.L ? "Tap a creature" : "Your turn is next") : `Press <kbd>${s === "L" ? "F" : "K"}</kbd> to pick`}</p>`;
  }
  function select() {
    mode = "select"; resume = null; match++; locked = {L: false, R: false}; letGo(); G.fresh(); Sound.setFight(false); tidy(); root.className = "vsSelect"; body.removeAttribute("data-fighting");
    root.innerHTML = `<div class="vsTop"><button type="button" class="vsLogo" data-do="exit" aria-label="Biomia: back to the home screen" title="Home"><img src="logo.webp" alt="" width="720" height="240"></button><button type="button" data-do="hall">🏆 Hall of Fame</button><button type="button" data-do="keys">🎮 Controls</button><div class="vsRival" role="group" aria-label="Opponent">${LEVELS.map(l => `<button type="button" data-level="${l || ""}" aria-pressed="${l === cpu}">${l ? `🤖 ${title(l)}` : "👥 2 players"}</button>`).join("")}</div><p>Best of 3 rounds. Matching creatures allowed!</p></div>
      <section class="vsSide" data-s="L" aria-label="Player 1">${side("L")}</section>
      <div id="vsGrid" role="group" aria-label="Creatures">${CREATURES.map((c, i) => `<button type="button" class="in-${c.home}" data-i="${i}" tabindex="-1" style="background-image:url(homes/${c.home}.webp)" aria-label="${c.name}"><img src="creatures/${c.id}.webp" alt=""></button>`).join("")}</div>
      <section class="vsSide" data-s="R" aria-label="Player 2">${side("R")}</section>
      <div class="vsHelp">${SIDES.map(s => `<dl>${HELP[s].map(([k, v]) => `<div><dt>${k.split(" ").map(x => `<kbd>${x}</kbd>`).join("")}</dt><dd>${v}</dd></div>`).join("")}</dl>`).join(`<p>Land and block hits to fill your power bar, then use your special. Block or jump to stop a rival's.${cpu ? " Either set of keys works." : ""}</p>`)}</div>`;
    mark();
  }
  function mark() { [...$("vsGrid").children].forEach((b, i) => { b.classList.toggle("p1", cursor.L === i); b.classList.toggle("p2", cursor.R === i); b.classList.toggle("ok1", cursor.L === i && locked.L); b.classList.toggle("ok2", cursor.R === i && locked.R); }); }
  function show(s) { const box = root.querySelector(`.vsSide[data-s=${s}]`); box.innerHTML = side(s); box.classList.toggle("ok", locked[s]); mark(); }
  function choose(s, k) {
    if (k === "a") { if (!locked[s]) lock(s); return; }
    if (k === "p") { if (locked[s] && !(locked.L && locked.R)) { locked[s] = false; show(s); } else if (!locked[s]) { Sound.click(); rival(LEVELS[(LEVELS.indexOf(cpu) + 1) % 4]); select(); } return; } // changed their mind
    if (locked[s]) return; const n = CREATURES.length, c = cols(), i = cursor[s], to = {l: i - 1, r: i + 1, u: i - c, b: i + c}[k]; if ((k === "l" || k === "r") ? true : to >= 0 && to < n) { cursor[s] = (to + n) % n; Sound.click(); show(s); }
  }
  const draw1 = () => { let i; do i = Math.random() * CREATURES.length | 0; while (i === cursor.R); return i; };
  async function cpuPicks() { const id = match; for (let i = 0; i < 9; i++) { await nap(60 + i * 16); if (id !== match || mode !== "select" || !locked.L) return; cursor.R = draw1(); Sound.click(); show("R"); } lock("R"); }
  function lock(s) { locked[s] = true; const c = CREATURES[cursor[s]]; Sound.coin(); Sound.cry(c.id); Sound.loadVoices(c.id); SIDES.forEach(show); if (cpu && s === "L") cpuPicks(); if (locked.L && locked.R) { const id = match; setTimeout(() => id === match && mode === "select" && begin(), 750); } }
  root.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) { if (mode === "talk") onward?.(); return; }
    if (b.dataset.turn) { if (signing) { signing.at = +b.dataset.i; turn(b.dataset.turn); } return; }
    if (b.dataset.level !== undefined) { if ((b.dataset.level || null) !== cpu) { Sound.click(); rival(b.dataset.level || null); select(); } return; }
    if (b.dataset.i) { const s = !locked.L ? "L" : !locked.R && !cpu ? "R" : null; if (s) { cursor[s] = +b.dataset.i; lock(s); } b.blur(); }
    if (b.dataset.do) ({exit: () => leave(close, true), resume: () => resume && resume(), ok: () => resume && resume(), pause, rematch: () => begin(true), next: () => { cursor.R = draw1(); begin(); }, pick: () => leave(select), hall, keys: controls, sign: () => signing && signed(), wipe: () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Really erase? This can't be undone"; return; } Hall.wipe(); resume && resume(); }})[b.dataset.do]();
  });

  // ---- A match ----
  function hud() {
    const pips = s => `<div class="vsPips">${"<i></i>".repeat(Duel.RULE.rounds)}</div>`;
    root.className = "vsFight"; root.innerHTML = SIDES.map(s => `<div class="vsBar" data-s="${s}"><div class="vsName"><b>${cpu && s === "R" ? "🤖 " : ""}${byId[G.state[s]].name} ${flame(s)}</b>${pips(s)}</div><div class="bar"><i class="lag"></i><i class="hp"></i></div><div class="vsPower"><i></i><span>Special ready!</span></div></div>`).join("") + `<div id="vsTime" role="timer">60</div><button type="button" id="vsPause" data-do="pause" aria-label="Pause">❚❚</button><button type="button" id="vsHome" class="vsLogo" data-do="pause" aria-label="Biomia: pause and go home" title="Home"><img src="logo.webp" alt="" width="720" height="240"></button>`
      + `<div class="vsTouch">${clusters().map(([s, ks]) => `<div data-s="${s}">${ks.map(k => `<button type="button" tabindex="-1" data-k="${k}" aria-label="${WORDS[k]}">${ICON[k]}</button>`).join("")}</div>`).join("")}</div><div id="vsMenu" hidden></div>`;
    for (const s of SIDES) { const b = root.querySelector(`.vsBar[data-s=${s}]`); el[s] = {hp: b.querySelectorAll(".bar i"), power: b.querySelector(".vsPower i"), box: b, pips: b.querySelectorAll(".vsPips i"), was: {}}; }
    el.time = $("vsTime");
    root.querySelectorAll(".vsTouch button").forEach(b => { const s = b.parentElement.dataset.s, k = b.dataset.k; b.addEventListener("pointerdown", e => { e.preventDefault(); b.setPointerCapture(e.pointerId); act(s, k, true); }); for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(t, () => act(s, k, false)); b.addEventListener("contextmenu", e => e.preventDefault()); });
  }
  function score() {
    for (const s of SIDES) {
      const f = w[s], e = el[s], k = f.hp / 100;
      if (e.was.hp !== f.hp) { e.was.hp = f.hp; e.hp.forEach(i => i.style.transform = `scaleX(${k})`); e.hp[1].className = "hp" + (k < .25 ? " low" : k < .55 ? " mid" : ""); if (f.hp > 0 && k <= .3) Sound.setDanger(true); }
      if (e.was.power !== f.power) { e.was.power = f.power; e.power.style.transform = `scaleX(${f.power / 100})`; if (e.box.classList.contains("full") !== f.power >= 100) { e.box.classList.toggle("full"); if (f.power >= 100) Sound.coin(); } }
      if (e.was.wins !== f.wins) { e.was.wins = f.wins; e.pips.forEach((p, i) => p.classList.toggle("on", i < f.wins)); }
    }
    const t = String(Math.ceil(w.left)); if (el.time.textContent !== t) { el.time.textContent = t; el.time.classList.toggle("late", w.left <= 10); if (w.left <= 5 && w.left > 0 && w.live) Sound.beep(); }
  }
  const box = s => $("f" + s), mover = s => box(s).firstElementChild, nap = ms => new Promise(r => setTimeout(r, ms));
  function begin(again) {
    const id = ++match; if (!again) for (const s of SIDES) G.state[s] = CREATURES[cursor[s]].id;
    G.state.slot = ""; const list = ARENAS.map(a => a.id).filter(a => a !== G.state.arena); G.state.arena = list[Math.random() * list.length | 0];
    mode = "wait"; resume = null; w = null; tidy(); body.dataset.fighting = ""; hud(); G.fresh(); G.draw(); G.state.slot = ""; for (const s of SIDES) { Sound.loadVoices(G.state[s]); Sound.preload("move-" + G.state[s]); Sound.preload(G.state[s]); }
    round(id, null, 1);
  }
  function tidy() { for (const s of SIDES) { const f = box(s), m = f.firstElementChild; m.getAnimations().forEach(a => a.cancel()); m.style.transform = ""; m.style.opacity = ""; f.classList.remove("out", "hurt", "shift", "guard", "dizzy", "safe", "rival"); f.style.zIndex = ""; } $("call").textContent = ""; }
  async function round(id, old, n) {
    w = Duel.round(byId[G.state.L], byId[G.state.R], G.state.arena, old); if (old) tidy(); G.fresh(); G.Rig.ease = 1; hold = 0; brain = cpu && Duel.cpu(cpu); box("R").classList.toggle("rival", G.state.L === G.state.R); mode = "wait"; score(); Sound.setFight(true); Sound.setDanger(false);
    run(); await nap(n === 1 ? 1300 : 300); if (id !== match) return; // the first round waits for both to beam in
    G.say(n > 2 ? "Final round" : `Round ${n}`); Sound.beep(); await nap(1250); if (id !== match) return;
    G.say("Fight!", true); Sound.beep(true); Sound.say("fight"); mode = "fight"; last = performance.now(); await nap(700); if (id === match && $("call").textContent === "Fight!") $("call").textContent = "";
    if (wantPause || document.hidden) pause();
  }
  const words = {};
  function run() { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame); }
  function frame(now) {
    if (mode === "off") return; raf = requestAnimationFrame(frame); pollPads(); if (!w || !["fight", "wait", "end"].includes(mode)) { last = now; return; }
    let dt = Math.min(.05, (now - last) / 1000); last = now; if (now < hold) return; if (mode === "end") dt *= G.KO.slow;
    const cinema = SIDES.some(s => w[s].act?.kind === "special"); G.Rig.ease = cinema ? 0 : .16; // the camera holds still during a special, so its effects land in the right place
    const half = G.stage.clientWidth / 2 / G.Rig.ppu / G.Rig.zoom - 1.7; w.view = cinema ? [G.Rig.pan - half, G.Rig.pan + half] : null;
    const keys = mode === "fight" ? {L: held.L, R: brain ? brain(w.R, w.L, w, dt) : held.R} : {L: {}, R: {}};
    if (mode !== "wait") for (let left = dt; left > 0; left -= 1 / 120) Duel.step(w, Math.min(left, 1 / 120), keys, tell);
    show3(now / 1000); score();
  }
  // Puts both creatures where the rules say they are
  function show3(t) {
    const {Rig} = G; for (const s of SIDES) Rig.off[s] = w[s].x - (s === "L" ? -1 : 1) * Rig.half || 1e-6; G.pose();
    for (const s of SIDES) {
      const f = w[s], b = box(s), a = f.act; if (b.classList.contains("out")) continue;
      G.face(s, (s === "L") !== (f.face > 0)); b.classList.toggle("guard", f.block); b.style.setProperty("--g", f.guard / 100); b.classList.toggle("dizzy", f.broken); b.classList.toggle("safe", f.safe > 0 && f.stun <= 0); b.classList.toggle("faint", f.perk === "camo" && f.still > .7);
      if (a?.kind === "special" || mode === "wait") continue;
      let x = 0, r = 0, sx = 1, sy = 1; const u = Rig.ppu;
      if (a) { const q = a.t / a.up, out = Math.max(0, 1 - Math.max(0, a.t - a.up - .06) / .2); if (q < 1) { x = -.35 * q; r = -9 * q; sx = 1 - .05 * q; } else { x = .8 * out; r = 11 * out; sx = 1 + .12 * out; sy = 1 - .07 * out; } }
      else if (f.stun > 0) { const q = Math.min(1, f.stun / .25); x = -.15 * q; r = f.broken ? Math.sin(t * 9) * 7 : -15 * q; sy = 1 - .05 * q; }
      else if (f.block) { x = -.1; r = -4; sx = 1.05; sy = .92; }
      else if (f.y > 0) { const v = Math.max(-1, Math.min(1, f.vy / 16)); sy = 1 + .1 * Math.abs(v); sx = 1 - .07 * Math.abs(v); r = -v * 8; }
      else if (Math.abs(f.vx) > .5) { r = Math.sin(t * 13) * 4 + Math.sign(f.vx) * f.face * 4; sy = 1 + Math.abs(Math.sin(t * 13)) * .035; }
      mover(s).style.transform = `translate(${(x * f.face * u).toFixed(1)}px,${(-f.y * u).toFixed(1)}px) rotate(${(r * f.face).toFixed(1)}deg) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
    }
  }
  const sideOf = f => f === w.L ? "L" : "R";
  function at(f) { const s = sideOf(f), p = G.place(s), up = f.act?.kind === "special" ? 0 : f.y * G.Rig.ppu * G.Rig.zoom; return {...p, y: p.y - up, top: p.top - up}; }
  function pop(p, text, cls = "") { const n = document.createElement("div"); n.className = "num" + cls; n.textContent = text; n.style.left = p.x + "px"; n.style.top = Math.max(150, p.top) + "px"; n.style.animationDuration = "1s"; G.stage.append(n); setTimeout(() => n.remove(), 1000); }
  const shake = () => { window.World?.shake(1); G.stage.classList.remove("shake"); void G.stage.offsetWidth; G.stage.classList.add("shake"); };

  // Everything the rules report turns into sound and pictures here
  function tell(what, e) {
    const now = performance.now();
    if (what === "swing") { Sound.swish(); if (now - cry > 900 && Math.random() < .4) { cry = now; Sound.cry(e.f.c.id); } }
    if (what === "jump") Sound.swish();
    if (what === "land") { const p = G.place(sideOf(e.f)); FX.emit("dust", p.x, p.floor - 4, 6, {a: -Math.PI / 2, spread: 2.8, v: [40, 160], c: ["#ffffff88"]}); }
    if (what === "shoot") { const p = at(e.f), [k, c] = STUFF[e.f.c.id], v = 15 * G.Rig.ppu * G.Rig.zoom; FX.emit(k, p.x + e.f.face * p.w * .35, p.y, 12, {a: e.f.face > 0 ? 0 : Math.PI, spread: .16, v: [v * .85, v * 1.05], g: 40, drag: 1, life: [.4, .6], s: [5, 9], c, aim: k === "spine"}); }
    if (what === "special") special(e.f, e.o);
    if (what === "dodge") { G.label("Dodged!", at(e.d), "dodge"); Sound.dodge(); }
    if (what === "parry") { const p = at(e.d), x = p.x + e.d.face * p.w * .4; G.label("Parry!", p, "parry"); Sound.parry(); FX.ring(x, p.y, p.h * .7, "#8df0ff", 420, 12); FX.emit("star", x, p.y, 18, {v: [160, 480], c: ["#fff", "#8df0ff", "#ffd21f"], s: [4, 9]}); hold = now + 90; }
    if (what === "block") { const p = at(e.d); Sound.block(); FX.emit("star", p.x + e.d.face * p.w * .4, p.y, 7, {v: [90, 300], c: ["#fff", "#9fdcff"], s: [3, 7]}); if (e.kind === "special") { G.label("Blocked!", p, "block"); shake(); } hold = now + 40; }
    if (what === "break") { const p = at(e.d); G.label("Guard broken!", p, "parry"); Sound.block(); Sound.thud(.8); FX.emit("shard", p.x, p.y, 26, {v: [160, 520], c: ["#bfeaff", "#fff"], s: [4, 10]}); shake(); }
    if (what === "hurt") {
      const p = at(e.d), [k, c] = STUFF[e.a.c.id], big = e.kind === "special", m = matchup(e.a.c, e.d.c, w.arena).v, s = sideOf(e.d); FX.emit(k, p.x, p.y, big ? 24 : 10, {c, box: 14, v: [120, big ? 480 : 340]}); if (!big) FX.ring(p.x - e.d.face * -.3 * p.w, p.y, 46, "#fff", 200, 7);
      Sound.hit(big || e.down ? 1 : .5, m < .9 && e.d.hp > 0, e.d.c.tags, e.d.hp <= 0); if (e.d.hp > 0 && now - cry > 260) { cry = now; Sound.cry(e.d.c.id, true); }
      pop(p, `-${e.n}`, m > 1.1 ? " strong" : m < .9 ? " weak" : ""); if (e.d.combo > 1) { words.combo = e.d.combo; G.label(`${e.d.combo} hits!`, {...p, top: p.top - 40}, "dodge"); }
      box(s).classList.add("hurt"); setTimeout(() => box(s).classList.remove("hurt"), 130); if (e.d.hp > 0) { if (big) { shake(); G.freeze(G.FREEZE.special, p); hold = now + G.FREEZE.special; } else hold = now + (e.down ? 95 : 55); }
    }
    if (what === "ko") over(e.d, e.a); if (what === "time") over(null);
  }
  // Special moves reuse the hand-made animations from attacks.js; the rules decide whether they connect
  async function special(f, o) {
    const id = match, now = w, s = sideOf(f), m = mover(s), c = G.context(s, {att: f.c, def: o.c, special: true, damage: 0, left: 1, strong: 1, defense: "", note: ""}, f.face), stale = () => id !== match || now !== w, never = new Promise(() => {}), when = p => p.then(v => stale() ? never : v);
    m.style.transform = ""; mover(other(s)).getAnimations().forEach(a => a.cancel()); box(s).classList.remove("guard", "faint"); box(s).style.zIndex = 4; let hit = false;
    G.say(`${f.c.move}!`); Sound.say(`move-${f.c.id}`, 1.9); Sound.power(f.c.hit, 1, .7);
    const land = () => { if (!hit && !stale()) { hit = true; Duel.land(now, f, tell); } return when(G.wait(260)); };
    const ctx = {...c, wait: ms => when(c.wait(ms)), after: (ms, fn) => c.after(ms, () => stale() || fn()), move: (...a) => stale() ? never : when(c.move(...a)), hit: land};
    if (G.calm.matches) { await ctx.wait(600); await land(); } else await ATTACKS[f.c.id](ctx);
    if (stale()) return; land(); box(s).classList.remove("shift"); m.getAnimations().forEach(a => a.cancel()); box(s).style.zIndex = ""; Duel.done(f); if ($("call").textContent === `${f.c.move}!`) $("call").textContent = "";
    if (wantPause && mode === "fight") pause();
  }

  // ---- End of a round, end of the match ----
  async function over(loser, by) {
    const id = match, now = w; mode = "end"; wantPause = false; let win = by; $("call").textContent = "";
    if (loser) {
      const s = sideOf(loser), p = at(loser); loser.y = 0; loser.push = 0; loser.act = null; mover(s).style.transform = ""; box(s).classList.add("out"); box(s).classList.remove("guard", "dizzy", "safe", "faint");
      G.slow(G.KO.slow); const fall = G.topple(s, G.KO.ms, Math.sign(loser.x - by.x) || 1); shake(); G.freeze(G.FREEZE.ko, p); hold = performance.now() + G.FREEZE.ko; setTimeout(() => id === match && Sound.yell(loser.c.id), 90); G.say("K.O.!", true); await fall; if (id !== match) return; G.slow(1);
    } else { G.say("Time!"); Sound.beep(true); await nap(1500); if (id !== match) return; win = now.L.hp === now.R.hp ? null : now.L.hp > now.R.hp ? now.L : now.R; }
    const n = now.L.wins + now.R.wins + 1; if (!win) { G.say("Draw! Play it again"); await nap(1700); if (id === match) round(id, now, n); return; }
    win.wins++; score(); const s = sideOf(win), p = G.place(s), who = cpu ? (s === "L" ? "You" : "The CPU") : s === "L" ? "Player 1" : "Player 2", wins = cpu && s === "L" ? "win" : "wins", [k, c] = STUFF[win.c.id], final = win.wins >= Duel.RULE.rounds;
    G.say(final ? `${who} ${wins}!` : `${win.c.name} wins round ${n}`); FX.emit(k, p.x, p.y, final ? 50 : 24, {a: -Math.PI / 2, spread: 2.4, v: [200, 560], c, s: [4, 10], life: [.8, 1.6]});
    if (!G.calm.matches) mover(s).animate([0, -.16, 0, -.1, 0].map((y, i) => ({transform: `translateY(${y * 100}%) scale(${i % 2 ? .96 : 1.06},${i % 2 ? 1.06 : .93})`})), {duration: 900, easing: "ease-in-out"});
    if (!final) { Sound.coin(); await nap(1900); if (id === match) round(id, now, n + 1); return; }
    const l = other(s), run = streak[s] = {n: streak[s].n + 1, c: win.c.id}, ended = streak[l].n; keep(); // no predictions here: only wins count
    Sound.fanfare(); setTimeout(() => id === match && Sound.say(win.c.id), 650); for (let i = 0; i < 4; i++) setTimeout(() => id === match && FX.emit("star", FX.R(.15, .85) * G.stage.clientWidth, -10, 16, {a: Math.PI / 2, spread: 1.6, v: [60, 260], g: 160, c: ["#ffd21f", "#5cc8ff", "#7be04a", "#ff7a59", "#fff"], s: [5, 11], life: [1.6, 2.6]}), i * 260);
    await nap(2600); if (id !== match) return; $("call").textContent = ""; await endStreak(l); if (id !== match) return;
    interview(win, win === now.L ? now.R : now.L, `${who} ${wins} the match <span class="vsScore">${win.wins}–${(win === now.L ? now.R : now.L).wins}!</span>`, `${run.n > 1 && !(cpu && s === "R") ? `<p class="vsRun">🔥 ${run.n} wins in a row!</p>` : ""}${ended > 1 ? `<p>That ends a streak of ${ended}.</p>` : ""}`, [...(cpu && s === "L" ? [["next", "🥊 Next opponent"], ["rematch", "Rematch"]] : [["rematch", "🥊 Rematch"]]), ["pick", "Change creatures"], ["exit", "🏠 Home"]]);
  }

  // ---- Interview after a match (the jokes are in taunts.js). Attack finishes a line, then moves on; Esc skips it all ----
  let onward = null;
  async function interview(win, lose, title, notes, buttons) {
    const id = match, s = sideOf(win), l = other(s), t = Taunts.talk({win: win.c, lose: lose.c, arena: w.arena, shutout: !lose.wins, close: lose.wins > 0 && win.hp <= 35}), said = [[s, t.lines[0]], [l, t.lines[1]], [s, t.lines[2]]];
    const seat = x => { const f = x === s ? win : lose, tag = cpu ? (x === "L" ? "You" : "CPU") : x === "L" ? "Player 1" : "Player 2"; return `<div class="vsGuest ${x} ${f === win ? "won" : "lost"}${x === "R" && win.c === lose.c ? " twin" : ""}" data-s="${x}"><div class="vsFace" style="background-image:url(homes/${w.arena}.webp)"><div class="${(x === "L") === (f.c.face === "left") ? "turn" : ""}"><div class="vsBody"><img src="creatures/${f.c.id}.webp" alt=""></div></div><span class="vsMic" aria-hidden="true">🎤</span></div><p class="vsTag"><b>${f.c.name}</b> <span>${tag}</span></p>${said.map(([y, text], i) => y === x ? `<p class="vsSays" data-i="${i}">${[...text].map(ch => `<i>${ch}</i>`).join("").replace(/<\/i><i>/g, "")}</p>` : "").join("")}</div>`; };
    panel(`<h2>${title}</h2>${notes}<div class="vsShow">${seat("L")}<b class="vsLive">Post-fight interview</b>${seat("R")}</div><p class="vsWords">${t.notes.join("<br>")}</p><p class="vsNext">${touch.matches ? "Tap" : "Press attack"} for the next line</p>`, buttons);
    const hurt = root.querySelector(".vsGuest.lost .vsBody"), pic = hurt.firstElementChild; pic.decode().then(() => hurt.insertAdjacentHTML("beforeend", Injuries.draw(lose.c.id, pic.naturalWidth, pic.naturalHeight, pic.getAttribute("src"), t.mood === "s" || Math.random() < .3)), () => {});
    const m = $("vsMenu"), dialog = m.firstElementChild, foot = m.querySelector(".vsButtons"), more = m.querySelector(".vsNext"); dialog.classList.add("wide"); m.classList.add("talking"); document.activeElement?.blur(); foot.hidden = true; mode = "talk"; let all = false; const early = performance.now() + 450; // ignore leftover button mashing
    resume = () => { all = true; onward?.(); }; const press = ms => new Promise(r => { const t = setTimeout(r, ms); onward = () => { clearTimeout(t); r(true); }; }), alive = () => id === match && mode === "talk";
    for (const [i, [x, text]] of said.entries()) {
      const p = m.querySelector(`.vsSays[data-i="${i}"]`), f = x === s ? win : lose, hz = 130 + (10 - f.c.power) * 34 + f.c.speed * 9; m.querySelectorAll(".vsGuest").forEach(g => g.classList.toggle("on", g.dataset.s === x)); p.classList.add("up"); if (i < 2 && !all) Sound.cry(f.c.id, f === lose);
      for (let n = 1; n <= text.length && !all && !G.calm.matches; n++) { // letters appear one by one; the rest is already there, unseen, so nothing jumps
        p.innerHTML = `${text.slice(0, n)}<i>${text.slice(n)}</i>`; if (n % 2 && /[a-z]/i.test(text[n - 1])) Sound.babble(hz); const quick = await press(/[.!?,]/.test(text[n - 1]) && text[n] === " " ? 230 : 30); if (!alive()) return; if (quick && performance.now() > early) break;
      }
      p.textContent = text; if (!all) await press(1500 + text.length * 48); if (!alive()) return;
    }
    onward = null; resume = null; mode = "menu"; letGo(); m.classList.remove("talking"); m.querySelectorAll(".vsGuest").forEach(g => g.classList.remove("on")); more.hidden = true; foot.hidden = false; await nap(250); if (id === match && mode === "menu") { foot.querySelector("button").focus({preventScroll: true}); foot.scrollIntoView({block: "nearest"}); }
  }

  // ---- Pause and results menus: either player can use them ----
  let resume = null;
  function panel(html, buttons) { mode = "menu"; letGo(); let m = $("vsMenu"); if (!m) { m = document.createElement("div"); m.id = "vsMenu"; root.append(m); } m.innerHTML = `<div role="dialog" aria-modal="true">${html}<div class="vsButtons">${buttons.map(([d, t]) => `<button type="button" data-do="${d}">${t}</button>`).join("")}</div></div>`; m.hidden = false; m.querySelector("button").focus({preventScroll: true}); }
  function menu(k) { const l = [...$("vsMenu").querySelectorAll("button")], i = l.indexOf(document.activeElement); if (k === "a") return (l[i] || l[0]).click(); const d = {u: -1, l: -1, b: 1, r: 1}[k]; if (d) { l[(i + d + l.length) % l.length].focus(); Sound.click(); } }
  function pause() {
    if (mode === "wait") { wantPause = true; return; } if (mode !== "fight") return;
    if (SIDES.some(s => w[s].act?.kind === "special")) { wantPause = true; return; } // finishes the special first
    wantPause = false; Sound.setFight(false); panel("<h2>Paused</h2>", [["resume", "Keep fighting"], ["keys", "🎮 Controls"], ["pick", "Change creatures"], ["exit", "🏠 Home"]]);
    resume = () => { resume = null; $("vsMenu").hidden = true; document.activeElement?.blur(); mode = "fight"; last = performance.now(); Sound.setFight(true); if (SIDES.some(s => w[s].hp <= 30)) Sound.setDanger(true); };
  }
  function close() { mode = "off"; match++; w = null; resume = null; cancelAnimationFrame(raf); letGo(); tidy(); box("R").classList.remove("rival"); body.removeAttribute("data-fighting"); root.hidden = true; root.innerHTML = ""; G.exit(); }
  function open() { root.hidden = false; Sound.fanfare(); document.activeElement?.blur(); select(); run(); let seen; try { seen = sessionStorage.getItem("biomia-keys"); } catch {} if (!seen) controls(); }
  return {wire: g => G = g, open, _w: () => ({w, mode, held, streak})};
})();
