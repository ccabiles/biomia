// Predictions, points, badges and the high score table. Everything is saved in this browser only.
const Score = (() => {
  const TOP = 10, points = streak => 100 + 50 * (streak - 1); // 100 for the first right call, 50 more for each one after
  const fresh = () => ({streak: 0, score: 0, seen: [], badges: [], arenas: [], winners: [], unsigned: null, name: ""});
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
  let P = {...fresh(), ...read("biomia-score", {})}, H = read("biomia-high", []);
  const save = () => { try { localStorage.setItem("biomia-score", JSON.stringify(P)); localStorage.setItem("biomia-high", JSON.stringify(H)); } catch {} };

  // Each badge: name, how to earn it, and the creature on it
  const BADGES = {
    first: ["First Hunch", "Get one prediction right", "bikiki"], three: ["Field Scout", "Reach a streak of 3", "bluffy"], five: ["Naturalist", "Reach a streak of 5", "miratosaur"],
    ten: ["Ecologist", "Reach a streak of 10", "grory"], fifteen: ["Biomia Master", "Reach a streak of 15", "luminox"], close: ["Photo Finish", "Call a winner left with 15 HP or less", "anatosaur"],
    under: ["Underdog Fan", "Call a winner with lower total stats", "ponpon"], storm: ["Storm Chaser", "Be right when a challenge strikes", "verdospin"], world: ["World Traveler", "Be right in all 8 arenas", "chromakeko"], scout: ["Talent Spotter", "Be right about 10 different winners", "pouchawk"]
  };
  const pair = (a, b) => [a, b].sort().join("+"), total = c => c.power + c.guard + c.speed;
  const ranks = n => n > 0 && (H.length < TOP || n > H[H.length - 1].score);

  // Called as the battle starts, so leaving halfway can't rescue a streak. Returns what to show at the end.
  function settle(guess, res, arena) {
    const key = pair(res.winner.id, res.loser.id), known = P.seen.includes(key);
    if (!known) P.seen.push(key);
    if (!guess) { save(); return null; }
    if (known) return {kind: "known"};
    const right = guess === res.winner.id, out = {kind: "right", badges: []};
    if (right) {
      P.streak++; out.points = points(P.streak); P.score += out.points; out.streak = P.streak; out.score = P.score;
      for (const [list, v] of [[P.arenas, arena], [P.winners, res.winner.id]]) if (!list.includes(v)) list.push(v);
      const earned = {first: true, three: P.streak >= 3, five: P.streak >= 5, ten: P.streak >= 10, fifteen: P.streak >= 15, close: res.left <= 15, under: total(res.winner) < total(res.loser), storm: !!res.struck, world: P.arenas.length >= 8, scout: P.winners.length >= 10};
      for (const k in earned) if (earned[k] && !P.badges.includes(k)) { P.badges.push(k); out.badges.push(k); }
    } else if (res.struck && battle(res.winner, res.loser, arena).winner.id === guess) out.kind = "flipped";
    else {
      out.kind = "wrong"; out.streak = P.streak; out.score = P.score; out.high = ranks(P.score);
      if (out.high) P.unsigned = {score: P.score, streak: P.streak};
      P.streak = P.score = 0; P.seen = [key];
    }
    save(); return out;
  }
  function sign(name) {
    if (!P.unsigned) return; const row = {name: name.trim().slice(0, 12) || "Anonymous", ...P.unsigned};
    P.name = name.trim().slice(0, 12); P.unsigned = null; H.push(row); H.sort((a, b) => b.score - a.score); H.length = Math.min(H.length, TOP); save(); return H.indexOf(row);
  }

  // ---- Drawing ----
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const medal = (k, got) => `<li class="${got ? "" : "locked"}"><img src="creatures/${BADGES[k][2]}.webp" alt="${got ? "Earned" : "Not earned yet"}:"><b>${BADGES[k][0]}</b><small>${BADGES[k][1]}</small></li>`;
  function form(after) {
    const f = document.createElement("form"); f.className = "sign";
    f.innerHTML = `<label for="signName">Your streak made the top ${TOP}! Sign it with a nickname:</label><div><input id="signName" maxlength="12" autocomplete="off" required><button class="main">Save score</button></div>`;
    f.querySelector("input").value = P.name; f.addEventListener("submit", e => { e.preventDefault(); const at = sign(f.querySelector("input").value); f.remove(); after(at); }); return f;
  }
  function verdict(box, o, res, show) {
    box.hidden = !o; box.className = o ? o.kind : ""; box.replaceChildren(); if (!o) return;
    const add = (tag, text) => { const e = document.createElement(tag); e.textContent = text; box.append(e); return e; };
    if (o.kind === "right") { add("h3", `You called it! +${o.points} points`); add("p", `Streak: ${o.streak}. Total: ${plural(o.score, "point")}. The next one is worth ${points(o.streak + 1)}.`); if (o.badges.length) box.insertAdjacentHTML("beforeend", `<ul class="medals">${o.badges.map(k => medal(k, true)).join("")}</ul>`); }
    if (o.kind === "wrong") { add("h3", o.streak ? "Streak over" : "Not this time"); add("p", o.streak ? `You got ${o.streak} in a row and scored ${plural(o.score, "point")}.` : `You picked ${res.loser.name}. Check the reasons below, then try another pair.`); if (o.high && P.unsigned) box.append(form(at => { add("p", `Saved! You are number ${at + 1}.`); show(); })); }
    if (o.kind === "flipped") { add("h3", "So close!"); add("p", `The ${CHALLENGES[res.struck.id].name.toLowerCase()} flipped the result. No points, but your streak is safe.`); }
    if (o.kind === "known") { add("h3", "Just for fun"); add("p", "You've already seen these two fight during this streak, so this one doesn't score."); }
  }
  function table(box, mark = -1) {
    box.innerHTML = `<h2 tabindex="-1" autofocus>High scores</h2><p>Current streak: ${P.streak}. Points: ${P.score}.</p>`;
    if (P.unsigned) box.append(form(at => table(box, at)));
    if (H.length) {
      const t = document.createElement("table"); t.innerHTML = "<thead><tr><th>Place</th><th>Name</th><th>Streak</th><th>Points</th></tr></thead><tbody></tbody>";
      H.forEach((r, i) => { const tr = t.tBodies[0].insertRow(); if (i === mark) tr.className = "me"; for (const v of [i + 1, r.name, r.streak, r.score]) tr.insertCell().textContent = v; }); box.append(t);
    } else box.insertAdjacentHTML("beforeend", "<p>No scores yet. Predict winners, and sign your name when your streak ends.</p>");
    box.insertAdjacentHTML("beforeend", `<h2>Badges</h2><p>${P.badges.length} of ${Object.keys(BADGES).length} earned</p><ul class="medals">${Object.keys(BADGES).map(k => medal(k, P.badges.includes(k))).join("")}</ul><p class="fine">Scores and badges are saved only on this device.</p><div class="tools"><button type="button" data-do="close" class="main">Close</button><button type="button" data-do="wipe">Erase scores and badges</button></div>`);
  }
  const wipe = () => { P = fresh(); H = []; save(); };
  return {settle, verdict, table, wipe, points, get streak() { return P.streak; }, get score() { return P.score; }, known: (a, b) => P.seen.includes(pair(a, b))};
})();
