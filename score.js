// Predictions, points, streaks and badges. Everything is saved in this browser only.
const Score = (() => {
  const points = streak => 100 + 50 * (streak - 1); // 100 for the first right call, 50 more for each one after
  const fresh = () => ({streak: 0, score: 0, seen: [], badges: [], arenas: [], winners: [], why: 0});
  const BONUS = 50; // for also picking the adaptation that matters most
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
  let P = {...fresh(), ...read("biomia-score", {})};
  const save = () => { try { localStorage.setItem("biomia-score", JSON.stringify(P)); localStorage.removeItem("biomia-high"); } catch {} };

  // Each badge: name, how to earn it, and the creature on it
  const BADGES = {
    first: ["First Hunch", "Get one prediction right", "bikiki"], three: ["Field Scout", "Reach a streak of 3", "bluffy"], five: ["Naturalist", "Reach a streak of 5", "miratosaur"],
    ten: ["Ecologist", "Reach a streak of 10", "grory"], fifteen: ["Biomia Master", "Reach a streak of 15", "luminox"], close: ["Photo Finish", "Call a winner left with 15 HP or less", "anatosaur"],
    under: ["Underdog Fan", "Call a winner with lower total stats", "ponpon"], storm: ["Storm Chaser", "Be right when a challenge strikes", "verdospin"], world: ["World Traveler", "Be right in all 8 arenas", "chromakeko"], scout: ["Talent Spotter", "Be right about 10 different winners", "pouchawk"],
    why: ["Sharp Thinker", "Pick the deciding adaptation 5 times", "liatosaur"]
  };
  const pair = (a, b) => [a, b].sort().join("+"), total = c => c.power + c.guard + c.speed;

  // Called as the battle starts, so leaving halfway can't rescue a streak. Returns what to show at the end.
  function settle(guess, res, arena, why) {
    const key = pair(res.winner.id, res.loser.id), known = P.seen.includes(key);
    if (!known) P.seen.push(key);
    if (!guess) { save(); return null; }
    if (known) return {kind: "known"};
    const right = guess === res.winner.id, out = {kind: "right", badges: []};
    if (right) {
      P.streak++; out.points = points(P.streak); if (why) { out.why = why.right; if (why.pick === why.right) { out.bonus = BONUS; out.points += BONUS; P.why++; } } P.score += out.points; out.streak = P.streak; out.score = P.score;
      for (const [list, v] of [[P.arenas, arena], [P.winners, res.winner.id]]) if (!list.includes(v)) list.push(v);
      const earned = {first: true, three: P.streak >= 3, five: P.streak >= 5, ten: P.streak >= 10, fifteen: P.streak >= 15, close: res.left <= 15, under: total(res.winner) < total(res.loser), storm: !!res.struck, world: P.arenas.length >= 8, scout: P.winners.length >= 10, why: P.why >= 5};
      for (const k in earned) if (earned[k] && !P.badges.includes(k)) { P.badges.push(k); out.badges.push(k); }
    } else if (res.struck && battle(res.winner, res.loser, arena).winner.id === guess) out.kind = "flipped";
    else {
      out.kind = "wrong"; out.streak = P.streak; out.score = P.score;
      P.streak = P.score = 0; P.seen = [key];
    }
    save(); return out;
  }

  // ---- Drawing ----
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const medal = (k, got) => `<li class="${got ? "" : "locked"}"><img src="creatures/${BADGES[k][2]}.webp" alt="${got ? "Earned" : "Not earned yet"}:"><b>${BADGES[k][0]}</b><small>${BADGES[k][1]}</small></li>`;
  function verdict(box, o, res) {
    box.hidden = !o; box.className = o ? o.kind : ""; box.replaceChildren(); if (!o) return;
    const add = (tag, text) => { const e = document.createElement(tag); e.textContent = text; box.append(e); return e; };
    if (o.kind === "right") { add("h3", `You called it! +${o.points} points`); add("p", `Streak: ${o.streak}. Total: ${plural(o.score, "point")}. The next one is worth ${points(o.streak + 1)}.`); if (o.why) add("p", o.bonus ? `That includes ${o.bonus} for the right reason: ${o.why}.` : `The adaptation that mattered most: ${o.why}.`); if (o.badges.length) box.insertAdjacentHTML("beforeend", `<ul class="medals">${o.badges.map(k => medal(k, true)).join("")}</ul>`); }
    if (o.kind === "wrong") { add("h3", o.streak ? "Streak over" : "Not this time"); add("p", o.streak ? `You got ${o.streak} in a row and scored ${plural(o.score, "point")}.` : `You picked ${res.loser.name}. Check the reasons, then try another pair.`); }
    if (o.kind === "flipped") { add("h3", "So close!"); add("p", `The ${CHALLENGES[res.struck.id].name.toLowerCase()} flipped the result. No points, but your streak is safe.`); }
    if (o.kind === "known") { add("h3", "Just for fun"); add("p", "You've already seen these two fight during this streak, so this one doesn't score."); }
  }
  function badges(box) {
    box.innerHTML = `<h2 tabindex="-1" autofocus>Badges</h2><p>${P.badges.length} of ${Object.keys(BADGES).length} earned. Current streak: ${P.streak}. Points: ${P.score}.</p><ul class="medals">${Object.keys(BADGES).map(k => medal(k, P.badges.includes(k))).join("")}</ul><p class="fine">Badges are saved only on this device.</p><div class="tools"><button type="button" data-do="close" class="main">Close</button><button type="button" data-do="wipe">Erase points and badges</button></div>`;
  }
  const wipe = () => { P = fresh(); save(); };
  return {settle, verdict, badges, wipe, points, BONUS, get streak() { return P.streak; }, get score() { return P.score; }, known: (a, b) => P.seen.includes(pair(a, b))};
})();
