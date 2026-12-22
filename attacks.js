// One hand-built move per creature, plus the material each one kicks up.
// In a move, positions are fractions: x 0 = start, 1 = the rival; y is in body heights (negative = up).
// Frame: [x, y, rotation, scaleX, scaleY, opacity]
const STUFF = {
  miratosaur:["drop",["#5ccbff","#b6ecff"]], kookiki:["dust",["#e9b866","#f7dba0"]], fatiti:["drop",["#37b6ff","#c9f2ff"]], duneward:["dust",["#d99a4b","#f0c27e"]],
  cactusan:["spine",["#ffb06a","#dff0a0"]], anatosaur:["dust",["#f3c78a","#fff0cf"]], platyroll:["dust",["#c77b3c","#eeb277"]], minhaha:["glow",["#8fc4ff","#fff1b0"]],
  dobingocat:["dust",["#e8a65c","#ffd9a0"]], sassyslath:["drop",["#a04be0","#d79bff"]], liatosaur:["star",["#ffd93b","#ff5b4a"]], kookoodo:["feather",["#e2b04a","#f6dd97"]],
  chromakeko:["drop",["#2fe0b4","#a8ffe6"]], bluffy:["mud",["#6d4424","#8d5c33"]], bikiki:["leaf",["#7ccf4a","#3f9a3a"]], branchill:["leaf",["#d9cc3c","#8fae35"]],
  sayakofish:["star",["#6fe3ff","#fff6a0"]], pouchawk:["berry",["#c62a5b","#f07a2b","#7b2a8c"]], deansfrog:["bubble",["#a9e04a","#6fae2f"]], verdospin:["leaf",["#3fbf5a","#1f8a45"]],
  ponpon:["flake",["#ffffff","#bfe2ff"]], albert:["dust",["#e8eef7","#c9bfae"]], frostraig:["shard",["#bfe9ff","#8fd0f5"]], presprincess:["shard",["#d9b8ff","#a8f0ff"]],
  skillet:["mud",["#4d5b33","#7a6a3a"]], grory:["leaf",["#4f9a3c","#7b5a3a"]], luminox:["glow",["#7fe9ff","#d6fbff"]]
};
const IN = "cubic-bezier(.5,0,.9,.5)", OUT = "cubic-bezier(.1,.7,.3,1)", IO = "ease-in-out";

const ATTACKS = {
  async miratosaur(c) { // geyser from its back, raining on the rival
    c.move([[0,0,0,1,1],[0,.04,0,1.12,.84],[0,-.03,0,.94,1.1],[0,0,0,1,1]], 900);
    await c.wait(380);
    for (let i = 0; i < 9; i++) c.after(i * 45, () => FX.lob("drop", c.A.x, c.A.top, c.B.x + FX.R(-40, 40), c.B.y, 190, 13, i % 2 ? "#5ccbff" : "#b6ecff", 560));
    await c.wait(620); c.spray(40, {a: -1.57, spread: 2.6}); FX.ring(c.B.x, c.B.y, 120, "#8fdcff"); await c.hit(); },
  async kookiki(c) { // leaping double kick in a cloud of sand
    c.dust(12); await c.move([[0,0,0,1,1],[.35,-.75,-20,1,1],[.78,-.35,-75,1,1]], 480, OUT);
    c.spray(46, {a: c.aim, spread: 1.6, v: [150, 480]}); c.hit(); await c.move([[.78,-.35,-75,1,1],[.4,-.7,-360,1,1],[0,0,-360,1,1]], 560); },
  async fatiti(c) { // belly bounce sends out a wave
    await c.move([[0,0,0,1,1],[0,-.55,0,.92,1.1],[0,0,0,1.3,.7],[0,0,0,1,1]], 760, IO);
    FX.ring(c.A.x, c.A.floor - 20, c.D * 1.1, "#55c6ff", 700, 26); FX.emit("drop", c.A.x, c.A.y, 26, {a: c.up, spread: 1.7, v: [220, 520], c: STUFF.fatiti[1], s: [5, 11]});
    await c.wait(330); c.spray(34); await c.hit(); },
  async duneward(c) { // dives under the sand, snaps shut from below
    c.dust(26); await c.move([[0,0,0,1,1,1],[0,.55,12,1,.6,.6],[0,.9,12,1,.2,0]], 420, IN);
    for (let i = 1; i < 7; i++) c.after(i * 70, () => FX.emit("dust", c.A.x + (c.B.x - c.A.x) * i / 6, c.A.floor, 7, {a: c.up, spread: 1, v: [90, 230], c: STUFF.duneward[1]}));
    await c.wait(480); FX.jaws(c.B.x, c.B.y + 20, 110, "#7a4a1e"); c.spray(46, {a: c.up, spread: 1, v: [240, 620]}); await c.hit();
    await c.move([[0,.9,0,1,.2,0],[0,-.15,0,1,1.1,1],[0,0,0,1,1,1]], 380, OUT); },
  async cactusan(c) { // bristles, then fires a volley of spines
    await c.move([[0,0,0,1,1],[0,0,0,1.14,1.14],[0,0,-3,1.1,1.1],[0,0,3,1.16,1.16]], 480);
    c.move([[0,0,0,1.16,1.16],[-.05,0,0,.9,.95],[0,0,0,1,1]], 420);
    FX.emit("spine", c.A.x, c.A.y, 34, {a: c.aim, spread: .28, v: [c.D * 2.2, c.D * 3], g: 40, life: [.34, .44], s: [5, 8], c: STUFF.cactusan[1], aim: 1, box: 30});
    await c.wait(330); c.spray(16, {aim: 1}); await c.hit(); },
  async anatosaur(c) { // three blurred passes at full sprint
    for (let i = 0; i < 3; i++) { const l = i % 2; c.dust(9); await c.move([[l ? 1.35 : 0,0,0,1.1,.95,1],[.7,-.06,8,1.4,.8,.45],[l ? 0 : 1.35,0,0,1.1,.95,1]], 230, "linear"); FX.slash(c.B.x, c.B.y, 50, "#fff3d6", l ? -c.d : c.d, 1); c.spray(9); }
    c.hit(); await c.move([[1.35,0,0,1,1,1],[.7,-.5,-180,1,1,1],[0,0,-360,1,1,1]], 460); },
  async platyroll(c) { // curls up, revs and bowls through
    await c.move([[0,0,0,1,1],[0,0,0,.72,.78],[-.1,0,-360,.72,.78],[-.14,0,-900,.72,.78]], 620, IN); c.dust(24);
    await c.move([[-.14,0,-900,.72,.78],[.8,0,360,.72,.78]], 330, "linear"); c.spray(36, {a: c.aim, spread: 1.8}); FX.ring(c.B.x, c.B.y, 110, "#ffd9a6"); c.hit();
    await c.move([[.8,0,360,.72,.78],[.4,-.6,0,.72,.78],[0,0,-360,1,1]], 600, OUT); },
  async minhaha(c) { // night falls; it vanishes and strikes from behind
    FX.night(1500); await c.move([[0,0,0,1,1,1],[.1,0,0,1,1,.8],[.16,0,0,1,1,0]], 480);
    await c.wait(260); c.jump([1.3,-.1,0,-1,1,1]); FX.slash(c.B.x, c.B.y, 85, "#a8d2ff", -c.d); c.spray(18); c.hit();
    await c.move([[1.3,-.1,0,-1,1,1],[.95,0,0,-1.1,1,1],[1.2,0,0,-1,1,0]], 420); await c.move([[0,0,0,1,1,0],[0,0,0,1,1,1]], 260); },
  async dobingocat(c) { // digs furiously and shovels a wave of sand
    c.move([[0,0,0,1,1],[.02,.05,12,1,.93],[0,0,4,1,1],[.02,.05,12,1,.93],[0,0,-10,1,1],[0,0,0,1,1]], 900);
    for (let i = 0; i < 3; i++) { await c.wait(170); FX.emit("dust", c.A.x + c.d * 40, c.A.floor, 12, {a: c.up - c.d * .7, spread: .6, v: [120, 300], c: STUFF.dobingocat[1]}); }
    const x1 = c.A.x + c.d * 60, x2 = c.B.x, fl = c.A.floor, h = c.A.h * .62;
    FX.shape(560, (x, t) => { const px = x1 + (x2 - x1) * t; x.globalAlpha = t > .85 ? (1 - t) / .15 : 1; for (const [k, col] of [[1, "#d08a42"], [.7, "#f0bd78"]]) { x.fillStyle = col; x.beginPath(); x.moveTo(px - c.d * 150 * k, fl); x.quadraticCurveTo(px - c.d * 30, fl - h * k, px + c.d * 46 * k, fl - h * k); x.quadraticCurveTo(px - c.d * 6, fl - h * .5 * k, px + c.d * 30, fl); x.fill(); } });
    await c.wait(500); c.spray(50, {a: c.up + c.d * .5, spread: 1.6, v: [150, 460]}); await c.hit(); },
  async sassyslath(c) { // slinks in, sinks venomous fangs
    await c.move([[0,0,0,1,1,1],[.25,.02,-6,1,.94,.5],[.5,0,6,1,1,.35],[.72,-.05,10,1.1,1.1,1]], 520, IO);
    FX.jaws(c.B.x, c.B.y, 86, "#fffbe6"); await c.wait(150); c.spray(30, {a: 1.57, spread: 2, v: [40, 200]}); FX.flash("#8a2fd0", .28, 420); c.hit();
    await c.move([[.72,-.05,10,1.1,1.1,1],[.3,-.2,-8,1,1,.6],[0,0,0,1,1,1]], 460); },
  async liatosaur(c) { // jab, jab, uppercut
    await c.move([[0,0,0,1,1],[-.06,0,-8,.95,1],[.62,0,0,1,1]], 340, OUT);
    for (const [r, y] of [[14, 0], [-12, .15]]) { c.move([[.62,0,0,1,1],[.76,0,r,1.12,.95],[.62,0,0,1,1]], 190); await c.wait(90); FX.ring(c.B.x, c.B.y + y * 90, 44, "#fff", 240); c.spray(5, {s: [6, 11]}); await c.wait(110); }
    c.move([[.62,.05,10,1.1,.85],[.78,-.45,-26,1,1.15],[.62,0,0,1,1]], 420); await c.wait(150); FX.ring(c.B.x, c.B.y, 130, "#ff5b4a", 420, 16); c.spray(16, {a: c.up, spread: 2, s: [7, 14]}); c.hit(); await c.wait(270);
    await c.move([[.62,0,0,1,1],[0,0,0,1,1]], 300); },
  async kookoodo(c) { // rises on its wings, then drills down beak first
    c.move([[0,0,0,1,1],[.1,-.4,0,1.08,.9],[.3,-.55,-6,.94,1.06],[.5,-.95,-14,1.06,.94]], 640, IO); FX.emit("feather", c.A.x, c.A.y, 10, {v: [30, 130], g: 90, life: [1, 1.8], spin: 2, c: STUFF.kookoodo[1]});
    await c.wait(640); await c.move([[.5,-.95,-14,1.06,.94],[.72,-.15,42,.92,1.12]], 170, IN); c.spray(16, {g: 120, life: [.8, 1.6]}); FX.emit("dust", c.B.x, c.B.floor, 22, {a: c.up, spread: 1.6, c: ["#d9a85b"]}); c.hit();
    await c.move([[.72,-.15,42,.92,1.12],[.35,-.6,0,1,1],[0,0,0,1,1]], 560, IO); },
  async chromakeko(c) { // color-shifts, glides in a high arc, splashes down
    c.el.classList.add("shift"); await c.move([[0,0,0,1,1,1],[.12,-.5,-24,1,1,.35],[.45,-.95,6,1.1,.92,.3],[.82,-.2,48,1,1,1]], 820, IO); c.el.classList.remove("shift");
    c.spray(48, {a: c.up, spread: 2.4, v: [160, 480], s: [4, 10]}); FX.ring(c.B.x, c.B.floor - 14, 150, "#6ff0cf", 520, 14); c.hit(); await c.move([[.82,-.2,48,1,1],[.3,-.4,0,1,1],[0,0,0,1,1]], 480); },
  async bluffy(c) { // pounces with muddy claws
    await c.move([[0,0,0,1,1],[-.05,.04,0,1.12,.84],[.45,-.6,-18,1,1.1],[.78,-.08,14,1,1]], 520, IO);
    FX.slash(c.B.x, c.B.y, 92, "#fff", c.d); await c.wait(90); FX.slash(c.B.x, c.B.y, 92, "#c98b52", -c.d); c.spray(26, {s: [4, 10]}); c.hit(); await c.move([[.78,-.08,14,1,1],[.4,-.4,0,1,1],[0,0,0,1,1]], 460); },
  async bikiki(c) { // swings in on a vine
    const vx = (c.A.x + c.B.x) / 2; FX.shape(1000, (x, t) => { const k = Math.min(1, Math.max(0, (t - .2) / .5)); x.globalAlpha = t > .8 ? (1 - t) * 5 : 1; x.strokeStyle = "#3f7d33"; x.lineWidth = 7; x.beginPath(); x.moveTo(vx, -10); x.quadraticCurveTo(vx, c.A.top * .5, c.A.x + (c.B.x - c.A.x) * k, c.A.top - 20 + Math.sin(k * Math.PI) * 40); x.stroke(); });
    await c.move([[0,0,0,1,1],[0,-.3,0,1,1.05],[.42,.02,-14,1,1],[.84,-.34,-42,1,1]], 680, IO); c.spray(24, {g: 160, life: [.7, 1.4]}); FX.ring(c.B.x, c.B.y, 105, "#e8ffcf"); c.hit(); await c.move([[.84,-.34,-42,1,1],[.42,.02,10,1,1],[0,-.2,0,1,1],[0,0,0,1,1]], 640, IO); },
  async branchill(c) { // cartwheels, slapping with each long arm
    await c.move([[0,0,0,1,1],[.4,-.12,360,1.1,1.1],[.78,0,720,1.15,1.15]], 640, IN); for (let i = 0; i < 3; i++) c.after(i * 70, () => FX.slash(c.B.x, c.B.y + (i - 1) * 34, 60, "#fff6a8", i % 2 ? -c.d : c.d, 1)); c.spray(24, {g: 200, life: [.6, 1.2]}); c.hit();
    await c.wait(120); await c.move([[.78,0,720,1.15,1.15],[.3,-.3,360,1,1],[0,0,0,1,1]], 560, OUT); },
  async sayakofish(c) { // charges its teeth, chains lightning across
    for (let i = 0; i < 4; i++) c.after(i * 90, () => { FX.ring(c.A.x + c.d * c.A.w * .35, c.A.y, 46, "#7fe9ff", 240, 5); });
    await c.move([[0,0,0,1,1],[-.03,-.04,-4,1.05,1.05],[-.05,-.02,4,1.08,1.08],[.06,0,0,1,1]], 430);
    for (let i = 0; i < 3; i++) { FX.bolt(c.A.x + c.d * c.A.w * .4, c.A.y, c.B.x, c.B.y + (i - 1) * 30, i % 2 ? "#ffe95e" : "#43cfff"); FX.flash("#d9f8ff", .22, 130); c.spray(8, {s: [3, 6]}); await c.wait(110); }
    await c.hit(); c.settle(); },
  async pouchawk(c) { // empties its beak: a berry barrage
    c.move([[0,0,0,1,1],[-.03,0,-16,1,1],[.03,0,12,1.05,1],[-.02,0,-14,1,1],[.03,0,12,1.05,1],[0,0,0,1,1]], 900); const col = STUFF.pouchawk[1];
    for (let i = 0; i < 7; i++) c.after(120 + i * 70, () => FX.lob("berry", c.A.x + c.d * c.A.w * .4, c.A.y, c.B.x + FX.R(-36, 36), c.B.y + FX.R(-40, 40), 90 + i * 14, 12, col[i % 3], 420));
    await c.wait(620); c.spray(18, {s: [4, 9]}); await c.wait(170); c.spray(20, {s: [4, 9]}); await c.hit(); },
  async deansfrog(c) { // giant hop, poisonous body slam
    await c.move([[0,0,0,1,1],[0,0,0,1.25,.6],[.45,-1.25,0,.9,1.2],[.9,-.45,0,1.05,1]], 700, IO); await c.move([[.9,-.45,0,1.05,1],[.9,-.1,0,1.35,.65]], 110, IN);
    FX.emit("bubble", c.B.x, c.B.y, 36, {v: [40, 190], g: -60, life: [.8, 1.7], s: [6, 17], c: STUFF.deansfrog[1], drag: .97}); FX.flash("#8fd42a", .25, 500); FX.ring(c.B.x, c.B.floor, 140, "#bdf06a"); c.hit();
    await c.move([[.9,-.1,0,1.35,.65],[.45,-.9,0,.95,1.12],[0,0,0,1.15,.8],[0,0,0,1,1]], 560); },
  async verdospin(c) { // spins up a leaf cyclone
    c.move([[0,0,0,1,1],[0,0,-8,.55,1.05],[0,0,8,1.05,1],[0,0,-8,.5,1.06],[0,0,8,1.05,1],[0,0,0,1,1]], 1200, "linear"); await c.wait(260);
    FX.tornado(c.A.x, c.B.x, c.A.floor, c.A.h * 1.15, "#62cf7a", 950); for (let i = 0; i < 6; i++) c.after(i * 90, () => FX.emit("leaf", c.A.x + (c.B.x - c.A.x) * i / 5, c.A.y, 6, {v: [80, 260], g: 0, s: [4, 8], c: STUFF.verdospin[1]}));
    await c.wait(640); c.spray(32, {g: -60, s: [4, 9]}); await c.hit({lift: 1}); },
  async ponpon(c) { // rolls up into an ever bigger snowball
    const x1 = c.A.x, x2 = c.B.x, r = c.A.h * .5, fl = c.A.floor; FX.emit("flake", x1, fl, 20, {a: c.up, spread: 2, c: ["#fff"]});
    FX.shape(700, (x, t) => { const k = t * t, q = r * (.5 + t * .55); x.globalAlpha = t > .9 ? (1 - t) * 10 : 1; x.translate(x1 + (x2 - x1) * k, fl - q); x.rotate(c.d * k * 12); x.fillStyle = "#fff"; x.beginPath(); x.arc(0, 0, q, 0, 7); x.fill(); x.fillStyle = "#c5e2f7"; for (const [a, b, s] of [[.4, .3, .2], [-.4, -.2, .26], [.1, -.55, .16], [-.3, .5, .15]]) { x.beginPath(); x.arc(a * q, b * q, s * q, 0, 7); x.fill(); } });
    await c.move([[0,0,0,1,1,1],[.05,0,60,.8,.8,.2],[.85,0,720,1,1,0]], 660, IN); FX.emit("flake", c.B.x, c.B.y, 60, {v: [120, 520], s: [4, 10], c: STUFF.ponpon[1]}); FX.ring(c.B.x, c.B.y, 150, "#fff"); c.hit();
    await c.move([[.85,0,0,.9,.9,1],[.4,-.45,-180,1,1,1],[0,0,-360,1,1,1]], 520, OUT); },
  async albert(c) { // paws the ground, lowers its horns, rams
    for (let i = 0; i < 2; i++) { c.dust(8); await c.move([[0,0,0,1,1],[-.05,.02,14,1.02,.95],[0,0,6,1,1]], 230); }
    await c.move([[-.06,0,18,1,.94],[.78,0,26,1.12,.92]], 210, IN); FX.ring(c.B.x, c.B.y, 160, "#fff", 480, 20); FX.ring(c.B.x, c.B.y, 90, "#ffd9a0", 340, 10); c.spray(24, {a: c.aim, spread: 1.8, v: [160, 480]}); c.hit({far: 1});
    await c.wait(170); await c.move([[.78,0,26,1.12,.92],[0,0,0,1,1]], 420); },
  async frostraig(c) { // stomps; ice spikes race along the ground
    await c.move([[0,0,0,1,1],[0,-.28,-10,1,1.06],[0,0,16,1.1,.86]], 460, IN); FX.spikes(c.A.x + c.d * c.A.w * .5, c.B.x, c.A.floor, c.A.h * .55, "#9ddcf8", 850); c.move([[0,0,16,1.1,.86],[0,0,0,1,1]], 400);
    await c.wait(330); c.spray(26, {a: c.up, spread: 1.4, v: [180, 480], s: [4, 9]}); await c.hit({lift: 1}); },
  async presprincess(c) { // zigzags on double joints, trailing aurora
    const pts = [[c.A.x, c.A.y], [c.A.x + (c.B.x - c.A.x) * .3, c.A.y - c.A.h * .6], [c.A.x + (c.B.x - c.A.x) * .55, c.A.y], [c.B.x, c.B.y]];
    FX.shape(1000, (x, t) => { x.lineCap = x.lineJoin = "round"; ["#6fffd0", "#a98bff", "#ff9fe0"].forEach((col, i) => { x.globalAlpha = (1 - t) * .7; x.strokeStyle = col; x.lineWidth = 16; x.beginPath(); pts.slice(0, 1 + Math.ceil(Math.min(1, t * 2.2) * 3)).forEach(([a, b]) => x.lineTo(a, b + (i - 1) * 18)); x.stroke(); }); });
    await c.move([[0,0,0,1,1],[.3,-.6,-16,1.05,.95],[.55,0,14,1.05,.95],[.82,-.12,-10,1.1,1]], 520, "linear"); FX.slash(c.B.x, c.B.y, 80, "#e6d2ff", c.d); c.spray(26, {s: [4, 8]}); c.hit(); await c.move([[.82,-.12,-10,1.1,1],[.4,-.55,0,1,1],[0,0,0,1,1]], 460); },
  async skillet(c) { // hides behind sprouting roots, snaps from the tangle
    FX.roots(c.A.x, c.A.floor, c.A.h * .5, "#5b4027", 640); await c.move([[0,0,0,1,1,1],[0,.2,0,1,.8,.4],[0,.3,0,1,.6,0]], 380);
    FX.roots(c.B.x, c.B.floor, c.B.h * .5, "#5b4027", 900); await c.wait(300); FX.jaws(c.B.x, c.B.y, 78, "#fff7dc"); c.jump([.78,-.1,-8,1.15,1.1,1]); c.spray(18); c.hit();
    await c.move([[.6,.1,0,.9,.9,1],[.86,-.12,-10,1.2,1.1,1],[.7,0,0,1,1,1]], 260); await c.move([[.7,0,0,1,1,1],[0,0,0,1,1,1]], 340); },
  async grory(c) { // stilt roots burst up under the rival
    c.move([[0,0,0,1,1],[0,0,-3,1.04,.95],[0,0,3,1.04,.95],[0,0,-2,.97,1.06],[0,0,0,1,1]], 900); for (let i = 1; i < 5; i++) c.after(i * 80, () => FX.roots(c.A.x + (c.B.x - c.A.x) * i / 5, c.A.floor, 26 + i * 6, "#7b5a3a", 420));
    await c.wait(470); FX.roots(c.B.x, c.B.floor, c.B.h * .62, "#6b4a2c", 900); FX.emit("shard", c.B.x, c.B.floor, 16, {a: c.up, spread: 1.4, v: [180, 460], s: [3, 6], c: ["#fff", "#dff4ff"]}); c.spray(14, {a: c.up}); await c.hit({lift: 1}); },
  async luminox(c) { // puffs up huge, then fires its lure
    await c.move([[0,0,0,1,1],[0,-.05,0,1.22,1.22],[0,-.05,0,1.16,1.16],[0,-.06,0,1.34,1.34]], 620, IO); FX.emit("glow", c.A.x + c.d * c.A.w * .45, c.A.top + 30, 8, {v: [20, 90], g: 0, s: [6, 12], c: STUFF.luminox[1]}); c.move([[0,-.06,0,1.34,1.34],[-.04,0,0,.95,.95],[0,0,0,1,1]], 520);
    FX.beam(c.A.x + c.d * c.A.w * .45, c.A.top + 40, c.B.x, c.B.y, "#5fe0ff", 620); FX.flash("#dffcff", .7, 420); await c.wait(230); c.spray(16, {g: 0, s: [5, 11]}); await c.hit(); }
};

// Plain attack used between special moves; rooted creatures fling instead of charging.
async function basicAttack(c, me) {
  const [kind, cols] = STUFF[me.id];
  if (me.tags.includes("rooted")) {
    c.move([[0,0,0,1,1],[-.03,0,-9,1.03,.97],[.03,0,9,1,1],[0,0,0,1,1]], 520); await c.wait(160);
    FX.emit(kind, c.A.x, c.A.y, 14, {a: c.aim, spread: .24, v: [c.D * 2, c.D * 2.6], g: 60, life: [.36, .46], s: [4, 8], c: cols, aim: kind === "spine"}); await c.wait(330);
  } else if (me.tags.includes("light")) await c.move([[0,0,0,1,1],[.3,-.5,-12,1.05,.95],[.72,-.1,16,1,1]], 420, IO);
  else if (me.tags.includes("fish")) await c.move([[0,0,0,1,1],[.3,-.18,-10,1.05,.95],[.7,0,6,1.12,.94]], 360, IO);
  else if (me.speed >= 7) await c.move([[0,0,0,1,1],[-.04,.03,0,1.08,.9],[.72,-.05,8,1.1,.94]], 300, IN);
  else await c.move([[0,0,0,1,1],[-.05,0,-7,1,1],[.4,-.22,-4,1,1.04],[.72,0,8,1.05,.96]], 440, IO);
  c.spray(12); c.hit();
  await (me.tags.includes("rooted") ? c.wait(260) : c.move([[.72,0,4,1,1],[0,0,0,1,1]], 300));
}
