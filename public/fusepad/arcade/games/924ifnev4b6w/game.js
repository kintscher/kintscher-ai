// BIG PERSONALITY: side-scrolling brawler. Tap punch, swipe up jump, swipe down GO BIG (she grows huge).
const STAGES = [
  { at: 0, name: 'THE FROZEN PIER', sub: 'Tap to punch the bears', pool: ['bear'] },
  { at: 5, name: 'RED CANDLES', sub: 'They hop at you. Jump or punch!', pool: ['bear', 'candle', 'bear'] },
  { at: 13, name: 'BRUTES & JEETS', sub: 'Brutes hit hard. Jeets steal sats.', pool: ['bear', 'candle', 'brute', 'jeet', 'bear'] },
];
const ENEMY = {
  bear: { hp: 2, speed: 115, h: 175, color: 0x8a5a3c, range: 95, wind: 0.55, pts: 50 },
  candle: { hp: 1, speed: 0, h: 140, color: 0xd94a3a, pts: 60 },
  brute: { hp: 6, speed: 75, h: 250, color: 0x5a3a2a, range: 130, wind: 0.85, pts: 150 },
  jeet: { hp: 1, speed: 330, h: 150, color: 0x9bd36a, pts: 120 },
};
const RANKS = [[0, 'PAPER HANDS'], [600, 'LOUD MOUTH'], [1800, 'BAGHOLDER'], [4500, 'MAIN CHARACTER'], [9000, 'BIG TITTY ENERGY']];
const BIGLINES = ['TOO MUCH PERSONALITY', 'BIG TITTY ENERGY!', "CAN'T BE CONTAINED", 'WAY TOO MUCH'];
const KILLWORDS = ['BONKED!', 'REKT!', 'SIT DOWN!', 'STACK IT!', 'BIG TITTY ENERGY!', 'NOPE!'];
const PERKS = [
  { id: 'upper', title: 'UPPERCUT', desc: '+1 punch damage', rarity: 'rare', color: 0xf7931a },
  { id: 'fast', title: 'FAST FISTS', desc: 'Punch 25% faster', rarity: 'common', color: 0x3fb8b0 },
  { id: 'magnet', title: 'FAUCET MAGNET', desc: 'Sats fly to you', rarity: 'common', color: 0xc9d3dc },
  { id: 'long', title: 'EXTRA EXTRA', desc: 'BIG lasts +2 s', rarity: 'epic', color: 0xff9a3c },
  { id: 'heart', title: 'THICK SKIN', desc: '+2 hearts', rarity: 'common', color: 0xd94a3a },
];

FUSE.game({
  title: 'BIG PERSONALITY',
  tagline: 'Too much personality for one screen.',
  hint: 'Drag to walk, tap to punch, swipe up to jump, swipe down to go BIG.',
  controls: 'stick',
  keys: 'A D / ← → move · Space punch · W / ↑ jump · S / ↓ go BIG',
  verbs: [
    { does: 'move', touch: 'drag', key: 'ArrowLeft ArrowRight' },
    { does: 'action', touch: 'tap', key: 'Space' },
    { does: 'jump', touch: 'swipe-up', key: 'ArrowUp' },
    { does: 'mark', mark: 'big', touch: 'swipe-down', key: 'ArrowDown' },
  ],
  font: 'luckiest',
  background: 0x0f2a3a,
  music: 'drive',
  cover: 'hero-big',
  meta: { medals: [800, 2500, 6000, 12000] },

  create(s, k) {
    const GY = Math.round(k.H * 0.8);
    s.g = {
      GY, enemies: [], sats: [], snow: [], meter: 0, big: 0, bigCount: 0, bigTarget: 1, sz: 1, face: 1,
      punchCd: 0, punchT: 0, hurtT: 0, inv: 0, hp: 5, kills: 0, st: 0, stageNum: 1, spawnT: 0.3, waveI: 0,
      boss: null, bossAt: 26, bossN: 0, combo: 0, comboT: 0, dmg: 1, cdMul: 1, bigDur: 6, magnet: false,
      over: false, started: false, dripT: 2, runT: 0, runF: 1, usedBig: false, stompT: 0, jumpWarn: 0,
      coachedBig: false, addT: 5, fullShown: false,
    };
    s.g.started = true;
    const g = s.g;
    const c0 = k.coins[0];
    g.heroFallback = c0 ? c0.key : k.shape('circle', 128, 0xf7931a);
    g.isFallback = !k.art('hero-idle');
    // background
    const bgRaw = k.art('bg') || makeBg(s, k), bgImg = s.textures.get(bgRaw).getSourceImage();
    // the image and its mirror side by side, so the tile has no seam
    const bgKey = k.texture('bp-bg-tile', bgImg.width * 2, bgImg.height, (c, w) => { c.drawImage(bgImg, 0, 0); c.save(); c.translate(w, 0); c.scale(-1, 1); c.drawImage(bgImg, 0, 0); c.restore(); });
    const src = s.textures.get(bgKey).getSourceImage();
    g.bg = s.add.tileSprite(k.cx, (GY + 40) / 2, k.W, GY + 40, bgKey).setDepth(0);
    g.bg.setTileScale((GY + 40) / Math.max(1, src.height));
    makePlanks(s, k);
    g.planks = s.add.tileSprite(k.cx, GY - 6, k.W, k.H - GY + 6, 'bp-planks').setOrigin(0.5, 0).setDepth(2);
    // faucet ally
    const fk = k.art('faucet') || (k.coins[1] ? k.coins[1].key : k.shape('circle', 100, 0xc9d3dc));
    g.faucet = s.add.image(k.W - 120, 330, fk).setDepth(6);
    g.faucet.setScale(150 / Math.max(g.faucet.width, g.faucet.height));
    g.faucet.setFlipX(!!k.art('faucet') ? false : false);
    k.tween({ targets: g.faucet, y: 342, yoyo: true, repeat: -1, duration: 1300, ease: 'Sine.easeInOut' });
    const ch = c0 && c0.chain ? c0.chain.change24h : null;
    g.dripInt = ch == null ? 2 : k.clamp(2.2 - ch / 60, 0.8, 3);
    const sym0 = c0 ? c0.symbol : 'BTC';
    g.dripText = k.hud(k.text(k.cx, 212, ch == null ? `FAUCET DRIP: STEADY · WAVES: $${sym0} 48H CHART` : `FAUCET DRIP: $${sym0} 24H ${ch >= 0 ? '+' : ''}${ch.toFixed(1)}% · WAVES: 48H CHART`, { size: 17, color: '#e8f4f8', stroke: null }));
    // snow
    for (let i = 0; i < 40; i++) g.snow.push(s.add.circle(k.rand(0, k.W), k.rand(230, k.H), k.rand(2, 5), 0xffffff, k.rand(0.4, 0.9)).setDepth(50));
    // hero
    g.shadow = s.add.ellipse(k.W * 0.3, GY + 4, 110, 22, 0x000000, 0.35).setDepth(19);
    g.hero = s.add.image(k.W * 0.3, GY, k.art('hero-idle') || g.heroFallback).setOrigin(0.5, 1).setDepth(30);
    g.hero.setScale((g.isFallback ? 150 : 210) / g.hero.height);
    g.j = k.jumper(g.hero, { speed: 400, jump: 1100, gravity: 2800, input: false });
    k.player(g.hero);
    k.setLives(g.hp);
    // HUD
    g.meterLabel = k.hud(k.text(40, 140, 'BIG PERSONALITY', { size: 20, color: '#f7931a', originX: 0 }));
    g.meterBar = k.bar(40, 160, 300, 22, { color: 0xf7931a });
    g.meterBar.set(0);
    g.stageText = k.hud(k.text(k.W - 40, 150, 'STAGE 1', { size: 24, color: '#3fb8b0', originX: 1 }));
    k.input.onTap(() => punch(s, k), { quick: true });
    k.input.onSwipe((dir) => {
      if (!g.started || g.over) return;
      if (dir === 'up') g.j.jump();
      else if (dir === 'down') goBig(s, k, false);
    });
  },

  start(s, k) {
    const g = s.g;
    g.started = true;
    k.setStage(1, STAGES[0].name, STAGES[0].sub);
    g.coachPunch = k.coach('bp-punch', 'TAP TO PUNCH · DRAG TO WALK', { arrow: 'tap', ms: 4000 });
    const t = k.team;
    if (t) k.after(2000, () => k.announce('FOR $' + t.mine.symbol, `${t.sides[t.side].pct}% OF THE WAR · $${t.rival.symbol} BACKS THE BEAR KING`, { color: '#f7931a', hold: 1100 }));
  },

  autopilot(s, k) {
    const g = s.g, h = g.hero;
    if (!g.started || g.over) return { x: 0, y: 0 };
    if (g.meter >= 1 && g.big <= 0) goBig(s, k, false);
    if (g.jumpWarn > 0) g.j.jump();
    let t = null, bd = 1e9;
    for (const e of g.enemies) { if (e.dead) continue; const d = Math.abs(e.x - h.x); if (d < bd) { bd = d; t = e; } }
    if (g.boss && g.boss.state !== 'enter') { const d = Math.abs(g.boss.x - h.x) - 80; if (d < bd) { bd = d; t = g.boss; } }
    if (!t) return { x: (k.cx - h.x) / 300, y: 0 };
    const dx = t.x - h.x;
    if (t.kind === 'candle' && t.z > 30 && Math.abs(dx) < 140) g.j.jump();
    if (Math.abs(dx) < (t === g.boss ? 200 : 120) * g.sz) { g.face = Math.sign(dx) || 1; punch(s, k); return { x: 0, y: 0 }; }
    return { x: Math.sign(dx), y: 0 };
  },

  update(s, k, dt) {
    const g = s.g, h = g.hero;
    if (g.over || !g.started) return;
    g.punchCd -= dt; g.punchT -= dt; g.hurtT -= dt; g.inv -= dt; g.jumpWarn -= dt;
    g.comboT -= dt; if (g.comboT <= 0) g.combo = 0;
    g.distT = (g.distT || 0) + dt; if (g.distT >= 1) { g.distT = 0; k.addScore(1); }
    // meter
    if (g.big <= 0) g.meter = Math.min(1, g.meter + dt * 0.012);
    if (!g.usedBig && k.time > 26) { g.meter = 1; goBig(s, k, true); }
    else if (!g.usedBig && g.meter >= 1 && k.time > 20) goBig(s, k, true);
    if (g.meter >= 1 && !g.fullShown) {
      g.fullShown = true;
      k.popText(h.x, h.y - 260 * g.sz, 'METER FULL!', { size: 40, color: '#f7931a' });
      if (!g.coachedBig) { g.coachedBig = true; g.coachBig = k.coach('bp-big', 'SWIPE DOWN TO GO BIG!', { arrow: 'down', ms: 4000 }); }
    }
    g.meterBar.set(g.big > 0 ? g.big / g.bigDur : g.meter);
    g.meterLabel.setColor(g.meter >= 1 && g.big <= 0 && Math.sin(k.time * 12) > 0 ? '#ffffff' : '#f7931a');
    // movement (kit jumper + safety net)
    const bx = h.x, onG = h.y >= g.GY - 1;
    g.j.update(dt, onG);
    if (h.y > g.GY) { h.y = g.GY; try { if (g.j.vy > 0) g.j.vy = 0; } catch (e) { /* ignore */ } }
    const sx = k.input.stick.x;
    if (Math.abs(h.x - bx) < 0.01 && Math.abs(sx) > 0.1) h.x += sx * 400 * dt;
    h.x = k.clamp(h.x, 70, k.W - 70);
    if (sx > 0.15) g.face = 1; else if (sx < -0.15) g.face = -1;
    h.setFlipX(g.face < 0);
    const moved = h.x - bx;
    g.bg.tilePositionX += moved * 0.25 / g.bg.tileScaleX;
    g.planks.tilePositionX += moved;
    // size
    const target = g.big > 0 ? g.bigTarget : 1;
    g.sz += (target - g.sz) * Math.min(1, dt * 6);
    // pose
    const hz = g.GY - h.y, air = hz > 4;
    let pose = 'hero-idle';
    if (g.hurtT > 0) pose = 'hero-hurt';
    else if (g.punchT > 0) pose = 'hero-punch';
    else if (air) pose = 'hero-jump';
    else if (Math.abs(moved) > 0.5) { g.runT -= dt; if (g.runT <= 0) { g.runT = 0.12; g.runF = 3 - g.runF; } pose = 'run-' + g.runF; }
    else if (g.big > 0) pose = 'hero-big';
    const key = k.art(pose) || k.art('hero-idle') || g.heroFallback;
    if (h.texture.key !== key) h.setTexture(key);
    h.setScale(((g.isFallback ? 150 : 210) * g.sz) / Math.max(1, h.height));
    h.setAlpha(g.inv > 0 && g.big <= 0 && Math.sin(k.time * 40) < 0 ? 0.45 : 1);
    g.shadow.setPosition(h.x, g.GY + 4).setScale(g.sz * Math.max(0.4, 1 - hz / 500), g.sz);
    // BIG mode
    if (g.big > 0) {
      g.big -= dt;
      if (Math.abs(moved) > 0.5 && !air) { g.stompT -= dt; if (g.stompT <= 0) { g.stompT = 0.32; k.shake(0.006 * g.sz, 90); k.sfx('thud', { pitch: 0.6 }); k.burst(h.x, g.GY, { color: [0xe8f4f8, 0xffffff], count: 8, speed: 260, size: 8 }); } }
      for (const e of g.enemies) if (!e.dead && Math.abs(e.x - h.x) < 70 * g.sz && e.z < 220 * g.sz) killEnemy(s, k, e, true);
      if (g.boss && g.boss.state !== 'enter' && Math.abs(g.boss.x - h.x) < 80 * g.sz + 90) { g.bossTouch = (g.bossTouch || 0) - dt; if (g.bossTouch <= 0) { g.bossTouch = 0.35; bossHit(s, k, 2); } }
      if (g.big <= 0) { g.big = 0; k.popText(h.x, h.y - 230, 'BACK TO NORMAL(ISH)', { size: 30, color: '#e8f4f8' }); k.sfx('whoosh', { pitch: 0.7 }); g.inv = 1; }
    }
    // spawning
    if (!g.boss) {
      g.spawnT -= dt;
      const alive = g.enemies.filter((e) => !e.dead).length, cap = Math.min(9, 3 + g.st + g.bossN * 2);
      if (g.spawnT <= 0 && alive < cap) { spawnEnemy(s, k, k.pick(STAGES[g.st].pool), k.chance(0.25)); g.spawnT = spawnGap(s, k); }
      if (g.kills >= g.bossAt) spawnBoss(s, k);
    } else {
      g.addT -= dt;
      if (g.addT <= 0) { g.addT = 6; if (g.enemies.filter((e) => !e.dead).length < 2) spawnEnemy(s, k, k.chance(0.5) ? 'bear' : 'candle', true); }
      updateBoss(s, k, dt);
    }
    // enemies
    for (const e of g.enemies) if (!e.dead) updateEnemy(s, k, e, dt);
    g.enemies = g.enemies.filter((e) => !e.dead);
    // faucet drip
    g.dripT -= dt;
    if (g.dripT <= 0) {
      g.dripT = g.dripInt * k.rand(0.8, 1.2);
      const heart = g.hp < 5 && k.chance(0.08);
      dropItem(s, k, g.faucet.x - 50, g.GY - (g.faucet.y + 55), k.rand(-520, -60), 0, heart ? 'heart' : 'sat');
      k.squash(g.faucet, { x: 1.1, y: 0.9, ms: 80 });
    }
    updateSats(s, k, dt);
    // snow
    for (const f of g.snow) { f.y += 50 * dt; f.x += Math.sin(k.time + f.y * 0.01) * 15 * dt; if (f.y > k.H) { f.y = 230; f.x = k.rand(0, k.W); } }
  },
});

// ───────── combat ─────────
function punch(s, k) {
  const g = s.g, h = g.hero;
  if (g.over || !g.started || g.punchCd > 0) return;
  if (g.coachPunch) { g.coachPunch.done(); g.coachPunch = null; }
  const big = g.big > 0;
  g.punchCd = 0.24 * g.cdMul * (big ? 1.2 : 1); g.punchT = 0.16;
  const range = 150 * g.sz + (big ? 60 : 0), hz = g.GY - h.y;
  let hits = 0;
  for (const e of g.enemies) {
    if (e.dead) continue;
    const dx = (e.x - h.x) * g.face;
    if (dx > -40 * g.sz && dx < range + (e.kind === 'brute' ? 30 : 0) && Math.abs(e.z - hz) < 170 * g.sz) { hitEnemy(s, k, e, g.dmg * (big ? 4 : 1), big); hits++; }
  }
  const b = g.boss;
  if (b && b.state !== 'enter') { const dx = (b.x - h.x) * g.face; if (dx > -80 && dx < range + 110) { bossHit(s, k, g.dmg * (big ? 4 : 1)); hits++; } }
  const fx = h.x + g.face * 95 * g.sz, fy = h.y - 120 * g.sz;
  const sw = s.add.arc(fx, fy, 40 * g.sz, g.face > 0 ? -60 : 120, g.face > 0 ? 60 : 240, false).setStrokeStyle(8, 0xffffff, 0.85).setDepth(31);
  k.tween({ targets: sw, alpha: 0, scale: 1.5, duration: 160, onComplete: () => sw.destroy() });
  if (hits) { k.sfx('hit', { pitch: Math.min(1.8, 0.9 + g.combo * 0.05) }); k.hitstop(big ? 70 : 35); k.shake(big ? 0.02 : 0.006, 100); k.burst(fx, fy, { color: [0xf7931a, 0xffffff], count: big ? 20 : 8, speed: 380, size: 9 }); }
  else { k.sfx('whoosh', { pitch: 1.5 }); k.burst(fx, fy, { color: 0xffffff, count: 4, speed: 160, size: 5 }); }
}

function hitEnemy(s, k, e, dmg, big) {
  const g = s.g;
  e.hp -= dmg; e.stun = 0.3;
  e.kb = g.face * (big ? 900 : 420) * (e.kind === 'brute' ? 0.4 : 1);
  if (e.state === 'wind') { e.state = 'rest'; e.t = 0.5; }
  e.img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
  const hk = k.art(`en-${e.kind}-hit`);
  if (hk) e.img.setTexture(hk);
  k.after(90, () => { if (e.img.active) { e.img.setTintMode(Phaser.TintModes.MULTIPLY); e.img.clearTint(); } });
  k.after(170, () => { if (e.img.active && !e.dead && hk) e.img.setTexture(e.key); });
  g.combo++; g.comboT = 1.5;
  k.addScore(Math.round(10 * (1 + g.combo * 0.1)));
  if (g.combo % 5 === 0) k.popText(g.hero.x, g.hero.y - 280 * g.sz, `COMBO ×${g.combo}`, { size: 36 + Math.min(20, g.combo), color: '#ffd84d' });
  if (!big) g.meter = Math.min(1, g.meter + (e.kind === 'brute' ? 0.12 : 0.1));
  k.popText(e.x, g.GY - e.z - ENEMY[e.kind].h, `${dmg}`, { size: 26, color: '#ffffff', rise: 50, hold: 80 });
  if (e.hp <= 0) killEnemy(s, k, e, big);
}

function killEnemy(s, k, e, big) {
  const g = s.g;
  if (e.dead) return;
  e.dead = true;
  const img = e.img, d = ENEMY[e.kind];
  k.tween({ targets: img, y: img.y - 260, x: img.x + (e.x < g.hero.x ? -200 : 200), angle: 540, alpha: 0, duration: 600, onComplete: () => img.destroy() });
  k.burst(e.x, g.GY - e.z - 60, { color: [d.color, 0xffffff, 0xe8f4f8], count: big ? 22 : 14, speed: 420, size: 11 });
  k.sfx('pop', { pitch: k.rand(0.8, 1.2) });
  const n = e.kind === 'jeet' ? 8 : e.kind === 'brute' ? 4 : k.randInt(1, 3);
  for (let i = 0; i < n; i++) dropItem(s, k, e.x, 60, k.rand(-260, 260), k.rand(400, 700), 'sat');
  g.kills++;
  k.addScore(d.pts * g.stageNum);
  g.meter = Math.min(1, g.meter + (big ? 0 : 0.05));
  k.popText(e.x, g.GY - e.z - d.h - 30, big ? 'SQUASHED!' : k.pick(KILLWORDS), { size: 32, color: '#f7931a' });
  if (k.team && g.kills % 5 === 0) k.popText(k.cx, 300, `+PUSH FOR $${k.team.mine.symbol}`, { size: 28, color: '#3fb8b0' });
  stageCheck(s, k);
}

function hurt(s, k, why) {
  const g = s.g;
  if (g.big > 0 || g.inv > 0 || g.over) return;
  g.inv = 1.1; g.hurtT = 0.35; g.combo = 0;
  k.shake(0.02, 220); k.flash(0xff2244, 120); k.sfx('hit', { pitch: 0.6 }); k.mark('hurt', why);
  g.hero.x = k.clamp(g.hero.x - g.face * 40, 70, k.W - 70);
  if (!k.test.god) { g.hp--; k.setLives(g.hp); }
  if (g.hp <= 0) die(s, k, why);
}

function rankOf(sc) { let r = RANKS[0][1]; for (const [at, n] of RANKS) if (sc >= at) r = n; return r; }

function die(s, k, why) {
  const g = s.g;
  g.over = true; k.sfx('lose');
  k.burst(g.hero.x, g.hero.y - 100, { color: [0xf7931a, 0xffffff], count: 30, speed: 500 });
  const sc = k.score, rank = rankOf(sc);
  k.over({
    title: rank,
    reason: `${why} · ${g.kills} bonked · went BIG ${g.bigCount}×`,
    share: `My rank in BIG PERSONALITY: ${rank} with ${sc} points. Got a bigger personality than me?`,
    revive: { text: 'Too much personality to quit. Back with 3 hearts, once.', then: () => {
      g.over = false; g.hp = 3; k.setLives(3); g.inv = 2.5;
      for (const e of g.enemies) if (!e.dead && Math.abs(e.x - g.hero.x) < 300) killEnemy(s, k, e, false);
      k.announce('STILL HERE!', 'personality restored', { color: '#f7931a', hold: 700 });
    } },
  });
}

// ───────── BIG ─────────
function goBig(s, k, auto) {
  const g = s.g, h = g.hero;
  if (g.over || !g.started) return;
  k.mark('big');
  if (g.big > 0) return;
  if (g.meter < 1) { k.popText(h.x, h.y - 240, 'NOT YET!', { size: 30, color: '#c9d3dc' }); k.sfx('blip', { pitch: 0.6 }); return; }
  g.meter = 0; g.fullShown = false; g.bigCount++; g.big = g.bigDur;
  g.bigTarget = Math.min(3.4, 1.7 + 0.5 * (g.bigCount - 1));
  if (!g.usedBig) { g.usedBig = true; k.mark('twist'); }
  if (g.coachBig) { g.coachBig.done(); g.coachBig = null; }
  k.flash(0xf7931a, 250); k.shake(0.03, 500); k.slowmo(0.4, 450);
  k.sfx('power'); k.sfx('boom', { pitch: 0.7 });
  k.ring(h.x, h.y - 100, 0xf7931a, 420, 600);
  k.burst(h.x, h.y - 100, { color: [0xf7931a, 0xffd84d, 0xffffff], count: 50, speed: 700, size: 14 });
  k.announce('BIG PERSONALITY!', (auto ? 'IT JUST CAME OUT! · ' : '') + BIGLINES[Math.min(BIGLINES.length - 1, g.bigCount - 1)], { color: '#f7931a', hold: 900 });
}

// ───────── stages / perks ─────────
function stageCheck(s, k) {
  const g = s.g;
  while (g.st + 1 < STAGES.length && g.kills >= STAGES[g.st + 1].at && g.bossN === 0) {
    g.st++; g.stageNum++;
    k.setStage(g.stageNum, STAGES[g.st].name, STAGES[g.st].sub);
    g.stageText.setText(`STAGE ${g.stageNum}`);
    if (g.st === 2) k.after(1500, () => offerPerks(s, k, 'PICK A POWER'));
  }
}

function offerPerks(s, k, title) {
  const g = s.g;
  if (g.over) return;
  const pool = PERKS.slice(), picks = [];
  while (picks.length < 3 && pool.length) picks.push(pool.splice(k.randInt(0, pool.length - 1), 1)[0]);
  k.choose(picks.map((p) => ({ title: p.title, desc: p.desc, rarity: p.rarity, icon: k.shape('star', 64, p.color) })), (i) => {
    const p = picks[i];
    if (p.id === 'upper') g.dmg++;
    else if (p.id === 'fast') g.cdMul *= 0.75;
    else if (p.id === 'magnet') g.magnet = true;
    else if (p.id === 'long') g.bigDur += 2;
    else if (p.id === 'heart') { g.hp = Math.min(7, g.hp + 2); k.setLives(g.hp); }
    k.popText(g.hero.x, g.hero.y - 260, p.title, { size: 34, color: '#3fb8b0' });
    k.sfx('levelup');
  }, { title });
}

function spawnGap(s, k) {
  const g = s.g, c0 = k.coins[0], cs = c0 && c0.chain && c0.chain.candles ? c0.chain.candles : [];
  let base = 1.8;
  if (cs.length) { const c = cs[g.waveI++ % cs.length]; base = 2.4 - (c && typeof c.c === 'number' ? c.c : 0.5) * 1.2; }
  if (g.kills < 3) base += 1;
  return Math.max(0.7, base - g.bossN * 0.25 - g.st * 0.15);
}

// ───────── enemies ─────────
function spawnEnemy(s, k, kind, fromLeft) {
  const g = s.g, d = ENEMY[kind];
  const side = kind === 'jeet' ? 1 : fromLeft ? -1 : 1;
  const x = g.kills < 2 && kind === 'bear' ? k.W - 80 : side > 0 ? k.W + 90 : -90;
  const key = k.art('en-' + kind) || fallbackEnemy(s, k, kind);
  const img = s.add.image(x, g.GY, key).setOrigin(0.5, 1).setDepth(20);
  img.setScale(d.h / Math.max(1, img.height));
  g.enemies.push({ kind, key, img, x, z: 0, vx: 0, vz: 0, hp: d.hp, state: 'walk', t: 0, kb: 0, stun: 0, hopT: k.rand(0.8, 1.4), dead: false, slow: g.kills < 2 ? 0.85 : 1 });
}

function fallbackEnemy(s, k, kind) {
  if (kind === 'candle') return k.texture('bp-candle', 80, 140, (c, w, h) => {
    c.fillStyle = '#7a1a14'; c.fillRect(w / 2 - 3, 0, 6, h);
    c.fillStyle = '#d94a3a'; c.fillRect(12, 20, w - 24, h - 40);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(30, 55, 8, 0, 7); c.arc(50, 55, 8, 0, 7); c.fill();
    c.fillStyle = '#111'; c.beginPath(); c.arc(31, 57, 4, 0, 7); c.arc(49, 57, 4, 0, 7); c.fill();
  });
  const col = ENEMY[kind].color;
  return k.blob(col, kind === 'brute' ? 160 : 128, kind === 'jeet' ? 'scared' : 'angry');
}

function updateEnemy(s, k, e, dt) {
  const g = s.g, h = g.hero, d = ENEMY[e.kind];
  if (e.stun > 0) e.stun -= dt;
  e.x += e.kb * dt; e.kb -= e.kb * Math.min(1, dt * 8);
  const dx = h.x - e.x, dir = Math.sign(dx) || 1, adx = Math.abs(dx), hz = g.GY - h.y, low = hz < 70;
  if (e.kind === 'bear' || e.kind === 'brute') {
    if (e.stun <= 0) {
      if (e.state === 'walk') {
        if (adx > d.range) e.x += dir * d.speed * e.slow * dt;
        else { e.state = 'wind'; e.t = d.wind * (k.time < 20 ? 1.6 : 1); e.img.setTint(0xff7755); }
        e.img.setFlipX(dir > 0);
      } else if (e.state === 'wind') {
        e.t -= dt;
        if (e.t <= 0) {
          e.img.clearTint(); k.squash(e.img, { x: 1.2, y: 0.85, ms: 90 });
          if (adx < d.range + 35 && low) {
            if (k.time < 12) { k.popText(e.x, g.GY - d.h - 20, 'WHIFF! PUNCH FIRST!', { size: 26, color: '#e8f4f8' }); k.sfx('whoosh', { pitch: 0.8 }); }
            else hurt(s, k, e.kind === 'bear' ? 'A bear swiped you.' : 'A brute flattened you.');
          }
          if (e.kind === 'brute') { k.shake(0.01, 150); k.ring(e.x, g.GY, 0xd94a3a, 160, 250); k.sfx('thud'); }
          e.state = 'rest'; e.t = 0.9;
        }
      } else { e.t -= dt; if (e.t <= 0) e.state = 'walk'; }
    }
  } else if (e.kind === 'candle') {
    if (e.z <= 0 && e.vz <= 0) {
      e.z = 0; e.vz = 0; e.vx = 0; e.hopT -= dt;
      if (e.hopT <= 0 && e.stun <= 0) { e.vz = 850; e.vx = dir * (200 + g.st * 20); e.hopT = k.rand(1.0, 1.6); k.sfx('jump', { pitch: 1.6 }); }
    } else { e.vz -= 2300 * dt; e.z += e.vz * dt; e.x += e.vx * dt; if (e.z < 0) e.z = 0; }
    if (adx < 55 && Math.abs(hz - e.z) < 90) hurt(s, k, 'A red candle bonked you.');
  } else if (e.kind === 'jeet') {
    e.x -= d.speed * dt;
    if (e.x < -120) { e.dead = true; e.img.destroy(); k.popText(80, g.GY - 200, 'JEET RAN OFF!', { size: 28, color: '#9bd36a' }); g.combo = 0; return; }
  }
  if (e.x < -220 || e.x > k.W + 220) { e.dead = true; e.img.destroy(); return; }
  e.img.setPosition(e.x, g.GY - e.z);
}

// ───────── sats ─────────
function dropItem(s, k, x, z, vx, vz, type) {
  const g = s.g;
  const key = type === 'heart' ? (k.art('heart') || k.shape('heart', 48, 0xff4466)) : (k.art('sat') || k.shape('circle', 40, 0xf7931a));
  const img = s.add.image(x, g.GY - z, key).setOrigin(0.5, 1).setDepth(25);
  img.setScale((type === 'heart' ? 52 : 40) / Math.max(img.width, img.height));
  if (g.sats.length > 60) { const o = g.sats.shift(); o.img.destroy(); }
  g.sats.push({ img, x, z, vx, vz, life: 7, type });
}

function updateSats(s, k, dt) {
  const g = s.g, h = g.hero, hz = g.GY - h.y;
  g.sats = g.sats.filter((p) => {
    if (p.z > 0 || p.vz > 0) { p.vz -= 1800 * dt; p.z += p.vz * dt; p.x += p.vx * dt; if (p.z <= 0) { p.z = 0; p.vz = 0; p.vx *= 0.3; } }
    p.x = k.clamp(p.x, 30, k.W - 30);
    if (g.magnet && Math.abs(p.x - h.x) < 280) p.x += Math.sign(h.x - p.x) * 500 * dt;
    p.life -= dt;
    p.img.setPosition(p.x, g.GY - p.z).setAlpha(p.life < 2 && Math.sin(k.time * 30) < 0 ? 0.3 : 1);
    if (Math.abs(p.x - h.x) < 55 * g.sz + 15 && Math.abs(p.z - hz) < 160 * g.sz) {
      if (p.type === 'heart') { g.hp = Math.min(7, g.hp + 1); k.setLives(g.hp); k.sfx('power'); k.popText(p.x, g.GY - 160, '+HEART', { size: 30, color: '#ff6688' }); }
      else { g.satsN = (g.satsN || 0) + 1; k.addScore(5); g.meter = Math.min(1, g.meter + (g.big > 0 ? 0 : 0.02)); k.sfx('coin', { pitch: 1 + (g.satsN % 10) * 0.06 }); }
      p.img.destroy(); return false;
    }
    if (p.life <= 0) { p.img.destroy(); return false; }
    return true;
  });
}

// ───────── boss ─────────
function rivalIndex(k) { const t = k.team; if (t) { const sd = t.sides[1 - t.side]; return sd ? sd.coin : 1; } return k.coins.length > 1 ? 1 : 0; }

function spawnBoss(s, k) {
  const g = s.g;
  g.bossN++;
  const hp = 40 + g.bossN * 20;
  const img = s.add.image(k.W + 220, g.GY, k.art('boss') || k.blob(0x6e3a26, 256, 'angry')).setOrigin(0.5, 1).setDepth(22);
  img.setScale(330 / Math.max(1, img.height));
  const ri = rivalIndex(k), rc = k.coins[ri];
  const b = { img, x: k.W + 220, hp, maxHp: hp, state: 'enter', t: 0, n: 0, vx: 0, kind: 'boss' };
  if (rc) b.crest = k.coinSprite(ri, b.x, g.GY - 380, 90).setDepth(23);
  g.boss = b;
  const mc = rc && rc.chain ? rc.chain.marketCap : null;
  const label = rc ? (mc != null ? `HP = $${rc.symbol} MARKET CAP $${k.fmt(mc)}` : `HP = $${rc.symbol} MARKET CAP`) : 'THE BEAR KING';
  g.bossBar = k.bar(60, 252, k.W - 120, 22, { color: 0xd94a3a });
  g.bossBar.set(1);
  g.bossName = k.hud(k.text(k.cx, 292, `BEAR KING · ${label}`, { size: 20, color: '#ffb0a0' }));
  k.flash(0xd94a3a, 200); k.shake(0.03, 600); k.sfx('warning'); k.sfx('explode');
  k.music('tense');
  k.announce('⚠ THE BEAR KING', 'Punch him · JUMP his stomps and charges', { color: '#ff7766', hold: 1200 });
  k.mark('boss');
}

function bossTele(s, k, x, w) {
  const g = s.g, r = s.add.ellipse(x, g.GY + 4, w * 2, 40, 0xd94a3a, 0.35).setStrokeStyle(4, 0xd94a3a, 0.9).setDepth(3);
  k.tween({ targets: r, alpha: 0.4, yoyo: true, repeat: -1, duration: 140 });
  return r;
}

function updateBoss(s, k, dt) {
  const g = s.g, b = g.boss, h = g.hero, hz = g.GY - h.y;
  const rage = b.hp < b.maxHp / 2;
  if (b.state === 'enter') { b.x -= 170 * dt; if (b.x <= k.W - 170) { b.state = 'idle'; b.t = 1.5; } }
  else if (b.state === 'idle') {
    const dx = h.x - b.x;
    if (Math.abs(dx) > 200) b.x += Math.sign(dx) * 60 * dt;
    b.t -= dt * (rage ? 1.4 : 1);
    if (b.t <= 0) {
      const atk = ['stomp', 'rain', 'charge'][b.n++ % 3];
      b.state = 'busy';
      if (atk === 'stomp') {
        const zx = b.x, tele = bossTele(s, k, zx, 230); g.jumpWarn = 0.9; k.sfx('warning', { pitch: 1.2 });
        k.popText(zx, g.GY - 400, 'JUMP!', { size: 44, color: '#ff7766' });
        k.tween({ targets: b.img, y: g.GY - 120, duration: 400, yoyo: true, ease: 'Quad.easeOut' });
        k.after(850, () => { tele.destroy(); if (g.boss !== b) return; k.shake(0.03, 300); k.sfx('explode', { pitch: 0.8 }); k.ring(zx, g.GY, 0xd94a3a, 230, 300); if (Math.abs((g.GY - g.hero.y)) < 60 && Math.abs(g.hero.x - zx) < 230) hurt(s, k, 'The Bear King stomped you.'); b.state = 'idle'; b.t = 1.6; });
      } else if (atk === 'rain') {
        k.sfx('warning');
        const n = rage ? 4 : 3;
        for (let i = 0; i < n; i++) {
          const x = k.clamp(h.x + (i - (n - 1) / 2) * 140 + k.rand(-30, 30), 60, k.W - 60), tele = bossTele(s, k, x, 55);
          k.after(900 + i * 120, () => {
            tele.destroy();
            const c = s.add.image(x, 260, k.art('en-candle') || fallbackEnemy(s, k, 'candle')).setOrigin(0.5, 1).setDepth(26);
            c.setScale(120 / Math.max(1, c.height));
            k.tween({ targets: c, y: g.GY, duration: 230, ease: 'Quad.easeIn', onComplete: () => { k.shake(0.01, 100); k.burst(x, g.GY - 30, { color: [0xd94a3a, 0xffffff], count: 10 }); if (Math.abs(g.hero.x - x) < 55) hurt(s, k, 'A red candle fell on you.'); k.tween({ targets: c, alpha: 0, duration: 250, onComplete: () => c.destroy() }); } });
          });
        }
        k.after(1700, () => { if (g.boss === b) { b.state = 'idle'; b.t = 1.4; } });
      } else {
        const dir = h.x < b.x ? -1 : 1, line = s.add.rectangle(k.cx, g.GY - 30, k.W, 60, 0xd94a3a, 0.25).setDepth(3);
        g.jumpWarn = 0.9; k.popText(k.cx, g.GY - 420, 'JUMP!', { size: 44, color: '#ff7766' }); k.sfx('charge');
        k.after(800, () => { line.destroy(); if (g.boss !== b) return; b.state = 'charge'; b.vx = dir * (rage ? 1050 : 850); b.hitDone = false; g.jumpWarn = 0.5; k.sfx('dash', { pitch: 0.7 }); });
      }
    }
  } else if (b.state === 'charge') {
    b.x += b.vx * dt;
    if (!b.hitDone && Math.abs(h.x - b.x) < 90 && hz < 120) { b.hitDone = true; hurt(s, k, 'The Bear King ran you over.'); }
    if (b.x < 130 || b.x > k.W - 130) { b.x = k.clamp(b.x, 130, k.W - 130); b.state = 'idle'; b.t = 1.4; k.shake(0.02, 200); k.sfx('thud', { pitch: 0.6 }); }
  }
  b.x = b.state === 'enter' ? b.x : k.clamp(b.x, 120, k.W - 120);
  b.img.x = b.x; if (b.state !== 'busy') b.img.y = g.GY;
  b.img.setFlipX(h.x > b.x);
  if (b.crest) b.crest.setPosition(b.x, b.img.y - b.img.displayHeight - 30);
}

function bossHit(s, k, dmg) {
  const g = s.g, b = g.boss;
  if (!b) return;
  b.hp -= dmg; g.bossBar.set(Math.max(0, b.hp / b.maxHp));
  g.combo++; g.comboT = 1.5; k.addScore(20 * dmg);
  k.popText(b.x + k.rand(-40, 40), g.GY - 340, `${dmg}`, { size: 30, color: '#ffd84d', rise: 60, hold: 80 });
  b.img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
  if (k.art('boss-hurt')) b.img.setTexture(k.art('boss-hurt'));
  k.after(90, () => { if (b.img.active) { b.img.setTintMode(Phaser.TintModes.MULTIPLY); if (b.hp < b.maxHp / 2) b.img.setTint(0xff9a8a); else b.img.clearTint(); } });
  k.after(200, () => { if (b.img.active && k.art('boss')) b.img.setTexture(k.art('boss')); });
  if (g.big <= 0) g.meter = Math.min(1, g.meter + 0.04);
  if (b.hp <= 0) bossDown(s, k);
}

function bossDown(s, k) {
  const g = s.g, b = g.boss;
  g.boss = null;
  k.hitstop(200); k.slowmo(0.3, 1000); k.shake(0.04, 800); k.flash(0xffffff, 300); k.sfx('explode');
  k.ring(b.x, g.GY - 150, 0xf7931a, 500, 800);
  k.burst(b.x, g.GY - 150, { color: [0xf7931a, 0xd94a3a, 0xffffff], count: 90, speed: 900, size: 18 });
  k.tween({ targets: b.img, y: b.img.y - 500, angle: 720, alpha: 0, duration: 1000, onComplete: () => b.img.destroy() });
  if (b.crest) k.tween({ targets: b.crest, y: -200, alpha: 0, duration: 900, onComplete: () => b.crest.destroy() });
  g.bossBar.destroy(); g.bossName.destroy();
  for (let i = 0; i < 16; i++) dropItem(s, k, b.x, 200, k.rand(-400, 400), k.rand(300, 900), 'sat');
  k.addScore(3000 * g.bossN);
  k.mark('bossdown');
  k.music('drive');
  g.over = true; g.bossAt = Infinity; // the fight is over: the finale plays without input, and no second boss comes
  for (const e of g.enemies) if (!e.dead) killEnemy(s, k, e, false);
  k.announce('BEAR KING DOWN!', 'Something is falling from the sky…', { color: '#f7931a', hold: 1300 });
  k.after(1800, () => finale(s, k));
}

// the finale: a giant coin falls, she catches it in one hand and throws it back to the moon
function finale(s, k) {
  const g = s.g, h = g.hero;
  k.mark('finale');
  h.setFlipX(false); h.setScale(h.scaleX / (g.sz || 1)); h.setAlpha(1).clearTint(); // back to her normal size
  const win = k.art('hero-win'); if (win) h.setTexture(win);
  const spot = k.clamp(h.x, 260, k.W - 260), handY = Math.max(420, h.y - h.displayHeight - 90);
  k.tween({ targets: h, x: spot, duration: 700, ease: 'Sine.easeOut' }); // she runs under it
  const coinKey = k.art('sat') || k.texture('bp-coin', 300, 300, (c, w) => { c.fillStyle = '#f7931a'; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 6, 0, 7); c.fill(); c.strokeStyle = '#ffd84d'; c.lineWidth = 12; c.stroke(); });
  const coin = s.add.image(spot, -300, coinKey).setDepth(40);
  coin.setScale(220 / coin.height);
  k.sfx('warning'); k.shake(0.012, 900);
  k.tween({ targets: coin, y: handY, angle: 720, duration: 1000, ease: 'Quad.easeIn', onComplete: () => {
    k.hitstop(120); k.shake(0.04, 500); k.flash(0xffffff, 200); k.sfx('boom', { pitch: 0.6 });
    k.ring(coin.x, coin.y, 0xf7931a, 420, 600);
    k.burst(coin.x, coin.y, { color: [0xffd84d, 0xf7931a, 0xffffff], count: 60, speed: 800, size: 14 });
    k.announce('ONE HAND!', 'BIG PERSONALITY', { color: '#f7931a', hold: 1000 });
    k.addScore(2000);
    k.after(1400, () => {
      const punch = k.art('hero-punch'); if (punch) h.setTexture(punch);
      k.sfx('dash'); k.shake(0.03, 300);
      k.tween({ targets: coin, x: k.W * 0.3, y: k.H * 0.25, scale: coin.scale * 0.55, angle: '+=1080', duration: 1100, ease: 'Quad.easeOut', onComplete: () => {
        k.sfx('power'); k.flash(0xffd84d, 180); k.ring(coin.x, coin.y, 0xffd84d, 260, 700);
        if (win) h.setTexture(win);
        k.tween({ targets: coin, scale: coin.scale * 1.08, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.easeInOut' });
        k.announce('BACK TO THE MOON!', 'BIG TITTY ENERGY', { color: '#ffd84d', hold: 1500 });
        k.addScore(2000);
        k.after(2200, () => {
          const sc = k.score, rank = rankOf(sc);
          k.win({ title: rank, reason: `${g.kills} bonked · went BIG ${g.bigCount}× · back to the moon`, share: `My rank in BIG PERSONALITY: ${rank} with ${sc} points. Got a bigger personality than me?` });
        });
      } });
    });
  } });
}

// ───────── art fallbacks ─────────
function makeBg(s, k) {
  return k.texture('bp-bg', 720, 1100, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0f2a3a'); gr.addColorStop(0.6, '#2e6f7a'); gr.addColorStop(1, '#3fb8b0');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    const layer = (y, amp, col, seed) => { c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 24) c.lineTo(x, y + 8 + Math.sin(x * 0.01 + seed) * amp + ((x * 7 + seed) % 5)); c.lineTo(w, h); c.fill(); c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 24) c.lineTo(x, y + Math.sin(x * 0.01 + seed) * amp + ((x * 7 + seed) % 5)); c.lineTo(w, h); c.fill(); };
    layer(h * 0.45, 60, '#1d4a5a', 1); layer(h * 0.6, 40, '#e8f4f8', 3); layer(h * 0.72, 25, '#2a7f86', 5);
    for (let i = 0; i < 4; i++) { const x = 80 + i * 180, y = h * 0.66; c.fillStyle = '#5a3d2b'; c.fillRect(x - 40, y - 70, 80, 70); c.fillStyle = '#e8f4f8'; c.beginPath(); c.moveTo(x - 50, y - 70); c.lineTo(x, y - 110); c.lineTo(x + 50, y - 70); c.fill(); c.fillStyle = '#f7931a'; c.beginPath(); c.arc(x + 50, y - 60, 10, 0, 7); c.fill(); c.fillStyle = 'rgba(247,147,26,0.25)'; c.beginPath(); c.arc(x + 50, y - 60, 28, 0, 7); c.fill(); }
  });
}

function makePlanks(s, k) {
  k.texture('bp-planks', 256, 200, (c, w, h) => {
    c.fillStyle = '#5a3d2b'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#3a2618'; c.lineWidth = 4;
    for (let x = 0; x < w; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 40; y < h; y += 50) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.fillStyle = '#e8f4f8'; c.beginPath(); c.moveTo(0, 0); for (let x = 0; x <= w; x += 16) c.lineTo(x, 12 + Math.sin(x * 0.2) * 5); c.lineTo(w, 0); c.fill();
  });
}
