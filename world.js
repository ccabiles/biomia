// The eight arenas as real 3D scenes (three.js), drawn behind the 2D creatures.
// Look: small diorama, pixel-textured scenery, cast shadows, depth blur and glow.
// If a device has no WebGL, the flat drawings in scenes.js stay visible instead.
import * as T from "./vendor/three.module.min.js";

const stage = document.getElementById("stage"), canvas = document.getElementById("world");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let gl;
try { gl = new T.WebGLRenderer({canvas, antialias: false, powerPreference: "high-performance"}); } catch { canvas.remove(); }

if (gl) {
  // ---------- Small tools ----------
  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, R = (a, b) => a + rnd() * (b - a), pick = l => l[rnd() * l.length | 0];
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const smooth = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
  function vnoise(x, y, wrap = 0) { const X = Math.floor(x), Y = Math.floor(y), u = smooth(x - X), v = smooth(y - Y), h = (a, b) => wrap ? hash(((a % wrap) + wrap) % wrap, ((b % wrap) + wrap) % wrap) : hash(a, b); return mix(mix(h(X, Y), h(X + 1, Y), u), mix(h(X, Y + 1), h(X + 1, Y + 1), u), v); }
  const fbm = (x, y, w = 0) => vnoise(x, y, w) * .55 + vnoise(x * 2, y * 2, w * 2) * .3 + vnoise(x * 4, y * 4, w * 4) * .15;
  const V = (x, y, z) => new T.Vector3(x, y, z), time = {value: 0};

  // ---------- Pixel textures, painted in code ----------
  const cache = {};
  function finish(c, repeat) { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t; }
  const paint = (w, h, fn) => { const c = document.createElement("canvas"); c.width = w; c.height = h; fn(c.getContext("2d"), w, h); return c; };
  // A tiling surface: v(x, y) gives 0..1 and picks a color from the palette, with dithered edges
  function surface(key, pal, v, size = 128) {
    return cache[key] ||= finish(paint(size, size, g => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const k = v(x / size, y / size) + (((x + y) & 1) - .5) * .09 + (hash(x, y) - .5) * .12; g.fillStyle = pal[Math.max(0, Math.min(pal.length - 1, k * pal.length | 0))]; g.fillRect(x, y, 1, 1); } }), true);
  }
  const SURF = {
    sand: () => surface("sand", ["#b9702f", "#cf8640", "#de9b52", "#eab26c", "#f3c688"], (x, y) => .5 + Math.sin((y * 9 + fbm(x * 4, y * 4, 4) * 1.6) * 6.283) * .2 + (fbm(x * 8, y * 8, 8) - .5) * .7),
    grass: () => surface("grass", ["#7a5d18", "#97751f", "#b28d2b", "#c9a43a", "#dcbc55"], (x, y) => fbm(x * 8, y * 8, 8) * 1.1 + (hash(x * 128 | 0, y * 32 | 0) - .5) * .4),
    moss: () => surface("moss", ["#1c3d1e", "#28552a", "#356b33", "#46823d", "#63a04a"], (x, y) => fbm(x * 8, y * 8, 8) * 1.15 + (hash(x * 128 | 0, y * 40 | 0) - .5) * .35),
    mud: () => surface("mud", ["#3a2a1c", "#4c3826", "#5f4730", "#70563a", "#84694a"], (x, y) => fbm(x * 6, y * 6, 6) * 1.1),
    snow: () => surface("snow", ["#b9cfe3", "#cfe0ee", "#e0ecf6", "#eef5fb", "#ffffff"], (x, y) => .35 + fbm(x * 6, y * 6, 6) * .85),
    ice: () => surface("ice", ["#7fb8dd", "#9accea", "#b7def3", "#d3edf9", "#f2fbff"], (x, y) => { const a = Math.abs(fbm(x * 5, y * 5, 5) - .5); return a < .018 ? 1 : .3 + fbm(x * 4 + 9, y * 4, 4) * .6; }),
    tundra: () => surface("tundra", ["#574238", "#6f5444", "#866a52", "#9b8063", "#b59d7d"], (x, y) => fbm(x * 8, y * 8, 8) * 1.1),
    bed: () => surface("bed", ["#8e8156", "#a6986a", "#bcae7e", "#d0c394", "#e2d8ae"], (x, y) => .45 + Math.sin((y * 7 + fbm(x * 4, y * 4, 4)) * 6.283) * .14 + (fbm(x * 8, y * 8, 8) - .5) * .7),
    strata: () => surface("strata", ["#8a3f22", "#a9552d", "#c26a3a", "#d6824c", "#e8a068"], (x, y) => .15 + vnoise(3, y * 14, 14) * .6 + fbm(x * 8, y * 8, 8) * .35),
    rock: () => surface("rock", ["#50535f", "#646875", "#7a7e8b", "#9195a0", "#acb0b8"], (x, y) => fbm(x * 8, y * 8, 8) * 1.1),
    bark: () => surface("bark", ["#2e1e14", "#40291a", "#553823", "#6b4a2f", "#835f3f"], (x, y) => fbm(x * 16, y * 3, 0) * .7 + hash(x * 40 | 0, 1) * .35),
    cactus: () => surface("cactus", ["#1f5a3a", "#2b7348", "#3a8b56", "#54a566"], (x, y) => .5 + Math.sin(x * 6.283 * 10) * .4 + (hash(x * 128 | 0, y * 128 | 0) > .97 ? .6 : 0)),
    needles: () => surface("needles", ["#12382f", "#1c4e3e", "#28654d", "#3a7d5d"], (x, y) => fbm(x * 12, y * 6, 0) + (y > .8 ? -.2 : 0)),
    coral: () => surface("coral", ["#b9b9b9", "#d8d8d8", "#f0f0f0", "#ffffff"], (x, y) => fbm(x * 16, y * 16, 16) * 1.1)
  };
  // Cut-out plants. Each is drawn small so its pixels show, light from the upper left.
  const blades = (cols, n, lean = .5) => paint(48, 48, (g, w, h) => { for (let i = 0; i < n; i++) { const x0 = w / 2 + (hash(i, 1) - .5) * w * .62, H = h * (.45 + hash(i, 2) * .52), L = (hash(i, 3) - .5) * w * lean; for (let k = 0; k < H; k++) { const t = k / H; g.fillStyle = cols[Math.min(cols.length - 1, t * cols.length | 0)]; g.fillRect(Math.round(x0 + L * t * t), h - 1 - k, t > .7 ? 1 : 2, 1); } } });
  const clump = (cols, n = 90, s = 64, rx = 5, ry = 3) => paint(s, s, (g, w) => { for (let i = 0; i < n; i++) { const t = i / n, a = hash(i, 4) * 6.283, r = Math.sqrt(hash(i, 5)) * w * .4, x = w / 2 + Math.cos(a) * r, y = w / 2 + Math.sin(a) * r * .86, lit = (1 - (x + y * 1.6) / (w * 2.6)) * .8 + t * .45; g.fillStyle = cols[Math.max(0, Math.min(cols.length - 1, lit * cols.length | 0))]; g.beginPath(); g.ellipse(x, y, rx, ry, hash(i, 6) * 3.1, 0, 7); g.fill(); } });
  const frond = cols => paint(96, 64, (g, w, h) => { for (let i = 0; i < 9; i++) { const a = mix(-1.25, 1.25, i / 8), L = 50 - Math.abs(a) * 4; for (let k = 0; k < L; k += 1) { const t = k / L, x = w / 2 + Math.sin(a) * k, y = h - 2 - Math.cos(a) * k * 1.1 + t * t * 20 * Math.abs(a), b = Math.sin(t * 3.1) * 6 + 1; g.fillStyle = cols[(i + (t * 3 | 0)) % cols.length]; g.fillRect(Math.round(x - b / 2), Math.round(y), b, 1); if (k % 3 === 0) { g.fillStyle = cols[0]; g.fillRect(Math.round(x), Math.round(y), 1, 1); } } } });
  const bloomTex = (petal, core) => paint(32, 48, (g, w, h) => { g.fillStyle = "#2f7a35"; g.fillRect(15, 18, 2, h - 18); g.fillRect(10, 34, 6, 2); g.fillRect(17, 28, 6, 2); for (let i = 0; i < 6; i++) { g.fillStyle = petal[i % petal.length]; g.beginPath(); g.ellipse(16 + Math.cos(i * 1.047) * 7, 13 + Math.sin(i * 1.047) * 7, 6, 4, i * 1.047, 0, 7); g.fill(); } g.fillStyle = core; g.fillRect(13, 10, 6, 6); });
  const kelp = paint(32, 128, (g, w, h) => { for (let y = 0; y < h; y++) { const x = 16 + Math.sin(y * .07) * 4; g.fillStyle = "#1c7a5c"; g.fillRect(x - 1, y, 3, 1); if (y % 12 < 8) { const b = Math.sin((y % 12) / 8 * 3.1) * 9, d = (y / 12 | 0) % 2 ? 1 : -1; g.fillStyle = y % 12 < 4 ? "#4cc38b" : "#2c9c70"; g.fillRect(d > 0 ? x : x - b, y, b, 1); } } });
  const pine = paint(64, 32, (g, w, h) => { for (let x = 0; x < w; x++) { const L = 12 + hash(x, 9) * 18; for (let y = 0; y < L; y++) { g.fillStyle = y < 4 + hash(x, 3) * 5 ? pick(["#f7fcff", "#dcebf6"]) : ["#3b8062", "#2a664e", "#1b4a3a"][Math.min(2, (y / L * 3) | 0)]; g.fillRect(x, y, 1, 1); } } });
  const pads = paint(48, 24, g => { for (const [x, y, r] of [[14, 12, 11], [34, 14, 9]]) { g.fillStyle = "#2f7d4c"; g.beginPath(); g.ellipse(x, y, r, r * .62, 0, .3, 6); g.lineTo(x, y); g.fill(); g.fillStyle = "#58ad62"; g.beginPath(); g.ellipse(x - 1, y - 1, r * .7, r * .38, 0, .3, 6); g.lineTo(x, y); g.fill(); } });
  const fish = paint(24, 14, g => { g.fillStyle = "#ffb43c"; g.beginPath(); g.ellipse(10, 7, 8, 5, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(16, 7); g.lineTo(23, 1); g.lineTo(23, 13); g.fill(); g.fillStyle = "#fff2c2"; g.fillRect(9, 3, 2, 8); g.fillStyle = "#1b2a49"; g.fillRect(4, 5, 2, 2); });
  const CARDS = {
    dry: () => blades(["#80601c", "#a98326", "#cfa83a", "#f0d06a"], 30), green: () => blades(["#1d4a22", "#2f6d2c", "#4d9438", "#86c04c"], 26), red: () => blades(["#5a2a20", "#8f3f2a", "#bf5c33", "#e2894a"], 26, .8), frosty: () => blades(["#54707a", "#8fabb4", "#c9dde6", "#fff"], 16), reed: () => blades(["#3e4b22", "#67772f", "#93a345", "#c5cf6e"], 18, .25),
    leaves: () => clump(["#123a1e", "#1f5a29", "#2f7a34", "#4b9a3e", "#7cc152"]), acacia: () => clump(["#33451a", "#4a6122", "#66802d", "#879f3b", "#b3c25a"], 100, 64, 4, 2.4), mangle: () => clump(["#173d2b", "#23593a", "#357a4a", "#549a57", "#8cc06c"]), shrub: () => clump(["#5a2320", "#86352a", "#b04f32", "#d57a3f", "#eda656"], 80), bush: () => clump(["#4e4a1c", "#6d6727", "#8f8635", "#b1a64a"], 70),
    fern: () => frond(["#1d5a2c", "#2f7f38", "#4fa347"]), palm: () => frond(["#17502b", "#24733a", "#3d9447"]), pink: () => bloomTex(["#ff5f9e", "#ff8dbb"], "#ffe14d"), orange: () => bloomTex(["#ff7a2e", "#ffa04d"], "#7a1f2b"), kelp: () => kelp, pine: () => pine, pads: () => pads, fish: () => fish
  };
  const cardTex = k => cache["c_" + k] ||= finish(CARDS[k]());

  // ---------- Scene kit ----------
  let S; // the arena being built or shown: {scene, cards, tick}
  const lam = (map, color = 0xffffff, o = {}) => new T.MeshLambertMaterial({map, color, ...o});
  const add = (geo, mat, x = 0, y = 0, z = 0, o = {}) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = o.cast ?? true; m.receiveShadow = true; if (o.ry) m.rotation.y = o.ry; if (o.s) m.scale.setScalar(o.s); S.scene.add(m); return m; };
  const card = (k, x, y, z, w, h, o = {}) => (S.cards[k] ||= []).push({x, y, z, w, h, c: o.c || 0xffffff, rz: o.rz || 0, ry: o.ry || 0, rx: o.rx || 0});
  function flushCards() {
    for (const [k, list] of Object.entries(S.cards)) {
      const geo = new T.PlaneGeometry(1, 1), centered = ["leaves", "acacia", "mangle", "fish", "pads"].includes(k), sway = {kelp: .5, fish: 0, pads: 0, pine: .03, leaves: .05, acacia: .05, mangle: .05}[k] ?? .14;
      if (!centered) geo.translate(0, k === "pine" ? -.5 : .5, 0);
      for (let i = 0; i < 4; i++) geo.attributes.normal.setXYZ(i, -.25, .72, .64); // lit softly from above, like a painted sprite
      const mat = lam(cardTex(k), 0xffffff, {alphaTest: .5, side: T.DoubleSide});
      mat.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = "uniform float uT;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\n vec3 o=instanceMatrix[3].xyz; transformed.x+=sin(uT*1.6+o.x*.7+o.z*.5)*${sway.toFixed(3)}*${centered ? "1.0" : "uv.y"};`).replace("#include <defaultnormal_vertex>", "vec3 transformedNormal = normalize(normalMatrix * vec3(-.25,.72,.64));"); };
      const m = new T.InstancedMesh(geo, mat, list.length), M = new T.Object3D(), C = new T.Color();
      list.forEach((c, i) => { M.position.set(c.x, c.y, c.z); M.rotation.set(c.rx, c.ry, c.rz); M.scale.set(c.w, c.h, 1); M.updateMatrix(); m.setMatrixAt(i, M.matrix); m.setColorAt(i, C.set(c.c)); });
      m.castShadow = centered && k !== "pads" || k === "palm" || k === "shrub" || k === "bush"; m.receiveShadow = true; m.frustumCulled = false; S.scene.add(m); S["mesh_" + k] = m;
    }
  }
  // Flat where creatures fight, uneven further away
  const land = (amp, far = 0) => (x, z) => { const e = smooth(Math.max(0, Math.min(1, (Math.hypot(x * .62, z + .5) - 5) / 7))); return e * ((fbm(x * .13 + 7, z * .13 + 3) - .42) * amp + Math.max(0, -z - 10) * far); };
  function ground(surf, h, tints, rep = 7) {
    const g = new T.PlaneGeometry(110, 74, 110, 74); g.rotateX(-Math.PI / 2); g.translate(0, 0, -24); const p = g.attributes.position, col = [], A = new T.Color(tints[0]), B = new T.Color(tints[1]), c = new T.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, h(x, z)); c.copy(A).lerp(B, smooth(Math.max(0, Math.min(1, (fbm(x * .22, z * .22) - .3) * 2.4)))); col.push(c.r, c.g, c.b); }
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); const t = SURF[surf]().clone(); t.repeat.set(110 / rep, 74 / rep); t.needsUpdate = true;
    S.h = h; return add(g, lam(t, 0xffffff, {vertexColors: true}), 0, 0, 0, {cast: false});
  }
  // An irregular block with a flat top: mesas, ledges, ice floes, stepped terraces
  function block(x, z, w, d, hgt, top, side, o = {}) {
    const n = o.n || 11, pts = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283, r = R(.82, 1.08); pts.push(new T.Vector2(Math.cos(a) * w / 2 * r, Math.sin(a) * d / 2 * r)); }
    const b = o.bevel ?? .12, g = new T.ExtrudeGeometry(new T.Shape(pts), {depth: hgt - b * 2, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 1}); g.rotateX(-Math.PI / 2); g.translate(0, b, 0);
    const tex = k => { const t = SURF[k](); if (t.wrapS !== T.RepeatWrapping) t.wrapS = t.wrapT = T.RepeatWrapping; const c = cache[k + "_x"] ||= t.clone(); c.repeat.set(.2, .2); return c; };
    return add(g, [lam(tex(top), o.tc || 0xffffff), lam(tex(side), o.sc || 0xffffff)], x, o.y ?? (S.h ? S.h(x, z) - .1 : 0), z, o);
  }
  function rock(x, z, s, color = 0xffffff, surf = "rock", sy = .75) { const g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position, k = rnd() * 50; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)), f = .72 + fbm(v.x * 1.3 + k, v.y * 1.3 + v.z * 1.7 + k) * .6; p.setXYZ(i, v.x * f, v.y * f * sy, v.z * f); } g.computeVertexNormals(); return add(g, lam(SURF[surf](), color, {flatShading: true}), x, (S.h ? S.h(x, z) : 0) + s * .18, z, {s, ry: rnd() * 6}); }
  // A tapering branch through the given points
  function limb(pts, r0, r1, mat, o = {}) {
    const path = new T.CatmullRomCurve3(pts), n = o.n || 14, m = o.m || 7, g = new T.TubeGeometry(path, n, 1, m), p = g.attributes.position; let i = 0;
    for (let a = 0; a <= n; a++) { const c = path.getPointAt(a / n), r = mix(r0, r1, (a / n) ** .8); for (let b = 0; b <= m; b++, i++) p.setXYZ(i, c.x + (p.getX(i) - c.x) * r, c.y + (p.getY(i) - c.y) * r, c.z + (p.getZ(i) - c.z) * r); }
    return add(g, mat, 0, 0, 0, o);
  }
  // A crown of leaf clusters, dark underneath and bright on top
  function crown(k, x, y, z, rx, ry, rz, n, size) { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, u = R(-1, 1), q = Math.sqrt(1 - u * u) * Math.cbrt(R(.35, 1)), py = u * ry, c = new T.Color().setScalar(mix(.42, 1.12, (u + 1) / 2) * R(.88, 1.1)); card(k, x + Math.cos(a) * q * rx, y + py, z + Math.sin(a) * q * rz, size * R(.75, 1.2), size * R(.7, 1.05), {rz: R(-.8, .8), ry: R(-.3, .3), c}); } }
  const scatter = (n, fn, o = {}) => { for (let i = 0, t = 0; i < n && t < n * 6; t++) { const z = R(o.z0 ?? -26, o.z1 ?? 5.2), x = R(-1, 1) * (13 + Math.max(0, -z) * .75); if (!o.anywhere && Math.abs(x) < 7.4 && z > -2.6 && z < 2.4) continue; if (o.edge && Math.abs(x) < o.edge && z > -5) continue; fn(x, S.h(x, z), z); i++; } };
  const tufts = (k, n, h0, h1, o) => scatter(n, (x, y, z) => { const s = R(h0, h1); card(k, x, y - .04, z, s * R(.9, 1.3), s, {ry: R(-.5, .5), c: new T.Color().setScalar(R(.75, 1.12))}); }, o);

  // ---------- Shaded surfaces ----------
  const NOISE = `float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){return vn(p)*.55+vn(p*2.1+3.)*.3+vn(p*4.3+7.)*.15;}`;
  const col = c => new T.Color(c);
  function shader(geo, frag, uniforms, o = {}) {
    const m = new T.Mesh(geo, new T.ShaderMaterial({uniforms: {uT: time, ...uniforms}, vertexShader: "varying vec2 vU; varying vec3 vW; void main(){vU=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;}", fragmentShader: `uniform float uT; varying vec2 vU; varying vec3 vW; ${NOISE} ${frag}`, side: T.DoubleSide, ...o})); S.scene.add(m); return m;
  }
  function sky(top, mid, low, sun, sunColor, sunSize, clouds = .5, cloudColor = "#fff") {
    const m = shader(new T.SphereGeometry(90, 24, 16), `uniform vec3 a,b,c,sc,cc,sd; uniform float ss,cl; void main(){ vec3 d=normalize(vW-vec3(0,2,0)); float y=d.y; vec3 k=mix(c,b,smoothstep(-.02,.13,y)); k=mix(k,a,smoothstep(.1,.42,y)); vec2 q=vec2(atan(d.x,-d.z)*3.2,y*11.); float n=fb(q+vec2(uT*.012,0.)); float e=smoothstep(1.-cl*.62,1.1-cl*.5,n+.12); k=mix(k,cc*(.82+.35*smoothstep(.4,.75,fb(q+vec2(.12,.3)))),e*.85*smoothstep(.0,.08,y)); float s=distance(d,normalize(sd)); k+=sc*(smoothstep(ss,ss*.86,s)*2.4+exp(-s*5.)*.55+exp(-s*16.)*.5); gl_FragColor=vec4(k,1.);} `, {a: {value: col(top)}, b: {value: col(mid)}, c: {value: col(low)}, sc: {value: col(sunColor)}, cc: {value: col(cloudColor)}, sd: {value: V(...sun)}, ss: {value: sunSize}, cl: {value: clouds}}, {depthWrite: false}); m.renderOrder = -2;
  }
  function light(skyC, groundC, amb, sunC, power, pos) {
    S.scene.add(new T.HemisphereLight(skyC, groundC, amb)); const l = new T.DirectionalLight(sunC, power); l.position.set(...pos); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, {left: -19, right: 19, top: 16, bottom: -12, near: 1, far: 60}); l.shadow.bias = -.0012; l.shadow.normalBias = .03; S.scene.add(l, l.target); l.target.position.set(0, 0, -4);
  }
  const fog = (c, near, far) => S.scene.fog = new T.Fog(c, near, far);
  function water(y, deep, shallow, glint, fogC, n0, n1, z = -24, h = 74, sunX = 0) { return shader(new T.PlaneGeometry(130, h).rotateX(-Math.PI / 2).translate(0, y, z), `uniform vec3 d,s,g,f; uniform float n0,n1,sx; void main(){ vec2 p=floor(vW.xz*vec2(9.,9.))/9.; float w=fb(p*vec2(.55,1.3)+vec2(uT*.16,uT*.1)); float r=abs(fb(p*vec2(.8,2.1)-vec2(uT*.12,0.))-.5); vec3 k=mix(d,s,smoothstep(.3,.72,w)); k+=g*smoothstep(.035,.0,r)*.55; float path=exp(-abs(vW.x-sx+vW.z*.02)*.32)*step(.63,vn(p*vec2(1.6,5.)+vec2(uT*.7,uT*1.3))); k+=g*path*1.5; float z=distance(vW,cameraPosition); k=mix(k,f,smoothstep(n0,n1,z)); gl_FragColor=vec4(k,1.);} `, {d: {value: col(deep)}, s: {value: col(shallow)}, g: {value: col(glint)}, f: {value: col(fogC)}, n0: {value: n0}, n1: {value: n1}, sx: {value: sunX}}); }
  function shafts(c, n, power, x0 = -11, x1 = 11) { for (let i = 0; i < n; i++) { const m = shader(new T.PlaneGeometry(R(1.1, 2.6), 19), `uniform vec3 c; uniform float p,o; void main(){ float e=smoothstep(0.,.35,vU.x)*smoothstep(1.,.65,vU.x); gl_FragColor=vec4(c*p*e*pow(vU.y,.8)*(.55+.45*sin(uT*.5+o)),1.);} `, {c: {value: col(c)}, p: {value: power * R(.6, 1.1)}, o: {value: rnd() * 6}}, {blending: T.AdditiveBlending, depthWrite: false, transparent: true}); m.position.set(mix(x0, x1, (i + R(.2, .8)) / n), 6.5, R(-9, -2.8)); m.rotation.z = -.42; } }
  function waterfall(x, z, w, h) { shader(new T.PlaneGeometry(w, h).translate(x, h / 2 - .3, z), `void main(){ vec2 p=vec2(floor(vU.x*26.)/26.,floor(vU.y*70.)/70.); float n=vn(vec2(p.x*15.,p.y*5.+uT*3.2)); vec3 k=mix(vec3(.24,.55,.62),vec3(1.15,1.25,1.25),smoothstep(.3,.8,n)); k+=smoothstep(.16,.0,vU.y)*.6; gl_FragColor=vec4(k,1.);} `, {}); }

  // ---------- The arenas ----------
  const spruce = (x, z, s) => { const y = S.h(x, z); limb([V(x, y - .1, z), V(x, y + s * 2.6, z)], .16 * s, .04, lam(SURF.bark())); for (let i = 0; i < 7; i++) { const t = i / 6, w = mix(2.5, .5, t) * s, yy = y + s * mix(1.15, 4.2, t); const c = add(new T.ConeGeometry(w * .42, s * 1.0, 9, 1, true), lam(SURF.needles(), 0xffffff, {side: T.DoubleSide}), x, yy, z); c.rotation.y = i; for (const r of [-.7, 0, .7]) card("pine", x + Math.sin(r) * w * .22, yy + s * .22, z + Math.cos(r) * w * .3, w, s * .82, {ry: r, rx: -.28, c: new T.Color().setScalar(R(.86, 1.08))}); } };
  const ARENA = {
    desert() {
      sky("#2c7fc4", "#79c1e4", "#ffdca4", [-.55, .3, -1], "#ffe9b8", .075, .42); fog("#f6cf9b", 24, 66); light("#bfe2ff", "#d98f4e", 1.5, "#ffe0a8", 3.1, [-9, 11, 7]); ground("sand", land(5.5, .02), ["#ffffff", "#ffd9b0"]);
      for (const [x, z, w, h] of [[-15, -19, 9, 6.5], [-22, -26, 12, 10], [13, -20, 8, 7.5], [21, -27, 13, 11], [2, -36, 9, 7], [-6, -33, 6, 5], [34, -34, 13, 9]]) { block(x, z, w, w * .8, h * .55, "sand", "strata", {bevel: .25}); block(x + R(-.5, .5), z - .4, w * .74, w * .56, h, "sand", "strata", {bevel: .2}); block(x + w * .55, z + 1.5, w * .4, w * .35, h * .28, "sand", "strata"); }
      block(-10.5, -6.5, 4.4, 2.8, 1.2, "sand", "strata"); block(-12, -8, 3.6, 2.6, 2.3, "sand", "strata"); block(11.5, -7.2, 4.8, 3, 1.5, "sand", "strata");
      const cm = lam(SURF.cactus()), cactus = (x, z, s) => { const y = S.h(x, z) - .1; limb([V(x, y, z), V(x, y + 3 * s, z)], .34 * s, .27 * s, cm, {m: 10}); add(new T.SphereGeometry(.27 * s, 10, 8), cm, x, y + 3 * s, z); for (const [d, a, b] of [[-1, 1, 2.3], [1, 1.45, 2.6]]) { limb([V(x, y + a * s, z), V(x + d * .72 * s, y + a * s, z + .05), V(x + d * .84 * s, y + (a + .3) * s, z + .05), V(x + d * .84 * s, y + b * s, z + .05)], .2 * s, .18 * s, cm, {m: 9}); add(new T.SphereGeometry(.18 * s, 9, 7), cm, x + d * .84 * s, y + b * s, z + .05); } };
      cactus(-8.6, -4.4, 1.05); cactus(8.9, -4.8, 1.25); cactus(-4.2, -10, .9); cactus(5, -13, 1.1); cactus(16, -9, 1.2); cactus(-17, -10, 1.3); scatter(22, (x, y, z) => rock(x, z, R(.2, .7), 0xd98a55, "strata")); tufts("bush", 46, .5, .95); tufts("dry", 110, .35, .7); tufts("orange", 9, .5, .7);
    },
    savanna() {
      sky("#c4572f", "#f59a4a", "#ffe09a", [.12, .12, -1], "#ffd27a", .13, .45, "#ffb46b"); fog("#f7b766", 20, 62); light("#ffd9a0", "#a8702c", 1.35, "#ffbd6b", 3.3, [-10, 8, 6]); ground("grass", land(3.4, .01), ["#fff2cf", "#e9b968"]);
      const tree = (x, z, s) => { const y = S.h(x, z) - .1, b = lam(SURF.bark(), 0xd0a078); limb([V(x, y, z), V(x + .12 * s, y + 1.2 * s, z), V(x - .1 * s, y + 2.1 * s, z)], .3 * s, .19 * s, b); for (const [dx, dy, dz] of [[-1.9, 1.7, 0], [-.8, 1.9, .5], [.5, 2, -.4], [1.8, 1.6, .2]]) limb([V(x - .08 * s, y + 1.9 * s, z), V(x + dx * .5 * s, y + (2 + dy * .45) * s, z + dz * .5 * s), V(x + dx * s, y + (2 + dy) * s, z + dz * s)], .14 * s, .05 * s, b); crown("acacia", x, y + 3.9 * s, z, 3 * s, .42 * s, 1.7 * s, 95, 1.35 * s); crown("acacia", x + .5 * s, y + 4.5 * s, z, 1.7 * s, .3 * s, 1 * s, 40, 1.15 * s); };
      tree(-9.6, -6.5, 1.15); tree(10.8, -8.5, 1.35); tree(-3.4, -18, 1); tree(19, -19, 1.4); tree(-20, -18, 1.4); tree(6, -27, 1.1);
      for (const [x, z, s] of [[15.5, -14, 2.6], [17.6, -15, 1.8], [-15, -13, 1.6], [7.8, -4.4, .7], [-7.7, -3.6, .5]]) rock(x, z, s, 0xe0a070); const mound = (x, z, s) => limb([V(x, S.h(x, z) - .1, z), V(x + .1, S.h(x, z) + s, z), V(x - .05, S.h(x, z) + s * 1.9, z)], s * .5, .08, lam(SURF.strata(), 0xe8b890)); mound(5.4, -8, .9); mound(-13.5, -4.5, 1);
      tufts("dry", 1500, .55, 1.35); tufts("dry", 150, .3, .55, {z0: -3, z1: 2.6, anywhere: true}); tufts("bush", 40, .7, 1.2);
    },
    rainforest() {
      sky("#5fae8a", "#b9e6a4", "#e9ffd0", [-.5, .55, -1], "#fbffd0", .09, .3); fog("#9fd39a", 13, 44); light("#d9ffd0", "#2f5a34", 1.35, "#fff3b8", 3, [-7, 13, 6]); ground("moss", land(3.4, .05), ["#ffffff", "#c7e29a"]);
      const bark = lam(SURF.bark(), 0xc7b090); const giant = (x, z, r) => { const y = S.h(x, z); limb([V(x, y - .3, z), V(x + R(-.3, .3), y + 5, z), V(x + R(-.6, .6), y + 15, z)], r, r * .62, bark, {m: 11}); for (let i = 0; i < 6; i++) { const a = i * 1.05 + rnd(), q = r * R(2, 2.9); limb([V(x + Math.cos(a) * r * .45, y + r * 2.1, z + Math.sin(a) * r * .45), V(x + Math.cos(a) * r * 1.15, y + r * .7, z + Math.sin(a) * r * 1.15), V(x + Math.cos(a) * q, y - .15, z + Math.sin(a) * q)], r * .32, r * .1, bark); } card("fern", x + r * .6, y + 2.4, z + r * .8, 1.5, 1, {rz: -.4}); crown("leaves", x, y + 10.5, z, 4.5, 2.6, 2.4, 46, 2.6); };
      giant(-9.8, -5, .95); giant(10.4, -5.6, 1.1); giant(-6.2, -11.5, .65); giant(7.4, -13, .7); giant(-16, -11, 1.1); giant(16.5, -12, 1.1); giant(-11, -18, .8); giant(12, -20, .9);
      block(0, -19, 12, 6, 7.4, "moss", "rock", {bevel: .3, sc: 0x8fa58a, y: -.4}); block(-6.5, -18, 7, 6, 5, "moss", "rock", {sc: 0x8fa58a, y: -.3}); block(6.6, -18.4, 7, 6, 5.8, "moss", "rock", {sc: 0x8fa58a, y: -.3}); waterfall(.2, -15.7, 2.5, 7.6); water(.12, "#1f7f86", "#5cc5b4", "#e8fff4", "#9fd39a", 16, 44, -12.2, 6); for (let i = 0; i < 14; i++) rock(R(-5, 5), pick([-9.2, -9, -14.8]), R(.3, .7), 0x86a07c);
      for (let i = 0; i < 9; i++) { const x = R(-13, 13), z = R(-9, -4.5); if (Math.abs(x) < 4) continue; limb([V(x, 11, z), V(x + R(-.8, .8), 6, z), V(x + R(-.4, .4), R(2.6, 4), z)], .06, .04, lam(SURF.moss()), {m: 5}); }
      crown("leaves", -8, 8.6, -5, 7, 1, 1.6, 60, 2.2); crown("leaves", 8, 8.6, -5, 7, 1, 1.6, 60, 2.2); tufts("palm", 60, 1.5, 2.9, {edge: 6.5}); tufts("fern", 230, .8, 1.5); tufts("green", 700, .4, .9); tufts("green", 90, .2, .36, {z0: -3, z1: 2.6, anywhere: true}); tufts("pink", 46, .6, 1); tufts("orange", 36, .6, 1); shafts("#f4ffb8", 6, .34);
    },
    mangrove() {
      sky("#3f8fa6", "#f2b56b", "#ffe7ac", [.35, .13, -1], "#ffd58a", .085, .55, "#ffcf9a"); fog("#f0cd92", 18, 58); light("#ffe3b4", "#4a6a58", 1.4, "#ffcf85", 2.9, [-9, 9, 6]);
      const isle = (x, z) => { const d = Math.hypot(x * .4, (z - .4) * 1.35) + (fbm(x * .4, z * .4) - .5) * 2.2; return d < 5.2 ? 0 : -smooth(Math.min(1, (d - 5.2) / 1.6)) * 1.3; }; ground("mud", (x, z) => isle(x, z) + (z > 3 ? .0 : 0), ["#ffffff", "#cbb890"]); water(-.34, "#1f6f73", "#4fae9c", "#ffe9b0", "#f0cd92", 20, 56, -24, 74, 7);
      const bark = lam(SURF.bark(), 0xd8b48c); const tree = (x, z, s) => { const y = -.7; limb([V(x, y + 2 * s, z), V(x + .15 * s, y + 3.1 * s, z), V(x - .1 * s, y + 4.6 * s, z)], .26 * s, .14 * s, bark); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283 + R(-.2, .2), q = R(1.1, 1.9) * s; limb([V(x, y + R(1.9, 2.7) * s, z), V(x + Math.cos(a) * q * .62, y + 1.75 * s, z + Math.sin(a) * q * .62), V(x + Math.cos(a) * q, y - .2, z + Math.sin(a) * q)], .09 * s, .06 * s, bark, {m: 6}); } for (const [dx, dy] of [[-1.3, 4.9], [1.4, 4.7], [.1, 5.6]]) { limb([V(x, y + 3.6 * s, z), V(x + dx * .5 * s, y + (dy - .5) * s, z), V(x + dx * s, y + dy * s, z)], .12 * s, .05 * s, bark, {m: 6}); crown("mangle", x + dx * s, y + dy * s, z, 1.6 * s, .85 * s, 1.1 * s, 40, 1.25 * s); } };
      tree(-9.4, -5.2, 1.15); tree(10, -6, 1.3); tree(-4.6, -12, .95); tree(4.9, -14, 1); tree(-16, -13, 1.4); tree(16.5, -15, 1.4); tree(-9, -22, 1.2); tree(9.5, -25, 1.2); tree(0, -31, 1.1); tree(23, -26, 1.5); tree(-24, -25, 1.5);
      for (let i = 0; i < 80; i++) { const x = R(-15, 15), z = R(-14, 4); if (isle(x, z) < -.9) card("pads", x, -.3, z, 1.1, .8, {rx: -1.45}); } for (let i = 0; i < 260; i++) { const x = R(-13, 13), z = R(-9, 4.6), k = isle(x, z); if (k < -.12 && k > -.9 || Math.abs(x) > 7.6 && k > -.5) card("reed", x, k - .1, z, R(.8, 1.2), R(.9, 1.7)); } tufts("reed", 60, .2, .4, {z0: -3, z1: 2.4, anywhere: true}); for (const [x, z, s] of [[-7, -3.4, .5], [7.4, -3.2, .6], [6.6, 3, .35], [-12, -7, .9]]) rock(x, z, s, 0x9c9a78);
    },
    boreal() {
      sky("#5b93bd", "#b7d8e6", "#f3f6ee", [-.6, .35, -1], "#fff6dc", .07, .6); fog("#d5e4e8", 17, 60); light("#dff0ff", "#8fa7b8", 1.65, "#fff0cf", 2.5, [-9, 11, 6]); ground("snow", land(3.6, .05), ["#ffffff", "#d8e6f5"]);
      for (const [x, z, h, w] of [[-20, -42, 19, 15], [-4, -46, 23, 17], [14, -43, 20, 16], [31, -40, 18, 15], [-36, -40, 17, 14]]) peak(x, z, w, h, 0x8fa3b8);
      for (const [x, z, s] of [[-9.4, -4.6, 1.4], [-12.5, -6.5, 1.7], [10.2, -5, 1.5], [13.5, -7.5, 1.8], [-6.6, -9.5, 1.3], [7.2, -10.5, 1.4], [-3, -14, 1.3], [3.4, -16, 1.4], [-15.5, -11, 1.8], [17.5, -12, 1.9], [-10.5, -15, 1.6], [11.5, -17, 1.6], [0, -21, 1.5], [-6, -20, 1.5], [7, -23, 1.6], [-18, -19, 1.8], [19, -21, 1.8], [-13, -25, 1.7], [14, -27, 1.7]]) spruce(x, z, s);
      const log = lam(SURF.bark(), 0xc8a486); limb([V(6.4, .28, -3.3), V(8, .32, -3.7), V(9.6, .36, -3.9)], .34, .3, log, {m: 10}); limb([V(6.4, .54, -3.3), V(8, .58, -3.7), V(9.6, .6, -3.9)], .2, .18, lam(SURF.snow()), {m: 8}); scatter(16, (x, y, z) => { const r = R(.3, .9); rock(x, z, r, 0xc4d0dc); add(new T.SphereGeometry(r * .72, 10, 6), lam(SURF.snow()), x, y + r * .38, z).scale.y = .5; }); tufts("frosty", 190, .4, .85); scatter(34, (x, y, z) => add(new T.SphereGeometry(R(.5, 1.3), 12, 7), lam(SURF.snow()), x, y - .1, z).scale.y = .4);
    },
    tundra() {
      sky("#4b5aa6", "#d98fa6", "#ffd8a6", [.55, .1, -1], "#ffcf96", .08, .6, "#ffb9a6"); fog("#dba7a8", 20, 64); light("#d6d0ff", "#8a6a62", 1.35, "#ffc78f", 3, [-9, 8, 6]); ground("tundra", land(4.2, .06), ["#ffffff", "#f0c4a4"]);
      for (const [x, z, h, w] of [[-24, -40, 20, 16], [-9, -44, 16, 14], [7, -42, 22, 17], [23, -39, 18, 15], [38, -40, 19, 16]]) peak(x, z, w, h, 0x8a86ae);
      const stone = (x, z, h, ry) => { const m = block(x, z, h * .55, h * .36, h, "rock", "rock", {n: 7, bevel: .1, ry}); m.rotation.z = R(-.1, .1); }; stone(-9.5, -5.4, 3.4, .3); stone(-11.8, -6.6, 2.5, .8); stone(9.8, -6, 3, -.4); stone(12.2, -7.2, 4, .2); stone(3, -12, 2.4, .1); stone(-4, -13.5, 2.8, .5);
      block(-15, -13, 9, 6, 2, "tundra", "rock"); block(-17, -15, 7, 5, 3.6, "tundra", "rock"); block(16, -14, 10, 6, 2.6, "tundra", "rock"); scatter(34, (x, y, z) => rock(x, z, R(.2, .95), 0xb8b2c4)); scatter(26, (x, y, z) => { const m = add(new T.SphereGeometry(R(.7, 1.8), 12, 6), lam(SURF.snow()), x, y - .06, z, {cast: false}); m.scale.y = .14; });
      tufts("shrub", 120, .5, 1.15); tufts("red", 620, .35, .8); tufts("red", 80, .18, .34, {z0: -3, z1: 2.6, anywhere: true});
    },
    arctic() {
      sky("#070d33", "#173a7a", "#5fb0d8", [.4, .5, -1], "#cfe6ff", .05, .2, "#4a78b0"); fog("#4f95c4", 22, 70); light("#9fc6ff", "#4d8fc0", 1.5, "#cfe2ff", 2.3, [-8, 11, 6]);
      const shelf = (x, z) => z < -8 + (fbm(x * .3, 2) - .5) * 4 ? -1.6 : (Math.abs(x) > 13 ? (fbm(x * .3, z * .3) - .4) * 1.1 : 0); ground("snow", shelf, ["#e8f4ff", "#bfdcf2"]); water(-.55, "#0c3f78", "#2b82b8", "#bff0ff", "#4f95c4", 26, 68, -34, 56, 6);
      const ice = (x, z, w, h, y = -.8) => { const m = block(x, z, w, w * .7, h, "snow", "ice", {n: 7, bevel: .18, y}); m.rotation.y = rnd() * 3; m.rotation.z = R(-.07, .07); return m; }; for (const [x, z, w, h] of [[-15, -17, 7, 6], [-18, -19, 6, 9], [14, -19, 7, 7.5], [18, -22, 8, 11], [-5, -28, 8, 6], [5, -34, 10, 9], [-26, -30, 11, 12], [28, -33, 12, 12]]) { ice(x, z, w, h); ice(x + w * .5, z + 1.5, w * .5, h * .45); } for (let i = 0; i < 26; i++) ice(R(-22, 22), R(-24, -10), R(1, 2.8), .55, -.8);
      for (const [x, z, w, h] of [[-9.6, -4.8, 2.4, 2.6], [-11.6, -5.6, 2.6, 4], [10, -5, 2.6, 3], [12.2, -5.8, 2.8, 4.6], [8.4, -3.8, 1.3, 1.2], [-8, -3.7, 1.2, 1]]) ice(x, z, w, h, -.1); const cry = new T.MeshLambertMaterial({color: 0x9fe4ff, emissive: 0x2f9fe0, emissiveIntensity: .9, flatShading: true}); for (let i = 0; i < 26; i++) { const g = i % 2 ? 1 : -1, x = g * R(7, 12.5), z = R(-5, 3.5), m = add(new T.OctahedronGeometry(R(.16, .5)), cry, x, .15, z); m.scale.y = 2.4; m.rotation.z = R(-.4, .4); } scatter(24, (x, y, z) => z > -6 && (add(new T.SphereGeometry(R(.5, 1.2), 12, 7), lam(SURF.snow()), x, y - .1, z).scale.y = .4));
      for (const [y, z, c1, c2, o] of [[17, -62, "#2cffb0", "#3aa0ff", 0], [21, -68, "#a06bff", "#2cffd0", 4]]) { const g = new T.PlaneGeometry(130, 17, 60, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * .11 + o) * 6); shader(g.translate(0, y, z), `uniform vec3 a,b; uniform float o; void main(){ float x=vU.x*26.+o; float w=fb(vec2(x*.35+uT*.05,uT*.06)); float s=.45+.55*vn(vec2(x*5.+w*4.,uT*.35)); float e=smoothstep(0.,.12,vU.y)*pow(1.-vU.y,1.5)*smoothstep(.25,.62,w); gl_FragColor=vec4(mix(a,b,vU.y)*e*s*1.5,1.);} `, {a: {value: col(c1)}, b: {value: col(c2)}, o: {value: o}}, {blending: T.AdditiveBlending, depthWrite: false, transparent: true}); }
      const st = new Float32Array(360 * 3); for (let i = 0; i < 360; i++) { const a = R(-1.3, 1.3), y = R(.1, .7); st.set([Math.sin(a) * 84, y * 74, -Math.cos(a) * 84], i * 3); } const sg = new T.BufferGeometry(); sg.setAttribute("position", new T.BufferAttribute(st, 3)); S.scene.add(new T.Points(sg, new T.PointsMaterial({color: 0xffffff, size: 2, sizeAttenuation: false, fog: false})));
    },
    marine() {
      sky("#7fe6f2", "#1c8fc0", "#0b4f8c", [0, 1, -.6], "#c8fbff", .1, 0); fog("#0f639c", 9, 40); light("#a8f0ff", "#1c5a80", 1.7, "#d6fbff", 2.3, [-5, 14, 5]); ground("bed", land(3.4, .03), ["#e8f4e0", "#b8d4c8"]);
      shader(new T.PlaneGeometry(60, 34).rotateX(-Math.PI / 2).translate(0, .05, -9), `void main(){ vec2 p=floor(vW.xz*12.)/12.; float a=abs(fb(p*.75+vec2(uT*.09,uT*.05))-.5),b=abs(fb(p*.75-vec2(uT*.07,uT*.08)+9.)-.5); float k=smoothstep(.05,.0,a)+smoothstep(.05,.0,b); float d=smoothstep(26.,8.,distance(vW,cameraPosition)); gl_FragColor=vec4(vec3(.4,.8,.8)*k*.5*d,1.);} `, {}, {blending: T.AdditiveBlending, depthWrite: false, transparent: true}).renderOrder = 2;
      const coral = (x, z, s, c) => { const m = lam(SURF.coral(), c), y = S.h(x, z) - .1; const go = (p, dir, L, r, n) => { const e = p.clone().addScaledVector(dir, L); limb([p, p.clone().lerp(e, .5).add(V(R(-.08, .08) * L, 0, 0)), e], r, r * .72, m, {n: 5, m: 7}); add(new T.SphereGeometry(r * .8, 8, 6), m, e.x, e.y, e.z); if (n) for (const a of [-1, 1]) go(e, V(dir.x + a * R(.4, .8), dir.y * .9 + .25, dir.z + R(-.4, .4)).normalize(), L * .74, r * .74, n - 1); }; for (let i = 0; i < 3; i++) go(V(x + R(-.3, .3) * s, y, z + R(-.2, .2)), V(R(-.5, .5), 1, R(-.1, .2)).normalize(), s * .8, s * .13, 2); };
      for (const a of [[-8.6, -3.8, 1.25, 0xff6f61], [-11, -5.4, 1.6, 0xffb648], [8.8, -4.2, 1.35, 0xff8fbf], [11.4, -5.6, 1.7, 0xb07bff], [-5.4, -8.5, 1.2, 0xff9a5a], [6, -9.5, 1.3, 0xff6f8f], [0, -13, 1.4, 0xffc65a], [9.6, 2.6, .8, 0xffb648], [-9.8, 2.8, .8, 0xff8fbf]]) coral(...a);
      const brain = (x, z, r, c) => add(new T.SphereGeometry(r, 16, 10), lam(SURF.coral(), c), x, S.h(x, z), z).scale.y = .7; brain(-7, -3, .55, 0x7fe0b0); brain(12.8, -3.2, 1, 0xffa0a0); brain(-13.4, -3.6, 1.1, 0x9fb8ff); brain(3.6, -7, .6, 0xffd27a);
      const cl = {tc: 0x9fc4b4, sc: 0x7fa6b8}; block(-15, -10, 7, 5, 5.5, "rock", "rock", cl); block(-13, -8.6, 4, 3, 2.4, "rock", "rock", cl); block(15.5, -10.5, 7, 5, 6.5, "rock", "rock", cl); const arch = lam(SURF.rock(), 0x86aebc); limb([V(-6, -.4, -17), V(-5.4, 4.4, -17), V(0, 6.4, -17.4), V(5, 4.6, -17), V(6.2, -.4, -17)], 1.5, 1.3, arch, {n: 26, m: 9}); scatter(20, (x, y, z) => rock(x, z, R(.25, .8), 0x86aebc));
      for (let i = 0; i < 74; i++) { const x = (i % 2 ? 1 : -1) * R(7.4, 17), z = R(-15, -1.5), h = R(3, 8); card("kelp", x, S.h(x, z) - .1, z, h * .2, h, {ry: R(-.5, .5)}); } tufts("green", 240, .4, .9, {edge: 5}); shafts("#a8f4ff", 8, .32, -13, 13); for (let i = 0; i < 30; i++) card("fish", R(-3, 3), R(3, 5.4), R(-13, -9), .5, .3);
      S.tick = t => { const m = S.mesh_fish, o = new T.Object3D(); for (let i = 0; i < 30; i++) { const a = t * .3 + i * .16 + hash(i, 1); o.position.set(Math.cos(a) * (8 + hash(i, 2) * 2), 4.2 + hash(i, 3) * 1.8 + Math.sin(t + i) * .15, -11 + Math.sin(a) * 3); o.scale.set(Math.sin(a) > 0 ? .55 : -.55, .32, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; };
    }
  };
  function peak(x, z, w, h, c) { // jagged mountain with a snow cap
    const g = new T.ConeGeometry(w, h, 26, 12, true), p = g.attributes.position, cols = [], rk = new T.Color(c), sn = new T.Color(0xf6fbff), k = rnd() * 40;
    for (let i = 0; i < p.count; i++) { const a = p.getX(i), y = p.getY(i), b = p.getZ(i), t = y / h + .5, an = Math.atan2(b, a), f = 1 + (fbm(Math.cos(an) * 2.2 + k, Math.sin(an) * 2.2 + t * 3) - .5) * 1.1 * (1 - t * .5); p.setXYZ(i, a * f, y + (fbm(a * .5 + k, b * .5) - .5) * h * .16, b * f); const q = t + (fbm(a * .6, b * .6 + k) - .5) * .5 > .56 ? sn : rk; cols.push(q.r, q.g, q.b); }
    g.setAttribute("color", new T.Float32BufferAttribute(cols, 3)); const flat = g.toNonIndexed(); flat.computeVertexNormals(); add(flat, new T.MeshLambertMaterial({vertexColors: true, flatShading: true}), x, h / 2 - 1.5, z, {cast: false});
  }

  // ---------- Shadows cast by the 2D creatures ----------
  const loader = new T.TextureLoader(), shadowTex = {};
  const casters = ["L", "R"].map(s => { const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({colorWrite: false, depthWrite: false, alphaTest: .4, side: T.DoubleSide})); m.castShadow = true; m.matrixAutoUpdate = false; m.frustumCulled = false; return {m, box: document.getElementById("f" + s), src: ""}; });
  function updateCasters() {
    for (const c of casters) {
      const img = c.box.querySelector("img"), mv = c.box.firstElementChild, src = img.getAttribute("src"); if (!src || !img.naturalWidth) { c.m.visible = false; continue; }
      if (src !== c.src) { c.src = src; const t = shadowTex[src] ||= loader.load(src); c.m.material.map = t; c.m.material.needsUpdate = true; }
      const st = getComputedStyle(mv), M = new DOMMatrixReadOnly(st.transform === "none" ? "" : st.transform); c.m.visible = +st.opacity > .35;
      const s = c.box.offsetWidth, k = Math.min(s / img.naturalWidth, s / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k, u = 4 / s, flip = c.box.classList.contains("flip") ? -1 : 1;
      const x0 = window.Rig.at(c.box.id[1]), oy = s * .38, cy = oy - h / 2; // plane center relative to the turning point, screen pixels, y down
      c.m.matrix.set(M.a * w * flip * u, -M.c * h * u, 0, x0 + (M.c * cy + M.e) * u, -M.b * w * flip * u, M.d * h * u, 0, (oy - M.d * cy - M.f) * u, 0, 0, 1, 0, 0, 0, 0, 1); c.m.matrixWorldNeedsUpdate = true;
    }
  }

  // ---------- Camera: matched to where the page puts the creatures ----------
  const cam = new T.PerspectiveCamera(32, 2, .5, 200), view = {W: 0, H: 0, ppu: 1, d: 12, pitch: 0, e: .3}; let orbit = 0, shake = 0, px = 0;
  function measure() {
    const f = casters[0].box, W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return; const s = f.offsetWidth, foot = Math.min(.95, (f.offsetTop + s) / H), tan = Math.tan(cam.fov * Math.PI / 360);
    view.ppu = s / 4 * window.Rig.zoom; view.d = H / view.ppu / 2 / tan; view.e = .29; view.pitch = view.e - Math.atan((2 * foot - 1) * tan); view.d *= Math.cos(view.e - view.pitch);
    if (W !== view.W || H !== view.H) { view.W = W; view.H = H; resize(); } cam.aspect = W / H; cam.far = 200; cam.updateProjectionMatrix();
  }
  function aim(t) { const a = orbit + (calm.matches ? 0 : Math.sin(t * .21) * ("intro" in document.body.dataset ? .06 : .022) + px * .03), j = shake * .16; cam.position.set(window.Rig.pan + Math.sin(a) * view.d * Math.cos(view.e) + (Math.random() - .5) * j, Math.sin(view.e) * view.d + (Math.random() - .5) * j, Math.cos(a) * view.d * Math.cos(view.e)); cam.rotation.set(-view.pitch, a, 0, "YXZ"); }

  // ---------- Final picture: depth blur, glow, color ----------
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.toneMapping = T.NoToneMapping;
  let ratio = Math.min(devicePixelRatio || 1, 1.5);
  const target = new T.WebGLRenderTarget(2, 2, {type: T.HalfFloatType, samples: 4}); target.depthTexture = new T.DepthTexture(2, 2);
  const post = new T.ShaderMaterial({depthTest: false, depthWrite: false, uniforms: {tC: {value: target.texture}, tD: {value: target.depthTexture}, px: {value: new T.Vector2()}, nf: {value: new T.Vector2()}, focus: {value: 12}, amount: {value: 1}, heat: {value: 0}, uT: time}, vertexShader: "varying vec2 v0; void main(){v0=uv; gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: `
    varying vec2 v0; uniform sampler2D tC,tD; uniform vec2 px,nf; uniform float focus,amount,heat,uT;
    float z(vec2 p){ float d=texture2D(tD,p).x; return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); }
    float coc(float d){ float k=d>focus?smoothstep(focus+3.,focus+26.,d):smoothstep(focus-1.8,focus-6.,d)*1.2; return k*amount; }
    void main(){ vec2 v=v0+heat*vec2(sin(v0.y*70.+uT*5.),cos(v0.x*40.+uT*4.)*.5)*.0035; float c0=coc(z(v)); vec3 base=texture2D(tC,v).rgb, sum=base; float wt=1.; vec3 glow=vec3(0.);
      for(int i=1;i<=22;i++){ float f=float(i), a=f*2.39996, r=sqrt(f/22.); vec2 o=vec2(cos(a),sin(a))*r; vec2 p=v+o*px*9.*max(c0,.02); vec3 s=min(texture2D(tC,p).rgb,vec3(6.)); float w=smoothstep(-.02,.12,coc(z(p))-c0*r*.55)*step(.02,c0); sum+=s*w; wt+=w; vec3 g=min(texture2D(tC,v+o*px*34.).rgb,vec3(5.)); glow+=max(g-.86,0.)*(1.15-r); }
      vec3 k=sum/wt+glow/22.*.95; k*=1.02; k=(k*(2.51*k*.62+.03))/(k*(2.43*k*.62+.59)+.14)*1.08; k=mix(vec3(dot(k,vec3(.3,.59,.11))),k,1.12); vec2 q=v-.5; k*=1.-dot(q,q)*.5; k=clamp(k,0.,1.); gl_FragColor=vec4(mix(k*12.92,1.055*pow(k,vec3(1./2.4))-.055,step(.0031308,k)),1.); }`});
  const quad = new T.Scene(); quad.add(Object.assign(new T.Mesh(new T.PlaneGeometry(2, 2), post), {frustumCulled: false})); const flatCam = new T.Camera();
  const sharp = () => Math.min(ratio, Math.sqrt(2.4e6 / (view.W * view.H || 1))); // caps the pixels drawn on the full-screen title
  function resize() { const r = sharp(); gl.setPixelRatio(r); gl.setSize(view.W, view.H, false); target.setSize(view.W * r | 0, view.H * r | 0); const s = view.H / 560; post.uniforms.px.value.set(s / view.W, s / view.H); }

  let sky3 = null, wet = 0, sea = null; // current challenge, and how high its water has risen
  let shown = "", visible = true, last = 0, slow = 0, frames = 0, dirty = true;
  // Crossfade: the old arena keeps moving on a second canvas while it fades out over the new one
  const veil = document.createElement("canvas"), veilCtx = veil.getContext("2d"); veil.id = "veil"; veil.hidden = true; canvas.after(veil); let fading = null;
  const dispose = old => old.scene.traverse(o => { if (casters.some(c => c.m === o)) return; if (o.isLight) o.dispose?.(); o.geometry?.dispose(); for (const m of [].concat(o.material || [])) m.dispose(); });
  const render = s => { gl.setRenderTarget(target); gl.render(s.scene, cam); gl.setRenderTarget(null); gl.render(quad, flatCam); };
  function endFade() { if (!fading) return; dispose(fading.old); fading = null; veil.hidden = true; }
  function veilFrame(now) {
    if (fading.n++ < 3) fading.t0 = now; const k = (now - fading.t0) / fading.ms; if (k >= 1) return endFade(); // the first frames load the new arena, so the fade waits for them
    if (veil.width !== canvas.width || veil.height !== canvas.height) { veil.width = canvas.width; veil.height = canvas.height; }
    const next = S; S = fading.old; S.tick?.(time.value); render(S); S = next; veilCtx.drawImage(canvas, 0, 0); veil.style.opacity = 1 - k * k * (3 - 2 * k); veil.hidden = false;
  }
  function set(id, fade = 0) {
    if (!ARENA[id] || id === shown) return; shown = id; endFade(); const old = S; fade = old && !calm.matches ? fade : 0;
    S = {scene: new T.Scene(), cards: {}}; seed = 1234 + id.length * 77; ARENA[id](); flushCards(); S.scene.add(...casters.map(c => c.m)); if (!fade) orbit = calm.matches ? 0 : .2; dirty = true;
    if (fade) { fading = {old, ms: fade, t0: 0, n: 0}; return; }
    if (old) dispose(old);
    canvas.classList.remove("in"); void canvas.offsetWidth; canvas.classList.add("in");
  }
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000); last = now; if (!visible || document.hidden || !S) return; if (calm.matches && !dirty && now % 500 > 20 && !("vs" in document.body.dataset)) return; dirty = false;
    time.value += calm.matches ? 0 : dt; orbit *= Math.exp(-dt * 1.9); shake *= Math.exp(-dt * 7); measure(); if (!view.W) return; aim(time.value); updateCasters(); S.tick?.(time.value);
    const k = 1 - Math.exp(-dt * 1.6); post.uniforms.heat.value += ((sky3 === "heat" || sky3 === "drought" ? 1 : 0) - post.uniforms.heat.value) * k; if (sky3 === "quake") shake = Math.max(shake, .7);
    wet += ((sky3 === "flood" ? 1 : 0) - wet) * k; if (wet > .01) { if (!sea || sea.parent !== S.scene) sea = water(0, "#1a6288", "#4fb0cc", "#dff6ff", "#6fa9b8", 18, 60); sea.visible = true; sea.position.y = -1.3 + wet * 2; } else if (sea) sea.visible = false;
    post.uniforms.nf.value.set(cam.near, cam.far); post.uniforms.focus.value = view.d; if (fading) veilFrame(now); render(S);
    // Slow device: draw fewer pixels
    if (!fading && ++frames > 20) { slow = slow * .95 + dt * .05; if (slow > .034 && ratio > .65 && frames > 80) { ratio = sharp() * .8; frames = 21; slow = .02; resize(); } }
  }
  new IntersectionObserver(e => visible = e[0].isIntersecting).observe(stage); new ResizeObserver(() => dirty = true).observe(stage);
  stage.addEventListener("pointermove", e => px = e.clientX / innerWidth - .5);
  canvas.addEventListener("webglcontextlost", () => canvas.remove());
  window.World = {set, shake: v => shake = v, weather: v => sky3 = v, info: () => ({shown, fading: !!fading, memory: {...gl.info.memory}, ratio, calls: gl.info.render.calls, tris: gl.info.render.triangles, slow})};
  set(stage.dataset.arena || "savanna"); requestAnimationFrame(frame);
}
