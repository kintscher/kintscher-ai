// GAS RAID: a FARTCOIN fan arena. Stand still to auto-fire, drag to dodge, full gas = a room-clearing rip.
const ROOMS = [
  { waves: [['paper', 'paper', 'paper', 'fud']] },
  { boss: 'paperking' },
  { waves: [['fud', 'jeet', 'paper', 'paper', 'jeet']] },
  { waves: [['bear', 'paper', 'fud', 'jeet', 'paper']] },
  { boss: 'minijeet' },
  { waves: [['jeet', 'fud', 'fud', 'paper'], ['bear', 'jeet', 'paper']] },
  { waves: [['bear', 'fud', 'jeet', 'jeet'], ['paper', 'paper', 'fud', 'fud']] },
  { waves: [['bear', 'bear', 'fud', 'jeet'], ['jeet', 'jeet', 'fud', 'paper']] },
  { waves: [['fud', 'fud', 'fud', 'bear'], ['bear', 'jeet', 'jeet', 'jeet', 'paper']] },
  { boss: 'bearmarket' },
];
const EN = {
  paper: { name: 'Paper Hand', hp: 22, speed: 90, dmg: 12, size: 78, color: 0xe8e8e8, pts: 25 },
  jeet: { name: 'Jeet', hp: 26, speed: 70, dmg: 16, size: 74, color: 0xff7fb0, pts: 40 },
  fud: { name: 'FUD Bat', hp: 20, speed: 70, dmg: 10, size: 76, color: 0x9b6bff, pts: 40 },
  bear: { name: 'Bear Brute', hp: 80, speed: 55, dmg: 22, size: 120, color: 0x8a5a3c, pts: 120 },
};
const BOSS = {
  paperking: { name: 'THE PAPER KING', hp: 280, size: 200, color: 0xe8e8e8, speed: 70 },
  minijeet: { name: 'THE GIANT JEET', hp: 650, size: 230, color: 0xff5ca8, speed: 80 },
  bearmarket: { name: 'THE BEAR MARKET', hp: 1600, size: 300, color: 0x8a4b2a, speed: 60 },
};
const UPS = [
  ['front', 'TWIN BEANS', '+1 bolt side by side', 'rare', 0x6cf2ff],
  ['speed', 'QUICK BEANS', 'Shoot faster', 'common', 0xffe14d],
  ['dmg', 'HEAVY BEANS', 'Bolts hit harder', 'common', 0xff5a3c],
  ['hp', 'IRON GUT', '+30 max HP, heal 30', 'common', 0x4cff7a],
  ['tank', 'BIG TANK', 'Gas fills faster', 'rare', 0x7dd94a],
  ['blast', 'MEGA RIP', 'Farts hit harder', 'epic', 0x7dd94a],
  ['pierce', 'STINK PIERCE', 'Bolts pass through', 'rare', 0xc9b98a],
  ['move', 'LIGHT FEET', 'Move faster', 'common', 0xffffff],
  ['diag', 'SPREAD', '+2 bolts at an angle', 'epic', 0x9b6bff],
  ['regen', 'DEEP BREATH', 'Heal 20 after every big rip', 'epic', 0x4cff7a],
];
const RANKS = ['SILENT BUT DEADLY', 'LIGHT TOOTER', 'WIND BREAKER', 'GAS GIANT', 'GAS LORD'];

FUSE.game({
  title: 'GAS RAID',
  tagline: 'Raid the rooms. Stand still. Rip one.',
  hint: 'Drag to dodge. Let go to auto-fire. Tap when the gas is full.',
  controls: 'stick',
  keys: 'WASD / arrows move · stand still to fire · Space rip the fart',
  verbs: [
    { does: 'move', touch: 'drag', key: 'ArrowLeft ArrowRight' },
    { does: 'mark', mark: 'gas-blast', touch: 'tap', key: 'Space' },
  ],
  font: 'luckiest',
  background: 0x2a2218,
  music: 'drive',
  cover: 'cover',
  meta: {
    currency: { name: 'BEANS', icon: 'gem' },
    upgrades: [
      { id: 'atk', title: 'ATTACK', desc: 'More damage', icon: 'gem', cost: [20, 45, 80, 120, 170] },
      { id: 'hp', title: 'GUT', desc: '+15 max HP', icon: 'gem', cost: [20, 45, 80, 120, 170] },
      { id: 'gas', title: 'GAS', desc: 'Gas fills faster', icon: 'gas', cost: [25, 55, 95, 140, 200] },
    ],
    line: (sv) => `CHAPTER ${sv.chapter || 1} · BEST ROOM ${sv.best || 0}/10`,
  },

  create(s, k) {
    const R = { x0: 40, x1: k.W - 40, y0: 320, y1: k.H - 60 };
    s.g = {
      R, phase: 'camp', room: 0, enemies: [], shots: [], bullets: [], wave: 0, waves: 0, pending: false,
      gas: 0, farts: 0, ripCd: 0, invuln: 0, atkT: 0, still: 0, markT: 0, chapter: 1, chMul: 1, kills: 0, beans: 0, boss: null, gate: false, ripT: 0,
      st: { hp: 100, maxHp: 100, speed: 380, atkEvery: 0.42, dmg: 12, front: 0, diag: 0, pierce: 0, gasGain: 0.06, blast: 1, regen: 0 },
      taken: {},
    };
    const g = s.g;
    if (!k.art('floor')) k.texture('stone-floor', 256, 256, (c, w) => {
      c.fillStyle = '#b8a77c'; c.fillRect(0, 0, w, w);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = (x + y) % 2 ? '#c9b98a' : '#bfae80'; c.fillRect(x * 64 + 3 + (y % 2) * 8, y * 64 + 3, 58, 58); }
      c.strokeStyle = 'rgba(80,110,50,0.4)'; c.lineWidth = 3; c.beginPath(); c.moveTo(20, 200); c.lineTo(70, 170); c.lineTo(90, 210); c.stroke();
    });
    const fl = s.add.tileSprite(k.cx, (R.y0 + R.y1) / 2, R.x1 - R.x0, R.y1 - R.y0, k.art('floor') || 'stone-floor').setDepth(-20);
    if (k.art('floor')) fl.setTileScale(0.6);
    g.floor = fl;
    g.walls = s.add.graphics().setDepth(-10);
    g.gateImg = s.add.image(k.cx, R.y0 - 30, k.art('gate') || k.shape('square', 100, 0x6b5d4a)).setDepth(-5);
    g.gateImg.setScale(130 / Math.max(g.gateImg.width, g.gateImg.height));
    drawWalls(s, k);
    g.heroKey = k.art('hero') || k.coins[0]?.key || k.shape('circle', 90, 0x111111);
    g.hero = s.add.image(k.cx, R.y1 - 120, g.heroKey).setDepth(20);
    g.hero.base = 110 / Math.max(g.hero.width, g.hero.height); g.hero.setScale(g.hero.base); g.hero.r = 32;
    g.heroSh = s.add.ellipse(g.hero.x, g.hero.y + 48, 80, 22, 0x000000, 0.3).setDepth(5);
    k.player(g.hero);
    g.bolt = k.shape('dot', 26, 0x7dd94a); g.ebul = k.shape('circle', 26, 0xff5a3c);
    g.gasKey = k.art('gas') || k.shape('circle', 80, 0x7dd94a);
    // HUD
    k.hud(k.text(40, 150, 'HP', { size: 24, color: '#ff6b6b', originX: 0 }));
    g.hpBar = k.bar(100, 140, k.W - 140, 22, { color: 0xff5c6c });
    g.hpText = k.hud(k.text(k.cx + 30, 141, '', { size: 18, color: '#ffffff', stroke: null }));
    k.hud(k.text(40, 188, 'GAS', { size: 24, color: '#7dd94a', originX: 0 }));
    g.gasBar = k.bar(100, 178, k.W - 140, 22, { color: 0x7dd94a });
    g.gasLbl = k.hud(k.text(k.cx + 30, 189, '', { size: 18, color: '#ffffff', stroke: null }));
    g.roomText = k.hud(k.text(k.W - 40, 142, 'ROOM 1/10', { size: 24, color: '#ffe14d', originX: 1 }));
    const ch = k.coins[0]?.chain?.change24h;
    g.leak = typeof ch === 'number' && ch < 0;
    if (g.leak) g.st.gasGain *= 1.1;
    g.chainText = k.hud(k.text(k.cx, 225, g.leak ? `GAS LEAK: ${k.coins[0].symbol} is down today · extra gas` : '', { size: 16, color: '#c9b98a', stroke: null }));
    g.ring = k.hud(s.add.circle(0, 0, 66).setStrokeStyle(4, 0xffffff, 0.25).setVisible(false), 900);
    g.knob = k.hud(s.add.circle(0, 0, 24, 0xffffff, 0.22).setVisible(false), 900);
    g.bars = s.add.graphics().setDepth(40);
    k.input.onTap(() => tapRip(s, k), { quick: true });
    hud(s, k);
  },

  start(s, k) {
    const g = s.g, st = g.st;
    st.dmg *= 1 + k.level('atk') * 0.08; st.maxHp += k.level('hp') * 15; st.hp = st.maxHp; st.gasGain *= 1 + k.level('gas') * 0.08;
    g.chapter = Math.max(1, k.saved.chapter || 1); g.chMul = 1 + (g.chapter - 1) * 0.4;
    hud(s, k); enterRoom(s, k, 0);
    k.coach('gas-still', 'LET GO TO SHOOT · DRAG TO DODGE', { arrow: 'tap', y: k.H * 0.6, ms: 3500 });
  },

  autopilot(s, k) {
    const g = s.g, h = g.hero;
    if (g.gas >= 1 && g.phase === 'fight') tapRip(s, k);
    if (g.phase === 'door') return { x: (k.cx - h.x) / 120, y: -1 };
    let dx = 0, dy = 0;
    for (const e of g.enemies) { if (!e.alive) continue; const d = k.dist(e, h) || 1; if (d < 200 + e.r) { dx += (h.x - e.x) / d; dy += (h.y - e.y) / d; } }
    for (const b of g.bullets) { const d = k.dist(b, h) || 1; if (d < 140) { dx += (h.x - b.x) / d * 1.5; dy += (h.y - b.y) / d * 1.5; } }
    if (Math.hypot(dx, dy) < 0.4) return { x: 0, y: 0 };
    dx += (k.cx - h.x) / 500; dy += ((g.R.y0 + g.R.y1) / 2 - h.y) / 500;
    return { x: dx, y: dy };
  },

  update(s, k, dt) {
    const g = s.g, h = g.hero, st = g.st, R = g.R;
    if (g.phase === 'camp' || g.phase === 'trans') return;
    const stick = k.input.stick, o = k.input.stickOrigin, mag = Math.hypot(stick.x, stick.y);
    g.ring.setVisible(!!o); g.knob.setVisible(!!o);
    if (o) { g.ring.setPosition(o.x, o.y); g.knob.setPosition(o.x + stick.x * 66, o.y + stick.y * 66); }
    const moving = mag > 0.1;
    h.x = k.clamp(h.x + stick.x * st.speed * dt, R.x0 + h.r, R.x1 - h.r);
    h.y = k.clamp(h.y + stick.y * st.speed * dt, R.y0 + h.r, R.y1 - h.r);
    if (moving) { g.still = 0; if (Math.abs(stick.x) > 0.1) h.setFlipX(stick.x < 0); h.rotation = Math.sin(k.time * 18) * 0.08; } else { g.still += dt; h.rotation = 0; }
    g.ripT -= dt;
    if (g.ripT <= 0 && k.art('hero') && h.texture.key !== k.art('hero')) h.setTexture(k.art('hero'));
    g.heroSh.setPosition(h.x, h.y + 48);
    g.invuln -= dt; g.ripCd -= dt; g.markT -= dt;
    h.setAlpha(g.invuln > 0 && Math.sin(k.time * 40) < 0 ? 0.4 : 1);
    h.setDepth(10 + h.y / 100);

    // stand still = fire
    g.atkT -= dt;
    const alive = g.enemies.filter((e) => e.alive);
    if (!moving && g.still > 0.06 && g.atkT <= 0 && alive.length && g.phase === 'fight') {
      const t = nearest(alive, h);
      g.atkT = st.atkEvery; volley(s, k, Math.atan2(t.y - h.y, t.x - h.x));
      if (g.markT <= 0) { k.mark('stand-fire'); g.markT = 1; }
    }
    // bolts
    g.shots = g.shots.filter((b) => {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.x < R.x0 || b.x > R.x1 || b.y < R.y0 || b.y > R.y1) b.life = 0;
      for (const e of g.enemies) {
        if (!e.alive || b.hit.has(e)) continue;
        if (Math.hypot(b.x - e.x, b.y - e.y) < e.r + 12) { b.hit.add(e); hit(s, k, e, st.dmg, true); if (!st.pierce) { b.life = 0; break; } }
      }
      if (b.life <= 0) { b.destroy(); return false; }
      return true;
    });
    // enemies
    for (const e of g.enemies) if (e.alive) { think(s, k, e, dt); e.setDepth(10 + e.y / 100); }
    g.enemies = g.enemies.filter((e) => { if (e.alive) return true; e.line?.destroy(); if (!e.flung) e.destroy(); return false; });
    // enemy bullets + the dodge
    g.bullets = g.bullets.filter((b) => {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || b.x < R.x0 - 30 || b.x > R.x1 + 30 || b.y < R.y0 - 30 || b.y > R.y1 + 30) { b.destroy(); return false; }
      const d = k.dist(b, h);
      if (d < h.r + 12) { hurt(s, k, b.dmg, b.src); b.destroy(); return false; }
      if (d < h.r + 70 && moving && !b.nm) { b.nm = true; dodge(s, k); }
      return true;
    });
    // waves
    if (g.phase === 'fight' && !g.pending && g.wave < g.waves && g.enemies.filter((e) => e.alive).length <= 1) spawnWave(s, k);
    if (g.phase === 'fight' && !g.pending && g.wave >= g.waves && !g.enemies.length) roomCleared(s, k);
    if (g.phase === 'door' && Math.abs(h.x - k.cx) < 90 && h.y < R.y0 + 90) nextRoom(s, k);
    // gas meter
    g.gasBar.set(Math.min(1, g.gas));
    const full = g.gas >= 1;
    g.gasLbl.setText(full ? 'FULL! TAP / SPACE TO RIP' : '').setColor(full ? (Math.sin(k.time * 12) > 0 ? '#ffffff' : '#7dd94a') : '#ffffff');
    drawBars(s, k);
  },
});

// ───────── rooms ─────────
function enterRoom(s, k, i) {
  const g = s.g, room = ROOMS[i];
  g.room = i; g.phase = 'fight'; g.gate = false; drawWalls(s, k);
  g.roomText.setText(`ROOM ${i + 1}/10`);
  g.floor.setTint(room.boss ? 0xffc0b0 : 0xffffff);
  g.wave = 0; g.waves = room.boss ? 0 : room.waves.length;
  k.music(room.boss ? 'tense' : 'drive');
  if (room.boss) {
    k.setStage(i + 1, '⚠ BOSS ROOM', `${BOSS[room.boss].name} · break its gas mask`);
    k.flash(0xff5a3c, 200); k.sfx('warning'); k.mark('boss-room');
    g.pending = true; k.after(1300, () => { spawnBoss(s, k, room.boss); g.pending = false; });
  } else {
    k.setStage(i + 1, `${g.chapter > 1 ? 'CH ' + g.chapter + ' · ' : ''}ROOM ${i + 1}`, i === 0 ? 'Every hit builds gas' : (i === 3 ? 'Boss next room' : null));
    g.pending = true; k.after(400, () => { g.pending = false; });
  }
}

function spawnWave(s, k) {
  const g = s.g, list = ROOMS[g.room].waves[g.wave++]; g.pending = true;
  if (g.waves > 1) k.popText(k.cx, g.R.y0 + 90, `WAVE ${g.wave}/${g.waves}`, { size: 40, color: '#ffe14d' });
  list.forEach((id, j) => k.after(j * 140, () => spawnEnemy(s, k, id)));
  k.after(list.length * 140 + 80, () => { g.pending = false; });
}

function roomCleared(s, k) {
  const g = s.g;
  if (g.room === ROOMS.length - 1) return;
  g.phase = 'wait';
  k.sfx('win'); k.popText(k.cx, g.R.y0 + 140, 'ROOM CLEAR', { size: 52, color: '#7dd94a' });
  g.bullets.forEach((b) => b.destroy()); g.bullets = [];
  k.after(500, () => offer(s, k));
}

function offer(s, k) {
  const g = s.g;
  if (k.state !== 'play') { k.after(300, () => offer(s, k)); return; }
  const pool = UPS.slice(), picks = [];
  while (picks.length < 3 && pool.length) picks.push(pool.splice(k.randInt(0, pool.length - 1), 1)[0]);
  k.choose(picks.map((u) => ({ title: u[1], desc: u[2], rarity: u[3], icon: k.shape('star', 64, u[4]) })), (i) => {
    apply(s, k, picks[i]); k.mark('room-upgrade');
    g.phase = 'door'; g.gate = true; drawWalls(s, k); k.sfx('levelup');
    k.popText(k.cx, g.R.y0 + 100, '▲ GATE OPEN ▲', { size: 40, color: '#7dd94a' });
    const rm = g.room; k.after(2500, () => { if (g.phase === 'door' && g.room === rm) nextRoom(s, k); });
  }, { title: 'PICK ONE', sub: 'Then walk through the gate' });
}

function apply(s, k, u) {
  const st = s.g.st, id = u[0]; s.g.taken[id] = (s.g.taken[id] || 0) + 1;
  if (id === 'front') st.front++; else if (id === 'speed') st.atkEvery *= 0.75; else if (id === 'dmg') st.dmg *= 1.3;
  else if (id === 'hp') { st.maxHp += 30; st.hp = Math.min(st.maxHp, st.hp + 30); } else if (id === 'tank') st.gasGain *= 1.3;
  else if (id === 'blast') st.blast *= 1.5; else if (id === 'pierce') st.pierce = 1; else if (id === 'move') st.speed *= 1.15;
  else if (id === 'diag') st.diag++; else if (id === 'regen') st.regen += 20;
  k.popText(s.g.hero.x, s.g.hero.y - 90, u[1], { size: 32, color: '#6cf2ff' }); hud(s, k);
}

function nextRoom(s, k) {
  const g = s.g; g.phase = 'trans'; k.sfx('whoosh');
  const fade = k.hud(s.add.rectangle(k.cx, k.cy, k.W, k.H, 0x000000, 0), 1500);
  k.tween({ targets: fade, fillAlpha: 1, duration: 200, onComplete: () => {
    g.hero.setPosition(k.cx, g.R.y1 - 120); g.shots.forEach((b) => b.destroy()); g.shots = [];
    k.save({ best: Math.max(k.saved.best || 0, g.room + 1) });
    enterRoom(s, k, g.room + 1);
    k.tween({ targets: fade, fillAlpha: 0, duration: 240, onComplete: () => fade.destroy() });
  } });
}

// ───────── enemies ─────────
function spawnEnemy(s, k, id, at) {
  const g = s.g, d = EN[id], R = g.R;
  let x, y, n = 0;
  do { x = k.rand(R.x0 + 70, R.x1 - 70); y = k.rand(R.y0 + 70, R.y0 + (R.y1 - R.y0) * 0.5); n++; } while (n < 15 && k.dist({ x, y }, g.hero) < 320);
  if (at) { x = at.x; y = at.y; }
  const e = s.add.image(x, y, k.art(`en-${id}`) || k.blob(d.color, 96, 'angry')).setDepth(15);
  Object.assign(e, { id, def: d, alive: true, hp: d.hp * (1 + g.room * 0.1) * g.chMul, r: d.size * 0.38, t: k.rand(1, 1.8), state: 'idle', baseY: y });
  e.maxHp = e.hp; e.base = d.size * 1.2 / Math.max(e.width, e.height);
  e.setScale(0); k.tween({ targets: e, scale: e.base, duration: 240, ease: 'Back.easeOut' });
  k.burst(x, y, { color: d.color, count: 10, speed: 200 });
  if (g.enemies.length < 60) g.enemies.push(e); else e.destroy();
  return e;
}

function spawnBoss(s, k, id) {
  const g = s.g, b = BOSS[id];
  const e = s.add.image(k.cx, g.R.y0 + 220, k.art(`boss-${id}`) || k.blob(b.color, 256, 'angry')).setDepth(16);
  const hp = b.hp * g.chMul;
  Object.assign(e, { id, def: { name: b.name, color: b.color, dmg: 18, pts: 2000 }, bdef: b, isBoss: true, alive: true, hp, maxHp: hp, r: b.size * 0.38, t: 1.5, step: 0, state: 'idle', masked: true });
  e.base = b.size * 1.25 / Math.max(e.width, e.height); e.setScale(0);
  k.tween({ targets: e, scale: e.base, duration: 600, ease: 'Bounce.easeOut' });
  k.shake(0.03, 600); k.sfx('explode'); g.boss = e; g.enemies.push(e);
  const label = '';
  g.bossBar = k.bar(70, g.R.y0 + 20, k.W - 140, 24, { color: 0xff5a3c, depth: 1100 });
  g.bossName = k.hud(k.text(k.cx, g.R.y0 + 60, `${b.name}${label}`, { size: 22, color: '#ffb0a0' }), 1100);
  k.announce(b.name, 'Gas mask on: farts barely hurt it. Shoot it to half HP!', { color: '#ff5a3c', hold: 1200 });
  k.mark('boss', b.name);
}

function think(s, k, e, dt) {
  const g = s.g, h = g.hero, a = Math.atan2(h.y - e.y, h.x - e.x), dist = k.dist(e, h);
  e.t -= dt;
  if (e.isBoss) bossThink(s, k, e, dt, a);
  else if (e.id === 'paper' || e.id === 'bear') {
    e.x += Math.cos(a) * e.def.speed * dt; e.y += Math.sin(a) * e.def.speed * dt;
    e.setScale(e.base * (1 + Math.sin(k.time * 9 + e.baseY) * 0.05), e.base * (1 - Math.sin(k.time * 9 + e.baseY) * 0.05));
  } else if (e.id === 'fud') {
    e.x += Math.cos(k.time * 1.4 + e.baseY) * 80 * dt; e.y = e.baseY + Math.sin(k.time * 2 + e.x * 0.01) * 30;
    if (e.t <= 0) { e.t = 2.2; k.squash(e, { x: 1.2, y: 0.8 }); shoot(s, k, e, a, 340); }
  } else if (e.id === 'jeet') {
    if (e.state === 'idle') { e.x += Math.cos(a) * e.def.speed * dt; e.y += Math.sin(a) * e.def.speed * dt; if (e.t <= 0) { e.state = 'aim'; e.t = 0.6; e.aim = a; e.line = tele(s, e, a, 520, 34); } }
    else if (e.state === 'aim') { if (e.t <= 0) { e.line?.destroy(); e.line = null; e.state = 'dash'; e.t = 0.42; k.sfx('dash', { pitch: 1.3 }); } }
    else { e.x += Math.cos(e.aim) * 950 * dt; e.y += Math.sin(e.aim) * 950 * dt; if (e.t <= 0) { e.state = 'idle'; e.t = k.rand(1.4, 2.2); if (dist < 150) dodge(s, k); } }
  }
  const R = g.R; e.x = k.clamp(e.x, R.x0 + e.r, R.x1 - e.r); e.y = k.clamp(e.y, R.y0 + e.r, R.y1 - e.r);
  if (dist < e.r + h.r - 6) hurt(s, k, e.def.dmg, `A ${e.def.name} got you.`);
}

function bossThink(s, k, e, dt, a) {
  const g = s.g, enr = e.hp < e.maxHp * 0.5;
  if (enr && e.masked) {
    e.masked = false; e.setTint(0xff9a8a); k.announce('MASK CRACKED!', 'Rip it now! Full farts hit hard.', { color: '#7dd94a', sound: 'explode', hold: 1000 });
    k.shake(0.03, 500); k.burst(e.x, e.y, { color: [0xffffff, 0x7dd94a], count: 40, speed: 600 });
  }
  if (e.state === 'idle') {
    e.x += Math.cos(a) * e.bdef.speed * dt; e.y += Math.sin(a) * e.bdef.speed * 0.5 * dt;
    if (e.t <= 0) {
      const list = e.id === 'paperking' ? ['ring', 'summon', 'dash'] : e.id === 'minijeet' ? ['ring', 'dash', 'ring', 'summon'] : ['ring', 'spiral', 'dash', 'summon', 'ring'];
      const atk = list[e.step++ % list.length]; e.t = enr ? 1.2 : 1.9;
      if (atk === 'ring') { const n = enr ? 18 : 12, off = k.rand(0, 6); for (let i = 0; i < n; i++) shoot(s, k, e, off + i / n * Math.PI * 2, 250); k.sfx('boom', { pitch: 1.4 }); k.ring(e.x, e.y, 0xff5a3c, e.r * 2, 260); }
      else if (atk === 'spiral') { let n = 0; const base = k.rand(0, 6); const tick = () => { if (!e.alive) return; for (let j = 0; j < 2; j++) shoot(s, k, e, base + n * 0.33 + j * Math.PI, 230); if (++n < (enr ? 30 : 20)) k.after(80, tick); }; tick(); e.t += 1.5; }
      else if (atk === 'dash') { e.state = 'aim'; e.aim = a; e.line = tele(s, e, a, 900, e.r * 1.3); e.ct = enr ? 0.45 : 0.65; }
      else { k.sfx('warning'); for (let i = 0; i < (enr ? 3 : 2); i++) if (g.enemies.length < 30) spawnEnemy(s, k, i % 2 ? 'jeet' : 'paper', { x: e.x + k.rand(-150, 150), y: e.y + k.rand(60, 150) }); }
    }
  } else if (e.state === 'aim') { e.ct -= dt; if (e.ct <= 0) { e.line?.destroy(); e.line = null; e.state = 'dash'; e.ct = 0.55; k.sfx('dash', { pitch: 0.7 }); } }
  else if (e.state === 'dash') { e.x += Math.cos(e.aim) * 880 * dt; e.y += Math.sin(e.aim) * 880 * dt; e.ct -= dt; if (e.ct <= 0) { e.state = 'idle'; e.t = 1; k.shake(0.015, 200); } }
}

function shoot(s, k, e, a, sp) {
  const g = s.g; if (g.bullets.length > 120) return;
  const b = s.add.image(e.x, e.y, g.ebul).setDepth(17);
  Object.assign(b, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 4, dmg: e.isBoss ? 14 : e.def.dmg, src: `Hit by ${e.def.name}.` });
  g.bullets.push(b);
}
function tele(s, e, a, len, w) { const r = s.add.rectangle(e.x + Math.cos(a) * len / 2, e.y + Math.sin(a) * len / 2, len, w, 0xff5a3c, 0.3).setDepth(3); r.rotation = a; return r; }

// ───────── combat ─────────
function volley(s, k, a) {
  const g = s.g, st = g.st, h = g.hero, n = 1 + st.front, angs = [];
  for (let i = 0; i < n; i++) angs.push([a, (i - (n - 1) / 2) * 22]);
  for (let i = 1; i <= st.diag; i++) { angs.push([a - 0.45 * i, 0]); angs.push([a + 0.45 * i, 0]); }
  angs.forEach(([ang, off]) => {
    const b = s.add.image(h.x + Math.cos(ang + 1.57) * off, h.y + Math.sin(ang + 1.57) * off, g.bolt).setDepth(18);
    Object.assign(b, { vx: Math.cos(ang) * 1050, vy: Math.sin(ang) * 1050, life: 0.9, hit: new Set() });
    g.shots.push(b);
  });
  k.sfx('pop', { pitch: 1.3 + k.rand(0, 0.3) }); k.squash(h, { x: 1.08, y: 0.92, ms: 50 });
}

function hit(s, k, e, dmg, bolt) {
  const g = s.g; if (!e.alive) return;
  dmg = Math.round(dmg); e.hp -= dmg;
  k.popText(e.x + k.rand(-20, 20), e.y - e.r, `${dmg}`, { size: 24, color: '#ffffff', rise: 50, hold: 100 });
  e.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
  s.time.delayedCall(50, () => { if (!e.active) return; e.setTintMode(Phaser.TintModes.MULTIPLY); if (e.isBoss && !e.masked) e.setTint(0xff9a8a); else e.clearTint(); });
  if (bolt) { k.sfx('hit', { pitch: 1 + k.rand(0, 0.4) }); addGas(s, k, g.st.gasGain); if (!e.isBoss) { const a = Math.atan2(e.y - g.hero.y, e.x - g.hero.x); e.x += Math.cos(a) * 16; e.y += Math.sin(a) * 16; } }
  if (e.isBoss) g.bossBar?.set(Math.max(0, e.hp / e.maxHp));
  if (e.hp <= 0) kill(s, k, e);
}

function addGas(s, k, n) {
  const g = s.g, was = g.gas; g.gas = Math.min(1, g.gas + n);
  if (was < 1 && g.gas >= 1) { k.sfx('charge'); k.popText(g.hero.x, g.hero.y - 100, 'GAS FULL! RIP IT!', { size: 36, color: '#7dd94a' }); k.coach('gas-rip', 'TAP OR SPACE TO RIP', { arrow: 'tap', y: k.H * 0.55, ms: 3000 }); }
}

function kill(s, k, e, fling) {
  const g = s.g; if (!e.alive) return;
  e.alive = false; e.line?.destroy(); e.line = null; g.kills++;
  k.addScore(e.def.pts * (fling ? 2 : 1)); const bn = e.isBoss ? 60 : 1; g.beans += bn; k.earn(bn);
  if (!e.isBoss) addGas(s, k, 0.04);
  k.burst(e.x, e.y, { color: [e.def.color, 0x7dd94a], count: e.isBoss ? 100 : 14, speed: e.isBoss ? 1000 : 380 });
  if (fling) {
    e.flung = true; const a = Math.atan2(e.y - g.hero.y, e.x - g.hero.x);
    k.tween({ targets: e, x: e.x + Math.cos(a) * 900, y: e.y + Math.sin(a) * 900, angle: k.rand(-720, 720), alpha: 0, duration: 700, ease: 'Cubic.easeOut', onComplete: () => e.destroy() });
  }
  if (e.isBoss) {
    k.hitstop(200); k.slowmo(0.25, 1200); k.shake(0.04, 900); k.flash(0xffffff, 300); k.sfx('explode');
    g.bossBar?.destroy(); g.bossName?.destroy(); g.boss = null;
    g.bullets.forEach((b) => b.destroy()); g.bullets = [];
    g.enemies.forEach((x) => { if (x !== e && x.alive) kill(s, k, x, true); });
    if (g.room === ROOMS.length - 1) k.after(1500, () => {
      k.save({ best: 10, chapter: Math.max(k.saved.chapter || 1, g.chapter + 1) });
      k.win({ title: 'GAS LORD', reason: `Chapter ${g.chapter} cleared · ${g.farts} rips · ${g.kills} gassed`, share: `FARTCOIN gassed all 10 rooms and THE BEAR MARKET in GAS RAID. GAS LORD. Your turn.` });
    });
    else k.announce('BOSS GASSED!', 'Pick a reward', { color: '#7dd94a', sound: 'win', hold: 900 });
  }
}

// the twist: the rip
function tapRip(s, k) {
  const g = s.g, h = g.hero, st = g.st;
  if (g.phase !== 'fight' && g.phase !== 'door' && g.phase !== 'wait') return;
  if (g.ripCd > 0) return;
  g.ripCd = 0.35;
  const gas = g.gas; k.mark('gas-blast');
  if (gas >= 1) return bigRip(s, k);
  g.ripCd = 0.8;
  const r = 130, dmg = st.dmg * 0.5 * st.blast;
  const puff = s.add.image(h.x, h.y + 30, g.gasKey).setDepth(19).setAlpha(0.85);
  puff.setScale(60 / Math.max(puff.width, puff.height));
  k.tween({ targets: puff, scale: puff.scale * (r / 40), alpha: 0, duration: 450, onComplete: () => puff.destroy() });
  k.ring(h.x, h.y, 0x7dd94a, r, 320); k.sfx('pop', { pitch: 0.5 }); k.shake(0.006 + gas * 0.01, 120);
  k.popText(h.x, h.y - 80, 'toot', { size: 26, color: '#7dd94a' });
  for (const e of g.enemies.slice()) {
    if (!e.alive) continue; const d = k.dist(e, h); if (d > r + e.r) continue;
    const a = Math.atan2(e.y - h.y, e.x - h.x); if (!e.isBoss) { e.x += Math.cos(a) * 90; e.y += Math.sin(a) * 90; }
    hit(s, k, e, e.isBoss && e.masked ? dmg * 0.3 : dmg, false);
  }
  for (const b of g.bullets) if (k.dist(b, h) < r) b.life = 0;
}

function bigRip(s, k) {
  const g = s.g, h = g.hero, st = g.st;
  g.gas = 0; g.farts++;
  if (g.farts === 1) k.mark('twist');
  const lvl = Math.min(6, g.farts);
  if (k.art('hero-rip')) { h.setTexture(k.art('hero-rip')); g.ripT = 0.6; }
  k.hitstop(110); k.slowmo(0.35, 600); k.shake(0.02 + lvl * 0.006, 500 + lvl * 60); k.flash(0x7dd94a, 260);
  k.sfx('explode', { pitch: 0.55 }); k.sfx('boom', { pitch: 0.4 });
  for (let i = 0; i < 3; i++) k.after(i * 90, () => k.ring(h.x, h.y, 0x7dd94a, 500 + lvl * 120 + i * 150, 600));
  for (let i = 0; i < 10 + lvl * 3; i++) {
    const c = s.add.image(h.x, h.y, g.gasKey).setDepth(25).setAlpha(0.9), a = k.rand(0, 6.28), d = k.rand(250, 700 + lvl * 60);
    c.setScale((60 + k.rand(0, 60)) / Math.max(c.width, c.height));
    k.tween({ targets: c, x: h.x + Math.cos(a) * d, y: h.y + Math.sin(a) * d, scale: c.scale * (3 + lvl * 0.4), alpha: 0, angle: k.rand(-180, 180), duration: 900, ease: 'Cubic.easeOut', onComplete: () => c.destroy() });
  }
  k.burst(h.x, h.y, { color: [0x7dd94a, 0xc9ff9a, 0xffffff], count: 70 + lvl * 15, speed: 900 + lvl * 80, size: 18 });
  const names = ['MEGA RIP!', 'ROOM CLEARED!', 'SILENT BUT DEADLY!', 'ROOM QUAKE!', 'GAS GIANT!', 'APOCALYPSE PFFT!'];
  k.announce(names[lvl - 1], `rip #${g.farts}`, { color: '#7dd94a', hold: 700 });
  g.bullets.forEach((b) => b.destroy()); g.bullets = [];
  for (const e of g.enemies.slice()) {
    if (!e.alive) continue;
    if (e.isBoss) {
      const f = e.masked ? 0.08 : 0.22 + g.farts * 0.02;
      if (e.masked) k.popText(e.x, e.y - e.r - 30, 'MASK BLOCKS!', { size: 30, color: '#ffb0a0' });
      hit(s, k, e, e.maxHp * f * st.blast, false);
    } else kill(s, k, e, true);
  }
  if (st.regen) { st.hp = Math.min(st.maxHp, st.hp + st.regen); hud(s, k); }
}

function dodge(s, k) {
  const g = s.g;
  k.popText(g.hero.x, g.hero.y - 70, 'DODGED!', { size: 26, color: '#6cf2ff', rise: 40 });
  addGas(s, k, 0.02); k.addScore(10); k.sfx('whoosh', { pitch: 1.6 }); k.mark('drag-dodge');
}

function hurt(s, k, dmg, why) {
  const g = s.g, st = g.st;
  if (g.invuln > 0 || g.phase === 'trans' || g.phase === 'dead') return;
  if (!k.test.god) st.hp -= dmg;
  g.invuln = 0.8; k.shake(0.016, 200); k.flash(0xff2244, 120); k.sfx('hit', { pitch: 0.6 });
  k.popText(g.hero.x, g.hero.y - 60, `-${dmg}`, { size: 30, color: '#ff5c7a' }); k.mark('hurt', why);
  hud(s, k);
  if (st.hp <= 0) {
    st.hp = 0; g.phase = 'dead'; hud(s, k); g.hero.setVisible(false);
    k.burst(g.hero.x, g.hero.y, { color: [0x7dd94a, 0x111111, 0xffffff], count: 40, speed: 600 });
    k.save({ best: Math.max(k.saved.best || 0, g.room) });
    const rank = RANKS[Math.min(4, Math.floor(g.room / 2))];
    k.over({
      title: rank, reason: `${why} Room ${g.room + 1}/10 · ${g.farts} rips · +${g.beans} beans`,
      share: `FARTCOIN reached room ${g.room + 1}/10 in GAS RAID with ${g.farts} rips. Rank: ${rank}. Beat it.`,
      revive: { text: 'Second wind: back with half HP and a full gas tank. Once per raid.', then: () => {
        st.hp = Math.round(st.maxHp / 2); g.gas = 1; g.invuln = 2.5; g.hero.setVisible(true); g.phase = g.gate ? 'door' : 'fight';
        g.bullets.forEach((b) => b.destroy()); g.bullets = []; hud(s, k); k.announce('SECOND WIND!', 'Tank full. Rip it.', { color: '#7dd94a', hold: 700 });
      } },
    });
  }
}

// ───────── helpers ─────────
function nearest(list, p) { let b = null, bd = Infinity; for (const e of list) { const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2; if (d < bd) { bd = d; b = e; } } return b; }
function hud(s, k) { const g = s.g; g.hpBar.set(g.st.hp / g.st.maxHp); g.hpText.setText(`${Math.ceil(g.st.hp)} / ${g.st.maxHp}`); }
function drawWalls(s, k) {
  const g = s.g, R = g.R, w = g.walls; w.clear();
  w.fillStyle(0x4a3f30, 1); w.fillRect(R.x0 - 16, R.y0 - 80, R.x1 - R.x0 + 32, 80);
  w.fillStyle(0x8a7a5a, 1); w.fillRect(R.x0 - 16, R.y0 - 88, R.x1 - R.x0 + 32, 10);
  w.lineStyle(2, 0x2e261c, 1);
  for (let r = 0; r < 3; r++) for (let x = R.x0 - 16 + (r % 2) * 30; x < R.x1 + 16; x += 60) w.strokeRect(x, R.y0 - 78 + r * 26, 60, 26);
  w.lineStyle(16, 0x4a3f30, 1); w.strokeRect(R.x0 - 8, R.y0 - 8, R.x1 - R.x0 + 16, R.y1 - R.y0 + 16);
  w.fillStyle(0x000000, 0.25); w.fillRect(R.x0, R.y0, R.x1 - R.x0, 24);
  w.fillStyle(g.gate ? 0x7dd94a : 0x1a140e, g.gate ? 0.5 : 1); w.fillRect(k.cx - 65, R.y0 - 80, 130, 80);
  if (g.gate) { w.fillStyle(0x7dd94a, 0.18); w.fillRect(k.cx - 70, R.y0, 140, 100); }
  if (g.gateImg) { g.gateImg.setAlpha(g.gate ? 0.25 : 1); g.gateImg.y = R.y0 - 40 - (g.gate ? 30 : 0); }
}
function drawBars(s, k) {
  const g = s.g, b = g.bars; b.clear();
  for (const e of g.enemies) {
    if (!e.alive || e.isBoss) continue;
    const w = e.r * 1.6, x = e.x - w / 2, y = e.y - e.r - 20;
    b.fillStyle(0x000000, 0.6); b.fillRect(x - 2, y - 2, w + 4, 10); b.fillStyle(0xff5a3c, 1); b.fillRect(x, y, w * Math.max(0, e.hp / e.maxHp), 6);
  }
  if (g.gas >= 1) { b.lineStyle(5, 0x7dd94a, 0.5 + Math.sin(s.k ? 0 : Date.now() / 90) * 0.3); b.strokeCircle(g.hero.x, g.hero.y, 70); }
}
