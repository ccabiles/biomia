// Draws the eight arena backdrops as SVG. The view is 1600 x 800; creatures stand at y = 690.
const SCENES = (() => {
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const p = (d, f, x = "") => `<path d="${d}" fill="${f}" ${x}/>`;
  const at = (x, y, s, g) => `<g transform="translate(${x} ${y}) scale(${s})">${g}</g>`;
  const sky = (id, a, b) => `<defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset=".8" stop-color="${b}"/></linearGradient></defs><rect width="1600" height="800" fill="url(#${id})"/>`;
  const hills = (y, amp, f, seed, n = 7) => {
    const r = rng(seed); let d = `M0 800V${y}`, w = 1600 / n;
    for (let i = 0; i < n; i++) d += `q${w / 2} ${-amp * (.5 + r())} ${w} 0`;
    return p(d + "V800Z", f);
  };
  const peaks = (y, h, f, snow, seed, n = 6) => {
    const r = rng(seed); let s = "";
    for (let i = 0; i < n; i++) {
      const x = (i + .5) * 1600 / n + (r() - .5) * 90, k = h * (.65 + r() * .5), w = k * .95;
      s += p(`M${x - w} ${y}L${x} ${y - k}L${x + w} ${y}Z`, f) + p(`M${x} ${y - k}L${x + w} ${y}H${x + w * .2}L${x - w * .06} ${y - k * .5}Z`, "#0b2a4a", 'opacity=".14"');
      if (snow) s += p(`M${x} ${y - k}l${-w * .3} ${k * .3}l${w * .13} ${-k * .05}l${w * .11} ${k * .1}l${w * .13} ${-k * .1}l${w * .23} ${k * .05}Z`, snow);
    }
    return s;
  };
  const mesa = (f, sh) => p("M0 0L18 -150L40 -160L48 -210H190L200 -150L236 -140L260 0Z", f) + p("M130 -210H190L200 -150L236 -140L260 0H150Z", sh);
  const cactus = f => p("M-14 0V-150a14 14 0 0 1 28 0V0Z", f) + p("M-10 -50H-46a14 14 0 0 1-14-14V-104a10 10 0 0 1 20 0V-72H-10Z", f) + p("M10 -70H44V-112a10 10 0 0 1 20 0V-64a14 14 0 0 1-14 14H10Z", f) + p("M3 0V-162a14 14 0 0 1 11 12V0Z", "#06281f", 'opacity=".25"');
  const acacia = (t, l, l2) => p("M-9 0Q0 -90 -50 -170L-40 -174Q-6 -120 0 -110Q14 -130 60 -176L68 -170Q12 -90 12 0Z", t) + p("M-150 -168Q-120 -230 -20 -226Q100 -240 160 -172Q60 -156 -150 -168Z", l) + p("M-20 -226Q100 -240 160 -172Q90 -164 30 -164Q70 -196 -20 -226Z", l2);
  const spruce = (f, sh, snow) => [0, 1, 2, 3].map(i => { const y = -30 - i * 62, w = 82 - i * 17; return p(`M${-w} ${y}L0 ${y - 110}L${w} ${y}Q0 ${y + 18} ${-w} ${y}Z`, f) + p(`M0 ${y - 110}L${w} ${y}Q${w * .5} ${y + 9} 0 ${y + 9}Z`, sh) + (snow ? p(`M0 ${y - 110}L${-w * .5} ${y - 50}Q${-w * .2} ${y - 60} 0 ${y - 48}Q${w * .2} ${y - 60} ${w * .5} ${y - 50}Z`, snow) : ""); }).join("") + p("M-9 0V-32H9V0Z", "#4a3327");
  const frond = f => [-70, -35, 0, 35, 70].map(a => p("M0 0Q-26 -70 0 -150Q26 -70 0 0Z", f, `transform="rotate(${a})"`)).join("");
  const grass = (y, f, seed, n, h) => { const r = rng(seed); let d = ""; for (let i = 0; i < n; i++) { const x = r() * 1600, k = h * (.5 + r()); d += `M${x} ${y}q${-3 + r() * 14} ${-k * .6} ${-10 + r() * 24} ${-k}q${-2} ${k * .5} ${-4} ${k}Z`; } return p(d, f); };
  const spots = (seed, n, y0, y1, f) => { const r = rng(seed); let s = ""; for (let i = 0; i < n; i++) { const y = y0 + r() * (y1 - y0); s += `<ellipse cx="${r() * 1600}" cy="${y}" rx="${10 + r() * 44}" ry="${3 + r() * 6}" fill="${f}"/>`; } return s; };
  const aurora = (c, y, o) => p(`M0 ${y}Q300 ${y - 150} 620 ${y - 20}T1180 ${y - 50}T1600 ${y - 110}V${y + 60}Q1300 ${y + 40} 1100 ${y + 110}T560 ${y + 90}T0 ${y + 130}Z`, c, `opacity="${o}"`);
  const stars = seed => { const r = rng(seed); let s = ""; for (let i = 0; i < 70; i++) s += `<circle cx="${r() * 1600}" cy="${r() * 330}" r="${.8 + r() * 1.8}" fill="#fff" opacity="${.3 + r() * .6}"/>`; return s; };
  const rock = (f, sh) => p("M-70 0Q-66 -50 -26 -62Q20 -76 52 -38Q74 -20 76 0Z", f) + p("M10 -68Q38 -60 52 -38Q74 -20 76 0H14Q30 -30 10 -68Z", sh);

  return {
    desert: sky("d", "#2f9fd8", "#ffe2a6") + `<circle cx="1210" cy="170" r="66" fill="#fff6cf"/>` +
      at(120, 540, 1.25, mesa("#dd8650", "#c06b3f")) + at(1080, 545, 1.5, mesa("#e2905a", "#c67245")) + at(620, 535, .8, mesa("#eba470", "#d78a58")) +
      hills(560, 46, "#eeb163", 5) + hills(620, 34, "#e09a48", 9, 5) + at(330, 625, .8, cactus("#3f8a5c")) + at(1330, 640, 1.05, cactus("#2f7650")) +
      p("M0 650Q400 615 800 645T1600 640V800H0Z", "#cd8237") + spots(4, 26, 670, 790, "#b56d2a"),
    savanna: sky("s", "#f2743d", "#ffdf8c") + `<circle cx="800" cy="440" r="120" fill="#fff0b0"/>` + hills(520, 60, "#d88a48", 3, 5) + hills(560, 24, "#c79a3f", 8) +
      at(1290, 610, 1.35, acacia("#5b3420", "#58702b", "#43591f")) + at(300, 580, .85, acacia("#6b4026", "#6d8234", "#566b27")) + at(690, 565, .4, acacia("#7a4c2c", "#7d8f3f", "#687a32")) +
      grass(660, "#b98f2e", 7, 240, 70) + p("M0 650Q500 630 900 648T1600 640V800H0Z", "#a27a26") + grass(690, "#8a671d", 12, 90, 40) + spots(6, 18, 690, 790, "#8f6a1f"),
    rainforest: sky("r", "#bfe9a0", "#4fa37a") + [90, 330, 560, 1010, 1240, 1500].map((x, i) => p(`M${x - 24} 700Q${x - 6} 300 ${x - 20} 0H${x + 30}Q${x + 12} 300 ${x + 34} 700Z`, i % 2 ? "#3f8f6b" : "#348260")).join("") +
      p("M740 90H860L880 620H720Z", "#d9f5f0", 'opacity=".85"') + p("M770 90H790L784 620H764ZM826 90H838L846 620H832Z", "#fff", 'opacity=".8"') + hills(600, 70, "#2c7a50", 11, 8) +
      p("M-20 0H210Q150 200 190 420Q200 620 260 700H-20Z", "#4c3a26") + p("M130 0H210Q150 200 190 420Q200 620 260 700H190Q130 420 130 0Z", "#35281a") +
      p("M1620 0H1420Q1470 240 1430 460Q1410 620 1350 700H1620Z", "#4c3a26") + p("M0 0H1600V60Q1440 150 1300 70Q1130 170 960 60Q800 130 640 60Q470 170 330 80Q160 160 0 90Z", "#1f6340") +
      at(290, 670, 1, frond("#23794a")) + at(1290, 670, 1.15, frond("#23794a")) + at(1080, 655, .6, frond("#37935c")) + p("M0 655Q500 625 860 650T1600 640V800H0Z", "#1d5a38") + spots(8, 26, 680, 790, "#17492d"),
    boreal: sky("b", "#6fa9c9", "#e9f3ee") + peaks(560, 330, "#92b4c4", "#f4fbff", 21) + [...Array(17)].map((_, i) => at(i * 100 + (i % 3) * 14, 590, .62 + (i % 4) * .06, spruce("#5a8c80", "#4c7b71"))).join("") +
      [60, 210, 380, 1230, 1400, 1550].map((x, i) => at(x, 670, 1.15 + (i % 3) * .2, spruce("#2c6250", "#214d40", "#eef7f7"))).join("") + p("M0 650Q420 622 820 648T1600 636V800H0Z", "#dfeaea") + spots(3, 20, 680, 790, "#c2d5d8"),
    tundra: sky("t", "#4a5fae", "#ffc9b4") + `<circle cx="420" cy="430" r="58" fill="#fff0d8"/>` + peaks(560, 300, "#7c84b8", "#fbeef0", 33, 5) + hills(575, 40, "#a99aa8", 15) +
      grass(655, "#a4553f", 31, 130, 34) + at(1310, 665, 1.3, rock("#8d8fa8", "#74768f")) + at(240, 660, .9, rock("#9a9bb1", "#7e809a")) + p("M0 648Q420 625 860 646T1600 636V800H0Z", "#c9b8b4") + spots(14, 18, 670, 780, "#eef0f6") + grass(700, "#8d4636", 37, 50, 26),
    arctic: sky("a", "#0e1c52", "#5fa8d6") + stars(5) + aurora("#5dffc0", 190, .42) + aurora("#a57bff", 280, .32) + peaks(570, 260, "#8fc6e6", "#fff", 45, 5) +
      p("M0 560H1600V660H0Z", "#2e7fb4") + p("M150 600L200 500L270 470L340 540L390 600Z", "#e8f7ff") + p("M270 470L340 540L390 600H290Z", "#b4dcf1") + p("M1160 604L1230 480L1300 520L1380 440L1470 604Z", "#e8f7ff") + p("M1380 440L1470 604H1350Z", "#b4dcf1") +
      p("M0 645Q400 618 800 642T1600 634V800H0Z", "#e4f3fb") + spots(17, 22, 675, 790, "#c5e1f0"),
    mangrove: sky("m", "#ffd98a", "#8ed0b8") + hills(500, 50, "#7fbf9d", 19, 9) + p("M0 500H1600V800H0Z", "#3f9d93") + spots(23, 30, 520, 660, "#66b9ab") +
      [[200, 1.25, "#24583f"], [1390, 1.4, "#24583f"], [690, .55, "#4a8f6c"], [1000, .6, "#4a8f6c"]].map(([x, s, f]) => at(x, 640, s, `<g fill="none" stroke="#6d4a30" stroke-width="13" stroke-linecap="round"><path d="M0 -170V-300M0 -180Q-70 -130 -100 0M0 -180Q-30 -110 -44 0M0 -180Q30 -110 40 0M0 -180Q74 -130 104 0"/></g>` + p("M-170 -280Q-190 -370 -90 -390Q-40 -470 50 -420Q160 -430 170 -330Q210 -260 110 -256Q0 -220 -90 -250Q-150 -240 -170 -280Z", f) + p("M50 -420Q160 -430 170 -330Q210 -260 110 -256Q60 -240 10 -240Q120 -300 50 -420Z", "#0b2f22", 'opacity=".22"'))).join("") +
      p("M0 655Q420 630 820 652T1600 642V800H0Z", "#5d4a35") + spots(27, 22, 680, 790, "#4a3a29"),
    marine: sky("w", "#23a6cf", "#0a4a86") + [180, 520, 900, 1260].map((x, i) => p(`M${x} 0H${x + 110}L${x + 10 - i * 40} 800H${x - 220 - i * 40}Z`, "#c9f6ff", 'opacity=".1"')).join("") + hills(560, 90, "#0f5f97", 29, 6) + hills(610, 60, "#0c4c80", 41, 8) +
      [[120, 1.1], [230, .8], [1440, 1.2], [1540, .9]].map(([x, s]) => at(x, 690, s, p("M-14 0Q-50 -120 0 -220Q40 -320 -6 -440Q80 -330 30 -210Q-10 -110 14 0Z", "#1f8f72"))).join("") +
      [[360, 1, "#ff7f6e"], [1230, 1.2, "#ff9fc0"], [1060, .6, "#ffc15e"]].map(([x, s, c]) => at(x, 680, s, `<g fill="none" stroke="${c}" stroke-width="20" stroke-linecap="round"><path d="M0 0V-70M0 -40Q-50 -50 -50 -110M0 -50Q44 -60 48 -130M-50 -80Q-84 -84 -84 -120M0 -70V-140"/></g>`)).join("") +
      p("M0 655Q400 625 800 650T1600 640V800H0Z", "#c9b98a") + spots(31, 24, 680, 790, "#b0a073")
  };
})();
// The page below the arena continues in the arena's own ground color.
const GROUND = {desert:"#8a4a17", savanna:"#5f4510", rainforest:"#103d26", boreal:"#24505c", tundra:"#4b426f", arctic:"#17467c", mangrove:"#33402c", marine:"#083a66"};
