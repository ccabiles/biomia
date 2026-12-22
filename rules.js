// Decides every battle. No dice in the fight itself: the same two creatures, arena and challenge always end the same way.
// The only chance is whether a challenge from events.js turns up.
const byId = Object.fromEntries(CREATURES.map(c => [c.id, c]));
const arenaById = Object.fromEntries(ARENAS.map(a => [a.id, a]));

// How well a creature copes with an arena: 1 is neutral.
function fit(c, arenaId) {
  const arena = arenaById[arenaId], home = arenaById[c.home], place = arena.name.toLowerCase();
  const has = t => c.tags.includes(t);
  if (c.home === arenaId) return {v: 1.16, why: `${c.name} is on home ground in the ${place === "marine" ? "sea" : place}`};
  if (has("fish")) {
    if (arena.group === "sea" || arenaId === "mangrove") return {v: 1.05, why: `${c.name} has water to swim in here`};
    return arena.group === "hot" ? {v: .78, why: `${c.name} is a swimmer stranded on hot, dry land`} : {v: .88, why: `${c.name} struggles out of the water`};
  }
  if (arena.group === "sea") return has("swims") ? {v: 1, why: ""} : {v: .86, why: `${c.name} isn't built for life underwater`};
  if (home.group === arena.group) return {v: 1.07, why: `The ${place} is much like ${c.name}'s home`};
  if (home.group === "cold" && arena.group === "hot") return {v: .84, why: `${c.name}'s cold-weather body overheats in the ${place}`};
  if (home.group === "hot" && arena.group === "cold") return has("fur") ? {v: .94, why: `${c.name}'s fur only partly blocks the cold`} : {v: .84, why: `${c.name} loses heat too fast in the ${place}`};
  if (home.group === "wet" && arena.group !== "wet") return {v: .92, why: `${c.name} misses the humid air of its home`};
  return {v: .97, why: ""};
}

function matchup(att, def, arenaId) {
  const notes = [];
  let v = 1;
  for (const [hit, tag, m, text] of COUNTERS)
    if (att.hit === hit && def.tags.includes(tag)) { v *= m; notes.push({m, text: text.replace("{a}", att.name).replace("{d}", def.name)}); }
  if (def.tags.includes("camo") && !att.tags.includes("eyes") && def.home === arenaId) {
    v *= .88; notes.push({m: .88, text: `${def.name}'s camouflage makes ${att.name} miss`});
  }
  return {v, notes};
}

function damage(att, def, arenaId) {
  const raw = (11 + att.power * 2) * (12 / (6.5 + def.guard)) * (1 + (att.speed - def.speed) * .012);
  return raw * fit(att, arenaId).v / fit(def, arenaId).v * matchup(att, def, arenaId).v;
}

// Defending. No luck involved: it all follows from the two creatures' features.
// Block: a feature that weakens the attack softens every hit of that kind.
// Parry: once per battle, that same feature knocks the rival's special move aside, and the creature strikes back.
// Dodge: once per battle, an agile creature with no such feature slips a slower rival's attack completely.
const blocks = (def, att, arenaId) => { const m = matchup(att, def, arenaId); return m.v < .9 && m.notes.filter(n => n.m < 1).sort((a, b) => a.m - b.m)[0]; };
const dodges = (def, att, arenaId) => !!def.dodgeWhy && def.speed > att.speed && !blocks(def, att, arenaId);
const RIPOSTE = .5; // how hard a parry strikes back, compared with a normal hit

const CHALLENGE_TURN = 2; // it strikes after both have attacked once
function battle(a, b, arenaId, challenge) {
  // Order never depends on which side a creature stands on.
  const first = a.speed !== b.speed ? (a.speed > b.speed ? a : b) : (CREATURES.indexOf(a) < CREATURES.indexOf(b) ? a : b);
  const hp = {[a.id]: a.hp, [b.id]: b.hp}, turns = [], uses = {[a.id]: 0, [b.id]: 0}, used = {};
  const cope = challenge && {[a.id]: copes(a, challenge), [b.id]: copes(b, challenge)}; let struck = null;
  let att = first, def = first === a ? b : a;
  while (hp[a.id] > 0 && hp[b.id] > 0) {
    if (cope && turns.length === CHALLENGE_TURN) { struck = {id: challenge, cope, loss: {}, left: {}}; for (const c of [a, b]) { const n = Math.min(cope[c.id].loss, hp[c.id] - 1); hp[c.id] -= n; struck.loss[c.id] = n; struck.left[c.id] = hp[c.id]; } }
    const edge = struck ? cope[att.id].v / cope[def.id].v : 1, special = uses[att.id]++ % 2 === 1;
    let d = Math.max(4, Math.round(damage(att, def, arenaId) * edge * (special ? 1.4 : .75)));
    const shield = blocks(def, att, arenaId); let defense = shield ? "block" : "", why = shield ? shield.text : "", riposte = null;
    if (!used[def.id] && shield && special) {
      defense = "parry"; d = 0; used[def.id] = true;
      const n = Math.min(Math.max(3, Math.round(damage(def, att, arenaId) / edge * RIPOSTE)), hp[att.id] - 1); hp[att.id] -= n; riposte = {damage: n, left: hp[att.id]}; // it hurts, but never decides the battle by itself
    } else if (!used[def.id] && dodges(def, att, arenaId)) { defense = "dodge"; d = 0; used[def.id] = true; why = `${def.name}'s ${def.dodgeWhy}`; }
    d = Math.min(d, hp[def.id]);
    hp[def.id] -= d;
    turns.push({att, def, special, damage: d, left: hp[def.id], strong: matchup(att, def, arenaId).v, defense, why, riposte});
    [att, def] = [def, att];
  }
  const winner = hp[a.id] > 0 ? a : b, loser = winner === a ? b : a;
  return {first, turns, winner, loser, struck, left: hp[winner.id], reasons: reasons(winner, loser, arenaId, struck)};
}

// Why the winner won, strongest facts first. At least two reasons are always about adaptations.
function reasons(w, l, arenaId, struck) {
  const out = [], add = (size, text, adaptation = false) => text && out.push({size, text, adaptation});
  const fw = fit(w, arenaId), fl = fit(l, arenaId);
  if (struck) { const a = struck.cope[w.id], b = struck.cope[l.id], n = CHALLENGES[struck.id].name.toLowerCase(); if (a.level === "good") add(9, `In the ${n}, ${w.name}'s ${a.why}`, true); if (b.level === "bad") add(8, `In the ${n}, ${l.name}'s ${b.why}`, true); }
  if (fw.v > 1) add(fw.v - 1, `${w.name}'s ${w.homeWhy}`, true);
  if (fl.v < .97) add(1 - fl.v, fl.why);
  let usedMove = false;
  for (const n of matchup(w, l, arenaId).notes) if (n.m > 1) { add(n.m - 1, n.text, true); usedMove = true; }
  for (const n of matchup(l, w, arenaId).notes) if (n.m < 1) add(1 - n.m + (blocks(w, l, arenaId) ? .15 : 0), n.text, true);
  if (dodges(w, l, arenaId)) add(.2, `${w.name}'s ${w.dodgeWhy}`, true);
  if (w.power > l.power) add((w.power - l.power) * .05, `${w.name} hits harder: power ${w.power} against ${l.power}`);
  if (w.guard > l.guard) add((w.guard - l.guard) * .05, `${w.name} is tougher: guard ${w.guard} against ${l.guard}`);
  if (w.speed > l.speed) add((w.speed - l.speed) * .014 + .03, `${w.name} is faster, so it strikes first`);
  out.sort((p, q) => q.size - p.size);
  // Not enough? Add its body or its move, whichever hasn't been covered by a reason above
  const facts = out.filter(o => o.adaptation), spare = [w.moveWhy, w.bodyWhy].map(t => ({text: `${w.name}'s ${t}`, adaptation: true})); if (usedMove) spare.reverse();
  while (facts.length < 2) facts.push(spare.shift());
  const must = facts.slice(0, 2), extra = out.find(o => !must.includes(o)), top = extra ? [...must, extra] : must;
  return top;
}

// "Why will it win?" One answer is the adaptation that would matter most. The others are true facts too, but they
// don't help here: they suit a different habitat, or they help the opponent.
function whyOptions(g, f, arenaId) {
  const mine = reasons(g, f, arenaId).filter(r => r.adaptation).map(r => r.text), right = mine[0], theirs = reasons(f, g, arenaId).filter(r => r.adaptation).map(r => r.text);
  const group = arenaById[arenaId].group, fits = fit(g, arenaId).v > 1, own = [];
  if (!fits) own.push(`${g.name}'s ${g.homeWhy}`);
  for (const k of ["heat", "drought", "cold", "flood", "salt", "sand", "storm", "wind"]) { const c = CHALLENGES[k]; if (c.good[g.id] && !c.arenas.some(a => arenaById[a].group === group)) own.push(`${g.name}'s ${c.good[g.id]}`); }
  // Skip anything that nearly repeats another choice or one of the real reasons
  const words = t => t.toLowerCase().replace(/'s\b/g, "").match(/[a-z]{4,}/g).filter(w => !["keep", "keeps", "from", "with", "that", "this", "into", "body"].includes(w) && !`${g.name} ${f.name}`.toLowerCase().includes(w));
  const alike = (a, b) => { const B = words(b); return words(a).filter(w => B.some(v => v.slice(0, 5) === w.slice(0, 5))).length > 1; };
  const wrong = [];
  for (const t of [own[0], theirs[0], ...own.slice(1), theirs[1], `${g.name}'s ${g.bodyWhy}`, `${f.name}'s ${f.bodyWhy}`, `${f.name}'s ${f.moveWhy}`]) if (wrong.length < 3 && t && !/ this$/.test(t) && ![...mine, ...wrong].some(o => o === t || alike(o, t))) wrong.push(t);
  return {right, options: [right, ...wrong]};
}
