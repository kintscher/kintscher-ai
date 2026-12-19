// KNOCK IT OFF: a fan-made CATE game. Swat everything off the table; clear it and the world zooms out. Finale: the Moon.
const G = 2600, HOP = 1100, SPEED = 360, TH = 30, CAT_H = 150;
const COPY = {
  swat: ['MINE.', 'OOPS.', 'NO REGRETS', 'PURR', 'BYE', 'C.A.T.E.'],
  off: ['OFF!', 'GONE!', 'BYE BYE', 'SPLAT', 'MEOW'],
  ranks: ['HOUSE CAT', 'ROOF RASCAL', 'CLOUD CHASER', 'SPACE LOAF'],
};
const WORLDS = [
  { name: 'KITCHEN', bg: 'bg-kitchen', style: 'kitchen', sky: ['#ffcf8a', '#7a3d22'], top: 0xc98a4b, dark: 0x7a4a22, tables: [
    { w: 500, time: 28, items: ['it-mug', 'it-phone', 'it-plant', 'it-mug'], title: 'THE KITCHEN', sub: 'Swat it all off the table.' },
    { w: 560, time: 34, items: ['it-vase', 'it-cake', 'it-books', 'it-mug', 'it-fishbowl', 'it-phone'], spray: true, title: 'KITCHEN · TABLE 2', sub: 'Spray bottle! Hop ↑ over the jet.' }] },
  { name: 'ROOFTOP', bg: 'bg-roof', style: 'roof', sky: ['#ff9a5c', '#3a1f4a'], top: 0x9097a6, dark: 0x4a4f5e, tables: [
    { w: 560, time: 34, items: ['it-lamp', 'it-books', 'it-dish', 'it-plant', 'it-vase', 'it-mug'], roomba: true, title: 'THE ROOFTOP', sub: 'CATE got bigger. A robot vacuum patrols.' },
    { w: 600, time: 38, items: ['it-tower', 'it-dish', 'it-fishbowl', 'it-lamp', 'it-cake', 'it-phone', 'it-books'], roomba: true, spray: true, title: 'ROOFTOP · TABLE 2', sub: 'Vacuum AND spray bottle.' }] },
  { name: 'CLOUDS', bg: 'bg-clouds', style: 'clouds', sky: ['#ffd1e8', '#7aa8ff'], top: 0xfff4f8, dark: 0xffc0dc, tables: [
    { w: 580, time: 36, items: ['it-balloon', 'it-plane', 'it-dish', 'it-balloon', 'it-tower', 'it-vase'], wind: true, title: 'THE CLOUDS', sub: 'CATE is huge now. Lean against the gusts.' },
    { w: 600, time: 40, items: ['it-plane', 'it-balloon', 'it-tower', 'it-plane', 'it-dish', 'it-lamp', 'it-cake'], wind: true, roomba: true, title: 'CLOUDS · TABLE 2', sub: 'Wind and a flying vacuum.' }] },
  { name: 'SPACE SHELF', bg: 'bg-space', style: 'space', sky: ['#3a1f6e', '#07031a'], top: 0x5a5fa0, dark: 0x2a2c5e, tables: [
    { w: 600, time: 38, items: ['it-rocket', 'it-earth', 'it-saturn', 'it-rocket', 'it-earth'], spray: true, title: 'THE SPACE SHELF', sub: 'Planets, lined up. You know what to do.' },
    { w: 600, boss: true, title: 'THE MOON', sub: 'Hop ↑ and swat it. Nine hits.' }] },
];
const ITEMS = {
  'it-mug': { w: 62, h: 66, wt: 1, pts: 60, col: 0xffffff },
  'it-phone': { w: 44, h: 84, wt: 0.9, pts: 80, col: 0x333344 },
  'it-vase': { w: 58, h: 108, wt: 1.3, pts: 100, col: 0x4f8cff },
  'it-plant': { w: 62, h: 78, wt: 1.1, pts: 70, col: 0x4fbf6a },
  'it-books': { w: 96, h: 70, wt: 1.8, pts: 90, col: 0xb04a3a },
  'it-cake': { w: 96, h: 80, wt: 1.5, pts: 120, col: 0xffc0d8 },
  'it-fishbowl': { w: 84, h: 84, wt: 1.6, pts: 150, col: 0x8fe0ff, round: true },
  'it-lamp': { w: 70, h: 110, wt: 1.3, pts: 110, col: 0xffd84d },
  'it-dish': { w: 100, h: 90, wt: 2, pts: 160, col: 0xdddddd },
  'it-tower': { w: 104, h: 130, wt: 2.6, pts: 220, col: 0x9a6a3a },
  'it-balloon': { w: 90, h: 120, wt: 0.8, pts: 180, col: 0xff5c5c },
  'it-plane': { w: 130, h: 70, wt: 1.8, pts: 200, col: 0xeeeeff },
  'it-earth': { w: 116, h: 116, wt: 2.6, pts: 300, col: 0x3f8cff, round: true },
  'it-saturn': { w: 136, h: 96, wt: 2.4, pts: 320, col: 0xe0b070 },
  'it-rocket': { w: 60, h: 130, wt: 2, pts: 260, col: 0xff4d4d },
  rock: { w: 52, h: 52, wt: 1, pts: 120, col: 0xcfc6a8, round: true },
};

FUSE.game({
  title: 'KNOCK IT OFF',
  tagline: 'Cats always take everything. Off the table.',
  hint: "Drag to walk, tap to swat. Don't fall off.",
  controls: 'stick',
  keys: 'A D / ← → walk · Space swat · W / ↑ hop',
  verbs: [{ does: 'move', touch: 'drag', key: 'ArrowLeft ArrowRight' }, { does: 'action', touch: 'tap', key: 'Space' }, { does: 'jump', touch: 'swipe-up', key: 'ArrowUp' }],
  font: 'lilita',
  background: 0x1a1024,
  music: 'bounce',
  cover: 'cover',
  meta: { medals: [2000, 6000, 12000, 20000] },

  create(s, k) {
    const ty = Math.round(k.H * 0.64);
    s.g = {
      ty, tx0: 100, tx1: 620, world: 0, table: 0, stageN: 0, phase: 'intro', items: [], pending: 0, worldObjs: [], zones: [],
      combo: 0, comboT: 0, knocked: 0, lives: 9, time: 30, timeMax: 30, inv: 0, swatCd: 0, swatT: 0, jumpBuf: 0, air: 0,
      ground: true, fell: false, push: 0, vx: 0, facing: 1, idle: 0, walkT: 0, walkF: 1, zzT: 0,
      sprayT: 4, spray: null, roomba: null, windT: 5, windOn: 0, windWarn: 0, windDir: 1, bumpCd: 0,
      moon: null, builtFor: '', clearedKey: '', tableG: null, tableBody: null, catH: CAT_H, grow: 1,
    };
    const g = s.g;
    try { s.matter.world.setBounds(-3000, -6000, 6720, 14000); } catch (e) { /* no bounds */ }
    makeArt(s, k);
    const c0 = k.coins[0], chain = (c0 && c0.chain) || {}, ch = chain.change24h, mc = chain.marketCap;
    g.zoomies = typeof ch === 'number' && ch > 0 ? 1 + Math.min(ch, 50) / 100 : 1;
    g.catKey = k.art('cate-idle') || (c0 ? c0.key : k.blob(0xffb84d, 128, 'happy'));
    g.cat = s.add.image(k.cx, ty, g.catKey).setOrigin(0.5, 1).setDepth(20);
    g.cat.setScale(CAT_H / Math.max(g.cat.width, g.cat.height)); g.cat.vy = 0;
    k.player(g.cat);
    g.edgeG = s.add.graphics().setDepth(12);
    g.fxG = s.add.graphics().setDepth(30);
    // HUD
    g.timeLabel = k.hud(k.text(40, 178, 'THE HUMAN RETURNS IN…', { size: 18, color: '#ffe9c4', originX: 0, stroke: null }));
    g.timeBar = k.bar(40, 200, 300, 16, { color: 0xffc14d });
    g.worldText = k.hud(k.text(k.W - 40, 196, '', { size: 22, color: '#ffd27a', originX: 1 }));
    const sym = (c0 && c0.symbol) || 'CATE';
    let fact = '';
    if (typeof ch === 'number') fact = ch > 0 ? `${sym} +${ch.toFixed(1)}% IN 24H · ZOOMIES: SCORE ×${g.zoomies.toFixed(2)}` : `${sym} ${ch.toFixed(1)}% IN 24H · SLEEPY DAY`;
    if (mc) fact += `${fact ? ' · ' : ''}MCAP $${k.fmt(mc)}`;
    if (fact) k.hud(k.text(k.cx, k.H - 40, fact, { size: 19, color: '#ffe9c4' }));
    g.ring = k.hud(s.add.circle(0, 0, 62).setStrokeStyle(4, 0xffffff, 0.25).setVisible(false), 900);
    g.knob = k.hud(s.add.circle(0, 0, 22, 0xffffff, 0.22).setVisible(false), 900);
    k.setLives(9);
    buildWorld(s, k, 0); buildTable(s, k);
    g.worldText.setText('KITCHEN 1/2');
    k.input.onTap(() => swat(s, k), { quick: true });
    k.input.onSwipe((d) => { if (d === 'up') g.jumpBuf = 0.14; });
  },

  start(s, k) {
    const g = s.g;
    startTable(s, k);
    k.coach('cate-move', 'DRAG ← → TO WALK · TAP TO SWAT', { arrow: 'tap', x: k.cx, y: g.ty - 260, ms: 4500 });
  },

  autopilot(s, k) {
    const g = s.g, c = g.cat;
    if (!(g.phase === 'play' || g.phase === 'boss') || g.fell) return { x: 0, y: 0 };
    let tx = null;
    if (g.spray && g.spray.state === 'aim' && g.spray.t < 0.2 && g.ground) g.jumpBuf = 0.14;
    if (g.phase === 'boss' && g.moon && g.moon.alive) {
      const m = g.moon; tx = k.clamp(m.x, g.tx0 + 60, g.tx1 - 60);
      if (g.zones.some((z) => Math.abs(z.x - c.x) < 80)) tx = c.x < k.cx ? c.x + 170 : c.x - 170;
      if (Math.abs(c.x - m.x) < 70 && g.ground && m.ready) g.jumpBuf = 0.14;
      if (!g.ground && c.vy > -350) { g.facing = m.x >= c.x ? 1 : -1; swat(s, k); }
    } else {
      const on = g.items.filter((it) => !it.off && it.body.position.y < g.ty + 5);
      if (on.length) {
        // the item nearest an edge first (the easiest push), standing on its inner side; the gap grows with CATE
        let best = null, bd = -1;
        on.forEach((it) => { const d = Math.abs(it.body.position.x - k.cx); if (d > bd) { bd = d; best = it; } });
        const p = best.body.position, dir = p.x < k.cx ? -1 : 1;
        tx = k.clamp(p.x - dir * (best.def.w / 2 + 40 * g.grow), g.tx0 + 45, g.tx1 - 45);
        if (Math.abs(c.x - tx) < 30 * g.grow || Math.abs(c.x - p.x) < best.def.w / 2 + 70 * g.grow) { if (g.facing !== dir) return { x: dir * 0.3, y: 0 }; swat(s, k); return { x: 0, y: 0 }; }
      }
    }
    let x = tx == null ? 0 : k.clamp((tx - c.x) / 60, -1, 1);
    if (g.windOn > 0) x -= g.windDir * 0.45;
    if (c.x < g.tx0 + 30) x = 1; if (c.x > g.tx1 - 30) x = -1;
    return { x, y: 0 };
  },

  update(s, k, dt) {
    const g = s.g, c = g.cat, o = k.input.stickOrigin, st = k.input.stick;
    g.ring.setVisible(!!o); g.knob.setVisible(!!o);
    if (o) { g.ring.setPosition(o.x, o.y); g.knob.setPosition(o.x + st.x * 60, o.y + st.y * 60); }
    g.fxG.clear(); g.edgeG.clear();
    if (g.phase === 'intro' || g.phase === 'trans' || g.phase === 'dead') return;
    const live = (g.phase === 'play' || g.phase === 'boss') && !g.fell;
    g.swatCd -= dt; g.swatT -= dt; g.inv -= dt; g.jumpBuf -= dt; g.bumpCd -= dt; g.comboT -= dt;
    if (g.comboT <= 0) g.combo = 0;
    // walk
    const sx = live && Math.abs(st.x) > 0.12 ? st.x : 0, want = sx * SPEED;
    g.vx += (want - g.vx) * Math.min(1, dt * 12);
    if (Math.abs(want) > 20) g.facing = want > 0 ? 1 : -1;
    if (sx) g.idle = 0; else g.idle += dt;
    g.push *= Math.exp(-dt * 4.5); if (Math.abs(g.push) < 5) g.push = 0;
    const wind = g.windOn > 0 && !g.fell ? g.windDir * 150 : 0;
    const prevY = c.y;
    if (!g.fell) c.x = k.clamp(c.x + (g.vx + g.push + wind) * dt, -80, k.W + 80);
    const onTable = c.x > g.tx0 - 14 && c.x < g.tx1 + 14;
    if (live && g.jumpBuf > 0 && (g.ground || g.air < 0.1)) {
      c.vy = -HOP; g.ground = false; g.air = 1; g.jumpBuf = 0; g.idle = 0;
      k.sfx('jump'); k.squash(c, { x: 0.86, y: 1.16, ms: 80 });
    }
    c.vy = Math.min(c.vy + G * dt, 2400); c.y += c.vy * dt;
    if (!g.fell && onTable && c.vy >= 0 && c.y >= g.ty && prevY <= g.ty + 4) {
      if (!g.ground && c.vy > 700) { k.squash(c, { x: 1.2, y: 0.82, ms: 90 }); k.sfx('thud', { pitch: 1.3 }); }
      c.y = g.ty; c.vy = 0; g.ground = true; g.air = 0;
    } else { g.ground = false; g.air += dt; }
    if (!g.fell && !onTable && c.y > g.ty + 14 && g.phase !== 'won') startFall(s, k);
    if (c.y > k.H + 300) { c.y = k.H + 300; c.vy = 0; }
    // pose
    let p;
    if (g.fell) { p = 'cate-fall'; c.rotation += dt * 7; }
    else {
      const dl = c.x - g.tx0, dr = g.tx1 - c.x;
      if (g.swatT > 0) p = 'cate-swat';
      else if (!g.ground) p = 'cate-hop';
      else if (g.phase === 'clear' || g.phase === 'won') p = 'cate-smug';
      else if (Math.abs(g.vx) > 50) { g.walkT -= dt; if (g.walkT <= 0) { g.walkT = 0.13; g.walkF = 3 - g.walkF; } p = `cate-walk-${g.walkF}`; }
      else if (g.idle > 5) { p = 'cate-sleep'; g.zzT -= dt; if (g.zzT <= 0) { g.zzT = 1.4; k.popText(c.x + 40, c.y - 130, 'z z z', { size: 26, color: '#cfd6ff' }); } }
      else p = 'cate-idle';
      c.rotation = g.ground && (dl < 24 || dr < 24) ? Math.sin(k.time * 22) * 0.12 : 0;
      if (g.ground) [[dl, g.tx0], [dr, g.tx1]].forEach(([d, ex]) => {
        if (d < 70) { const a = (1 - Math.max(0, d) / 70) * (0.5 + 0.3 * Math.sin(k.time * 20)); g.edgeG.fillStyle(0xff3355, a); g.edgeG.fillRect(ex - 6, g.ty - 6, 12, TH + 12); g.edgeG.fillCircle(ex, g.ty, 16); }
      });
    }
    pose(s, k, p); c.setFlipX(g.facing < 0);
    c.setAlpha(g.inv > 0 && Math.sin(k.time * 40) < 0 ? 0.45 : 1);
    itemsStep(s, k);
    if (g.phase === 'play') {
      sprayStep(s, k, dt); roombaStep(s, k, dt); windStep(s, k, dt);
      g.time -= dt; g.timeBar.set(Math.max(0, g.time / g.timeMax));
      g.timeLabel.setColor(g.time < 6 && Math.sin(k.time * 16) > 0 ? '#ff5c7a' : '#ffe9c4');
      if (g.time <= 0) {
        g.time = 15; g.timeMax = 15;
        k.announce('SHOO!', 'The human caught you. -1 life', { color: '#ff5c7a', hold: 700, sound: 'warning' });
        loseLife(s, k, 'The human caught you on the table.');
      }
      if (g.phase === 'play' && g.pending === 0 && g.items.every((it) => it.off) && g.clearedKey !== g.builtFor) tableCleared(s, k);
    }
    if (g.phase === 'boss') moonStep(s, k, dt);
  },
});

// ───────────── worlds and tables ─────────────
const curTable = (g) => WORLDS[g.world].tables[g.table];

function buildWorld(s, k, wi) {
  const g = s.g, W = WORLDS[wi]; g.world = wi;
  g.worldObjs.forEach((o) => o.destroy()); g.worldObjs = [];
  const bg = s.add.image(k.cx, k.cy, k.art(W.bg) || `bgf-${wi}`).setDepth(-10);
  bg.setScale(Math.max(k.W / bg.width, k.H / bg.height)); g.worldObjs.push(bg);
  g.worldObjs.push(s.add.rectangle(k.cx, k.cy, k.W, k.H, 0x000000, 0.15).setDepth(-9));
  const c0 = k.coins[0], cs = (c0 && c0.chain && c0.chain.candles) || [];
  if (W.style === 'clouds' && cs.length > 1) { // the cloud ridge is CATE's real 48h chart
    const gr = s.add.graphics().setDepth(-5), pts = cs.map((cd, i) => ({ x: -20 + (i / (cs.length - 1)) * (k.W + 40), y: g.ty + 80 + (1 - k.clamp(cd.c, 0, 1)) * 120 }));
    gr.fillStyle(0xffffff, 0.85); gr.fillPoints([...pts, { x: k.W + 20, y: k.H }, { x: -20, y: k.H }], true);
    gr.lineStyle(5, 0xff9ac8, 1); gr.strokePoints(pts, false);
    g.worldObjs.push(gr);
    g.worldObjs.push(k.text(k.cx, k.H - 84, "THESE CLOUDS = CATE'S REAL 48H CHART", { size: 20, color: '#c0508a', stroke: null }).setDepth(-4));
  }
}

function buildTable(s, k) {
  const g = s.g, W = WORLDS[g.world], T = curTable(g);
  if (g.tableG) g.tableG.destroy();
  if (g.tableBody) s.matter.world.remove(g.tableBody);
  g.tx0 = k.cx - T.w / 2; g.tx1 = k.cx + T.w / 2;
  const x0 = g.tx0, x1 = g.tx1, y = g.ty, w = T.w, t = s.add.graphics().setDepth(5);
  g.tableG = t;
  if (W.style === 'kitchen') {
    t.fillStyle(W.dark, 1); [x0 + 28, x1 - 52].forEach((lx) => t.fillRect(lx, y + TH, 24, k.H - y));
    t.fillStyle(0x000000, 0.25); t.fillRect(x0 + 10, y + TH, w - 20, 14);
    t.fillStyle(W.top, 1); t.fillRoundedRect(x0, y, w, TH, 8);
    t.fillStyle(0xffffff, 0.25); t.fillRect(x0 + 10, y + 4, w - 20, 5);
    t.fillStyle(W.dark, 1); t.fillRect(x0, y + TH - 8, w, 8);
  } else if (W.style === 'roof') {
    t.fillStyle(W.dark, 1); t.fillRect(x0 + 16, y + TH, w - 32, k.H - y);
    for (let r = 0; r < 8; r++) for (let cI = 0; cI < 6; cI++) { t.fillStyle(0xffd27a, (r * 7 + cI * 3) % 5 ? 0.15 : 0.7); t.fillRect(x0 + 40 + cI * ((w - 80) / 6), y + TH + 30 + r * 70, 40, 36); }
    t.fillStyle(W.top, 1); t.fillRect(x0, y, w, TH);
    t.fillStyle(0xffffff, 0.25); t.fillRect(x0, y, w, 5);
  } else if (W.style === 'clouds') {
    t.fillStyle(0xffffff, 0.95);
    for (let i = 0; i <= 8; i++) t.fillCircle(x0 + (i / 8) * w, y + TH + 6, 26 + (i % 3) * 8);
    t.fillStyle(W.top, 1); t.fillRoundedRect(x0, y, w, TH, 14);
    t.fillStyle(W.dark, 1); t.fillRect(x0 + 10, y + TH - 6, w - 20, 6);
  } else {
    t.fillStyle(W.dark, 1); [x0 + 70, x1 - 70].forEach((lx) => t.fillTriangle(lx - 34, y + TH, lx + 34, y + TH, lx, y + TH + 100));
    t.fillStyle(W.top, 1); t.fillRect(x0, y, w, TH);
    t.fillStyle(0x9be8ff, 1); t.fillRect(x0, y, w, 4);
    t.lineStyle(3, 0x9be8ff, 0.5); t.strokeRect(x0, y, w, TH);
  }
  g.tableBody = s.matter.add.rectangle(k.cx, y + TH / 2, w, TH, { isStatic: true, friction: 0.7, frictionStatic: 0.9 });
  g.builtFor = `${g.world}-${g.table}`;
}

function startTable(s, k) {
  const g = s.g, W = WORLDS[g.world], T = curTable(g);
  if (g.builtFor !== `${g.world}-${g.table}`) { buildTable(s, k); g.tableG.setAlpha(0); k.tween({ targets: g.tableG, alpha: 1, duration: 300 }); }
  clearHazards(s, k);
  if (g.cat.x < g.tx0 + 40 || g.cat.x > g.tx1 - 40) g.cat.x = k.cx;
  g.stageN++; k.setStage(g.stageN, T.title, T.sub);
  g.worldText.setText(T.boss ? 'THE MOON' : `${W.name} ${g.table + 1}/${W.tables.length}`);
  if (T.boss) return startBoss(s, k);
  g.phase = 'play'; g.time = g.timeMax = T.time; g.sprayT = 3.5; g.windT = 3.5;
  g.timeBar.graphics.setVisible(true); g.timeLabel.setVisible(true);
  const n = T.items.length; g.pending += n;
  T.items.forEach((key, i) => k.after(300 + i * 170, () => {
    spawnItem(s, k, key, g.tx0 + 45 + ((i + 0.5) / n) * (T.w - 90), g.ty - 280 - (i % 2) * 90);
    g.pending--; k.sfx('pop', { pitch: 1 + i * 0.08 });
  }));
}

function tableCleared(s, k) {
  const g = s.g;
  g.phase = 'clear'; g.clearedKey = g.builtFor; clearHazards(s, k);
  const bonus = Math.round(Math.max(0, g.time) * 20);
  if (bonus) k.addScore(bonus);
  k.announce('TABLE CLEAR!', bonus ? `+${bonus} time bonus` : 'just in time', { color: '#ffe14d', hold: 800, sound: 'win' });
  k.burst(k.cx, g.ty - 100, { color: [0xffd27a, 0xffffff, 0xff9ac8], count: 40, speed: 600, size: 12 });
  k.after(1400, () => advance(s, k));
}

function advance(s, k) {
  const g = s.g; if (g.phase !== 'clear') return;
  if (g.table < WORLDS[g.world].tables.length - 1) { g.table++; startTable(s, k); }
  else if (g.world < WORLDS.length - 1) zoomOut(s, k);
}

function zoomObjs(s, k, objs, from, to, ms, ease, fadeIn, done) {
  const g = s.g, P = { x: k.cx, y: g.ty };
  const base = objs.filter(Boolean).map((o) => ({ o, x: o.x, y: o.y, sx: o.scaleX, sy: o.scaleY }));
  const apply = (v) => base.forEach((b) => {
    if (!b.o.active) return;
    b.o.setPosition(P.x + (b.x - P.x) * v, P.y + (b.y - P.y) * v); b.o.setScale(b.sx * v, b.sy * v);
    b.o.setAlpha(fadeIn ? k.clamp((from - v) / (from - 1), 0, 1) : k.clamp(((v - to) / (1 - to)) * 1.3, 0, 1));
  });
  const st = { v: from }; apply(from);
  k.tween({ targets: st, v: to, duration: ms, ease, onUpdate: () => apply(st.v), onComplete: () => { apply(to); if (done) done(); } });
}

function zoomOut(s, k) {
  const g = s.g, oldW = WORLDS[g.world], oldI = g.world;
  g.phase = 'trans'; clearHazards(s, k);
  g.items.forEach((it) => { s.matter.world.remove(it.body); it.img.destroy(); }); g.items = [];
  k.sfx('whoosh', { pitch: 0.45 }); k.sfx('charge');
  k.announce('ZOOM OUT…', 'CATE wants bigger things.', { color: '#ffd27a', hold: 700 });
  zoomObjs(s, k, [...g.worldObjs, g.tableG, g.cat], 1, 0.08, 900, 'Cubic.easeIn', false, () => {
    const c = g.cat; c.setAlpha(1).setVisible(false);
    buildWorld(s, k, oldI + 1); g.table = 0; buildTable(s, k);
    g.grow = 1 + (oldI + 1) * 0.2; g.catH = CAT_H * g.grow; // she grows with every world
    zoomObjs(s, k, [...g.worldObjs, g.tableG], 2.6, 1, 900, 'Cubic.easeOut', true, () => {
      c.setVisible(true); c.rotation = 0; pose(s, k, 'cate-hop', true); c.setPosition(k.cx, g.ty - 700);
      k.tween({ targets: c, y: g.ty, duration: 450, ease: 'Quad.easeIn', onComplete: () => {
        c.vy = 0; g.ground = true; g.fell = false; g.vx = 0; g.push = 0;
        k.shake(0.03, 400); k.sfx('thud', { pitch: 0.7 }); k.squash(c, { x: 1.35, y: 0.7, ms: 140 });
        k.burst(c.x, g.ty, { color: [0xffffff, 0xffd27a], count: 26 + g.world * 14, speed: 500 + g.world * 150 }); k.ring(c.x, g.ty, 0xffd27a, 200 + g.world * 80, 400);
        pose(s, k, 'cate-smug', true); k.popText(c.x, g.ty - g.catH - 60, `CATE GREW! ×${g.grow.toFixed(1)}`, { size: 44, color: '#ffe14d' });
        if (g.world === WORLDS.length - 1 && k.music) k.music('tense');
        startTable(s, k);
        // the old world is now a crumb on the new table: swat it too
        const ck = `crumb-${oldI}`;
        k.texture(ck, 64, 26, (cx2, w, h) => { cx2.fillStyle = k.css(oldW.top); cx2.fillRect(0, 0, w, h * 0.5); cx2.fillStyle = k.css(oldW.dark); cx2.fillRect(4, h * 0.5, 7, h * 0.5); cx2.fillRect(w - 11, h * 0.5, 7, h * 0.5); });
        g.pending++;
        k.after(1500, () => { spawnItem(s, k, ck, k.rand(g.tx0 + 80, g.tx1 - 80), g.ty - 320, { w: 64, h: 26, wt: 0.7, pts: 500, col: oldW.top, label: `THE ${oldW.name}` }); g.pending--; });
      } });
    });
  });
}

// ───────────── items ─────────────
function vel(s, b, x, y) { const M = s.matter; if (M.body && M.body.setVelocity) M.body.setVelocity(b, { x, y }); else if (M.setVelocity) M.setVelocity(b, x, y); }
function spin(s, b, v) { const M = s.matter; if (M.body && M.body.setAngularVelocity) M.body.setAngularVelocity(b, v); else if (M.setAngularVelocity) M.setAngularVelocity(b, v); }

function spawnItem(s, k, key, x, y, over) {
  const g = s.g, def = over || ITEMS[key] || ITEMS['it-mug'];
  let tex = over ? key : key === 'rock' ? 'rock' : k.art(key);
  const art = !!tex && !over && key !== 'rock';
  if (!tex) tex = k.shape(def.round ? 'circle' : 'square', 96, def.col);
  const img = s.add.image(x, y, tex).setDepth(10);
  if (art) img.setScale((Math.max(def.w, def.h) * 1.22) / Math.max(img.width, img.height)); else img.setDisplaySize(def.w, def.h);
  const o = { friction: 0.45, frictionStatic: 0.8, restitution: 0.12, density: 0.0012 * def.wt, frictionAir: 0.01 };
  const body = def.round ? s.matter.add.circle(x, y, def.w / 2, o) : s.matter.add.rectangle(x, y, def.w, def.h, { ...o, chamfer: { radius: 5 } });
  const it = { key, def, body, img, off: false };
  g.items.push(it);
  return it;
}

function itemsStep(s, k) {
  const g = s.g;
  g.items = g.items.filter((it) => {
    const b = it.body, p = b.position;
    it.img.setPosition(p.x, p.y); it.img.rotation = b.angle;
    if (!it.off && p.y > g.ty + TH + 24) itemOff(s, k, it);
    if (p.y > k.H + 90 || p.x < -300 || p.x > k.W + 300) {
      if (!it.off) itemOff(s, k, it);
      if (p.y > k.H) { k.burst(k.clamp(p.x, 20, k.W - 20), k.H - 20, { color: [it.def.col || 0xffffff, 0xffffff], count: 14, speed: 420, size: 10 }); k.sfx('thud', { pitch: 0.6 + k.rand(0.3) }); }
      s.matter.world.remove(b); it.img.destroy();
      return false;
    }
    return true;
  });
}

function itemOff(s, k, it) {
  const g = s.g; it.off = true; g.knocked++;
  g.combo = g.comboT > 0 ? g.combo + 1 : 1; g.comboT = 1.6;
  const pts = Math.round(it.def.pts * (1 + g.world * 0.5) * g.combo * g.zoomies);
  const x = k.clamp(it.body.position.x, 70, k.W - 70), y = g.ty + 90;
  k.addScore(pts, x, y, { color: g.combo > 1 ? '#ffe14d' : '#ffffff', size: 30 + Math.min(g.combo, 5) * 4 });
  k.sfx('coin', { pitch: 0.9 + Math.min(g.combo, 8) * 0.12 });
  if (it.def.label) k.popText(k.cx, g.ty - 240, `${it.def.label} FELL OFF TOO`, { size: 32, color: '#ffd27a' });
  else if (g.combo > 1) { k.popText(x, y + 50, `COMBO ×${g.combo}`, { size: 30 + Math.min(g.combo, 6) * 4, color: '#ff9a3c' }); if (g.combo >= 3) { k.shake(0.008, 120); k.ring(x, g.ty, 0xffd27a, 140, 300); } }
  else if (k.chance(0.5)) k.popText(x, y + 50, k.pick(COPY.off), { size: 28, color: '#ffe9c4' });
}

// ───────────── the swat ─────────────
function swat(s, k) {
  const g = s.g;
  if (!(g.phase === 'play' || g.phase === 'boss') || g.fell || g.swatCd > 0) return;
  g.swatCd = 0.22; g.swatT = 0.18; g.idle = 0;
  const f = g.grow, c = g.cat, dir = g.facing, px = c.x + dir * 62 * f, py = c.y - 62 * f;
  const arc = s.add.arc(px, py, 58 * f, dir > 0 ? -70 : 110, dir > 0 ? 70 : 250, false).setStrokeStyle(10, 0xfff2b0, 0.9).setDepth(25);
  k.tween({ targets: arc, alpha: 0, scale: 1.4, duration: 180, onComplete: () => arc.destroy() });
  k.sfx('whoosh', { pitch: 1.5 }); k.squash(c, { x: 1.12, y: 0.9, ms: 70 });
  let hits = 0;
  g.items.forEach((it) => {
    if (it.off) return;
    const p = it.body.position;
    if (Math.abs(p.x - px) < 58 * f + it.def.w / 2 && Math.abs(p.y - py) < 70 * f + it.def.h / 2 && (p.x - c.x) * dir > -it.def.w / 2) {
      hits++;
      const pw = (15 / Math.pow(it.def.wt, 0.55)) * k.rand(0.9, 1.12) * (1 + g.world * 0.12); // swats get more violent each world
      vel(s, it.body, dir * pw, -pw * 0.42); spin(s, it.body, (dir * 0.25) / it.def.wt);
      k.burst(p.x, p.y, { color: [0xfff2b0, 0xffffff], count: 8, speed: 300, size: 8 });
      if (it.def.wt >= 2 && !it.heavy) { it.heavy = true; k.popText(p.x, p.y - it.def.h / 2 - 30, 'HEAVY! SWAT AGAIN', { size: 24, color: '#ffd27a' }); }
    }
  });
  if (hits) { k.sfx('hit', { pitch: 1.1 + k.rand(0.3) }); k.hitstop(35 + g.world * 10); k.shake(0.004 + g.world * 0.004, 120); if (k.chance(0.35)) k.popText(c.x, c.y - 190, k.pick(COPY.swat), { size: 30, color: '#ffe9c4' }); }
  const m = g.moon;
  if (m && m.alive && m.ready && m.cd <= 0 && Math.hypot(px - m.x, py - m.y) < m.r + 75) hitMoon(s, k);
}

// ───────────── hazards ─────────────
function clearHazards(s, k) {
  const g = s.g;
  if (g.spray) { g.spray.img.destroy(); g.spray.line.destroy(); g.spray = null; }
  if (g.roomba) { g.roomba.img.destroy(); g.roomba = null; }
  g.windOn = 0; g.windWarn = 0;
}

function sprayStep(s, k, dt) {
  const g = s.g, T = curTable(g); if (!T.spray) return;
  if (!g.spray) {
    g.sprayT -= dt; if (g.sprayT > 0) return;
    const side = k.chance(0.5) ? -1 : 1, x = side < 0 ? 40 : k.W - 40, y = g.ty - 55;
    const img = s.add.image(side < 0 ? -80 : k.W + 80, y, 'spray').setDepth(22).setFlipX(side > 0);
    k.tween({ targets: img, x, duration: 250 });
    const line = s.add.rectangle(k.cx, y, k.W, 30, 0xff3b5c, 0.25).setDepth(11);
    g.spray = { side, img, line, t: 1.0, state: 'aim', y };
    k.sfx('warning', { pitch: 1.4 }); k.popText(x - side * 110, y - 80, 'PSST!', { size: 30, color: '#6cd6ff' });
    return;
  }
  const sp = g.spray; sp.t -= dt;
  if (sp.state === 'aim') {
    sp.line.setFillStyle(0xff3b5c, 0.18 + 0.14 * Math.sin(k.time * 30));
    if (sp.t <= 0) {
      sp.state = 'fire'; sp.t = 0.35; sp.line.setFillStyle(0x6cd6ff, 0.75);
      k.sfx('splash'); k.shake(0.006, 150);
      const dir = -sp.side;
      if (!g.fell && g.cat.y > sp.y - 15) { g.push = dir * 650; k.popText(g.cat.x, g.cat.y - 180, 'PSSHHT!', { size: 34, color: '#6cd6ff' }); k.sfx('whoosh'); }
      g.items.forEach((it) => { if (!it.off && Math.abs(it.body.position.y - sp.y) < it.def.h / 2 + 15) vel(s, it.body, it.body.velocity.x + (dir * 7) / Math.sqrt(it.def.wt), it.body.velocity.y - 2); });
      k.burst(sp.side < 0 ? 90 : k.W - 90, sp.y, { color: [0x6cd6ff, 0xffffff], count: 16, speed: 500, size: 8 });
    }
  } else if (sp.t <= 0) {
    sp.line.destroy(); const img = sp.img;
    k.tween({ targets: img, x: sp.side < 0 ? -100 : k.W + 100, duration: 300, onComplete: () => img.destroy() });
    g.spray = null; g.sprayT = k.rand(4.5, 7);
  }
}

function roombaStep(s, k, dt) {
  const g = s.g, T = curTable(g); if (!T.roomba) return;
  if (!g.roomba) g.roomba = { img: s.add.image(g.tx0 + 60, g.ty - 16, 'roomba').setDepth(13), x: g.tx0 + 60, dir: 1, cd: 0 };
  const r = g.roomba; r.cd -= dt;
  r.x += r.dir * 130 * dt;
  if (r.x > g.tx1 - 55) { r.x = g.tx1 - 55; r.dir = -1; }
  if (r.x < g.tx0 + 55) { r.x = g.tx0 + 55; r.dir = 1; }
  r.img.setPosition(r.x, g.ty - 16 + Math.sin(k.time * 20) * 1.5);
  if (g.ground && !g.fell && g.bumpCd <= 0 && Math.abs(g.cat.x - r.x) < 62) {
    g.bumpCd = 1; g.push = (g.cat.x >= r.x ? 1 : -1) * 520; r.dir *= -1;
    k.sfx('thud'); k.popText(g.cat.x, g.cat.y - 170, 'BUMP!', { size: 32, color: '#ff9aa8' }); k.squash(g.cat, { x: 1.2, y: 0.85, ms: 80 });
  }
  if (r.cd <= 0) g.items.forEach((it) => {
    const p = it.body.position;
    if (!it.off && p.y < g.ty && Math.abs(p.x - r.x) < it.def.w / 2 + 50 && Math.sign(p.x - r.x) === r.dir) { r.dir *= -1; r.cd = 0.5; vel(s, it.body, -r.dir * 0.8, it.body.velocity.y); }
  });
}

function windStep(s, k, dt) {
  const g = s.g, T = curTable(g); if (!T.wind) return;
  if (g.windOn <= 0 && g.windWarn <= 0) {
    g.windT -= dt;
    if (g.windT <= 0) { g.windDir = k.chance(0.5) ? 1 : -1; g.windWarn = 1.1; k.sfx('warning'); k.popText(k.cx, g.ty - 330, g.windDir > 0 ? 'GUST →' : '← GUST', { size: 50, color: '#ffffff' }); }
  }
  if (g.windWarn > 0) { g.windWarn -= dt; if (g.windWarn <= 0) { g.windOn = 2.2; k.sfx('whoosh', { pitch: 0.6 }); } }
  if (g.windOn > 0) {
    g.windOn -= dt;
    g.items.forEach((it) => { if (!it.off && it.body.position.y < g.ty + 5) vel(s, it.body, it.body.velocity.x + (g.windDir * 3 * dt) / it.def.wt, it.body.velocity.y); });
    if (g.windOn <= 0) g.windT = k.rand(5, 7.5);
  }
  if (g.windWarn > 0 || g.windOn > 0) {
    const a = g.windOn > 0 ? 0.55 : 0.2, sp = g.windOn > 0 ? 1400 : 500;
    g.fxG.lineStyle(4, 0xffffff, a);
    for (let i = 0; i < 12; i++) {
      const yy = 280 + ((i * 97) % (k.H - 360)), xx = ((((k.time * sp * g.windDir) + i * 173) % 800) + 800) % 800 - 40;
      g.fxG.lineBetween(xx, yy, xx - g.windDir * 90, yy);
    }
  }
}

// ───────────── the moon ─────────────
function startBoss(s, k) {
  const g = s.g; g.phase = 'boss';
  g.timeBar.graphics.setVisible(false); g.timeLabel.setVisible(false);
  const img = s.add.image(k.cx, -200, k.art('it-moon') || 'moonf').setDepth(8);
  img.setScale(200 / Math.max(img.width, img.height));
  g.moon = { img, hp: 9, max: 9, x: k.cx, y: g.ty - 300, t: 0, cd: 0, rockT: 2.5, alive: true, r: 95, ready: false };
  k.tween({ targets: img, y: g.ty - 300, duration: 1200, ease: 'Bounce.easeOut', onComplete: () => { if (g.moon) g.moon.ready = true; k.shake(0.02, 300); } });
  k.flash(0xfff2b0, 200); k.sfx('warning'); k.mark('boss', 'moon');
  g.moonBar = k.bar(60, 238, k.W - 120, 22, { color: 0xfff2b0 }); g.moonBar.set(1);
  g.moonLabel = k.hud(k.text(k.cx, 276, 'THE MOON · 9 HITS · HOP ↑ THEN SWAT', { size: 22, color: '#fff2b0' }));
  k.after(1400, () => k.coach('cate-moon', 'HOP ↑ UNDER THE MOON, THEN TAP TO SWAT', { arrow: 'up', x: k.cx, y: g.ty - 200, ms: 4000 }));
}

function moonStep(s, k, dt) {
  const g = s.g, m = g.moon; if (!m || !m.alive || !m.ready) return;
  m.t += dt; m.cd -= dt;
  const angry = m.hp <= 4;
  m.x = k.cx + Math.sin(m.t * (angry ? 1.05 : 0.7)) * 170; m.y = g.ty - 300 + Math.sin(m.t * 1.7) * 18;
  m.img.setPosition(m.x, m.y); m.img.rotation = Math.sin(m.t * 0.8) * 0.15;
  m.rockT -= dt;
  if (m.rockT <= 0) { m.rockT = angry ? 2.1 : 3; dropRocks(s, k, angry ? 3 : 2); }
}

function dropRocks(s, k, n) {
  const g = s.g;
  for (let i = 0; i < n; i++) {
    const x = i === 0 ? k.clamp(g.cat.x, g.tx0 + 30, g.tx1 - 30) : k.rand(g.tx0 + 30, g.tx1 - 30);
    const z = { x, img: s.add.ellipse(x, g.ty + 2, 120, 26, 0xff3355, 0.35).setStrokeStyle(3, 0xff3355, 0.9).setDepth(6) };
    g.zones.push(z); k.tween({ targets: z.img, scaleX: 1.15, yoyo: true, repeat: -1, duration: 150 });
    k.after(950 + i * 120, () => {
      if (z.img.active) z.img.destroy(); g.zones = g.zones.filter((q) => q !== z);
      if (!g.moon || !g.moon.alive || g.phase !== 'boss') return;
      const r = s.add.image(g.moon.x, g.moon.y, 'rock').setDepth(18).setDisplaySize(52, 52);
      k.tween({ targets: r, x, y: g.ty - 26, duration: 230, ease: 'Quad.easeIn', onComplete: () => {
        r.destroy(); k.shake(0.01, 140); k.sfx('thud', { pitch: 0.8 });
        k.burst(x, g.ty - 10, { color: [0xcfc6a8, 0xffffff], count: 12, speed: 300 });
        const c = g.cat;
        if (g.phase === 'boss' && !g.fell && g.inv <= 0 && c.y > g.ty - 70 && Math.abs(c.x - x) < 62) {
          g.inv = 1.3; g.push = (c.x >= x ? 1 : -1) * 450;
          k.popText(c.x, c.y - 180, 'BONK!', { size: 40, color: '#ff5c7a' }); loseLife(s, k, 'Bonked by a moon rock.');
        }
        if (g.phase === 'boss' && g.items.filter((it) => !it.off).length < 6) spawnItem(s, k, 'rock', x, g.ty - 40);
      } });
    });
  }
  k.sfx('warning', { pitch: 1.2 });
}

function hitMoon(s, k) {
  const g = s.g, m = g.moon;
  m.hp--; m.cd = 0.35; g.moonBar.set(Math.max(0, m.hp / m.max));
  k.hitstop(70); k.shake(0.02, 220); k.sfx('boom', { pitch: 1.2 }); k.sfx('hit', { pitch: 0.8 });
  m.img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
  s.time.delayedCall(70, () => { if (m.img.active) { m.img.setTintMode(Phaser.TintModes.MULTIPLY); m.img.setTint(m.hp <= 4 ? 0xffb0a0 : 0xffffff); } });
  k.burst(m.x, m.y, { color: [0xfff2b0, 0xffffff, 0xcfc6a8], count: 22, speed: 500, size: 12 });
  k.addScore(Math.round(300 * g.zoomies), m.x, m.y - 120, { color: '#fff2b0' });
  k.popText(m.x, m.y + 130, m.hp > 0 ? `${m.hp} LEFT` : 'BYE MOON', { size: 34, color: '#fff2b0' });
  m.t += 0.6;
  if (m.hp === 4) k.announce('THE MOON IS MAD', 'More rocks. Faster.', { color: '#ff9aa8', hold: 800, sound: 'warning' });
  if (m.hp <= 0) moonDown(s, k);
}

function moonDown(s, k) {
  const g = s.g, m = g.moon; m.alive = false; g.phase = 'won';
  g.zones.forEach((z) => { if (z.img.active) z.img.destroy(); }); g.zones = [];
  k.hitstop(160); k.slowmo(0.3, 1400); k.flash(0xffffff, 300); k.shake(0.045, 900); k.sfx('explode');
  k.ring(m.x, m.y, 0xfff2b0, 500, 900);
  k.burst(m.x, m.y, { color: [0xfff2b0, 0xffffff, 0xffd84d], count: 90, speed: 1000, size: 18 });
  const dir = g.facing || 1;
  k.tween({ targets: m.img, x: dir > 0 ? k.W + 400 : -400, y: -500, angle: 900 * dir, scale: m.img.scale * 0.35, duration: 1700, ease: 'Cubic.easeIn' });
  g.moonBar.destroy(); g.moonLabel.destroy();
  const bonus = 3000 + g.lives * 500; k.addScore(bonus);
  k.announce('MOON: KNOCKED OFF', `+${bonus} · Cats Always Take Everything`, { color: '#ffe14d', hold: 1600, sound: 'win' });
  k.mark('moon-down');
  k.after(2600, () => k.win({
    title: 'COSMIC LOAF',
    reason: `The Moon is gone. ${g.knocked} things knocked off · ${g.lives}/9 lives left`,
    share: `CATE knocked the MOON out of the sky in ${Math.floor(k.time / 60)}:${String(Math.floor(k.time % 60)).padStart(2, '0')} with ${g.lives}/9 lives left (${k.score} pts) in KNOCK IT OFF. Cats Always Take Everything. Your turn.`,
  }));
}

// ───────────── lives ─────────────
function startFall(s, k) {
  const g = s.g; g.fell = true; g.vx = 0; g.push = 0;
  k.sfx('whoosh', { pitch: 0.5 });
  k.popText(k.clamp(g.cat.x, 80, k.W - 80), g.ty - 150, k.pick(['NOOO!', 'MRRRAOW!', 'NOT THE FLOOR!']), { size: 38, color: '#ff9aa8' });
  k.after(850, () => { if (g.phase === 'dead') return; loseLife(s, k, 'Fell off the table.'); if (g.lives > 0) respawn(s, k); });
}

function respawn(s, k) {
  const g = s.g, c = g.cat;
  g.fell = false; c.x = k.cx; c.y = g.ty - 520; c.vy = 0; g.vx = 0; g.push = 0; g.inv = 1.5; c.rotation = 0; g.ground = false; g.air = 1;
  k.sfx('pop');
}

function loseLife(s, k, why) {
  const g = s.g;
  if (k.test && k.test.god) { g.inv = 1; k.mark('hurt', why); return; }
  g.lives = Math.max(0, g.lives - 1); k.setLives(g.lives);
  k.shake(0.02, 260); k.flash(0xff3355, 140); k.sfx('hit', { pitch: 0.6 }); k.mark('hurt', why);
  if (g.lives <= 0) { gameOver(s, k, why); return; }
  k.popText(k.cx, g.ty - 330, g.lives === 1 ? 'LAST LIFE!' : `${g.lives} LIVES LEFT`, { size: 40, color: '#ff9aa8' });
}

function gameOver(s, k, why) {
  const g = s.g; if (g.phase === 'dead' || g.phase === 'won') return;
  g.phase = 'dead';
  const W = WORLDS[g.world];
  k.sfx('lose');
  k.over({
    title: COPY.ranks[g.world] || 'HOUSE CAT',
    reason: `${why} Reached the ${W.name} · ${g.knocked} things knocked off`,
    share: `My CATE knocked ${g.knocked} things off the table and reached the ${W.name} in KNOCK IT OFF (${k.score} pts). Can yours reach the Moon?`,
    revive: { text: 'The ninth life is yours: +3 lives. Free, once.', then: () => {
      g.lives = 3; k.setLives(3);
      const cleared = g.clearedKey === g.builtFor && !(g.moon && g.moon.alive);
      g.phase = g.moon && g.moon.alive ? 'boss' : cleared ? 'clear' : 'play';
      respawn(s, k);
      if (g.phase === 'play') g.time = Math.max(g.time, 15);
      if (g.phase === 'clear') k.after(600, () => advance(s, k));
      k.announce('NINTH LIFE!', 'back on the table', { color: '#ffe14d', hold: 700 });
    } },
  });
}

// ───────────── art ─────────────
function pose(s, k, name, force) {
  const g = s.g, key = k.art(name) || g.catKey;
  if (!force && g.cat.texture.key === key) return;
  g.cat.setTexture(key); g.cat.setScale(g.catH / Math.max(g.cat.width, g.cat.height));
}

function makeArt(s, k) {
  WORLDS.forEach((W, i) => k.texture(`bgf-${i}`, 64, 128, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, W.sky[0]); gr.addColorStop(1, W.sky[1]);
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    if (W.style === 'space') { c.fillStyle = '#ffffff'; for (let j = 0; j < 40; j++) c.fillRect((j * 37) % w, (j * 71) % h, 1, 1); }
  }));
  k.texture('spray', 90, 130, (c) => {
    c.fillStyle = '#4fa8ff'; c.beginPath(); c.roundRect(18, 40, 54, 86, 14); c.fill();
    c.strokeStyle = '#1a3a6e'; c.lineWidth = 4; c.stroke();
    c.fillStyle = '#ffffff'; c.fillRect(30, 10, 30, 34); c.fillStyle = '#ff5c7a'; c.fillRect(58, 14, 28, 12);
    c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(26, 50, 10, 60);
  });
  k.texture('roomba', 120, 40, (c, w, h) => {
    c.fillStyle = '#2b2d3a'; c.beginPath(); c.ellipse(w / 2, h / 2 + 4, w / 2 - 2, h / 2 - 6, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#8a8fa8'; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 8, h / 2 - 10, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#7dff9a'; c.beginPath(); c.arc(w / 2, h / 2 - 2, 5, 0, Math.PI * 2); c.fill();
  });
  k.texture('rock', 64, 64, (c, w) => {
    c.fillStyle = '#b8b098'; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 3, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#5a5444'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#8f8872'; [[22, 24, 7], [40, 38, 9], [26, 44, 5]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); });
  });
  k.texture('moonf', 220, 220, (c, w) => {
    const gr = c.createRadialGradient(w * 0.4, w * 0.35, 10, w / 2, w / 2, w / 2);
    gr.addColorStop(0, '#fffbe0'); gr.addColorStop(0.7, '#f3e3a0'); gr.addColorStop(1, '#c9b46a');
    c.fillStyle = gr; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 4, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(160,140,80,0.45)'; [[60, 70, 18], [150, 60, 12], [140, 150, 22], [70, 150, 10]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); });
    c.strokeStyle = '#6a5a2a'; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.arc(80, 105, 16, 0.2, Math.PI - 0.2); c.stroke();
    c.beginPath(); c.arc(140, 105, 16, 0.2, Math.PI - 0.2); c.stroke();
    c.beginPath(); c.arc(110, 145, 10, 0.3, Math.PI - 0.3); c.stroke();
  });
}
