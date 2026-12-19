// FUSE seed: ONE-TAP FLYER (Flappy-style), hand-made. Fusion: PENGU can't fly, so it rides FARTCOIN gas.
// Tap = a puff of gas that SETS the upward speed (it does not add up). Candle pillars scroll in from the right; their
// gaps follow the coins' real 48 h charts (lap 1 = coin B's chart, lap 2 = coin A's, …), green or red by the candle.
// +1 per pair, a "perfect" pass through the middle gives a bonus and builds a streak. At 20, 45 and 80 points the world
// changes and a new threat joins: moving candles, then warned sell-order missiles. Medals only: no upgrades, so every
// score is fair to compare. CONTENT is the director's part; the rest is the engine.

const CONTENT = {
  copy: {
    title: 'PENGU × FART: GAS FLIGHT', tagline: "Penguins can't fly. Unless…", hint: 'Tap to fart. Fly through the chart.',
    ready: 'TAP!', over: ['REKT!', 'OUT OF GAS', 'SPLAT!'], perfect: ['PERFECT!', 'SILKY!', 'CLEAN!'], close: ['CLOSE!', 'PHEW!', 'WHEW!'],
  },
  physics: { gravity: 3300, flap: -1030, maxFall: 1650 }, // stage px (720 wide)
  pace: { speed: 350, speedMax: 470, perPoint: 3, gapStart: 0.27, gapMin: 0.19, gapAt: 40, spacing: 430, pillar: 128 },
  biomes: [ // at these scores: a tint for the world and one new thing
    { at: 0, name: 'ICE FLOE', tint: 0xffffff },
    { at: 20, name: 'AURORA', sub: 'candles start to move', tint: 0xc8ffe4, moving: true },
    { at: 45, name: 'SELL-OFF', sub: 'watch out for sell orders', tint: 0xffc8d0, moving: true, missiles: true },
    { at: 80, name: 'TO THE MOON', sub: 'faster, tighter', tint: 0xd8d0ff, moving: true, missiles: true, faster: true },
  ],
  pickups: { fishFrom: 5, fish: 0.25, bubbleFrom: 20, bubble: 0.08 },
  candles: { up: [0x3ee07a, 0x168a44], down: [0xff4d6a, 0x9c1c33] },
};

FUSE.game({
  title: CONTENT.copy.title,
  tagline: CONTENT.copy.tagline,
  hint: CONTENT.copy.hint,
  controls: 'tap',
  keys: "Space / ↑ fart up",
  font: 'luckiest',
  background: 0x0d1030,
  music: 'bounce',
  cover: 'cover',
  meta: { medals: [15, 40, 80, 150] }, // pure skill: the best score and medals are the meta

  create(s, k) {
    const groundY = k.H - 120;
    s.g = {
      groundY, phase: 'ready', x: 200, y: k.H * 0.45, vy: 0, rot: 0, speed: CONTENT.pace.speed, pairs: [], items: [], missiles: [],
      nextX: 0, chartI: 0, lap: 0, lastCy: k.H * 0.45, streak: 0, biome: 0, shield: false, flapT: 0, scrolled: 0, nextMissile: 0, dead: false,
    };
    const g = s.g;
    makeArt(s, k);
    // background: the art twice side by side (the second mirrored, so the seam matches), slow parallax
    const bgKey = k.art('bg');
    if (bgKey) {
      g.bg = [0, 1].map((i) => { const im = s.add.image(0, 0, bgKey).setOrigin(0, 0).setDepth(0); im.setScale(k.H / im.height); im.setFlipX(i === 1); return im; });
      g.bg[1].x = g.bg[0].displayWidth;
    } else k.bg('stars', { color: 0x1b1f5c, color2: 0x070818 });
    g.chartLine = s.add.graphics().setDepth(2);
    g.ground = s.add.tileSprite(k.cx, groundY, k.W, k.H - groundY + 40, 'ice').setOrigin(0.5, 0).setDepth(40);
    g.shadow = s.add.ellipse(g.x, groundY + 8, 90, 18, 0x000000, 0.3).setDepth(41);
    g.hero = s.add.image(g.x, g.y, k.art('hero-glide') || 'coin0').setDepth(50);
    g.heroScale = 118 / Math.max(g.hero.width, g.hero.height); g.hero.setScale(g.heroScale);
    g.r = 35; // hit circle (smaller than the art: near misses feel fair)
    g.bubble = s.add.image(g.x, g.y, k.art('bubble') || k.shape('circle', 64, 0x6cf2ff)).setDepth(51).setAlpha(0.8).setVisible(false);
    g.bubble.setScale(150 / g.bubble.width);
    // HUD: whose chart we fly through, and where we are in it
    g.chartText = k.hud(k.text(k.cx, 160, '', { size: 22, color: '#cfd6ff', stroke: null }));
    g.spark = k.hud(s.add.graphics(), 1000);
    g.readyText = k.hud(k.text(k.cx, k.H * 0.6, CONTENT.copy.ready, { size: 80, color: '#7dff9a' }), 1001).setVisible(false);
    k.input.onTap(() => flap(s, k));
    drawSpark(s, k);
  },

  start(s, k) {
    const g = s.g; g.phase = 'ready';
    g.readyText.setVisible(true); k.tween({ targets: g.readyText, scale: 1.15, yoyo: true, repeat: -1, duration: 380 });
    g.coach = k.coach('fly-tap', 'TAP ANYWHERE TO FART UP', { arrow: 'tap', x: g.x + 150, y: g.y, textY: k.H * 0.7, ms: 4000 });
  },

  // FUSE playtest robot (?auto=1): aim for the middle of the next gap, dodge missiles a little.
  autopilot(s, k) {
    const g = s.g;
    if (g.phase === 'ready') { flap(s, k); return { x: 0, y: 0 }; }
    if (g.phase !== 'fly') return { x: 0, y: 0 };
    const next = g.pairs.find((p) => p.x + CONTENT.pace.pillar / 2 > g.x - 40);
    let target = next ? next.cy + next.gap * 0.12 : k.H * 0.45;
    const m = g.missiles.find((mi) => mi.live && Math.abs(mi.y - g.y) < 120 && mi.x - g.x < 500);
    if (m) target = m.y > g.y ? m.y - 220 : m.y + 220;
    if (g.y > target && g.vy > -150) flap(s, k);
    return { x: 0, y: 0 };
  },

  update(s, k, dt) {
    const g = s.g;
    const scroll = g.phase === 'fly' ? g.speed * dt : g.phase === 'ready' ? CONTENT.pace.speed * 0.5 * dt : 0;
    g.scrolled += scroll;
    if (g.bg) { g.bg.forEach((im) => { im.x -= scroll * 0.15; }); const w = g.bg[0].displayWidth; g.bg.forEach((im) => { if (im.x <= -w) im.x += w * 2; }); }
    g.ground.tilePositionX += scroll / g.ground.tileScaleX;
    if (g.phase === 'ready') { g.y = k.H * 0.45 + Math.sin(k.time * 5) * 18; g.hero.setPosition(g.x, g.y).setRotation(0); drawShadow(s); return; }
    // hero physics: gravity, a capped fall speed, nose up on a puff and down when falling
    g.vy = Math.min(CONTENT.physics.maxFall, g.vy + CONTENT.physics.gravity * dt);
    g.y += g.vy * dt;
    if (g.y < g.r) { g.y = g.r; g.vy = Math.max(0, g.vy); }
    const want = g.vy < 0 ? -0.42 : Math.min(1.35, (g.vy / 1100) * 1.35);
    g.rot += (want - g.rot) * Math.min(1, dt * (g.vy < 0 ? 18 : 5));
    g.flapT -= dt;
    const frame = g.dead ? 'hero-hurt' : g.flapT > 0 ? 'hero-flap' : 'hero-glide';
    if (k.art(frame)) g.hero.setTexture(k.art(frame));
    g.hero.setPosition(g.x, g.y).setRotation(g.dead ? g.hero.rotation + dt * 9 : g.rot);
    g.bubble.setVisible(g.shield).setPosition(g.x, g.y).setScale((150 / g.bubble.width) * (1 + Math.sin(k.time * 8) * 0.04));
    drawShadow(s);
    if (g.dead) { if (g.y >= g.groundY - 30) { g.y = g.groundY - 30; g.vy = 0; } return; }
    if (g.y + g.r * 0.8 >= g.groundY) return die(s, k, 'ground');
    // pillars: spawn, move, score, collide
    if (g.pairs.length === 0 || g.pairs[g.pairs.length - 1].x < k.W + 60 - CONTENT.pace.spacing) spawnPair(s, k);
    const B = CONTENT.biomes[g.biome], half = CONTENT.pace.pillar / 2;
    g.pairs = g.pairs.filter((p) => {
      p.x -= scroll;
      if (p.move) { p.t += dt; p.cy = p.cy0 + Math.sin(p.t * 1.8 + p.phase) * p.move; }
      layoutPair(s, k, p);
      if (!p.scored && p.x + half < g.x - g.r) passPair(s, k, p);
      if (Math.abs(p.x - g.x) < half + g.r) { // inside the pillar column: are we in the gap?
        const top = p.cy - p.gap / 2, bot = p.cy + p.gap / 2, dxIn = Math.abs(p.x - g.x) < half;
        const hitTop = dxIn ? g.y - g.r < top : dist2(g.x, g.y, p.x - half, top) < g.r * g.r || dist2(g.x, g.y, p.x + half, top) < g.r * g.r;
        const hitBot = dxIn ? g.y + g.r > bot : dist2(g.x, g.y, p.x - half, bot) < g.r * g.r || dist2(g.x, g.y, p.x + half, bot) < g.r * g.r;
        if (hitTop || hitBot) hit(s, k, 'candle');
        else p.minEdge = Math.min(p.minEdge, g.y - g.r - top, bot - g.y - g.r);
      }
      if (p.x < -200) { p.parts.forEach((o) => o.destroy()); return false; }
      return true;
    });
    // pickups ride in the gaps
    g.items = g.items.filter((it) => {
      it.x -= scroll; it.img.setPosition(it.x, it.y + Math.sin(k.time * 4 + it.x * 0.01) * 10);
      if (!it.got && dist2(it.x, it.y, g.x, g.y) < (g.r + 40) ** 2) take(s, k, it);
      if (it.x < -100 || it.got) { if (!it.got) it.img.destroy(); return false; }
      return true;
    });
    // sell-order missiles: a "!" at the right edge for 1 s, then a fast missile on that line
    if (B.missiles) {
      g.nextMissile -= dt;
      if (g.nextMissile <= 0) { g.nextMissile = k.rand(3.2, 5); warnMissile(s, k); }
    }
    g.missiles = g.missiles.filter((m) => {
      if (!m.live) return true;
      m.x -= 980 * dt; m.img.setPosition(m.x, m.y);
      if (dist2(m.x, m.y, g.x, g.y) < (g.r + 30) ** 2) { m.live = false; m.img.destroy(); k.burst(m.x, m.y, { color: [0xff5c3b, 0xffd23f], count: 20 }); hit(s, k, 'missile'); return false; }
      if (m.x < -120) { m.img.destroy(); return false; }
      return true;
    });
    drawChartLine(s, k);
  },
});

// ───────────── the chart: gap centers follow real candles ─────────────
/** The chart for this lap: the coins take turns (coin B first: its gas is the fuel). Falls back to a wave for new coins. */
function chart(k, lap) {
  const order = k.coins.length > 1 ? [1, 0] : [0], c = k.coins[order[lap % order.length]];
  const candles = (c && c.chain && c.chain.candles) || [];
  return { coin: c, candles: candles.length ? candles : Array.from({ length: 48 }, (_, i) => ({ c: 0.5 + Math.sin(i * 0.5) * 0.35, up: Math.sin(i * 0.5 + 0.4) > Math.sin(i * 0.5) })) };
}

function spawnPair(s, k) {
  const g = s.g, P = CONTENT.pace, ch = chart(k, g.lap), cd = ch.candles[g.chartI];
  const score = k.score, B = CONTENT.biomes[g.biome];
  const gap = k.H * Math.max(P.gapMin, P.gapStart - ((P.gapStart - P.gapMin) * score) / P.gapAt) * (B.faster ? 0.95 : 1);
  const minC = 300 + gap / 2, maxC = g.groundY - 60 - gap / 2;
  let cy = maxC - Math.max(0, Math.min(1, cd.c)) * (maxC - minC); // high price = high gap
  cy = Math.max(g.lastCy - 300, Math.min(g.lastCy + 300, cy)); // never an impossible jump between two pairs
  if (score < 3) cy = (cy + k.H * 0.45) / 2; // the first pairs stay near the middle
  g.lastCy = cy;
  const x = (g.pairs.length ? g.pairs[g.pairs.length - 1].x : k.W + 140) + P.spacing;
  const col = cd.up ? CONTENT.candles.up : CONTENT.candles.down;
  const p = { x, cy, cy0: cy, gap, up: cd.up, t: 0, phase: k.rand(0, 6), move: B.moving && score > 2 && k.chance(0.5) ? Math.min(90, (maxC - minC) / 4) : 0, scored: false, minEdge: 999, hour: g.chartI, parts: [] };
  const tex = cd.up ? 'pil-up' : 'pil-down', cap = cd.up ? 'cap-up' : 'cap-down';
  p.topBody = s.add.image(x, 0, tex).setOrigin(0.5, 0).setDepth(20); p.topCap = s.add.image(x, 0, cap).setOrigin(0.5, 1).setDepth(21);
  p.botBody = s.add.image(x, 0, tex).setOrigin(0.5, 0).setDepth(20); p.botCap = s.add.image(x, 0, cap).setOrigin(0.5, 0).setDepth(21).setFlipY(true);
  p.topWick = s.add.rectangle(x, 0, 10, 54, col[1]).setOrigin(0.5, 0).setDepth(19); p.botWick = s.add.rectangle(x, 0, 10, 54, col[1]).setOrigin(0.5, 1).setDepth(19);
  p.parts.push(p.topBody, p.topCap, p.botBody, p.botCap, p.topWick, p.botWick);
  p.parts.forEach((o) => o.setTint && o.setTint(CONTENT.biomes[g.biome].tint));
  g.pairs.push(p); layoutPair(s, k, p);
  // a pickup in the gap now and then
  const pk = CONTENT.pickups;
  if (score >= pk.bubbleFrom && !g.shield && k.chance(pk.bubble)) item(s, k, 'bubble', x + P.spacing / 2, cy);
  else if (score >= pk.fishFrom && k.chance(pk.fish)) item(s, k, 'fish', x, cy);
  g.chartI++;
  if (g.chartI >= ch.candles.length) { g.chartI = 0; g.lap++; g.lapDone = x; } // the pair at x closes the chart
}

function layoutPair(s, k, p) {
  const g = s.g, top = p.cy - p.gap / 2, bot = p.cy + p.gap / 2, w = CONTENT.pace.pillar;
  p.topBody.setPosition(p.x, -10).setDisplaySize(w, Math.max(1, top - 34 + 10)); p.topCap.setPosition(p.x, top);
  p.botBody.setPosition(p.x, bot + 34).setDisplaySize(w, Math.max(1, g.groundY - bot - 34)); p.botCap.setPosition(p.x, bot);
  p.topWick.setPosition(p.x, top - 4); p.botWick.setPosition(p.x, bot + 4); // candle wicks poke into the gap (no collision)
  p.topWick.setOrigin(0.5, 0); p.botWick.setOrigin(0.5, 1);
}

function passPair(s, k, p) {
  const g = s.g; p.scored = true;
  const perfect = Math.abs(g.y - p.cy) < p.gap * 0.16;
  k.addScore(1); k.sfx('coin', { pitch: 1 + Math.min(g.streak, 10) * 0.05 });
  if (perfect) {
    g.streak++; k.addScore(1);
    k.popText(g.x + 90, g.y - 90, `${k.pick(CONTENT.copy.perfect)}${g.streak > 1 ? ' ×' + g.streak : ''}`, { size: 34 + Math.min(g.streak, 6) * 3, color: '#7dff9a' });
    k.ring(g.x, g.y, 0x7dff9a, 120); if (g.streak >= 3) k.burst(g.x, g.y, { color: [0x7dff9a, 0xffffff], count: 10 + g.streak * 2 });
  } else {
    g.streak = 0;
    if (p.minEdge < 22) k.popText(g.x + 80, g.y - 80, k.pick(CONTENT.copy.close), { size: 30, color: '#ffd23f' });
  }
  if (g.lapDone != null && p.x >= g.lapDone - 1 && p.x <= g.lapDone + 1) { // finished a whole 48 h chart
    g.lapDone = null; k.addScore(5); k.announce('CHART CLEARED!', '48 hours flown · +5', { color: '#7dff9a', hold: 900 });
  }
  const next = CONTENT.biomes.findIndex((b, i) => i > g.biome && k.score >= b.at);
  if (next > g.biome) {
    g.biome = next; const B = CONTENT.biomes[next];
    k.setStage(next + 1, B.name, B.sub);
    if (g.bg) g.bg.forEach((im) => im.setTint(B.tint)); k.flash(B.tint, 300);
    if (B.missiles) g.nextMissile = 1.5;
  }
  g.speed = Math.min(CONTENT.pace.speedMax * (CONTENT.biomes[g.biome].faster ? 1.1 : 1), g.speed + CONTENT.pace.perPoint);
  drawSpark(s, k);
}

// ───────────── tap, pickups, hits ─────────────
function flap(s, k) {
  const g = s.g;
  if (g.phase === 'ready') { g.phase = 'fly'; g.readyText.setVisible(false); if (g.coach) g.coach.done(); }
  if (g.phase !== 'fly' || g.dead) return;
  g.vy = CONTENT.physics.flap; g.flapT = 0.18;
  k.sfx('pop', { pitch: k.rand(0.45, 0.6) }); k.sfx('whoosh', { pitch: 0.7 });
  k.squash(g.hero, { x: 1.15, y: 0.88, ms: 60 });
  const puff = s.add.image(g.x - 60, g.y + 30, k.art('gas') || k.shape('circle', 40, 0x7dff9a)).setDepth(45).setAlpha(0.9);
  puff.setScale(56 / puff.width);
  k.tween({ targets: puff, x: puff.x - 120, y: puff.y + 30, scale: puff.scale * 2.2, alpha: 0, duration: 520, ease: 'Cubic.easeOut', onComplete: () => puff.destroy() });
}

function item(s, k, kind, x, y) {
  const g = s.g, img = s.add.image(x, y, k.art(kind) || k.shape(kind === 'fish' ? 'diamond' : 'circle', 48, kind === 'fish' ? 0xffd23f : 0x6cf2ff)).setDepth(30);
  img.setScale((kind === 'fish' ? 76 : 96) / Math.max(img.width, img.height));
  g.items.push({ kind, x, y, img, got: false });
}

function take(s, k, it) {
  const g = s.g; it.got = true;
  k.tween({ targets: it.img, scale: it.img.scale * 1.8, alpha: 0, duration: 220, onComplete: () => it.img.destroy() });
  if (it.kind === 'fish') { k.addScore(3, it.x, it.y - 40, { color: '#ffd23f' }); k.sfx('coin', { pitch: 1.5 }); k.mark('fish'); }
  else { g.shield = true; k.sfx('power'); k.popText(g.x, g.y - 110, 'BUBBLE SHIELD!', { size: 36, color: '#6cf2ff' }); k.mark('shield'); }
}

function hit(s, k, what) {
  const g = s.g; if (g.dead || g.invuln > k.time) return;
  if (g.shield) { // the bubble pops instead of you
    g.shield = false; g.invuln = k.time + 1; g.vy = CONTENT.physics.flap * 0.8;
    k.sfx('splash'); k.burst(g.x, g.y, { color: [0x6cf2ff, 0xffffff], count: 24 }); k.popText(g.x, g.y - 110, 'POP!', { size: 44, color: '#6cf2ff' });
    return;
  }
  if (k.test.god) { g.invuln = k.time + 1; k.mark('hit', what); return; }
  die(s, k, what);
}

function die(s, k, what) {
  const g = s.g; if (g.dead) return;
  g.dead = true; g.vy = what === 'ground' ? 0 : -500;
  k.hitstop(90); k.shake(0.03, 320); k.flash(0xffffff, 120); k.sfx('hit', { pitch: 0.6 }); k.sfx('lose');
  k.burst(g.x, g.y, { color: [0x7dff9a, 0xffffff, 0x6aa8ff], count: 30, speed: 500 });
  const score = k.score;
  k.after(750, () => k.over({
    title: k.pick(CONTENT.copy.over),
    reason: what === 'missile' ? 'Hit by a sell order.' : what === 'ground' ? 'Belly-flopped onto the ice.' : 'Bonked a candle.',
    share: `I farted through ${score} candles as PENGU in ${CONTENT.copy.title}. Beat that!`,
  }));
}

function warnMissile(s, k) {
  const g = s.g, y = Math.max(260, Math.min(g.groundY - 80, g.y + k.rand(-60, 60)));
  const warn = k.hud(k.text(k.W - 50, y, '!', { size: 90, color: '#ff3b5c' }), 900);
  k.tween({ targets: warn, scale: 1.3, yoyo: true, repeat: 4, duration: 100 }); k.sfx('warning', { pitch: 1.4 });
  k.after(1000, () => {
    warn.destroy(); if (g.dead) return;
    const img = s.add.image(k.W + 80, y, k.art('missile') || k.shape('bullet', 60, 0xff3b5c)).setDepth(48);
    img.setScale(120 / Math.max(img.width, img.height));
    g.missiles.push({ x: k.W + 80, y, img, live: true }); k.sfx('laser', { pitch: 0.6 });
  });
}

// ───────────── drawing helpers ─────────────
const dist2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;

function drawShadow(s) { const g = s.g, h = Math.max(0, g.groundY - g.y); g.shadow.setPosition(g.x, g.groundY + 8).setScale(Math.max(0.3, 1 - h / 900)).setAlpha(Math.max(0.08, 0.35 - h / 3000)); }

/** A faint price line through the gap centers on screen: you are flying the chart. */
function drawChartLine(s, k) {
  const g = s.g, gr = g.chartLine; gr.clear(); gr.lineStyle(4, 0xffffff, 0.16);
  const pts = g.pairs.map((p) => ({ x: p.x, y: p.cy }));
  for (let i = 1; i < pts.length; i++) gr.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
}

/** HUD sparkline of the current 48 h chart with a dot where you are. */
function drawSpark(s, k) {
  const g = s.g, ch = chart(k, g.lap), cs = ch.candles, sp = g.spark, w = 300, h = 46, x0 = k.cx - w / 2, y0 = 190;
  sp.clear(); sp.fillStyle(0x000000, 0.35); sp.fillRoundedRect(x0 - 12, y0 - 8, w + 24, h + 16, 12);
  cs.forEach((c, i) => { const x = x0 + (i / (cs.length - 1)) * w, y = y0 + h - c.c * h; sp.fillStyle(c.up ? 0x3ee07a : 0xff4d6a, i < g.chartI ? 0.5 : 1); sp.fillRect(x - 2, y - 3, 4, 6); });
  const i = Math.max(0, g.chartI - 1), c = cs[i] || cs[0], dx = x0 + (i / (cs.length - 1)) * w, dy = y0 + h - c.c * h;
  sp.fillStyle(0xffffff, 1); sp.fillCircle(dx, dy, 7);
  g.chartText.setText(`${ch.coin ? ch.coin.symbol : 'CHART'} · 48H CHART · ${Math.min(48, g.chartI)}/48`);
}

function makeArt(s, k) {
  const C = CONTENT.candles;
  [['up', C.up], ['down', C.down]].forEach(([n, [c1, c2]]) => {
    k.texture(`pil-${n}`, 128, 8, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, k.css(k.shade(c1, -0.35))); gr.addColorStop(0.3, k.css(k.shade(c1, 0.35))); gr.addColorStop(0.55, k.css(c1)); gr.addColorStop(1, k.css(c2)); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
    k.texture(`cap-${n}`, 128, 34, (c, w, h) => { // the rounded end of a candle body (no pipe lip)
      const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, k.css(k.shade(c1, -0.35))); gr.addColorStop(0.3, k.css(k.shade(c1, 0.35))); gr.addColorStop(0.55, k.css(c1)); gr.addColorStop(1, k.css(c2));
      c.fillStyle = gr; c.beginPath(); c.roundRect(0, 0, w, h, [0, 0, 18, 18]); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(10, h - 8, w - 20, 3);
    });
  });
  k.texture('ice', 256, 160, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#e9f6ff'); gr.addColorStop(0.18, '#9fd4f5'); gr.addColorStop(1, '#2a5c8f'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(0, 0, w, 10);
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 3; for (let x = 0; x < w; x += 64) { c.beginPath(); c.moveTo(x + 10, 24); c.lineTo(x + 40, 60); c.lineTo(x + 30, 100); c.stroke(); }
  });
}
