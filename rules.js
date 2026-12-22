// Decides every battle. No dice: the same two creatures in the same arena always end the same way.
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

function battle(a, b, arenaId) {
  // Order never depends on which side a creature stands on.
  const first = a.speed !== b.speed ? (a.speed > b.speed ? a : b) : (CREATURES.indexOf(a) < CREATURES.indexOf(b) ? a : b);
  const hp = {[a.id]: a.hp, [b.id]: b.hp}, turns = [], uses = {[a.id]: 0, [b.id]: 0};
  let att = first, def = first === a ? b : a;
  while (hp[a.id] > 0 && hp[b.id] > 0) {
    const special = uses[att.id]++ % 2 === 1;
    let d = Math.max(4, Math.round(damage(att, def, arenaId) * (special ? 1.4 : .75)));
    d = Math.min(d, hp[def.id]);
    hp[def.id] -= d;
    turns.push({att, def, special, damage: d, left: hp[def.id], strong: matchup(att, def, arenaId).v});
    [att, def] = [def, att];
  }
  const winner = hp[a.id] > 0 ? a : b, loser = winner === a ? b : a;
  return {first, turns, winner, loser, left: hp[winner.id], reasons: reasons(winner, loser, arenaId)};
}

// The strongest facts in the winner's favor, biggest effect first.
function reasons(w, l, arenaId) {
  const out = [], add = (size, text) => text && out.push({size, text});
  const fw = fit(w, arenaId), fl = fit(l, arenaId);
  if (fw.v > 1) add(fw.v - 1, fw.why);
  if (fl.v < .97) add(1 - fl.v, fl.why);
  for (const n of matchup(w, l, arenaId).notes) if (n.m > 1) add(n.m - 1, n.text);
  for (const n of matchup(l, w, arenaId).notes) if (n.m < 1) add(1 - n.m, n.text);
  if (w.power > l.power) add((w.power - l.power) * .05, `${w.name} hits harder: power ${w.power} against ${l.power}`);
  if (w.guard > l.guard) add((w.guard - l.guard) * .05, `${w.name} is tougher: guard ${w.guard} against ${l.guard}`);
  if (w.speed > l.speed) add((w.speed - l.speed) * .014 + .03, `${w.name} is faster, so it strikes first`);
  if (!out.length) add(.01, `${w.name} got the first hit in an almost even match`);
  return out.sort((p, q) => q.size - p.size).slice(0, 3).map(r => r.text);
}
