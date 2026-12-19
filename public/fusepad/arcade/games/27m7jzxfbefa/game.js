// PUMP SURF: surf a living candle chart. Drag/keys lean, tap jumps (air tap = spin). Rugs pull the wave away.
const SEG = 60, GRAV = 3000, JUMP = 1250, HERO_H = 130;
const STAGES = [
  { at: 0, name: 'PAPER WAVES', sub: 'Tap to jump the rugs', amp: 320 },
  { at: 30, name: 'BONK SEASON', sub: 'Bears surf at you. Stomp them!', amp: 360 },
  { at: 75, name: 'DUMP SEASON', sub: 'Paper hands haunt the skies', amp: 400 },
  { at: 130, name: 'GOD CANDLE', sub: 'The wave goes vertical', amp: 380 },
  { at: 190, name: 'THE RUG LORD', sub: 'Jump ON his rug to bonk him', amp: 300 },
];
const RANKS = [[0, 'PAPER HANDS'], [2000, 'WEAK HANDS'], [6000, 'SWING TRADER'], [15000, 'DIAMOND HANDS'], [30000, 'SURF GOD']];

FUSE.game({
  title: 'PUMP SURF',
  tagline: 'Ride the green. Jump the rugs.',
  hint: 'Drag left/right to carve, tap to jump rugs.',
  controls: 'drag',
  keys: 'A D / ← → lean · Space / W / ↑ jump (in air: spin)',
  verbs: [{ does: 'jump', touch: 'tap', key: 'Space' }, { does: 'move', touch: 'drag', key: 'ArrowLeft ArrowRight' }],
  font: 'luckiest',
  background: 0x2a0f3a,
  music: 'bounce',
  cover: 'cover',
  meta: { medals: [2000, 6000, 15000, 30000], line: (sv) => `BEST RANK: ${sv.rank || 'PAPER HANDS'}` },

  create(s, k) {
    const chartCoin = k.coins.find((c) => c && c.chain && c.chain.candles && c.chain.candles.length);
    const ch = k.coins[1] && k.coins[1].chain ? k.coins[1].chain.change24h : null;
    s.g = {
      dist: 0, speed: 380, hs: [], gaps: new Set(), warns: [], objs: [], hx: 200, vx: 0, y: 0, vy: 0, ground: true, coy: 0, buf: 0,
      spin: false, tricks: 0, mult: 1, combo: 0, score: 0, stage: 1, spawnT: 1.5, rugT: 9, dogT: 18, boss: null, bossAt: 190, bosses: 0,
      dead: false, inv: 0, shield: false, pose: 0, coached: false, wipeT: 0,
      base: k.H * 0.68, top: 360, bot: k.H - 170, amp: 320, cs: chartCoin ? chartCoin.chain.candles : [], chartCoin,
      wind: typeof ch === 'number' ? ch : 0,
    };
    const g = s.g;
    if (k.art('bg')) { const b = s.add.image(k.cx, k.cy, k.art('bg')).setDepth(0); b.setScale(Math.max(k.W / b.width, k.H / b.height)); g.bg = b; }
    else k.bg('gradient', { color: 0xff7a3c, color2: 0x2a0f3a });
    makeArt(s, k);
    g.wave = s.add.graphics().setDepth(5);
    g.hero = s.add.image(g.hx, 0, heroKey(k, 'surf-1')).setOrigin(0.5, 0.92).setDepth(20);
    k.player(g.hero); // the robot's controls check measures it
    setHero(s, k, 'surf-1');
    g.bubble = s.add.image(0, 0, k.shape('circle', 128, 0x6cf2ff)).setAlpha(0.3).setDepth(21).setVisible(false);
    g.bubble.setScale(170 / 128);
    g.y = surf(g, g.dist + g.hx) || g.base;
    g.multText = k.hud(k.text(40, 150, '×1', { size: 36, color: '#3dff8a', originX: 0 }));
    g.distText = k.hud(k.text(40, 194, '0 m', { size: 22, color: '#ffffff', originX: 0, stroke: null }));
    const wtxt = g.wind ? `WIND ${g.wind > 0 ? '+' : ''}${g.wind.toFixed(1)}% (BONK 24H)` : 'CALM SEAS';
    g.windText = k.hud(k.text(k.W - 40, 194, wtxt, { size: 18, color: g.wind < 0 ? '#ff8ab0' : '#9fffc0', originX: 1, stroke: null }));
    g.chartText = k.hud(k.text(k.cx, 236, '', { size: 18, color: '#ffe9a0', stroke: null }));
    k.setLives(3);
    k.input.onTap(() => tap(s, k), { quick: true });
  },

  start(s, k) { k.setStage(1, STAGES[0].name, STAGES[0].sub); },

  autopilot(s, k) {
    const g = s.g, wx = g.dist + g.hx;
    if (g.ground) {
      let need = false;
      for (let d = 40; d < 200; d += 20) if (surf(g, wx + d) == null) need = true;
      for (const o of g.objs) { const dx = o.wx - wx; if ((o.kind === 'rug' || o.kind === 'bear') && dx > 0 && dx < 170) need = true; }
      if (g.boss && g.boss.state === 'swoop' && g.boss.x - g.hx < 260 && g.boss.x > g.hx) need = true;
      if (need) jump(s, k);
    }
    return { x: (260 - g.hx) / 200, y: 0 };
  },

  update(s, k, dt) {
    const g = s.g; if (g.dead) return;
    // stages
    const nx = STAGES.findIndex((st, i) => i === g.stage && k.time >= st.at);
    if (nx === g.stage && g.stage < STAGES.length) { g.stage++; enterStage(s, k, g.stage); }
    if (g.stage >= 5 && !g.boss && k.time >= g.bossAt) spawnBoss(s, k);
    // movement
    g.vx += (k.input.stick.x * 400 - g.vx) * Math.min(1, dt * 12);
    g.hx = k.clamp(g.hx + g.vx * dt, 110, k.W - 220);
    g.speed = Math.min(720, 380 + k.time * 1.3 + g.wind * 4);
    g.dist += g.speed * dt;
    const wx = g.dist + g.hx, sy = surf(g, wx);
    if (g.ground) {
      if (sy == null || sy > g.y + 28) { g.ground = false; g.vy = 0; g.coy = 0.1; }
      else g.y = sy;
    } else {
      g.vy += GRAV * dt; g.y += g.vy * dt; g.coy -= dt;
      if (sy != null && g.vy >= 0 && g.y >= sy && g.y - sy < 80) land(s, k, sy);
    }
    g.buf -= dt; g.inv -= dt; g.wipeT -= dt;
    if (g.y > k.H + 100) pitFall(s, k);
    // hero visuals
    const h = g.hero; h.setPosition(g.hx, g.y);
    if (!g.spin) {
      if (g.ground) { const a = surf(g, wx - 12), b = surf(g, wx + 12); h.rotation = a != null && b != null ? Math.atan2(b - a, 24) * 0.7 : 0; }
      else h.rotation *= 0.9;
    }
    g.pose -= dt;
    if (g.wipeT > 0) setHero(s, k, 'wipe');
    else if (!g.ground) setHero(s, k, 'jump');
    else if (g.pose <= 0) { g.pose = 0.25; setHero(s, k, g.curPose === 'surf-1' ? 'surf-2' : 'surf-1'); }
    h.setAlpha((g.inv > 0 || k.invulnerable) && Math.sin(k.time * 40) < 0 ? 0.45 : 1);
    g.bubble.setVisible(g.shield).setPosition(g.hx, g.y - 60);
    if (g.ground && k.chance(0.5)) k.burst(g.hx - 40, g.y, { color: [0xffffff, 0x9ff3ff], count: 1, speed: 120, size: 7, life: 300, angleMin: 180, angleMax: 250 });
    // rug pulls
    g.rugT -= dt;
    if (g.rugT <= 0) { g.rugT = Math.max(3.2, 7.5 - g.stage * 0.8) * (g.boss ? 1.6 : 1); rugPull(s, k); }
    g.warns = g.warns.filter((w) => { w.t -= dt; if (w.t <= 0) { pullNow(s, k, w); return false; } return true; });
    // bonk dog
    if (g.stage >= 2) { g.dogT -= dt; if (g.dogT <= 0) { g.dogT = 22; bonkDog(s, k, false); } }
    // spawns
    g.spawnT -= dt;
    if (g.spawnT <= 0) { g.spawnT = Math.max(0.75, 1.9 - g.stage * 0.2) * (g.boss ? 1.8 : 1); spawn(s, k); }
    updateObjs(s, k, dt);
    if (g.boss) updateBoss(s, k, dt);
    // score
    g.score += g.speed * dt * 0.02 * g.mult; k.setScore(Math.floor(g.score));
    g.distText.setText(`${Math.floor(g.dist / 40)} m`);
    const L = g.cs.length * 2, seg = Math.floor(wx / SEG) - 8;
    g.chartText.setText(L && seg >= 0 && seg < L ? `RIDING ${g.chartCoin.symbol}'S REAL 48H CHART · ${Math.floor(seg / 2) + 1}/48H` : '');
    if (g.gaps.size > 40) for (const i of g.gaps) if (i < g.dist / SEG - 4) g.gaps.delete(i);
    drawWave(s, k);
  },
});

// ───── terrain ─────
function hAt(g, i) {
  if (g.hs[i] != null) return g.hs[i];
  let c; const L = g.cs.length * 2;
  if (i < 8) c = 0.5;
  else if (L && i - 8 < L) c = Math.max(0, Math.min(1, g.cs[Math.floor((i - 8) / 2)].c));
  else c = 0.5 + 0.28 * Math.sin(i * 0.19) + 0.16 * Math.sin(i * 0.53 + 1.3) + 0.06 * Math.sin(i * 1.7);
  const y = Math.max(g.top, Math.min(g.bot, g.base + (0.5 - c) * g.amp));
  g.hs[i] = y; return y;
}
function surf(g, wx) {
  const i = Math.floor(wx / SEG); if (g.gaps.has(i)) return null;
  const t = wx / SEG - i, a = hAt(g, i), b = g.gaps.has(i + 1) ? a : hAt(g, i + 1);
  return a + (b - a) * t;
}
function boost(g, i0, n, amt) {
  for (let j = 0; j < n; j++) { const i = i0 + j; if (g.gaps.has(i)) continue; g.hs[i] = Math.max(g.top, hAt(g, i) - amt * Math.sin((Math.PI * (j + 0.5)) / n)); }
}

function drawWave(s, k) {
  const g = s.g, w = g.wave; w.clear();
  const i0 = Math.floor(g.dist / SEG) - 1, i1 = i0 + Math.ceil(k.W / SEG) + 3;
  const warned = new Set(); g.warns.forEach((wn) => { for (let j = 0; j < wn.n; j++) warned.add(wn.i0 + j); });
  const flash = Math.sin(k.time * 25) > 0;
  for (let i = i0; i <= i1; i++) {
    if (g.gaps.has(i)) continue;
    const x = i * SEG - g.dist, y = hAt(g, i), py = hAt(g, i - 1), up = y <= py;
    const col = warned.has(i) ? (flash ? 0xff2244 : 0x661020) : up ? 0x3dff8a : 0xff3b8a;
    w.fillStyle(k.shade(col, -0.45), 1); w.fillRect(x + 2, y, SEG - 4, k.H - y);
    w.fillStyle(col, 1); w.fillRect(x + 6, y + 4, SEG - 12, k.H - y);
    w.fillStyle(0xffffff, 0.25); w.fillRect(x + 10, y + 8, 6, k.H - y);
    w.lineStyle(4, k.shade(col, -0.3), 1); w.lineBetween(x + SEG / 2, y - 24, x + SEG / 2, y);
  }
  w.lineStyle(7, 0xffffff, 0.85);
  let prev = null;
  for (let x = -10; x <= k.W + 10; x += 15) {
    const y = surf(g, g.dist + x);
    if (y != null && prev) w.lineBetween(x - 15, prev, x, y);
    prev = y;
  }
}

// ───── hero ─────
function heroKey(k, n) { return k.art(n) || k.art('surf-1') || 'surfer-fb'; }
function setHero(s, k, n) {
  const g = s.g; if (g.curPose === n) return; g.curPose = n;
  g.hero.setTexture(heroKey(k, n)); g.hero.setScale(HERO_H / g.hero.height);
}
function tap(s, k) {
  const g = s.g; if (g.dead) return;
  if (g.ground || g.coy > 0) return jump(s, k);
  g.buf = 0.13;
  if (!g.spin) {
    g.spin = true; k.sfx('whoosh', { pitch: 1.5 });
    k.tween({ targets: g.hero, angle: g.hero.angle + 360, duration: 420, onComplete: () => { g.spin = false; g.tricks++; } });
  }
}
function jump(s, k) {
  const g = s.g; g.vy = -JUMP; g.ground = false; g.coy = 0; g.buf = 0;
  k.sfx('jump'); k.squash(g.hero, { x: 0.85, y: 1.2 });
  k.burst(g.hx, g.y, { color: [0xffffff, 0x9ff3ff], count: 12, speed: 300, size: 9 });
}
function land(s, k, sy) {
  const g = s.g; g.ground = true; g.y = sy; g.vy = 0;
  k.squash(g.hero, { x: 1.2, y: 0.85 }); k.sfx('splash', { pitch: 1.3 });
  k.burst(g.hx, sy, { color: [0xffffff, 0x9ff3ff], count: 10, speed: 260, size: 8 });
  if (g.tricks > 0) { const p = 50 * g.tricks * g.mult; g.score += p; k.popText(g.hx, g.y - 170, `SPIN ×${g.tricks} +${p}`, { size: 34, color: '#ffe14d' }); k.sfx('coin', { pitch: 1.4 }); }
  if (g.spin) k.popText(g.hx, g.y - 140, 'SLOPPY!', { size: 26, color: '#ff8ab0' });
  g.tricks = 0;
  if (g.buf > 0) jump(s, k);
}
function pitFall(s, k) {
  const g = s.g, i = Math.floor((g.dist + g.hx) / SEG);
  for (let j = i - 4; j < i + 8; j++) g.gaps.delete(j);
  g.warns = g.warns.filter((w) => w.i0 > i + 8);
  g.y = 300; g.vy = 0; g.ground = false;
  hurtHero(s, k, 'Fell through a rug pull.', true);
}
function hurtHero(s, k, reason, force) {
  const g = s.g; if (g.dead) return;
  if (!force && (g.inv > 0 || k.invulnerable)) return;
  if (g.shield) { g.shield = false; g.inv = 1; k.sfx('splash'); k.burst(g.hx, g.y - 60, { color: [0x6cf2ff, 0xffffff], count: 24 }); k.popText(g.hx, g.y - 170, 'SHIELD POP!', { size: 34, color: '#6cf2ff' }); return; }
  if (force && k.invulnerable) { g.inv = 0.5; return; }
  if (k.hurt({ reason })) {
    g.combo = 0; g.mult = 1; g.multText.setText('×1'); g.wipeT = 0.5; g.inv = 1.6; k.sfx('hit', { pitch: 0.6 });
    k.after(40, () => { if (!g.dead && k.lives <= 0) die(s, k, reason); });
  }
}
function die(s, k, reason) {
  const g = s.g; g.dead = true;
  const sc = Math.floor(g.score); let rank = RANKS[0][1]; RANKS.forEach(([n, r]) => { if (sc >= n) rank = r; });
  const prevI = RANKS.findIndex((r) => r[1] === (k.saved.rank || 'PAPER HANDS'));
  if (RANKS.findIndex((r) => r[1] === rank) > prevI) k.save({ rank });
  k.over({
    title: rank, reason: `${reason} ${Math.floor(g.dist / 40)} m surfed · combo record ×${g.mult}`,
    share: `I surfed ${Math.floor(g.dist / 40)} m of the pump in PUMP SURF and ranked ${rank}. Beat my wave!`,
    revive: { text: 'HODL! Back on the board, free once per run.', then: () => {
      g.dead = false; k.setLives(2); g.inv = 2.5;
      g.objs.forEach((o) => o.img.destroy()); g.objs = [];
      const i = Math.floor((g.dist + g.hx) / SEG); for (let j = i - 4; j < i + 12; j++) g.gaps.delete(j); g.warns = [];
      g.y = 300; g.vy = 0; g.ground = false;
      k.announce('HODL!', 'back on the wave', { color: '#3dff8a', hold: 700 });
    } },
  });
}

// ───── stages, rugs, dog ─────
function enterStage(s, k, n) {
  const g = s.g, st = STAGES[Math.min(n, STAGES.length) - 1];
  g.amp = n > STAGES.length ? 360 : st.amp;
  if (n <= STAGES.length) k.setStage(n, st.name, st.sub);
  if (n === 4) { // the god candle
    const i0 = Math.ceil((g.dist + k.W * 0.7) / SEG);
    boost(g, i0, 30, 420); k.flash(0x3dff8a, 300); k.shake(0.02, 600); k.sfx('levelup');
    k.popText(k.cx, 420, 'GOD CANDLE!', { size: 64, color: '#3dff8a', hold: 900 }); k.mark('godcandle');
  }
}
function rugPull(s, k) {
  const g = s.g, i0 = Math.ceil((g.dist + k.W * 0.95) / SEG);
  const n = Math.max(2, Math.min(1 + g.stage, Math.floor((g.speed * 0.55) / SEG)));
  for (let j = i0 - 1; j < i0 + n + 3; j++) if (g.gaps.has(j)) return;
  g.warns.push({ i0, n, t: 0.7 }); k.sfx('warning', { pitch: 1.3 });
  if (!g.coached) { g.coached = true; k.coach('surf-gap', 'RUG PULL AHEAD: TAP TO JUMP', { arrow: 'tap', y: k.H * 0.45, ms: 3500 }); }
}
function pullNow(s, k, w) {
  const g = s.g, take = hAt(g, w.i0 - 1);
  for (let j = 0; j < w.n; j++) g.gaps.add(w.i0 + j);
  for (let j = w.i0 + w.n; j < w.i0 + w.n + 3; j++) g.hs[j] = Math.max(hAt(g, j), take - 50);
  const x = (w.i0 + w.n / 2) * SEG - g.dist;
  const r = s.add.image(x, take + 40, k.art('rug') || 'rug-fb').setDepth(15); r.setScale((w.n * SEG) / r.width);
  k.tween({ targets: r, y: r.y - 500, angle: 30, alpha: 0, duration: 900, onComplete: () => r.destroy() });
  k.sfx('whoosh', { pitch: 0.7 }); k.popText(x, take - 120, 'RUG PULLED!', { size: 34, color: '#ff5c7a' });
  if (k.chance(0.6)) addObj(s, k, 'pump', (w.i0 + w.n / 2) * SEG, take - 220);
}
function bonkDog(s, k) {
  const g = s.g, dog = s.add.image(-100, 300, k.art('bonk') || (k.coins[1] ? k.coins[1].key : 'rug-fb')).setDepth(25);
  dog.setScale(130 / Math.max(dog.width, dog.height));
  k.tween({ targets: dog, x: k.W * 0.65, y: 420, duration: 700, ease: 'Quad.easeOut', onComplete: () => {
    if (g.dead) { dog.destroy(); return; }
    const i0 = Math.ceil((g.dist + k.W * 0.6) / SEG);
    boost(g, i0, 14, 160);
    k.flash(0x3dff8a, 150); k.shake(0.015, 250); k.sfx('boom', { pitch: 1.4 }); k.ring(dog.x, dog.y, 0xffd84d, 200, 400);
    k.popText(dog.x, dog.y - 80, 'BONK! PUMP!', { size: 44, color: '#ffd84d' });
    addObj(s, k, 'shield', g.dist + k.W * 0.6 + 7 * SEG, hAt(g, i0 + 7) - 90);
    k.tween({ targets: dog, x: k.W + 200, y: 200, duration: 600, onComplete: () => dog.destroy() });
  } });
}

// ───── objects ─────
const SIZE = { rug: 110, bear: 110, paper: 90, pump: 70, shield: 70 };
function addObj(s, k, kind, wx, y, vx = 0) {
  const g = s.g; if (g.objs.length > 60) return;
  const fb = { rug: 'rug-fb', bear: k.blob(0x8a5a3c, 110, 'angry'), paper: k.blob(0xf4efe2, 90, 'scared'), pump: k.shape('bolt', 70, 0x3dff8a), shield: k.shape('diamond', 70, 0xffd84d) }[kind];
  const img = s.add.image(-200, y, k.art(kind) || fb).setDepth(18).setOrigin(0.5, kind === 'bear' ? 0.95 : 0.5);
  img.setScale(SIZE[kind] / Math.max(img.width, img.height));
  if (kind === 'pump' || kind === 'shield') k.tween({ targets: img, angle: { from: -10, to: 10 }, yoyo: true, repeat: -1, duration: 400 });
  g.objs.push({ kind, wx, y, by: y, vx, img, t: k.rand(6) });
}
function spawn(s, k) {
  const g = s.g, wx = g.dist + k.W + 100, sy = surf(g, wx) ?? g.base;
  const pool = g.boss || k.time < 6 ? ['pump'] : k.time < 25 ? ['rug', 'pump', 'pump'] : ['rug', 'rug', 'pump', 'pump'];
  if (!g.boss && g.stage >= 2) pool.push('bear', 'bear');
  if (!g.boss && g.stage >= 3) pool.push('paper', 'paper');
  const kind = k.pick(pool);
  if (kind === 'rug') {
    addObj(s, k, 'rug', wx, sy - 45, -(110 + g.stage * 30));
    const wn = k.text(k.W - 40, Math.min(sy - 120, k.H - 200), '! RUG', { size: 40, color: '#ff3b5c', originX: 1 }).setDepth(30);
    k.tween({ targets: wn, alpha: 0.2, yoyo: true, repeat: 3, duration: 130, onComplete: () => wn.destroy() }); k.sfx('warning', { pitch: 1.6 });
  }
  else if (kind === 'bear') addObj(s, k, 'bear', wx, sy, -90);
  else if (kind === 'paper') addObj(s, k, 'paper', wx, sy - 240, -60);
  else addObj(s, k, 'pump', wx, sy - (k.chance(0.4) ? 200 : 70));
}
function updateObjs(s, k, dt) {
  const g = s.g, hy = g.y;
  g.objs = g.objs.filter((o) => {
    o.wx += o.vx * dt; o.t += dt;
    const sx = o.wx - g.dist, sy = surf(g, o.wx);
    if (o.kind === 'rug') { if (sy != null) o.y = sy - 45; o.img.rotation = Math.sin(o.t * 8) * 0.12; }
    else if (o.kind === 'bear') { if (sy != null) o.y = sy; else o.y += 600 * dt; }
    else if (o.kind === 'paper') o.y = o.by + Math.sin(o.t * 2.5) * 60;
    o.img.setPosition(sx, o.y);
    const dx = Math.abs(sx - g.hx);
    if (o.kind === 'rug' && dx < 55 && hy > o.y - 22 && hy - 100 < o.y + 20) { hurtHero(s, k, 'Tripped on a flying rug.'); }
    else if (o.kind === 'bear' && dx < 55 && hy > o.y - 95 && hy - 100 < o.y) {
      if (g.vy > 0 && hy < o.y - 45) { // stomp
        g.vy = -1000; g.score += 100 * g.mult; k.popText(sx, o.y - 140, `BONKED +${100 * g.mult}`, { size: 32, color: '#ffd84d' });
        k.sfx('pop'); k.burst(sx, o.y - 50, { color: [0x8a5a3c, 0xffffff], count: 18 }); o.img.destroy(); return false;
      }
      hurtHero(s, k, 'A bear surfed into you.');
    } else if (o.kind === 'paper' && Math.hypot(sx - g.hx, o.y - (hy - 60)) < 65) hurtHero(s, k, 'Spooked by a paper hand.');
    else if ((o.kind === 'pump' || o.kind === 'shield') && Math.hypot(sx - g.hx, o.y - (hy - 60)) < 75) {
      if (o.kind === 'pump') {
        g.combo++; g.mult = Math.min(10, 1 + Math.floor(g.combo / 3)); g.multText.setText(`×${g.mult}`); k.squash(g.multText, { x: 1.4, y: 1.4 });
        const p = 20 * g.mult; g.score += p; k.popText(sx, o.y - 50, `PUMP +${p}`, { size: 28, color: '#3dff8a' });
        k.sfx('coin', { pitch: 1 + Math.min(g.combo, 15) * 0.05 }); k.burst(sx, o.y, { color: [0x3dff8a, 0xffffff], count: 12 });
      } else { g.shield = true; k.sfx('power'); k.popText(sx, o.y - 50, 'SHIELD!', { size: 32, color: '#6cf2ff' }); }
      o.img.destroy(); return false;
    }
    if (sx < -160 || o.y > k.H + 200) { o.img.destroy(); return false; }
    return true;
  });
}

// ───── boss ─────
function spawnBoss(s, k) {
  const g = s.g, img = s.add.image(k.W + 200, 380, k.art('rug-lord') || k.blob(0xd83b52, 220, 'angry')).setDepth(19);
  img.setScale(220 / Math.max(img.width, img.height));
  const hp = 5 + g.bosses;
  g.boss = { img, x: k.W + 200, y: 380, hp, max: hp, state: 'enter', t: 1, throws: 0 };
  k.tween({ targets: g.boss, x: k.W - 150, duration: 1000, ease: 'Back.easeOut', onComplete: () => { if (g.boss) { g.boss.state = 'hover'; g.boss.t = 1.5; } } });
  const mc = k.coins[1] && k.coins[1].chain ? k.coins[1].chain.marketCap : null;
  g.bossBar = k.bar(60, 262, k.W - 120, 20, { color: 0xff3b5c });
  g.bossName = k.hud(k.text(k.cx, 296, `RUG LORD${mc ? ` · HP = BONK MCAP $${k.fmt(mc)}` : ''}`, { size: 20, color: '#ff9aa8' }));
  k.announce('THE RUG LORD', 'Jump ON his rug when he swoops', { color: '#ff5c7a', sound: 'warning', hold: 1200 });
  k.shake(0.03, 600); k.flash(0xff2244, 200); k.mark('boss');
}
function updateBoss(s, k, dt) {
  const g = s.g, b = g.boss; b.t -= dt;
  if (b.state === 'hover') {
    b.y = 380 + Math.sin(k.time * 2) * 30;
    if (b.t <= 0) {
      if (b.throws < 3) { b.throws++; b.t = 1.3; addObj(s, k, 'rug', g.dist + b.x, 0, -260); k.sfx('shoot', { pitch: 0.7 }); }
      else { b.state = 'aim'; b.t = 1; k.popText(k.cx, 470, 'JUMP ON HIS RUG!', { size: 40, color: '#ffe14d', hold: 600 }); k.sfx('warning'); }
    }
  } else if (b.state === 'aim') { b.x += Math.sin(k.time * 40) * 3; if (b.t <= 0) b.state = 'swoop'; }
  else if (b.state === 'swoop') {
    b.x -= (380 + g.bosses * 40) * dt;
    const sy = surf(g, g.dist + b.x); b.y += (((sy ?? g.base) - 140) - b.y) * Math.min(1, dt * 8);
    const top = b.y - 45, dx = Math.abs(b.x - g.hx);
    if (dx < 105 && g.vy > 0 && g.y > top - 50 && g.y < top + 45) bossHit(s, k);
    else if (dx < 80 && g.y > top + 45 && g.y - 100 < b.y + 70) hurtHero(s, k, 'Swept away by the Rug Lord.');
    if (b.x < -250) { b.x = k.W + 200; b.state = 'back'; }
  } else if (b.state === 'back') { b.x += (k.W - 150 - b.x) * Math.min(1, dt * 3); b.y += (380 - b.y) * Math.min(1, dt * 3); if (Math.abs(b.x - (k.W - 150)) < 10) { b.state = 'hover'; b.t = 1; b.throws = 0; } }
  b.img.setPosition(b.x, b.y);
}
function bossHit(s, k) {
  const g = s.g, b = g.boss; b.hp--; g.vy = -1150;
  g.bossBar.set(b.hp / b.max); g.score += 500 * g.mult;
  k.hitstop(80); k.shake(0.025, 300); k.sfx('boom'); k.popText(b.x, b.y - 120, 'BONK!', { size: 56, color: '#ffd84d' });
  b.img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL); k.after(80, () => { if (b.img.active) { b.img.setTintMode(Phaser.TintModes.MULTIPLY); b.img.clearTint(); } });
  b.state = 'back'; b.x = Math.max(b.x, g.hx + 60);
  if (b.hp > 0) return;
  k.slowmo(0.3, 900); k.flash(0x3dff8a, 300); k.burst(b.x, b.y, { color: [0xff3b5c, 0x3dff8a, 0xffd84d], count: 90, speed: 900, size: 16 });
  k.sfx('explode'); b.img.destroy(); g.bossBar.destroy(); g.bossName.destroy(); g.boss = null; g.bosses++;
  g.score += 5000; g.bossAt = k.time + 120; g.stage++; enterStage(s, k, g.stage);
  k.announce('RUG LORD BONKED!', 'ENDLESS PUMP · +5000', { color: '#3dff8a', sound: 'win', hold: 1200 });
  boost(g, Math.ceil((g.dist + k.W * 0.7) / SEG), 24, 380);
}

// ───── fallback art ─────
function makeArt(s, k) {
  k.texture('surfer-fb', 120, 130, (c, w, h) => {
    c.fillStyle = '#ff7a3c'; c.beginPath(); c.ellipse(w / 2, h - 12, 56, 10, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1d6b32'; c.fillRect(w / 2 - 2, 8, 4, 20);
    c.fillStyle = '#3dff8a'; c.beginPath(); c.roundRect(w / 2 - 22, 22, 44, h - 46, 10); c.fill();
    c.lineWidth = 4; c.strokeStyle = '#0d3b1c'; c.stroke();
    c.fillStyle = '#111'; c.fillRect(w / 2 - 18, 44, 36, 10);
  });
  k.texture('rug-fb', 120, 50, (c, w, h) => {
    c.fillStyle = '#b3243c'; c.beginPath(); c.roundRect(2, 6, w - 4, h - 12, 8); c.fill();
    c.strokeStyle = '#ffd84d'; c.lineWidth = 4; c.strokeRect(10, 12, w - 20, h - 24);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(w * 0.35, h / 2, 6, 0, 7); c.arc(w * 0.65, h / 2, 6, 0, 7); c.fill();
  });
}
