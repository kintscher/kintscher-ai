// PAPER BAG HEIST: ZCAT robs PENGU's iceberg gala. Drag to sneak, let go to hide as a paper bag. Loot makes the bag bigger and
// more suspicious; the diamond fish trips the alarm and a wave of butlers belly-slides after you down PENGU's chart.
const CONTENT = {
  copy: {
    spotted: ['SPOTTED!', 'HEY, YOU!', 'THIEF!'], sniff: ['…trash?', 'who left this?', 'hmm…'], bigbag: ['THAT BAG IS HUGE…', 'is it… moving?'],
    kick: ['KICKED!', 'BONK!', 'OOF!'], caviar: ['CAVIAR!', 'FANCY!', 'NOM'], egg: ['GOLDEN EGG!', 'SHINY!', 'MINE!'],
  },
  pts: { caviar: 100, egg: 500, fish: 3000, floor: 1000, clean: 500 },
  grow: { caviar: 0.05, egg: 0.12 },
  ranks: [[0, 'PAPER BAG'], [3000, 'ALLEY CAT'], [8000, 'SILK PAWS'], [15000, 'PHANTOM ZCAT'], [26000, 'LEGENDARY ANON']],
  floors: [
    { name: 'THE BALLROOM', sub: 'Grab the golden egg. Let go to hide.',
      tables: [['ice-table', 0.28, 0.45], ['ice-table', 0.72, 0.45], ['champagne', 0.5, 0.68]],
      guards: [{ path: [[0.1, 0.22], [0.9, 0.22]], sp: 85 }, { path: [[0.9, 0.58], [0.1, 0.58]], sp: 70 }],
      loot: [['egg', 0.5, 0.36], ['caviar', 0.12, 0.4], ['caviar', 0.88, 0.4], ['caviar', 0.3, 0.8], ['caviar', 0.7, 0.8], ['caviar', 0.5, 0.1]] },
    { name: 'CHAMPAGNE HALL', sub: 'Red-tie butlers kick bags. Move away!',
      tables: [['champagne', 0.25, 0.35], ['champagne', 0.75, 0.35], ['ice-table', 0.3, 0.66], ['ice-table', 0.7, 0.66]],
      guards: [{ path: [[0.1, 0.18], [0.9, 0.18]], sp: 95 }, { path: [[0.5, 0.3], [0.5, 0.75]], sp: 80, kicker: true }, { path: [[0.9, 0.5], [0.1, 0.5]], sp: 90 }],
      loot: [['egg', 0.12, 0.35], ['egg', 0.88, 0.66], ['caviar', 0.5, 0.1], ['caviar', 0.88, 0.35], ['caviar', 0.12, 0.66], ['caviar', 0.5, 0.88]] },
    { name: 'ICE GALLERY', sub: 'The head butler never blinks.',
      tables: [['ice-sculpture', 0.2, 0.3], ['ice-sculpture', 0.8, 0.3], ['ice-sculpture', 0.2, 0.7], ['ice-sculpture', 0.8, 0.7]],
      guards: [{ chief: true, at: [0.5, 0.42] }, { sleep: true, at: [0.86, 0.88] }, { path: [[0.1, 0.13], [0.9, 0.13]], sp: 100, kicker: true }, { path: [[0.08, 0.5], [0.08, 0.86], [0.38, 0.86]], sp: 90 }],
      loot: [['egg', 0.2, 0.5], ['egg', 0.8, 0.5], ['egg', 0.5, 0.08], ['caviar', 0.36, 0.28], ['caviar', 0.64, 0.28], ['caviar', 0.5, 0.72]] },
    { name: 'THE VAULT', sub: 'Steal the giant diamond fish.', fish: [0.5, 0.25],
      tables: [['pedestal', 0.5, 0.25], ['ice-sculpture', 0.2, 0.58], ['ice-sculpture', 0.8, 0.58]],
      guards: [{ path: [[0.15, 0.1], [0.85, 0.1], [0.85, 0.42], [0.15, 0.42]], sp: 100, kicker: true }, { path: [[0.85, 0.42], [0.15, 0.42], [0.15, 0.1], [0.85, 0.1]], sp: 100 },
        { path: [[0.1, 0.76], [0.9, 0.76]], sp: 110, kicker: true }, { chief: true, at: [0.5, 0.58], len: 330 }],
      loot: [['egg', 0.08, 0.58], ['egg', 0.92, 0.58], ['caviar', 0.5, 0.88]] },
  ],
};
const ART = { caviar: 'caviar', egg: 'golden-egg', fish: 'diamond-fish' };
const LANES = [110, 235, 360, 485, 610];

FUSE.game({
  title: 'PAPER BAG HEIST',
  tagline: 'Just a paper bag. Definitely not a cat.',
  hint: 'Drag anywhere to sneak. Let go to freeze as a bag.',
  controls: 'stick',
  keys: 'WASD / arrows sneak · let go = hide as a bag',
  verbs: [{ does: 'move', touch: 'drag', key: 'ArrowLeft ArrowRight' }],
  font: 'bungee',
  background: 0x0a1530,
  music: 'tense',
  cover: 'cover',
  meta: {
    medals: [3000, 8000, 15000, 26000],
    line: (sv) => (sv.fish ? `DIAMOND FISH STOLEN ×${sv.fish}` : `BEST FLOOR ${sv.floor || 1}/4`),
  },

  create(s, k) {
    const R = { x0: 30, x1: k.W - 30, y0: 300, y1: k.H - 40 };
    s.g = { R, phase: 'camp', floor: 0, guards: [], items: [], tables: [], lives: 3, invuln: 0, bag: 0, eggs: 0, eggsNeed: 0, doorOpen: false,
      score: 0, loot: { caviar: 0, egg: 0, fish: 0 }, vx: 0, vy: 0, hidden: true, frameT: 0, frame: 1, grace: 0, transition: false, speed: 300,
      combo: 0, comboT: 0, sl: null, bigWarned: false, hurtHere: false, extra: [] };
    const g = s.g;
    makeArt(s, k);
    k.bg('gradient', { color: 0x14254f, color2: 0x060c1e });
    const fk = k.art('floor') || 'fb-floor';
    g.bgTile = s.add.tileSprite(k.cx, (R.y0 + R.y1) / 2, R.x1 - R.x0, R.y1 - R.y0, fk).setDepth(-20);
    if (k.art('floor')) g.bgTile.setTileScale(0.5);
    g.bgTile.setTint(0x6f7fa8); // dimmer gala floor: flashlight cones and loot pop
    g.walls = s.add.graphics().setDepth(-10);
    g.cones = s.add.graphics().setDepth(3);
    g.shadow = s.add.ellipse(k.cx, R.y1 - 30, 70, 20, 0x000000, 0.35).setDepth(4);
    g.hero = s.add.image(k.cx, R.y1 - 60, bagKey(s, k)).setDepth(20);
    sz(g.hero, 80);
    k.player(g.hero);
    // HUD
    g.floorText = k.hud(k.text(40, 160, 'FLOOR 1/4', { size: 22, color: '#ffe9a0', originX: 0 }));
    g.lootText = k.hud(k.text(40, 198, '', { size: 20, color: '#ffffff', originX: 0, stroke: null }));
    // the bag meter sits on the loot row: on the floor row a long floor name ran into it
    k.hud(k.text(k.W - 230, 198, 'BAG', { size: 18, color: '#d9ae73', originX: 1 }));
    g.bagBar = k.bar(k.W - 220, 189, 180, 18, { color: 0xd9ae73 }); g.bagBar.set(0);
    g.ring = k.hud(s.add.circle(0, 0, 66).setStrokeStyle(4, 0xffffff, 0.25).setVisible(false), 900);
    g.knob = k.hud(s.add.circle(0, 0, 24, 0xffffff, 0.22).setVisible(false), 900);
    g.edge = k.hud(s.add.rectangle(k.cx, k.cy, k.W - 12, k.H - 12).setStrokeStyle(22, 0xff3b5c, 1).setAlpha(0), 920);
    k.setLives(3);
    drawWalls(s, k, false);
  },

  start(s, k) {
    const g = s.g, ch = k.coins[0] && k.coins[0].chain ? k.coins[0].chain.change24h : null;
    if (ch != null && ch > 0) { const b = Math.min(15, Math.round(ch)); g.speed *= 1 + b / 100; k.after(1600, () => k.popText(k.cx, k.H * 0.5, `${k.coins[0].symbol} +${ch.toFixed(1)}% TODAY: SNEAK SPEED +${b}%`, { size: 26, color: '#7dff9a', hold: 1200 })); }
    else if (ch != null) k.after(1600, () => k.popText(k.cx, k.H * 0.5, `${k.coins[0].symbol} ${ch.toFixed(1)}% TODAY: STAY CALM`, { size: 26, color: '#ffe9a0', hold: 1200 }));
    g.phase = 'sneak';
    buildFloor(s, k, 0);
    k.coach('heist-drag', 'DRAG TO SNEAK · LET GO = PAPER BAG', { arrow: 'up', y: k.H * 0.62, ms: 4500 });
  },

  autopilot(s, k) {
    const g = s.g, h = g.hero;
    if (g.phase === 'slide') {
      const sl = g.sl; let tx = k.cx;
      const near = sl.obs.filter((o) => o.kind === 'block' && o.img.y > h.y - 20 && o.img.y < h.y + 340);
      let best = 0, bs = -1e9;
      LANES.forEach((x, i) => { let sc = -Math.abs(x - h.x) * 0.01; near.forEach((o) => { if (Math.abs(o.img.x - x) < 100) sc -= 10; }); if (sc > bs) { bs = sc; best = i; } });
      tx = LANES[best];
      return { x: k.clamp((tx - h.x) / 60, -1, 1), y: 0 };
    }
    if (g.phase !== 'sneak') return { x: 0, y: 0 };
    const hunter = g.guards.find((gd) => (gd.state === 'chase' || gd.state === 'sniff' || gd.state === 'kick') && k.dist(gd, h) < 300);
    if (hunter) { const a = Math.atan2(h.y - hunter.y, h.x - hunter.x); return { x: Math.cos(a), y: Math.sin(a) }; }
    const danger = g.guards.some((gd) => !gd.sleep && k.dist(gd, h) < gd.len * 1.05 && Math.abs(wrap(Math.atan2(h.y - gd.y, h.x - gd.x) - gd.face)) < gd.half + 0.35);
    if (danger) return { x: 0, y: 0 };
    let t = null, bd = 1e9;
    g.items.forEach((it) => { if (!it.got) { const d = k.dist(it, h); if (d < bd) { bd = d; t = it; } } });
    if (!t && g.doorOpen) t = { x: k.cx, y: g.R.y0 + 20 };
    if (!t) return { x: 0, y: 0 };
    const d = Math.max(1, k.dist(t, h)); return { x: (t.x - h.x) / d, y: (t.y - h.y) / d };
  },

  update(s, k, dt) {
    const g = s.g;
    if (g.transition) return;
    if (g.phase === 'slide') return slideUpdate(s, k, dt);
    if (g.phase !== 'sneak') { drawCones(s, k); return; }
    g.invuln -= dt; g.grace -= dt; g.comboT -= dt; if (g.comboT <= 0) g.combo = 0;
    heroMove(s, k, dt);
    g.guards.forEach((gd) => guardStep(s, k, gd, dt));
    drawCones(s, k);
    for (const it of g.items) if (!it.got && !g.hidden && k.dist(it, g.hero) < it.r) grab(s, k, it);
    let dz = 0; g.guards.forEach((gd) => { dz = Math.max(dz, gd.sus, gd.state === 'chase' ? 1 : 0, gd.state === 'sniff' || gd.state === 'kick' ? 0.6 : 0); });
    g.edge.setAlpha(dz > 0.05 ? dz * (0.45 + Math.sin(k.time * 14) * 0.15) : 0);
    if (g.phase === 'sneak' && g.doorOpen && g.hero.y < g.R.y0 + 70 && Math.abs(g.hero.x - k.cx) < 90) nextFloor(s, k);
  },
});

// ───────────── helpers ─────────────
function T(k, name, fb) { return k.art(name) || fb; }
function sz(o, px) { o.setScale(px / Math.max(1, Math.max(o.width, o.height))); return o; }
function wrap(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
function turn(a, b, r) { const d = wrap(b - a); return a + Math.max(-r, Math.min(r, d)); }
function bagKey(s, k) { return s.g.bag > 0.5 ? T(k, 'bag-big', 'fb-bigbag') : T(k, 'bag-small', 'fb-bag'); }
function rankOf(sc) { let r = CONTENT.ranks[0][1]; CONTENT.ranks.forEach(([n, t]) => { if (sc >= n) r = t; }); return r; }
function addPts(s, k, n, x, y, color) { const g = s.g; g.score += n; k.setScore(Math.floor(g.score)); if (x != null) k.popText(x, y, `+${n}`, { size: 30, color: color || '#ffe14d' }); }
function updateHud(s, k) {
  const g = s.g;
  if (g.phase === 'slide') return;
  g.lootText.setText(`GOLDEN EGGS ${g.eggs}/${g.eggsNeed} · CAVIAR ${g.loot.caviar}`);
  g.bagBar.set(g.bag);
}

// ───────────── rooms ─────────────
function clearRoom(s) {
  const g = s.g;
  g.tables.forEach((t) => t.img.destroy()); g.tables = [];
  g.items.forEach((it) => { if (it.img.active) it.img.destroy(); }); g.items = [];
  g.guards.forEach((gd) => { gd.img.destroy(); gd.mark.destroy(); }); g.guards = [];
  g.extra.forEach((o) => o.destroy()); g.extra = [];
}

function buildFloor(s, k, i) {
  const g = s.g, F = CONTENT.floors[i], R = g.R;
  const P = (nx, ny) => ({ x: R.x0 + nx * (R.x1 - R.x0), y: R.y0 + ny * (R.y1 - R.y0) });
  clearRoom(s);
  g.floor = i; g.eggs = 0; g.eggsNeed = F.loot.filter((l) => l[0] === 'egg').length; g.doorOpen = false; g.hurtHere = false; g.grace = 1.4;
  F.tables.forEach(([kind, nx, ny]) => {
    const p = P(nx, ny), big = kind === 'ice-sculpture' ? 140 : 120;
    const im = sz(s.add.image(p.x, p.y, T(k, kind, g.fb[kind])), big).setDepth(10 + p.y / 100);
    g.tables.push({ x: p.x, y: p.y, r: kind === 'ice-sculpture' ? 44 : 52, img: im });
  });
  F.loot.forEach(([kind, nx, ny]) => addItem(s, k, kind, P(nx, ny)));
  if (F.fish) {
    const p = P(F.fish[0], F.fish[1]); addItem(s, k, 'fish', { x: p.x, y: p.y - 40 });
    const mc = k.coins[1] && k.coins[1].chain ? k.coins[1].chain.marketCap : null;
    const label = k.text(p.x, p.y + 80, mc ? `VAULT: $${k.fmt(mc)} ${k.coins[1].symbol} MCAP` : 'THE DIAMOND FISH', { size: 20, color: '#6cf2ff' }).setDepth(40);
    g.extra.push(label);
  }
  F.guards.forEach((d) => addGuard(s, k, d, P));
  g.hero.setPosition(k.cx, R.y1 - 60); g.vx = 0; g.vy = 0; setHidden(s, k, true, true);
  drawWalls(s, k, false);
  g.floorText.setText(`FLOOR ${i + 1}/4 · ${F.name}`);
  updateHud(s, k);
  k.setStage(i + 1, F.name, F.sub);
}

function addItem(s, k, kind, p) {
  // loot reads at a glance on the busy floor (Yannik, 16 Oct): bigger, and every piece has a bright glow and a pulsing ring
  const g = s.g, px = kind === 'fish' ? 150 : kind === 'egg' ? 94 : 80;
  const im = sz(s.add.image(p.x, p.y, T(k, ART[kind], g.fb[ART[kind]])), px).setDepth(kind === 'fish' ? 30 : 9);
  k.tween({ targets: im, y: p.y - 8, yoyo: true, repeat: -1, duration: 600 + k.rand(0, 300), ease: 'Sine.easeInOut' });
  const col = kind === 'fish' ? 0x6cf2ff : 0xffd23f;
  const glow = s.add.circle(p.x, p.y, px * 0.66, col, 0.34).setDepth(8); k.tween({ targets: glow, scale: 1.2, alpha: 0.14, yoyo: true, repeat: -1, duration: 700 }); g.extra.push(glow);
  const ring = s.add.circle(p.x, p.y, px * 0.66).setStrokeStyle(4, 0xffffff, 0.75).setDepth(8); k.tween({ targets: ring, scale: 1.35, alpha: 0, repeat: -1, duration: 1100 }); g.extra.push(ring);
  g.items.push({ kind, x: p.x, y: p.y, img: im, fx: [glow, ring], got: false, r: kind === 'fish' ? 115 : 58 });
}

function addGuard(s, k, d, P) {
  const g = s.g, pts = (d.path || [d.at]).map(([a, b]) => P(a, b)), p = pts[0];
  const gd = { x: p.x, y: p.y, pts, pi: 1 % pts.length, sp: d.sp || 0, kicker: !!d.kicker, chief: !!d.chief, sleep: !!d.sleep,
    len: d.len || (d.chief ? 380 : 250 + g.floor * 12), half: d.chief ? 0.33 : 0.5, face: Math.PI / 2, base: Math.PI / 2, ph: k.rand(0, 6),
    state: d.sleep ? 'sleep' : d.chief ? 'watch' : 'patrol', t: 0, sus: 0, cd: 0, frameT: 0, frame: 1, size: d.chief ? 135 : 104, lookBase: 0 };
  if (pts.length > 1) gd.face = Math.atan2(pts[1].y - p.y, pts[1].x - p.x);
  gd.img = s.add.image(p.x, p.y, T(k, 'guard-walk-1', g.fb.guard));
  sz(gd.img, gd.size);
  if (gd.kicker) gd.img.setTint(0xffc4c4);
  gd.mark = k.text(p.x, p.y - 80, '', { size: 44, color: '#ffe14d' }).setDepth(60);
  g.guards.push(gd);
}

function drawWalls(s, k, open) {
  const g = s.g, R = g.R, w = g.walls; w.clear();
  w.lineStyle(14, 0x1d3466, 1); w.strokeRoundedRect(R.x0 - 7, R.y0 - 7, R.x1 - R.x0 + 14, R.y1 - R.y0 + 14, 22);
  w.lineStyle(4, 0xd9b45a, 0.9); w.strokeRoundedRect(R.x0 - 1, R.y0 - 1, R.x1 - R.x0 + 2, R.y1 - R.y0 + 2, 18);
  w.fillStyle(open ? 0x7dff9a : 0x0a1230, 1); w.fillRoundedRect(k.cx - 80, R.y0 - 20, 160, 26, 10);
  if (open) { w.fillStyle(0x7dff9a, 0.16); w.fillRect(k.cx - 80, R.y0, 160, 110); }
}

function openDoor(s, k) {
  const g = s.g; g.doorOpen = true; drawWalls(s, k, true);
  const arrow = k.text(k.cx, g.R.y0 + 40, '▲ EXIT', { size: 30, color: '#7dff9a' }).setDepth(40);
  k.tween({ targets: arrow, y: g.R.y0 + 26, yoyo: true, repeat: -1, duration: 380 });
  g.extra.push(arrow);
  k.announce(g.floor === 3 ? 'EGGS SECURED' : 'DOOR OPEN', 'Sneak to the exit at the top', { color: '#7dff9a', hold: 800, sound: 'win' });
}

function nextFloor(s, k) {
  const g = s.g;
  if (g.floor >= 3) return;
  g.transition = true; k.sfx('whoosh');
  addPts(s, k, CONTENT.pts.floor * (g.floor + 1), k.cx, g.R.y0 + 140, '#7dff9a');
  if (!g.hurtHere) { addPts(s, k, CONTENT.pts.clean); k.popText(k.cx, g.R.y0 + 200, 'GHOST BONUS +500', { size: 30, color: '#6cf2ff' }); }
  k.save({ floor: Math.max(k.saved.floor || 1, g.floor + 2) });
  const fade = k.hud(s.add.rectangle(k.cx, k.cy, k.W, k.H, 0x000000, 0), 1500);
  k.tween({ targets: fade, fillAlpha: 1, duration: 240, onComplete: () => {
    buildFloor(s, k, g.floor + 1);
    k.tween({ targets: fade, fillAlpha: 0, duration: 260, onComplete: () => { fade.destroy(); g.transition = false; } });
  } });
}

// ───────────── hero ─────────────
function heroMove(s, k, dt) {
  const g = s.g, h = g.hero, R = g.R, st = k.input.stick, o = k.input.stickOrigin, mag = Math.hypot(st.x, st.y);
  g.ring.setVisible(!!o); g.knob.setVisible(!!o);
  if (o) { g.ring.setPosition(o.x, o.y); g.knob.setPosition(o.x + st.x * 66, o.y + st.y * 66); }
  g.vx += (st.x * g.speed - g.vx) * Math.min(1, dt * 12); g.vy += (st.y * g.speed - g.vy) * Math.min(1, dt * 12);
  h.x += g.vx * dt; h.y += g.vy * dt;
  const r = 34;
  h.x = k.clamp(h.x, R.x0 + r, R.x1 - r);
  h.y = k.clamp(h.y, R.y0 + (g.doorOpen && Math.abs(h.x - k.cx) < 90 ? 10 : r), R.y1 - r);
  for (const t of g.tables) { const dx = h.x - t.x, dy = h.y - t.y, d = Math.hypot(dx, dy), m = t.r + r; if (d < m && d > 0) { h.x = t.x + (dx / d) * m; h.y = t.y + (dy / d) * m; } }
  const wantHide = mag < 0.1 && !k.input.pointer.down;
  if (wantHide !== g.hidden) setHidden(s, k, wantHide);
  if (!g.hidden) {
    if (mag > 0.1) { g.frameT -= dt; if (g.frameT <= 0) { g.frameT = 0.14; g.frame = g.frame === 1 ? 2 : 1; h.setTexture(T(k, `cat-sneak-${g.frame}`, 'fb-cat')); sz(h, 100); } if (Math.abs(g.vx) > 20) h.setFlipX(g.vx < 0); }
    h.rotation = mag > 0.1 ? Math.sin(k.time * 16) * 0.08 : 0;
  } else h.rotation = 0;
  h.setDepth(10 + h.y / 100 + 0.05);
  h.setAlpha(g.invuln > 0 && Math.sin(k.time * 40) < 0 ? 0.4 : 1);
  g.shadow.setPosition(h.x, h.y + 40).setVisible(true);
}

function setHidden(s, k, on, silent) {
  const g = s.g, h = g.hero; g.hidden = on;
  if (on) {
    h.setTexture(bagKey(s, k)); sz(h, 78 + g.bag * 70); h.setFlipX(false);
    if (!silent) { k.burst(h.x, h.y, { color: [0xd9ae73, 0xffffff], count: 8, speed: 160, size: 8 }); k.sfx('pop', { pitch: 0.7 }); k.squash(h, { x: 1.25, y: 0.8, ms: 90 }); }
  } else {
    h.setTexture(T(k, 'cat-sneak-1', 'fb-cat')); sz(h, 100);
    if (!silent) k.sfx('whoosh', { pitch: 1.8 });
  }
}

function grab(s, k, it) {
  const g = s.g; it.got = true;
  (it.fx || []).forEach((o) => { s.tweens.killTweensOf(o); o.destroy(); }); // the glow goes with the loot
  k.tween({ targets: it.img, scale: it.img.scale * 1.8, alpha: 0, duration: 220, onComplete: () => it.img.destroy() });
  if (it.kind === 'fish') return alarm(s, k);
  g.combo++; g.comboT = 2.2;
  g.loot[it.kind]++; g.bag = Math.min(1, g.bag + CONTENT.grow[it.kind]);
  addPts(s, k, CONTENT.pts[it.kind] * (g.combo > 1 ? 1 + (g.combo - 1) * 0.25 : 1) | 0, it.x, it.y - 40);
  k.sfx('coin', { pitch: 1 + Math.min(8, g.combo) * 0.08 });
  k.popText(it.x, it.y - 90, k.pick(CONTENT.copy[it.kind]), { size: it.kind === 'egg' ? 36 : 26, color: it.kind === 'egg' ? '#ffd23f' : '#ffffff' });
  k.burst(it.x, it.y, { color: it.kind === 'egg' ? [0xffd23f, 0xffffff] : [0x333344, 0xffe9a0], count: it.kind === 'egg' ? 24 : 10, speed: 320 });
  if (it.kind === 'egg') { g.eggs++; k.ring(it.x, it.y, 0xffd23f, 120); if (g.eggs >= g.eggsNeed && !g.doorOpen && g.floor < 3) openDoor(s, k); }
  if (g.bag > 0.55 && !g.bigWarned) { g.bigWarned = true; k.announce('THE BAG IS BULGING', 'Every butler notices a big bag now', { color: '#d9ae73', hold: 1000, sound: 'warning' }); }
  updateHud(s, k);
}

function hurtHero(s, k, why, from) {
  const g = s.g;
  if (g.invuln > 0) return false;
  if (!(k.test && k.test.god)) g.lives--;
  k.setLives(Math.max(0, g.lives)); g.invuln = 1.8; g.hurtHere = true;
  k.shake(0.02, 260); k.flash(0xff2244, 140); k.sfx('hit', { pitch: 0.6 }); k.hitstop(70);
  k.mark('hurt', why);
  if (from && g.phase === 'sneak') {
    const a = Math.atan2(g.hero.y - from.y, g.hero.x - from.x); g.vx = Math.cos(a) * 900; g.vy = Math.sin(a) * 900;
    if (g.hidden && k.art('bag-kicked')) { g.hero.setTexture(k.art('bag-kicked')); sz(g.hero, 100); k.after(400, () => { if (g.hidden && g.phase === 'sneak') { g.hero.setTexture(bagKey(s, k)); sz(g.hero, 78 + g.bag * 70); } }); }
    k.tween({ targets: g.hero, angle: 360, duration: 380, onComplete: () => { g.hero.angle = 0; } });
  }
  if (g.lives <= 0) gameOver(s, k, why);
  return true;
}

function gameOver(s, k, why) {
  const g = s.g; if (g.phase === 'dead') return;
  g.deadFrom = g.phase; g.phase = 'dead';
  k.sfx('lose');
  if (k.art('cat-caught') && g.deadFrom === 'sneak') { g.hero.setTexture(k.art('cat-caught')); sz(g.hero, 110); }
  const sc = Math.floor(g.score), rank = rankOf(sc);
  k.after(800, () => k.over({
    title: rank,
    reason: `${why} · ${g.loot.egg} golden eggs · ${g.loot.caviar} caviar · ${g.nearMiss || 0} close calls${g.sl ? ` · slid ${Math.floor(g.sl.dist / 50)} m` : ` · floor ${g.floor + 1}/4`}`,
    share: `I stole ${g.loot.egg} golden eggs from PENGU's gala as a paper bag: ${sc} pts. Rank: ${rank}. Can you out-sneak me?`,
    icons: [{ key: T(k, 'golden-egg', g.fb['golden-egg']), n: g.loot.egg }, { key: T(k, 'caviar', g.fb.caviar), n: g.loot.caviar }],
    revive: { text: 'Back in the bag: +1 life. Free, once per heist.', then: () => {
      g.lives = 1; k.setLives(1); g.invuln = 2.5; g.phase = g.deadFrom;
      if (g.phase === 'sneak') { setHidden(s, k, true, true); g.guards.forEach((gd) => { if (!gd.sleep && !gd.chief) { gd.state = 'patrol'; } gd.sus = 0; gd.cd = 3; }); }
      else if (g.phase === 'slide') { const sl = g.sl; sl.gap = Math.max(sl.gap, 320); sl.obs = sl.obs.filter((o) => { if (o.img.y < sl.heroY + 450) { o.img.destroy(); return false; } return true; }); g.hero.setTexture(T(k, 'cat-ride', 'fb-cat')); sz(g.hero, 140); }
      k.announce('STILL ANON!', 'back in the heist', { color: '#7dff9a', hold: 700 });
    } },
  }));
}

// ───────────── guards ─────────────
function sees(g, gd, h, len, half) {
  const dx = h.x - gd.x, dy = h.y - gd.y, d = Math.hypot(dx, dy);
  if (d > len) return false; if (d < 1) return true;
  if (Math.abs(wrap(Math.atan2(dy, dx) - gd.face)) > half) return false;
  for (const t of g.tables) {
    const l2 = dx * dx + dy * dy; let u = ((t.x - gd.x) * dx + (t.y - gd.y) * dy) / l2; u = Math.max(0, Math.min(1, u));
    const px = gd.x + dx * u - t.x, py = gd.y + dy * u - t.y;
    if (u > 0.05 && u < 0.95 && px * px + py * py < (t.r * 0.85) ** 2) return false;
  }
  return true;
}

function walk(gd, tx, ty, sp, dt) {
  const dx = tx - gd.x, dy = ty - gd.y, d = Math.hypot(dx, dy);
  if (d < 6) return true;
  const st = Math.min(d, sp * dt); gd.x += (dx / d) * st; gd.y += (dy / d) * st;
  gd.face = turn(gd.face, Math.atan2(dy, dx), dt * 6); gd.moving = true;
  return false;
}

function spot(s, k, gd) {
  const g = s.g;
  if (gd.chief) {
    k.popText(gd.x, gd.y - 120, 'SEARCHLIGHT!', { size: 36, color: '#ff5c7a' }); gd.sus = 0;
    const helper = g.guards.filter((x) => !x.chief && !x.sleep).sort((a, b) => k.dist(a, g.hero) - k.dist(b, g.hero))[0];
    if (helper) { helper.state = 'chase'; helper.t = 3.2; }
    hurtHero(s, k, 'The head butler saw you.', gd); return;
  }
  gd.state = 'chase'; gd.t = 3.2; gd.sus = 0; k.mark('spotted');
  k.sfx('warning', { pitch: 1.2 }); k.popText(gd.x, gd.y - 120, k.pick(CONTENT.copy.spotted), { size: 40, color: '#ff5c7a' });
  k.squash(gd.img, { x: 0.8, y: 1.3, ms: 120 });
}

function guardStep(s, k, gd, dt) {
  const g = s.g, h = g.hero, d = k.dist(gd, h);
  gd.cd -= dt; gd.t -= dt; gd.moving = false;
  if (gd.state === 'sleep') {
    if (!g.hidden && d < 120 && g.invuln <= 0 && g.grace <= 0) { gd.sleep = false; k.popText(gd.x, gd.y - 100, 'WHA—!', { size: 36, color: '#ff5c7a' }); spot(s, k, gd); }
  } else if (gd.state === 'dizzy') { if (gd.t <= 0) gd.state = gd.chief ? 'watch' : 'patrol'; }
  else if (gd.state === 'watch') { gd.face = gd.base + Math.sin(k.time * 0.9 + gd.ph) * 1.3; }
  else if (gd.state === 'patrol') { const p = gd.pts[gd.pi]; if (walk(gd, p.x, p.y, gd.sp, dt)) { gd.state = 'look'; gd.t = 0.9; gd.lookBase = gd.face; } }
  else if (gd.state === 'look') { gd.face = gd.lookBase + Math.sin((0.9 - gd.t) * 7) * 0.55; if (gd.t <= 0) { gd.pi = (gd.pi + 1) % gd.pts.length; gd.state = 'patrol'; } }
  else if (gd.state === 'sniff') {
    if (g.hidden) { gd.tx = h.x; gd.ty = h.y; }
    walk(gd, gd.tx, gd.ty, gd.sp * 1.15 + 20, dt);
    if (Math.hypot(gd.tx - gd.x, gd.ty - gd.y) < 70) { gd.state = 'kick'; gd.t = 0.5; k.squash(gd.img, { x: 1.2, y: 0.85, ms: 200 }); k.sfx('charge', { pitch: 1.6 }); }
    else if (gd.t <= 0) { gd.state = 'patrol'; gd.cd = 3; }
  } else if (gd.state === 'kick') {
    if (gd.t <= 0) {
      k.sfx('whoosh', { pitch: 1.2 });
      if (k.dist(gd, h) < 95) { k.popText(h.x, h.y - 80, k.pick(CONTENT.copy.kick), { size: 40, color: '#ff5c7a' }); k.sfx('thud'); hurtHero(s, k, 'A butler kicked your bag.', gd); }
      else k.popText(gd.x, gd.y - 100, 'huh.', { size: 26, color: '#ffffff' });
      gd.state = 'look'; gd.t = 1.2; gd.lookBase = gd.face; gd.cd = 4;
    }
  } else if (gd.state === 'chase') {
    walk(gd, h.x, h.y, 245, dt);
    if (d < 58 && g.invuln <= 0) { hurtHero(s, k, 'A butler tackled you.', gd); gd.state = 'dizzy'; gd.t = 1.4; }
    if (gd.t <= 0) gd.state = 'patrol';
  }
  // detection
  const active = g.grace <= 0 && g.invuln <= 0 && (gd.state === 'patrol' || gd.state === 'look' || gd.state === 'sniff' || gd.state === 'watch');
  if (active && !g.hidden && (d < 60 || sees(g, gd, h, gd.len, gd.half))) {
    gd.sus += dt * (d < gd.len * 0.5 ? 3.6 : 2.1);
    if (gd.sus >= 1) spot(s, k, gd);
  } else gd.sus = Math.max(0, gd.sus - dt * 0.6);
  // a flashlight sweeping over your hidden bag: the tense near miss pays
  const lit = active && g.hidden && gd.state !== 'sniff' && sees(g, gd, h, gd.len, gd.half);
  if (lit && !gd.passed) { gd.passed = true; addPts(s, k, 50); g.nearMiss = (g.nearMiss || 0) + 1; k.popText(h.x, h.y - 90, 'SHHH… +50', { size: 28, color: '#9fe8ff' }); k.sfx('tick', { pitch: 1.4 }); k.squash(h, { x: 1.1, y: 0.9, ms: 80 }); }
  else if (!lit && gd.passed && !(g.hidden && sees(g, gd, h, gd.len + 40, gd.half + 0.1))) gd.passed = false;
  if (active && g.hidden && gd.cd <= 0 && !gd.chief && gd.state !== 'sniff') {
    const reach = gd.kicker ? gd.len * (0.45 + g.bag * 0.45) : g.bag > 0.55 ? gd.len * (g.bag - 0.25) : 0;
    if (reach > 0 && sees(g, gd, h, reach, gd.half + 0.1)) {
      gd.state = 'sniff'; gd.t = 3; gd.tx = h.x; gd.ty = h.y; k.sfx('blip', { pitch: 0.8 });
      k.popText(gd.x, gd.y - 110, k.pick(gd.kicker ? CONTENT.copy.sniff : CONTENT.copy.bigbag), { size: 26, color: '#ffe14d' });
    }
  }
  // visuals
  gd.frameT -= dt; if (gd.moving && gd.frameT <= 0) { gd.frameT = 0.2; gd.frame = gd.frame === 1 ? 2 : 1; }
  let n = gd.frame === 1 ? 'guard-walk-1' : 'guard-walk-2';
  if (gd.chief) n = 'guard-chief'; if (gd.state === 'sleep') n = 'guard-sleep'; else if (gd.state === 'dizzy') n = 'guard-dizzy';
  else if (gd.state === 'chase' || gd.state === 'alert') n = 'guard-alert'; else if (gd.state === 'kick') n = 'guard-kick';
  const key = k.art(n) || k.art('guard-walk-1') || (gd.state === 'dizzy' ? g.fb.guardScared : g.fb.guard);
  if (gd.img.texture.key !== key) { gd.img.setTexture(key); sz(gd.img, gd.size); }
  gd.img.setPosition(gd.x, gd.y + (gd.moving ? Math.abs(Math.sin(k.time * 12)) * -5 : 0)).setDepth(10 + gd.y / 100);
  gd.img.setFlipX(Math.cos(gd.face) < -0.1);
  gd.img.rotation = gd.moving ? Math.sin(k.time * 12) * 0.08 : 0;
  const m = gd.state === 'chase' ? '!' : gd.state === 'sniff' || gd.state === 'kick' ? '?' : gd.state === 'sleep' ? 'z' : gd.sus > 0.08 ? '?' : '';
  gd.mark.setText(m).setPosition(gd.x, gd.y - gd.size * 0.7).setColor(gd.state === 'chase' ? '#ff3b5c' : gd.state === 'sleep' ? '#9fe8ff' : '#ffe14d').setAlpha(m === '?' && gd.state !== 'sniff' && gd.state !== 'kick' ? 0.4 + gd.sus * 0.6 : 1);
}

function drawCones(s, k) {
  const g = s.g, c = g.cones; c.clear();
  for (const gd of g.guards) {
    if (gd.state === 'sleep' || gd.state === 'dizzy') continue;
    const col = gd.state === 'chase' ? 0xff3b5c : gd.sus > 0.05 || gd.state === 'sniff' || gd.state === 'kick' ? 0xffa53c : gd.chief ? 0xfff2b0 : 0xffe9a0;
    c.fillStyle(col, 0.24 + gd.sus * 0.22 + (gd.chief ? 0.06 : 0));
    c.slice(gd.x, gd.y, gd.len, gd.face - gd.half, gd.face + gd.half, false); c.fillPath();
    c.fillStyle(col, 0.16); c.slice(gd.x, gd.y, gd.len * 0.5, gd.face - gd.half, gd.face + gd.half, false); c.fillPath();
    c.lineStyle(3, col, 0.55); c.slice(gd.x, gd.y, gd.len, gd.face - gd.half, gd.face + gd.half, false); c.strokePath();
  }
}

// ───────────── the alarm and the great escape ─────────────
function alarm(s, k) {
  const g = s.g, h = g.hero; g.phase = 'alarm'; g.loot.fish++;
  addPts(s, k, CONTENT.pts.fish, h.x, h.y - 120, '#6cf2ff');
  k.save({ fish: (k.saved.fish || 0) + 1, floor: 4 }); k.mark('boss', 'alarm');
  k.hitstop(140); k.flash(0xff2244, 320); k.shake(0.035, 900); k.slowmo(0.3, 900); k.sfx('explode'); k.sfx('warning');
  k.announce('ALARM!!!', 'The bag ripped! RIDE THE FISH!', { color: '#ff3b5c', hold: 1400, sound: 'warning' });
  k.burst(h.x, h.y, { color: [0xd9ae73, 0xffd23f, 0x6cf2ff, 0xffffff], count: 70, speed: 700, size: 14 });
  h.setTexture(T(k, 'cat-ride', 'fb-cat')); sz(h, 140);
  g.guards.forEach((gd) => { if (gd.state !== 'sleep' || true) { gd.state = 'alert'; gd.mark.setText('!').setColor('#ff3b5c').setAlpha(1); const key = k.art('guard-alert') || g.fb.guard; gd.img.setTexture(key); sz(gd.img, gd.size); k.squash(gd.img, { x: 0.8, y: 1.3, ms: 150 }); } });
  g.siren = k.hud(s.add.rectangle(k.cx, k.cy, k.W, k.H, 0xff0033, 0), 930);
  k.tween({ targets: g.siren, fillAlpha: 0.14, yoyo: true, repeat: -1, duration: 260 });
  [80, k.W - 80].forEach((x) => { const a = k.hud(sz(s.add.image(x, 270, T(k, 'alarm', g.fb.alarm)), 70), 931); k.tween({ targets: a, angle: 360, repeat: -1, duration: 600 }); });
  k.after(1900, () => startSlide(s, k));
}

function startSlide(s, k) {
  const g = s.g, h = g.hero;
  clearRoom(s); g.cones.clear(); g.walls.clear(); g.edge.setAlpha(0); g.bgTile.setVisible(false); g.shadow.setVisible(false); g.ring.setVisible(false); g.knob.setVisible(false);
  const fk = k.art('floor') || 'fb-floor';
  g.slideBg = s.add.tileSprite(k.cx, k.cy, k.W, k.H, fk).setDepth(-19).setTint(0xd6f2ff);
  if (k.art('floor')) g.slideBg.setTileScale(0.5);
  const banks = s.add.graphics().setDepth(-5);
  banks.fillStyle(0xffffff, 0.9); banks.fillRect(0, 0, 40, k.H); banks.fillRect(k.W - 40, 0, 40, k.H);
  banks.fillStyle(0xbfeaff, 0.6); banks.fillRect(40, 0, 12, k.H); banks.fillRect(k.W - 52, 0, 12, k.H);
  const heroY = Math.max(k.H * 0.56, 660);
  const cs = k.coins[1] && k.coins[1].chain && k.coins[1].chain.candles && k.coins[1].chain.candles.length ? k.coins[1].chain.candles : Array.from({ length: 48 }, (_, i) => ({ c: 0.5 + Math.sin(i * 0.4) * 0.4 }));
  g.sl = { t: 0, dist: 0, speed: 560, mul: 1, gap: 400, obs: [], nextT: 1, lastFree: 2, heroY, chasers: [], cs, lines: [] };
  h.setTexture(T(k, 'cat-ride', 'fb-cat')); sz(h, 140); h.setPosition(k.cx, heroY).setDepth(25).setAlpha(1); h.angle = 0; g.vx = 0;
  const gk = k.art('guard-slide') || g.fb.guard;
  for (let i = 0; i < 9; i++) { const c = sz(s.add.image(0, 0, gk), 82).setDepth(28).setAlpha(0.75); c.row = 1; c.bx = 70 + i * 72.5; g.sl.chasers.push(c); }
  for (let i = 0; i < 7; i++) { const c = sz(s.add.image(0, 0, gk), 112).setDepth(30); c.row = 0; c.bx = 90 + i * 90; c.setFlipY(true); g.sl.chasers.push(c); }
  if (k.art('guard-slide')) g.sl.chasers.forEach((c) => { c.setFlipY(false); c.rotation = 0; });
  g.floorText.setText('THE GREAT ESCAPE');
  g.lootText.setText('');
  g.butlerText = k.hud(k.text(k.cx, 236, '×100 BUTLERS', { size: 24, color: '#ff5c7a' }), 1000);
  g.chartG = k.hud(s.add.graphics(), 1000);
  g.chartLbl = k.hud(k.text(k.W - 175, 205, `${k.coins[1] ? k.coins[1].symbol : 'PENGU'} 48H CHART = THE SLOPE`, { size: 13, color: '#cfe8ff', stroke: null }), 1000);
  g.phase = 'slide'; k.music('drive');
  k.setStage(5, 'THE GREAT ESCAPE', 'Steer around the ice. Stay ahead!');
  k.coach('heist-steer', 'DRAG ← → TO STEER', { arrow: 'right', y: heroY + 160, ms: 3000 });
}

function slideUpdate(s, k, dt) {
  const g = s.g, sl = g.sl, h = g.hero;
  g.invuln -= dt; sl.t += dt;
  const n = sl.cs.length, idx = Math.floor(sl.dist / 700) % n, prev = sl.cs[(idx - 1 + n) % n], cur = sl.cs[idx];
  const slope = ((prev && prev.c) || 0) - ((cur && cur.c) || 0);
  sl.mul += (k.clamp(1 + slope * 2.5, 0.85, 1.3) - sl.mul) * Math.min(1, dt * 2);
  const sp = Math.min(1150, 560 + sl.t * 9) * sl.mul; sl.dist += sp * dt;
  g.score += (sp * dt) / 12; k.setScore(Math.floor(g.score));
  g.lootText.setText(`${Math.floor(sl.dist / 50)} m · SLOPE ${slope > 0.02 ? 'STEEP ▼' : slope < -0.02 ? 'UPHILL ▲' : 'FLAT'}`);
  const st = k.input.stick;
  g.vx += (st.x * 640 - g.vx) * Math.min(1, dt * 10);
  h.x = k.clamp(h.x + g.vx * dt, 70, k.W - 70);
  h.y = sl.heroY + Math.sin(sl.t * 6) * 4; h.rotation = (g.vx / 640) * 0.25;
  h.setAlpha(g.invuln > 0 && Math.sin(k.time * 40) < 0 ? 0.4 : 1);
  g.slideBg.tilePositionY += (sp * dt) / (g.slideBg.tileScaleY || 1);
  if (k.chance(dt * 18)) k.burst(h.x + k.rand(-30, 30), h.y + 50, { color: [0xffffff, 0xbfeaff], count: 2, speed: 120, size: 6, angleMin: 60, angleMax: 120, life: 300 });
  sl.nextT -= dt;
  if (sl.nextT <= 0) { spawnRow(s, k); sl.nextT = Math.max(0.55, 1.1 - sl.t * 0.008); }
  sl.gap = Math.min(420, sl.gap + (14 - sl.t * 0.2) * dt);
  const chaserY = h.y - sl.gap;
  sl.obs = sl.obs.filter((o) => {
    o.img.y -= sp * dt;
    if (o.img.y < chaserY + 30) { if (o.kind === 'block') { k.burst(o.img.x, o.img.y, { color: [0xbfeaff, 0xffffff], count: 8, speed: 260, size: 8 }); k.sfx('hit', { pitch: 1.8 }); } o.img.destroy(); return false; }
    if (Math.hypot(o.img.x - h.x, o.img.y - h.y) < o.r + 40) {
      if (o.kind === 'block') {
        k.burst(o.img.x, o.img.y, { color: [0xbfeaff, 0xffffff, 0x6cf2ff], count: 22, speed: 450, size: 10 }); k.sfx('explode', { pitch: 1.4 });
        if (g.invuln <= 0) { sl.gap -= 70; k.popText(h.x, h.y - 100, 'CRASH!', { size: 40, color: '#ff5c7a' }); hurtHero(s, k, 'Crashed into the ice.'); }
      } else {
        g.loot[o.kind]++; addPts(s, k, CONTENT.pts[o.kind], o.img.x, o.img.y - 40, o.kind === 'egg' ? '#ffd23f' : '#ffffff');
        k.sfx('coin', { pitch: o.kind === 'egg' ? 1.5 : 1.2 }); if (o.kind === 'egg') { sl.gap = Math.min(420, sl.gap + 40); k.popText(h.x, h.y - 140, 'SPEED BOOST!', { size: 28, color: '#ffd23f' }); }
      }
      o.img.destroy(); return false;
    }
    return true;
  });
  sl.chasers.forEach((c, i) => {
    const y = Math.max(140, h.y - sl.gap - (c.row ? 80 : 0)) + Math.sin(sl.t * 8 + i) * 8;
    c.setPosition(c.bx + Math.sin(sl.t * 3 + i) * 14, y); if (k.art('guard-slide')) c.rotation = Math.PI / 2 + Math.sin(sl.t * 6 + i) * 0.1; else c.rotation = Math.sin(sl.t * 6 + i) * 0.15;
  });
  g.butlerText.setColor(sl.gap < 160 ? '#ff3b5c' : '#ffb0c0').setScale(sl.gap < 160 ? 1 + Math.sin(k.time * 14) * 0.08 : 1);
  if (Math.floor(sl.dist / 2500) > (sl.mile || 0)) { sl.mile = Math.floor(sl.dist / 2500); k.popText(k.cx, k.H * 0.4, `${sl.mile * 50} m!`, { size: 44, color: '#6cf2ff' }); k.sfx('levelup'); }
  drawChart(s, k, idx);
  if (sl.gap < 75 && g.phase === 'slide') {
    if (k.test && k.test.god) { sl.gap = 300; return; }
    k.shake(0.04, 600); k.sfx('boom', { pitch: 0.7 }); k.burst(h.x, h.y, { color: [0x111122, 0xffffff], count: 40, speed: 600 });
    sl.chasers.forEach((c) => k.tween({ targets: c, x: h.x + k.rand(-60, 60), y: h.y + k.rand(-40, 40), duration: 300 }));
    gameOver(s, k, 'The butlers caught up.');
  }
}

function spawnRow(s, k) {
  const g = s.g, sl = g.sl;
  const choices = [0, 1, 2, 3, 4].filter((l) => Math.abs(l - sl.lastFree) <= 1), free = k.pick(choices); sl.lastFree = free;
  const n = Math.min(3, 1 + Math.floor(sl.t / 18) + (k.chance(0.35) ? 1 : 0));
  const others = [0, 1, 2, 3, 4].filter((l) => l !== free).sort(() => k.rand() - 0.5).slice(0, n);
  others.forEach((l) => { const kind = k.pick(['ice-sculpture', 'ice-table', 'champagne']); const im = sz(s.add.image(LANES[l] + k.rand(-12, 12), k.H + 90, T(k, kind, g.fb[kind])), 115).setDepth(20); sl.obs.push({ img: im, r: 44, kind: 'block' }); });
  if (k.chance(0.55)) { const kind = k.chance(0.8) ? 'caviar' : 'egg'; const im = sz(s.add.image(LANES[free], k.H + 90, T(k, ART[kind], g.fb[ART[kind]])), kind === 'egg' ? 70 : 60).setDepth(21); sl.obs.push({ img: im, r: 55, kind }); }
}

function drawChart(s, k, idx) {
  const g = s.g, cs = g.sl.cs, G = g.chartG, w = 270, hgt = 40, x0 = k.W - 175 - w / 2, y0 = 150;
  G.clear(); G.fillStyle(0x000000, 0.35); G.fillRoundedRect(x0 - 10, y0 - 8, w + 20, hgt + 16, 10);
  G.lineStyle(3, 0x6cf2ff, 0.8); G.beginPath();
  cs.forEach((c, i) => { const x = x0 + (i / Math.max(1, cs.length - 1)) * w, y = y0 + hgt - (c.c || 0) * hgt; if (i) G.lineTo(x, y); else G.moveTo(x, y); });
  G.strokePath();
  const c = cs[idx] || cs[0]; G.fillStyle(0xffffff, 1); G.fillCircle(x0 + (idx / Math.max(1, cs.length - 1)) * w, y0 + hgt - (c.c || 0) * hgt, 7);
}

// ───────────── fallback art ─────────────
function makeArt(s, k) {
  const g = s.g;
  const bag = (key, big, cat) => k.texture(key, 128, 128, (c, w) => {
    const top = big ? 0.12 : 0.25, wid = big ? 0.42 : 0.3;
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(w / 2, w * 0.93, w * wid, w * 0.06, 0, 0, Math.PI * 2); c.fill();
    if (cat) { c.fillStyle = '#d9ae73'; [-1, 1].forEach((sd) => { c.beginPath(); c.moveTo(w / 2 + sd * w * 0.22, w * 0.3); c.lineTo(w / 2 + sd * w * 0.3, w * 0.1); c.lineTo(w / 2 + sd * w * 0.1, w * 0.26); c.fill(); }); }
    c.fillStyle = big ? '#c99a5c' : '#b98a52'; c.beginPath(); c.moveTo(w / 2 - w * wid * 0.85, w * top); c.lineTo(w / 2 + w * wid * 0.85, w * top); c.lineTo(w / 2 + w * wid, w * 0.9); c.lineTo(w / 2 - w * wid, w * 0.9); c.closePath(); c.fill();
    c.strokeStyle = '#6b4a22'; c.lineWidth = 5; c.stroke();
    c.fillStyle = '#e3bd85'; for (let i = 0; i < 6; i++) { const x = w / 2 - w * wid * 0.85 + (i * w * wid * 1.7) / 6; c.beginPath(); c.moveTo(x, w * top); c.lineTo(x + (w * wid * 1.7) / 12, w * top + 8); c.lineTo(x + (w * wid * 1.7) / 6, w * top); c.fill(); }
    if (big) { c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(w * 0.6, w * top + 2, 9, 0, Math.PI * 2); c.fill(); }
    if (cat) { [-1, 1].forEach((sd) => { c.fillStyle = '#111'; c.beginPath(); c.ellipse(w / 2 + sd * w * 0.1, w * 0.48, 9, 11, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#ffe14d'; c.beginPath(); c.arc(w / 2 + sd * w * 0.1, w * 0.49, 4, 0, Math.PI * 2); c.fill(); }); c.fillStyle = '#e8e2d8'; [-1, 1].forEach((sd) => { c.beginPath(); c.ellipse(w / 2 + sd * w * 0.18, w * 0.9, 10, 7, 0, 0, Math.PI * 2); c.fill(); }); }
  });
  bag('fb-bag', false, false); bag('fb-bigbag', true, false); bag('fb-cat', false, true);
  k.texture('fb-floor', 256, 256, (c, w) => {
    c.fillStyle = '#1d3a6e'; c.fillRect(0, 0, w, w);
    c.fillStyle = '#21457f'; c.fillRect(0, 0, w / 2, w / 2); c.fillRect(w / 2, w / 2, w / 2, w / 2);
    c.strokeStyle = 'rgba(217,180,90,0.45)'; c.lineWidth = 3; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w, w / 2); c.lineTo(w / 2, w); c.lineTo(0, w / 2); c.closePath(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(10, 10, 60, 6);
  });
  g.fb = {
    'ice-table': k.shape('circle', 128, 0xe8eefc), 'ice-sculpture': k.shape('diamond', 128, 0xbfeaff), champagne: k.shape('star', 128, 0xffe9a0),
    pedestal: k.shape('square', 128, 0x8a2a4a), caviar: k.shape('circle', 64, 0x262636), 'golden-egg': k.shape('circle', 64, 0xffd23f),
    'diamond-fish': k.shape('diamond', 128, 0x6cf2ff), alarm: k.shape('circle', 64, 0xff3b5c),
    guard: k.blob(0x23233a, 128, 'angry'), guardScared: k.blob(0x23233a, 128, 'scared'),
  };
}
