// Versus mode: the rules of a real-time round between two players. No drawing here; versus.js shows what happens.
// Distances are in units (a creature's box is 4 wide), time is in seconds, y is height above the ground.
const Duel = (() => {
  const RULE = {
    time: 60, rounds: 2, wall: 7.5, start: 3.3, body: 2.3, gravity: 40, jump: 17.8,
    hit: .25, special: .85, soften: .6,        // share of a creature's normal damage; soften < 1 shrinks matchup gaps so skill counts
    reach: 3.7, rise: 2.6,                  // how far a basic attack lands, sideways and up
    parry: .14,                             // block this soon before the blow and it is parried
    chip: .12, chipSpecial: .22,            // share of damage that gets through a block
    gain: {hit: 15, blocked: 6, hurt: 9, block: 5, parry: 16}
  };
  const has = (c, t) => c.tags.includes(t), rooted = c => has(c, "rooted");
  // One adaptation that changes how each creature plays
  const PERKS = {
    rooted: "Rooted: slow, but flings attacks from afar", light: "Light body: hold jump to glide", armor: "Tough hide: blocks almost everything", thickfur: "Thick fur: hard to push back",
    quick: "Agile: jumps higher and recovers fast", fish: "Slippery: slides back out of reach when hurt", camo: "Camouflage: fades from view while standing still", power: "Heavy hitter: blows push rivals further"
  };
  const perk = c => ["rooted", "light", "armor", "thickfur"].find(t => has(c, t)) || (c.dodgeWhy ? "quick" : has(c, "fish") ? "fish" : has(c, "camo") ? "camo" : "power");

  function fighter(c, side, old) {
    return {c, side, perk: perk(c), x: side * RULE.start, y: 0, vx: 0, vy: 0, push: 0, face: -side, hp: 100, power: old ? old.power : 0, guard: 100, act: null, stun: 0, broken: false, safe: 0, combo: 0, block: false, blockAt: -9, still: 0, want: {a: 0, p: 0}, wins: old ? old.wins : 0};
  }
  const round = (a, b, arena, old) => ({arena, t: 0, left: RULE.time, L: fighter(a, -1, old?.L), R: fighter(b, 1, old?.R), shots: [], live: true, view: null});
  const strength = (a, d, arena) => 23 * (damage(a.c, d.c, arena) / 23) ** RULE.soften;
  const walk = f => rooted(f.c) ? 4.3 : 5.6 + f.c.speed * .16;
  const windup = f => (rooted(f.c) ? .2 : .1) + (10 - f.c.speed) * .005, recover = f => f.perk === "quick" ? .17 : .21;
  const charge = (f, n) => f.power = Math.min(100, f.power + n);

  // A blow arrives. kind: "hit", "shot" (thrown basic attack) or "special"
  function strike(w, a, d, kind, tell) {
    if (!w.live) return "miss";
    const special = kind === "special", away = Math.sign(d.x - a.x) || a.face;
    if (d.safe > 0 || (!special && d.act?.kind === "special")) return "miss";
    if (d.block && d.stun <= 0) {
      if (w.t - d.blockAt < RULE.parry) { charge(d, RULE.gain.parry); if (kind === "hit") { a.act = null; a.stun = .5; a.push = -away * 5; } tell("parry", {a, d, kind}); return "parry"; }
      const n = Math.max(1, Math.round(strength(a, d, w.arena) * (special ? RULE.special * RULE.chipSpecial : RULE.hit * RULE.chip) * (d.perk === "armor" ? .4 : 1)));
      const dealt = Math.min(n, d.hp - 1); d.hp -= dealt; // a blocked blow never finishes anyone
      d.guard -= special ? 55 : 20; charge(a, special ? 0 : RULE.gain.blocked); charge(d, RULE.gain.block); d.push = away * (special ? 9 : 5);
      if (d.guard <= 0) { d.guard = 100; d.block = false; d.stun = 1; d.broken = true; tell("break", {a, d}); } else tell("block", {a, d, n: dealt, kind});
      return "block";
    }
    d.combo = d.stun > 0 && !d.broken ? d.combo + 1 : 1; d.broken = false;
    const n = Math.min(d.hp, Math.max(2, Math.round(strength(a, d, w.arena) * (special ? RULE.special : RULE.hit) * [1, 1, .85, .7][Math.min(3, d.combo)]))), down = special || d.combo >= 3;
    d.hp -= n; if (d.act?.kind !== "special") d.act = null; d.block = false; charge(d, RULE.gain.hurt); if (!special) charge(a, RULE.gain.hit);
    d.stun = down ? .62 : .27; d.safe = down ? 1.05 : 0; // knocked away, then briefly safe, so nobody can be trapped
    d.push = away * (down ? 15 : 7) * (d.perk === "thickfur" ? .5 : d.perk === "fish" ? 1.4 : 1) * (a.perk === "power" ? 1.35 : 1); if (down) d.vy = 8;
    tell("hurt", {a, d, n, kind, down}); if (d.hp <= 0) { w.live = false; tell("ko", {a, d, kind}); }
    return "hurt";
  }

  // keys: for each side {l, r, u, b}; attack and special arrive through press()
  const press = (f, k) => f.want[k] = k === "a" ? .13 : .25;
  function step(w, dt, keys, tell) {
    w.t += dt; const pair = [[w.L, w.R], [w.R, w.L]], cinema = pair.some(([f]) => f.act?.kind === "special");
    for (const [f, o] of pair) {
      const k = w.live ? keys[f.side < 0 ? "L" : "R"] : {}, ground = f.y <= 0 && f.vy <= 0; f.want.a -= dt; f.want.p -= dt; f.safe -= dt;
      const free = f.stun <= 0 && !f.act; if (f.stun > 0 && (f.stun -= dt) <= 0) { f.broken = false; }
      if (free && ground) f.face = Math.sign(o.x - f.x) || f.face;
      const block = free && ground && !!k.b; if (block && !f.block) f.blockAt = w.t; f.block = block; if (!block) f.guard = Math.min(100, f.guard + 14 * dt);
      if (f.act) {
        const a = f.act; a.t += dt;
        if (a.kind === "hit") {
          if (!a.done && a.t >= a.up) {
            if (rooted(f.c)) { a.done = true; w.shots.push({f, o, x: f.x + f.face * 1.4, y: f.y + 1.5, dir: f.face, life: .62}); tell("shoot", {f}); }
            else if (a.t < a.up + .1) { const gap = (o.x - f.x) * f.face; if (gap > -1 && gap < RULE.reach && Math.abs(o.y - f.y) < RULE.rise) { a.done = true; if (strike(w, f, o, "hit", tell) === "miss") tell("whiff", {f}); } }
          }
          if (f.act === a && a.t > a.up + .1 + recover(f)) f.act = null;
        }
      } else if (free && w.live) {
        if (f.want.p > 0 && f.power >= 100 && ground && !cinema) { f.want.p = 0; f.power = 0; f.block = false; f.act = {kind: "special", t: 0, aim: o.x}; tell("special", {f, o}); }
        else if (f.want.a > 0 && !f.block) { f.want.a = 0; f.act = {kind: "hit", t: 0, up: windup(f), done: false}; tell("swing", {f}); }
      }
      // Moving. While a special is under way the rival is slowed, so it has to be blocked or jumped, not outrun
      const dir = (k.r ? 1 : 0) - (k.l ? 1 : 0), calm = f.stun <= 0 && !f.act && !f.block, slow = cinema && f.act?.kind !== "special" ? .3 : 1;
      if (f.act?.kind === "special") f.vx = 0;
      else if (ground) f.vx = calm ? dir * walk(f) * slow : f.act && !rooted(f.c) && f.act.t < f.act.up + .05 ? f.face * 3.4 : 0;
      else if (f.stun <= 0) f.vx += (dir * walk(f) * slow - f.vx) * Math.min(1, dt * 7);
      if (calm && ground && k.u) { f.vy = RULE.jump * (f.perk === "quick" ? 1.1 : rooted(f.c) ? .82 : 1); f.y = .01; tell("jump", {f}); }
      const glide = f.perk === "light" && k.u && f.vy < 0 && f.stun <= 0; f.vy -= RULE.gravity * dt * (glide ? .32 : 1); f.y += f.vy * dt;
      if (f.y <= 0) { if (f.vy < -6) tell("land", {f}); f.y = 0; f.vy = 0; }
      f.x += (f.vx + f.push) * dt; f.push *= Math.exp(-7 * dt); f.still = calm && !dir && ground && !f.act ? f.still + dt : 0;
    }
    const {L, R} = w; // bodies can't overlap, but a high jump clears the rival
    const gap = R.x - L.x, over = RULE.body - Math.abs(gap); if (over > 0 && Math.abs(L.y - R.y) < 2.2) { const s = (Math.sign(gap) || 1) * over * Math.min(1, dt * 14) / 2; const lf = L.act?.kind === "special", rf = R.act?.kind === "special"; if (!lf) L.x -= rf ? s * 2 : s; if (!rf) R.x += lf ? s * 2 : s; }
    const lo = Math.max(-RULE.wall, w.view?.[0] ?? -99), hi = Math.min(RULE.wall, w.view?.[1] ?? 99); for (const f of [L, R]) f.x = Math.max(lo, Math.min(hi, f.x));
    for (const s of w.shots) { s.x += s.dir * 15 * dt; s.life -= dt; if (Math.abs(s.o.x - s.x) < 1.25 && s.o.y < 2.4 && w.live) { s.life = 0; if (strike(w, s.f, s.o, "shot", tell) === "miss") tell("whiff", {f: s.f}); } }
    w.shots = w.shots.filter(s => s.life > 0);
    if (w.live && !cinema && (w.left -= dt) <= 0) { w.left = 0; w.live = false; tell("time", {}); }
  }
  // Called at the moment a special move connects on screen
  function land(w, f, tell) { const o = f === w.L ? w.R : w.L, far = Math.abs(o.x - (f.act?.aim ?? o.x)); if (o.y > 1.7 || far > 3) { if (w.live) tell("dodge", {a: f, d: o}); return "dodge"; } return strike(w, f, o, "special", tell); }
  const done = f => { if (f.act?.kind === "special") f.act = null; };

  // ---- Computer player: presses the same buttons as a person, with the same rules and no extra damage ----
  // every: seconds between decisions; react: seconds to notice a special; stop: chance to block or jump one; guard, hit, power: how readily it blocks, attacks and uses its special
  const CPU = {easy: {every: .3, react: .5, stop: .3, guard: .15, hit: .5, power: .35, chase: .7}, medium: {every: .2, react: .35, stop: .6, guard: .36, hit: .7, power: .6, chase: .85}, hard: {every: .15, react: .25, stop: .8, guard: .5, hit: .8, power: .8, chase: .92}};
  function cpu(level, rnd = Math.random) {
    const q = CPU[level]; let wait = .3, k = {}, seen = null, plan = null;
    return (f, o, w, dt) => {
      const gap = Math.abs(o.x - f.x), to = o.x > f.x ? "r" : "l", away = to === "r" ? "l" : "r", far = rooted(f.c), sp = o.act?.kind === "special" ? o.act : null;
      if (sp !== seen) { seen = sp; k = {}; wait = 0; plan = sp && rnd() < q.stop ? (rnd() < .8 ? "b" : "u") : null; } // one decision per special
      if (sp) return sp.t > q.react && plan ? (plan === "u" && f.y > 0 ? {} : {[plan]: 1}) : {};
      if ((wait -= dt) > 0) return k; wait = q.every * (.7 + rnd() * .6); k = {};
      const threat = (o.act && gap < 4.6) || w.shots.some(s => s.o === f);
      if (threat && rnd() < q.guard) { k[rnd() < .7 ? "b" : "u"] = 1; return k; }
      if (f.power >= 100 && o.y <= 0 && rnd() < q.power) { press(f, "p"); return k; }
      if (gap < (far ? 7 : 3.6) && o.safe <= 0 && rnd() < q.hit) { press(f, "a"); return k; }
      if (far) k[gap < 4 ? away : gap > 8 ? to : rnd() < .5 ? to : away] = 1; else if (gap > 3 || rnd() < .4) k[rnd() < q.chase ? to : away] = 1;
      if (rnd() < .07) k.u = 1; return k;
    };
  }
  return {RULE, PERKS, perk, round, step, press, land, done, cpu};
})();
