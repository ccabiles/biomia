// Tournament: 8 or 16 creatures, knockout rounds, one champion. Saved in this browser so a refresh doesn't lose it.
const Cup = (() => {
  const box = document.getElementById("cup"), KEY = "biomia-cup", any = l => l[Math.random() * l.length | 0], mix = l => { l = [...l]; for (let i = l.length; i > 1;) { const j = Math.random() * i-- | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
  let cup = null, playing = null, size = 8, picks = [], play = () => {};
  try { cup = JSON.parse(localStorage.getItem(KEY)); if (cup && !cup.rows.flat().every(id => !id || byId[id])) cup = null; } catch { cup = null; }
  const save = () => { try { cup ? localStorage.setItem(KEY, JSON.stringify(cup)) : localStorage.removeItem(KEY); } catch {} };
  const TITLE = {16: "Round of 16", 8: "Quarterfinals", 4: "Semifinals", 2: "Final", 1: "Champion"};
  const art = id => `<img src="creatures/${id}.webp" alt="">`;

  // rows[0] holds everyone; each later row holds the winners so far
  function make() {
    const ids = mix([...picks, ...mix(CREATURES.map(c => c.id).filter(id => !picks.includes(id))).slice(0, size - picks.length)]);
    const rows = [ids], arenas = []; for (let n = size / 2; n >= 1; n /= 2) { rows.push(Array(n).fill(null)); arenas.push(Array.from({length: n}, () => any(ARENAS).id)); }
    cup = {rows, arenas, right: 0, called: 0}; picks = []; save();
  }
  function next() {
    for (let r = 0; r < cup.arenas.length; r++) { const i = cup.rows[r + 1].indexOf(null); if (i >= 0) return {r, i, L: cup.rows[r][i * 2], R: cup.rows[r][i * 2 + 1], arena: cup.arenas[r][i]}; }
    return null;
  }
  // Called as a battle starts, so closing the page halfway can't change the result
  function record(res, guess) {
    if (!playing || !cup) return; const m = next(); if (!m || m.r !== playing.r || m.i !== playing.i || cup.rows[m.r + 1][m.i]) return;
    cup.rows[m.r + 1][m.i] = res.winner.id; if (guess) { cup.called++; if (guess === res.winner.id) cup.right++; } save();
  }

  function setupView() {
    const left = size - picks.length;
    box.innerHTML = `<h2 tabindex="-1" autofocus>Tournament</h2><p>Tap the creatures you want in. Any empty places are filled at random.</p>
      <div class="tools"><div class="seg" role="group" aria-label="Number of creatures">${[8, 16].map(n => `<button type="button" data-size="${n}" aria-pressed="${n === size}">${n} creatures</button>`).join("")}</div><p aria-live="polite">${picks.length} picked, ${left} random</p></div>
      <div class="entrants">${CREATURES.map(c => `<button type="button" data-pick="${c.id}" aria-pressed="${picks.includes(c.id)}">${art(c.id)}<span>${c.name}</span></button>`).join("")}</div>
      <div class="tools foot"><button type="button" class="main" data-do="start">🏆 Start tournament</button><button type="button" data-do="close">Cancel</button></div>`;
  }
  function bracketView(party) {
    const m = next(), champ = cup.rows.at(-1)[0], n = m && cup.rows[m.r].length;
    const called = cup.called ? `Predictions: ${cup.right} of ${cup.called} right.` : "";
    box.innerHTML = (m ? `<h2 tabindex="-1" autofocus>${TITLE[n]}${n > 2 ? `: battle ${m.i + 1} of ${n / 2}` : ""}</h2><p>${byId[m.L].name} against ${byId[m.R].name} in the ${arenaById[m.arena].name.toLowerCase()} arena. ${called}</p>`
      : `<div class="champ">${art(champ)}<div><h2 tabindex="-1" autofocus>${byId[champ].name} is the champion!</h2><p>${called}</p></div></div>`)
      + `<div class="tools foot">${m ? `<button type="button" class="main" data-do="play">🥊 Play this battle</button><button type="button" data-do="quick">Show result only</button>` : `<button type="button" class="main" data-do="new">🏆 New tournament</button>`}<button type="button" data-do="close">Close</button>${m ? `<button type="button" data-do="end">End tournament</button>` : ""}</div>
      <div class="bracket" tabindex="0" role="group" aria-label="Bracket">${cup.rows.map((row, r) => `<div class="round"><h3>${TITLE[row.length]}</h3><ol>${row.map((id, i) => {
        const won = r < cup.rows.length - 1 && cup.rows[r + 1][i >> 1], up = m && m.r === r && m.i === i >> 1, st = !id ? "empty" : won ? won === id ? "won" : "lost" : up ? "up" : row.length === 1 ? "top" : "";
        return `<li class="${st}"><div>${id ? `${art(id)}<span>${byId[id].name}</span>` : "<span></span>"}</div>${st === "won" || st === "lost" ? `<span class="sr">${st}</span>` : ""}</li>`; }).join("")}</ol></div>`).join("")}</div>`;
    if (party && !m) { Sound.fanfare(); setTimeout(() => Sound.say(champ), 650); if (!matchMedia("(prefers-reduced-motion: reduce)").matches) box.insertAdjacentHTML("beforeend", `<div class="confetti" aria-hidden="true">${Array.from({length: 60}, () => `<i style="left:${Math.random() * 100}%;background:${any(["#ffd21f", "#5fd13a", "#f0372b", "#3d9be0", "#ff8ad0"])};animation-delay:${Math.random() * 1.6}s;animation-duration:${2 + Math.random() * 1.6}s"></i>`).join("")}</div>`); }
    const b = box.querySelector(".bracket"), up = b.querySelector(".up, .top"); if (up) b.scrollLeft = up.offsetLeft - 20;
  }
  function open(party) { playing = null; cup ? bracketView(party) : setupView(); if (!box.open) box.showModal(); box.scrollTop = 0; box.querySelector("h2").focus({preventScroll: true}); }

  box.addEventListener("click", e => {
    const b = e.target.closest("button"); if (e.target === box) return box.close(); if (!b) return; const d = b.dataset;
    if (d.size) { size = +d.size; picks = picks.slice(0, size); setupView(); box.querySelector(`[data-size="${size}"]`).focus(); Sound.click(); }
    if (d.pick) { const at = box.scrollTop; if (picks.includes(d.pick)) picks = picks.filter(p => p !== d.pick); else if (picks.length < size) picks.push(d.pick); setupView(); box.scrollTop = at; box.querySelector(`[data-pick="${d.pick}"]`).focus({preventScroll: true}); Sound.click(); }
    if (d.do === "close") box.close();
    if (d.do === "start") { make(); open(); Sound.coin(); }
    if (d.do === "new") { cup = null; save(); open(); }
    if (d.do === "end") { if (d.sure) { cup = null; save(); box.close(); } else { d.sure = 1; b.textContent = "Really end it?"; } }
    if (d.do === "play") { const m = next(); box.close(); playing = m; play(m); }
    if (d.do === "quick") { const m = next(); playing = m; record(battle(byId[m.L], byId[m.R], m.arena, rollChallenge(m.arena))); open(true); Sound.click(); }
  });
  return {open, record, leave() { playing = null; }, get playing() { return !!playing; }, onPlay(f) { play = f; }};
})();
