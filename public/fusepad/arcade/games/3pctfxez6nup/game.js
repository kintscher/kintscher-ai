// CLIP CAT ORBIT: hopper climber. Clip Cat hops up floating candles; every 20 points POPCAT rises as a boss candle.
const G = 2600, JV = 1250, SPD = 430, FOOT = 40;
const RANKS = [[0, 'PAPER WHISKERS'], [20, 'SPACE KITTEN'], [40, 'ASTRO CAT'], [80, 'MOON MOUSER'], [140, 'DIAMOND CLAWS']];
const ARMOR = [['DOUBLE JUMP', 'Paperclip boots: jump again in mid-air'], ['CLIP SHIELD', 'Blocks one hit, refills after each boss'], ['CLIP CROWN', 'Coins fly to you']];

FUSE.game({
  title: 'Clip Cat Orbit',
  tagline: 'Small cat. Big candles. Pop pop.',
  hint: 'Drag left/right to steer. Tap to jump. Stomp the boss flame!',
  controls: 'drag',
  keys: 'A D / ← → move · Space / W / ↑ jump',
  verbs: [{ does: 'jump', touch: 'tap', key: 'Space' }, { does: 'move', touch: 'drag', key: 'ArrowLeft ArrowRight' }],
  font: 'lilita',
  background: 0x1a0b3a,
  music: 'bounce',
  cover: 'cover',
  meta: { medals: [20, 45, 90, 150] },

  create(s, k) {
    makeArt(s, k);
    const startY = k.H - 260;
    s.g = { plats: [], coins: [], items: [], bullets: [], camY: 0, topY: startY, prevX: k.cx, startY, climb: 0, bonus: 0,
      vx: 0, vy: 0, ground: null, coyote: 0, jumpBuf: 0, usedDouble: false, inv: 0, lives: 3, dead: false, started: false,
      armor: 0, shieldUp: false, boss: null, bossN: 0, nextBoss: 20, lock: false, combo: 0, hurtT: 0, bestY: startY };
    const g = s.g;
    const bgk = k.art('bg');
    if (bgk) { const b = s.add.image(k.cx, k.cy, bgk).setScrollFactor(0).setDepth(-50); b.setScale(Math.max(k.W / b.width, k.H / b.height)); g.bg = b; }
    else k.bg('stars', { color: 0x2a1460, color2: 0x0a0420 });
    const ch = k.coins[1] && k.coins[1].chain ? k.coins[1].chain.change24h : null;
    if (g.bg && ch != null && ch < 0) g.bg.setTint(0xffd6e0);
    addPlat(s, k, 'g', k.cx, startY, 420, 0);
    g.cat = s.add.image(k.cx, startY - FOOT, k.art('hero-idle') || (k.coins[0] && k.coins[0].key) || k.shape('circle', 80, 0xffffff)).setDepth(50);
    g.catScale = 96 / Math.max(g.cat.width, g.cat.height); g.cat.setScale(g.catScale);
    g.bubble = s.add.circle(0, 0, 62).setStrokeStyle(5, 0x6cf2ff, 0.8).setFillStyle(0x6cf2ff, 0.12).setDepth(51).setVisible(false);
    k.player(g.cat);
    while (g.topY > g.camY - 400) genRow(s, k);
    k.setLives(3);
    const mood = ch != null ? `POPCAT 24H ${ch > 0 ? '+' : ''}${ch.toFixed(1)}%${ch < 0 ? ' · red skies' : ''}` : 'CLIP CAT · DAY ONE';
    k.hud(k.text(k.cx, 200, mood, { size: 20, color: ch != null && ch < 0 ? '#ff8fa3' : '#5dffa8', stroke: null }));
    g.armorText = k.hud(k.text(30, 250, '', { size: 20, color: '#d8d8ff', originX: 0, stroke: null }));
    k.input.onTap(() => { g.jumpBuf = 0.14; }, { quick: true });
    g.voidGlow = k.hud(s.add.rectangle(k.cx, k.H - 90, k.W, 180, 0xff2244, 1).setAlpha(0), 900);
  },

  start(s, k) {
    s.g.coach = k.coach('cc-move', 'DRAG ◀ ▶ TO STEER · TAP TO JUMP', { arrow: 'tap', y: k.H * 0.45, ms: 4000 });
    k.setStage(1, 'LIFT OFF', 'Hop up the green candles. Red ones burn.');
  },

  autopilot(s, k) {
    const g = s.g, c = g.cat, feet = c.y + FOOT; let tx = null;
    if (g.boss && g.boss.alive && c.y < g.boss.flameY + 260) tx = g.boss.x;
    else { let best = null, bd = 1e9; for (const p of g.plats) { if (p.kind === 'r' || p.dead) continue; if (p.top < feet - 30 && p.top > feet - 280) { const d = Math.abs(p.x - c.x); if (d < bd) { bd = d; best = p; } } } if (best) tx = best.x; }
    if (g.ground && tx != null && Math.abs(tx - c.x) < 260) g.jumpBuf = 0.14;
    return { x: tx == null ? 0 : k.clamp((tx - c.x) / 80, -1, 1), y: 0 };
  },

  update(s, k, dt) {
    const g = s.g, c = g.cat;
    if (g.dead) return;
    g.inv -= dt; g.jumpBuf -= dt; g.coyote -= dt; g.hurtT -= dt;
    // movement
    const sx = k.input.stick.x;
    g.vx += (sx * SPD - g.vx) * Math.min(1, dt * 12);
    c.x = k.clamp(c.x + g.vx * dt, 40, k.W - 40);
    if (Math.abs(sx) > 0.1) c.setFlipX(sx < 0);
    // jump
    if (g.jumpBuf > 0) {
      if (g.ground || g.coyote > 0) doJump(s, k, false);
      else if (g.armor >= 1 && !g.usedDouble && g.vy > -600) doJump(s, k, true);
    }
    // gravity + landing
    if (g.ground) {
      const p = g.ground;
      if (p.dead || Math.abs(c.x - p.x) > p.w / 2 + 18) { g.ground = null; g.coyote = 0.1; }
      else { c.y = p.top - FOOT; g.vy = 0; if (p.move) c.x = k.clamp(c.x + p.move * dt, 40, k.W - 40); }
    }
    if (!g.ground) {
      const prevFeet = c.y + FOOT;
      g.vy = Math.min(g.vy + G * dt, 1700); c.y += g.vy * dt;
      const feet = c.y + FOOT;
      if (g.vy > 0) for (const p of g.plats) {
        if (p.kind === 'r' || p.dead) continue;
        if (Math.abs(c.x - p.x) < p.w / 2 + 18 && prevFeet <= p.top + 2 && feet >= p.top) { land(s, k, p); break; }
      }
    }
    // pose
    const pose = g.hurtT > 0 ? 'hero-hurt' : g.ground ? 'hero-idle' : g.vy < 0 ? 'hero-jump' : 'hero-fall';
    const pk = k.art(pose); if (pk && c.texture.key !== pk) c.setTexture(pk);
    g.bubble.setVisible(g.shieldUp).setPosition(c.x, c.y);
    c.setAlpha(g.inv > 0 && Math.sin(k.time * 40) < 0 ? 0.45 : 1);
    // platforms
    for (const p of g.plats) {
      if (p.move && !p.dead) { p.x += p.move * dt; if (p.x < p.w / 2 + 10 || p.x > k.W - p.w / 2 - 10) p.move *= -1; p.img.x = p.x; if (p.fl) p.fl.x = p.x; }
      if (p.crumbleT > 0) { p.crumbleT -= dt; p.img.x = p.x + Math.sin(k.time * 60) * 4; if (p.crumbleT <= 0) { p.dead = true; k.sfx('thud', { pitch: 1.5 }); k.tween({ targets: p.img, y: p.img.y + 300, alpha: 0, duration: 500 }); } }
      if (p.kind === 'r' && Math.abs(c.x - p.x) < p.w / 2 + 12 && c.y + FOOT > p.top - 55 && c.y - 30 < p.top + 80) hurt(s, k, 'Burned by a red candle.');
      if (p.fl) p.fl.setScale(p.flS * (1 + Math.sin(k.time * 14 + p.x) * 0.12));
    }
    // coins + items
    g.coins = g.coins.filter((o) => {
      if (g.armor >= 3 && k.dist(o, c) < 280) { o.x += (c.x - o.x) * Math.min(1, dt * 8); o.y += (c.y - o.y) * Math.min(1, dt * 8); }
      if (k.dist(o, c) < 60) { g.bonus++; g.combo++; k.sfx('coin', { pitch: 1 + Math.min(12, g.combo) * 0.05 }); k.burst(o.x, o.y, { color: [0xffd84d, 0xffffff], count: 8, speed: 220, size: 8 }); k.popText(o.x, o.y - 30, '+1', { size: 26, color: '#ffd84d' }); o.destroy(); return false; }
      if (o.y > g.camY + k.H + 200) { o.destroy(); return false; }
      return true;
    });
    g.items = g.items.filter((o) => {
      o.angle += dt * 60;
      if (k.dist(o, c) < 66) {
        if (o.kind === 'fish') { g.bonus += 5; k.popText(o.x, o.y - 40, 'SPACE FISH +5', { size: 32, color: '#6cf2ff' }); k.sfx('power'); }
        else { g.shieldUp = true; k.popText(o.x, o.y - 40, 'BUBBLE!', { size: 32, color: '#6cf2ff' }); k.sfx('power'); }
        k.ring(o.x, o.y, 0x6cf2ff, 120); o.destroy(); return false;
      }
      if (o.y > g.camY + k.H + 200) { o.destroy(); return false; }
      return true;
    });
    // bullets
    g.bullets = g.bullets.filter((b) => {
      b.x += b.vx * dt; b.y += b.vy * dt; b.angle += dt * 200;
      if (k.dist(b, c) < 42) { hurt(s, k, 'Popped by POPCAT.'); b.destroy(); return false; }
      if (b.x < -60 || b.x > k.W + 60 || b.y < g.camY - 100 || b.y > g.camY + k.H + 100) { b.destroy(); return false; }
      return true;
    });
    if (g.boss) bossUpdate(s, k, dt);
    // camera: follows up, slowly rises on its own (the void chases you)
    if (!g.lock) {
      if (g.started && k.score >= 4 && g.inv <= 0) g.camY -= (14 + Math.min(60, k.score * 0.9)) * dt;
      g.camY = Math.min(g.camY, c.y - k.H * 0.45);
      while (g.topY > g.camY - 400) genRow(s, k);
    }
    s.cameras.main.scrollY = g.camY;
    const danger = k.clamp((c.y - (g.camY + k.H * 0.7)) / (k.H * 0.3), 0, 1);
    g.voidGlow.setAlpha(danger * (0.6 + Math.sin(k.time * 14) * 0.2));
    if (danger > 0.5 && !g.warned) { g.warned = true; k.popText(c.x, c.y - 90, 'JUMP!', { size: 34, color: '#ff5c7a' }); k.sfx('warning', { pitch: 1.4 }); } else if (danger < 0.2) g.warned = false;
    // cleanup
    g.plats = g.plats.filter((p) => { if (p.top > g.camY + k.H + 250) { p.img.destroy(); if (p.fl) p.fl.destroy(); return false; } return true; });
    // score
    g.climb = Math.max(g.climb, g.startY - c.y);
    k.setScore(Math.floor(g.climb / 120) + g.bonus);
    if (!g.boss && k.score >= g.nextBoss) startBoss(s, k);
    if (c.y - 50 > g.camY + k.H) fell(s, k);
  },
});

// ───────── world ─────────
function addPlat(s, k, kind, x, top, w, move) {
  const key = kind === 'r' ? 'cnd-r' : kind === 'c' ? 'cnd-c' : 'cnd-g';
  const img = s.add.image(x, top, key).setOrigin(0.5, 0.2).setDisplaySize(w, 100).setDepth(20);
  const p = { kind, x, top, w, move: move || 0, img, dead: false, crumbleT: 0 };
  if (kind === 'r') { p.fl = s.add.image(x, top - 30, 'fx-flame').setDepth(21).setBlendMode('ADD'); p.flS = 1; }
  s.g.plats.push(p); return p;
}

function genRow(s, k) {
  const g = s.g, sc = k.score, gap = k.rand(130, 160) + Math.min(50, sc * 1.1), y = g.topY - gap, oldX = g.prevX;
  g.topY = y;
  const w = Math.max(110, 190 - sc * 1.2);
  const x = k.clamp(oldX + k.rand(-250, 250), w / 2 + 20, k.W - w / 2 - 20); g.prevX = x;
  const kind = sc >= 25 && k.chance(0.2) ? 'c' : 'g';
  const move = sc >= 8 && k.chance(Math.min(0.4, 0.1 + sc * 0.005)) ? k.rand(60, 110 + sc) * (k.chance(0.5) ? 1 : -1) : 0;
  addPlat(s, k, kind, x, y, w, move);
  if (k.chance(0.5)) coin(s, k, x, y - 80);
  if (sc >= 2 && k.chance(Math.min(0.55, 0.18 + sc * 0.008))) {
    for (let i = 0; i < 6; i++) { const rx = k.rand(80, k.W - 80); if (Math.abs(rx - x) > 190 && Math.abs(rx - oldX) > 190) { addPlat(s, k, 'r', rx, y + gap * 0.45, 110, 0); break; } }
  }
  if (sc >= 5 && k.chance(0.04)) item(s, k, 'fish', k.rand(100, k.W - 100), y - 140);
  else if (sc >= 10 && !g.shieldUp && k.chance(0.02)) item(s, k, 'shield', k.rand(100, k.W - 100), y - 140);
}

function coin(s, k, x, y) {
  const key = k.art('coin') || (k.coins[0] && k.coins[0].key) || k.shape('circle', 48, 0xffd84d);
  const o = s.add.image(x, y, key).setDepth(30); o.setScale(54 / Math.max(o.width, o.height));
  k.tween({ targets: o, y: y - 10, yoyo: true, repeat: -1, duration: 600 });
  s.g.coins.push(o);
}
function item(s, k, kind, x, y) {
  const o = s.add.image(x, y, k.art(kind) || k.shape(kind === 'fish' ? 'diamond' : 'circle', 56, 0x6cf2ff)).setDepth(30);
  o.setScale(70 / Math.max(o.width, o.height)); o.kind = kind; s.g.items.push(o);
}

// ───────── cat ─────────
function doJump(s, k, dbl) {
  const g = s.g;
  g.vy = -JV; g.ground = null; g.coyote = 0; g.jumpBuf = 0; if (dbl) g.usedDouble = true;
  if (!g.started) { g.started = true; if (g.coach) g.coach.done(); }
  k.sfx('jump', { pitch: dbl ? 1.4 : 1 }); k.squash(g.cat, { x: 0.85, y: 1.2, ms: 80 });
  if (dbl) { k.ring(g.cat.x, g.cat.y + 30, 0xd8d8ff, 70, 250); k.burst(g.cat.x, g.cat.y + 40, { color: 0xd8d8ff, count: 8, angleMin: 60, angleMax: 120 }); }
}

function land(s, k, p) {
  const g = s.g;
  g.ground = p; g.vy = 0; g.usedDouble = false; g.cat.y = p.top - FOOT;
  k.squash(g.cat, { x: 1.2, y: 0.85, ms: 70 });
  k.burst(g.cat.x, p.top, { color: 0x5dffa8, count: 5, speed: 140, size: 6, angleMin: 180, angleMax: 360 });
  if (p.kind === 'c' && p.crumbleT <= 0) p.crumbleT = 0.45;
  if (p.top < g.bestY - 10) {
    g.bestY = p.top; g.combo++;
    k.sfx('pop', { pitch: 0.9 + Math.min(10, g.combo) * 0.06 });
    if (Math.abs(g.cat.x - p.x) < 14) k.popText(g.cat.x, g.cat.y - 70, 'PURR-FECT!', { size: 28, color: '#5dffa8' });
  } else k.sfx('thud', { pitch: 1.4 });
}

function hurt(s, k, why) {
  const g = s.g; if (g.inv > 0 || g.dead) return;
  if (g.shieldUp) { g.shieldUp = false; g.inv = 1; k.sfx('splash'); k.burst(g.cat.x, g.cat.y, { color: [0x6cf2ff, 0xffffff], count: 20 }); k.popText(g.cat.x, g.cat.y - 80, 'SHIELD POP!', { size: 32, color: '#6cf2ff' }); return; }
  loseLife(s, k, why);
  if (!g.dead) { g.vy = -800; g.ground = null; }
}

function fell(s, k) {
  const g = s.g;
  loseLife(s, k, 'Drifted into the void.');
  if (g.dead) return;
  rescue(s, k);
}
function rescue(s, k) {
  const g = s.g;
  g.cat.y = g.camY + k.H - 100; g.vy = -1900; g.ground = null; g.inv = 1.6; g.usedDouble = false;
  k.popText(g.cat.x, g.cat.y - 120, 'RESCUE BOOST!', { size: 34, color: '#6cf2ff' }); k.sfx('power');
}

function loseLife(s, k, why) {
  const g = s.g;
  g.lives--; k.setLives(Math.max(0, g.lives)); g.inv = 1.3; g.hurtT = 0.5; g.combo = 0;
  k.shake(0.02, 220); k.flash(0xff2244, 140); k.sfx('hit', { pitch: 0.6 }); k.mark('hurt', why);
  if (g.lives <= 0) die(s, k, why);
}

function die(s, k, why) {
  const g = s.g; g.dead = true;
  k.sfx('lose'); k.burst(g.cat.x, g.cat.y, { color: [0xff9a3c, 0xffffff], count: 30, speed: 500 });
  const sc = k.score; let rank = RANKS[0][1]; RANKS.forEach(([a, n]) => { if (sc >= a) rank = n; });
  k.after(700, () => k.over({
    title: rank, reason: `${why} · ${g.bossN} POPCAT${g.bossN === 1 ? '' : 'S'} clipped`,
    share: `Clip Cat clipped ${g.bossN} POPCAT boss${g.bossN === 1 ? '' : 'es'} and scored ${sc} in Clip Cat Orbit. Rank: ${rank}. Beat me!`,
    revive: { text: 'Nine lives! Back with a rescue boost. Free, once per run.', then: () => {
      g.dead = false; g.lives = 1; k.setLives(1); g.bullets.forEach((b) => b.destroy()); g.bullets = []; rescue(s, k); g.inv = 2.5;
    } },
  }));
}

// ───────── boss ─────────
function startBoss(s, k) {
  const g = s.g, c = g.cat, lvl = g.bossN, giant = lvl >= 3;
  g.lock = true;
  g.plats = g.plats.filter((p) => { if (p.top < c.y + FOOT - 10 || p.kind === 'r') { p.img.destroy(); if (p.fl) p.fl.destroy(); return false; } return true; });
  g.coins = g.coins.filter((o) => { if (o.y < c.y) { o.destroy(); return false; } return true; });
  const candles = (k.coins[1] && k.coins[1].chain && k.coins[1].chain.candles) || [];
  const chartAt = (i) => candles.length ? k.clamp(candles[(i * 9 + lvl * 5) % candles.length].c, 0, 1) : 0.5 + Math.sin(i * 1.3) * 0.4;
  const top = g.camY + 300, bot = g.camY + k.H - 150;
  let y = bot, i = 0, last = null;
  while (y >= top + 170) {
    const x = i === 0 ? k.cx : giant ? 130 + chartAt(i) * (k.W - 260) : (i % 2 ? k.W - 150 : 150);
    last = addPlat(s, k, 'g', x, y, i === 0 ? 540 : 200, 0); i++; y -= 190;
  }
  const flameY = last.top - 150;
  if (c.y + FOOT > bot) { c.y = bot - FOOT - 2; g.vy = 0; }
  g.inv = Math.max(g.inv, 1);
  const hp = 3 + lvl, h = giant ? 600 : 440;
  const img = s.add.image(k.cx, flameY + 700, k.art('boss-idle') || 'boss-fb').setOrigin(0.5, 0).setDepth(10);
  img.setScale(h / img.height); if (lvl > 0) img.setTint(lvl % 2 ? 0xffd0e0 : 0xfff0c0);
  k.tween({ targets: img, y: flameY + 20, duration: 1100, ease: 'Back.easeOut' });
  const flame = s.add.image(k.cx, flameY, 'fx-flame').setDepth(40).setBlendMode('ADD').setScale(1.8);
  const mark = k.text(k.cx, flameY - 110, 'STOMP ▼', { size: 30, color: '#ffe14d' }).setDepth(41);
  k.tween({ targets: mark, y: flameY - 90, yoyo: true, repeat: -1, duration: 300 });
  g.boss = { lvl, giant, hp, maxHp: hp, x: k.cx, dir: 1, t: 2.2, cd: 0, flameY, img, flame, mark, alive: true, ledge: last };
  g.bossBar = k.bar(70, 280, k.W - 140, 22, { color: 0xff3b5c });
  const mc = k.coins[1] && k.coins[1].chain ? k.coins[1].chain.marketCap : null;
  g.bossLabel = k.hud(k.text(k.cx, 320, `${giant ? 'MEGA POPCAT · 48H CHART' : 'POPCAT CANDLE'}${mc ? ' · MCAP $' + k.fmt(mc) : ''}`, { size: 22, color: '#ff9aa8' }));
  k.shake(0.03, 700); k.flash(0xff3b5c, 200); k.sfx('explode'); k.sfx('warning'); k.music('tense');
  k.setStage(2 + lvl * 2, giant ? 'MEGA POPCAT' : 'POP POP POP!', 'Jump on its flame to clip the wick');
  k.mark('boss', 'popcat ' + lvl);
}

function bossUpdate(s, k, dt) {
  const g = s.g, b = g.boss, c = g.cat;
  if (!b.alive) return;
  b.x += b.dir * (60 + b.lvl * 22) * dt;
  if (b.x < 170 || b.x > k.W - 170) b.dir *= -1;
  b.img.x = b.x; b.flame.x = b.x; b.mark.x = b.x;
  b.cd -= dt;
  b.flame.setAlpha(b.cd > 0 ? 0.25 : 1).setScale(1.8 * (1 + Math.sin(k.time * 16) * 0.1));
  b.t -= dt;
  if (b.t <= 0 && b.img.y < b.flameY + 60) {
    b.t = Math.max(1.1, 2.4 - b.lvl * 0.25);
    const pop = k.art('boss-pop'); if (pop) b.img.setTexture(pop);
    k.squash(b.img, { x: 1.15, y: 0.9, ms: 150 }); k.sfx('charge', { pitch: 1.5 });
    k.after(380, () => {
      if (!b.alive) return;
      const ox = b.x, oy = b.flameY + 130, n = 7 + b.lvl * 2, off = k.rand(0, Math.PI), sp = 250 + b.lvl * 25;
      for (let i = 0; i < n; i++) bullet(s, k, ox, oy, off + (i / n) * Math.PI * 2, sp);
      if (b.lvl >= 1) { const a = Math.atan2(c.y - oy, c.x - ox); [-0.2, 0, 0.2].forEach((d) => bullet(s, k, ox, oy, a + d, sp * 1.2)); }
      k.sfx('pop', { pitch: 0.6 }); k.ring(ox, oy, 0xff5ca8, 120, 250); k.popText(ox, oy - 60, 'POP!', { size: 40, color: '#ff5ca8' });
      k.after(400, () => { const idle = k.art('boss-idle'); if (idle && b.alive) b.img.setTexture(idle); });
    });
  }
  // stomp the flame
  if (b.cd <= 0 && g.vy > 0 && Math.hypot(c.x - b.x, c.y + FOOT - b.flameY) < 80 && c.y < b.flameY) {
    g.vy = -JV * 1.05; g.usedDouble = false; b.cd = 1;
    b.hp--; g.bossBar.set(b.hp / b.maxHp);
    k.hitstop(70); k.shake(0.02, 200); k.sfx('boom', { pitch: 1.3 });
    k.burst(b.x, b.flameY, { color: [0xff9a3c, 0xffe14d, 0xffffff], count: 24, speed: 420 });
    k.popText(b.x, b.flameY - 80, k.pick(['CLIPPED!', 'SNIP!', 'WICK OFF!']), { size: 40, color: '#ffe14d' });
    const hk = k.art('boss-hurt'); if (hk) { b.img.setTexture(hk); k.after(500, () => { const i2 = k.art('boss-idle'); if (i2 && b.alive) b.img.setTexture(i2); }); }
    if (b.hp <= 0) bossDie(s, k);
  }
}

function bullet(s, k, x, y, a, sp) {
  const o = s.add.image(x, y, 'fx-pop').setDepth(45); o.vx = Math.cos(a) * sp; o.vy = Math.sin(a) * sp;
  s.g.bullets.push(o);
}

function bossDie(s, k) {
  const g = s.g, b = g.boss; b.alive = false;
  k.slowmo(0.3, 900); k.flash(0xffffff, 250); k.shake(0.04, 700); k.sfx('explode'); k.sfx('win');
  k.burst(b.x, b.flameY + 150, { color: [0xff3b5c, 0xffe14d, 0x5dffa8, 0xffffff], count: 90, speed: 900, size: 16 });
  g.bullets.forEach((o) => o.destroy()); g.bullets = [];
  b.flame.destroy(); b.mark.destroy();
  k.tween({ targets: b.img, y: b.img.y + 900, angle: 20, alpha: 0, duration: 1200, onComplete: () => b.img.destroy() });
  g.bossBar.destroy(); g.bossLabel.destroy();
  g.bonus += 10 * (b.lvl + 1);
  if (g.armor < 3) {
    const [t, d] = ARMOR[g.armor]; g.armor++;
    k.announce(`${t}!`, d, { color: '#d8d8ff', hold: 1200 });
    const ic = k.art(`armor-${g.armor}`);
    if (ic) { const im = s.add.image(g.cat.x, g.cat.y, ic).setDepth(60).setScale(0.1); k.tween({ targets: im, scale: 160 / Math.max(im.width, im.height), alpha: 0, duration: 1200, onComplete: () => im.destroy() }); }
  } else k.announce('POPCAT CLIPPED!', `+${10 * (b.lvl + 1)} · it will be back bigger`, { color: '#5dffa8', hold: 1000 });
  if (g.armor >= 2) g.shieldUp = true;
  g.armorText.setText(['', '✦ BOOTS', '✦ BOOTS ✦ SHIELD', '✦ BOOTS ✦ SHIELD ✦ CROWN'][g.armor]);
  g.bossN++; g.lock = false; g.topY = b.ledge.top; g.prevX = b.ledge.x;
  g.boss = null;
  k.after(50, () => { g.nextBoss = k.score + 20; });
  g.nextBoss = 1e9;
  k.music('bounce');
  k.setStage(3 + b.lvl * 2, `ORBIT ${g.bossN + 1}`, 'Higher. Faster. Pop pop.');
  if (g.bg) g.bg.setTint([0xffffff, 0xd0e0ff, 0xffd0d0, 0xe0d0ff][g.bossN % 4]);
}

// ───────── art ─────────
function makeArt(s, k) {
  const candle = (key, c1, c2, cracked) => k.texture(key, 160, 100, (c, w, h) => {
    c.strokeStyle = '#2a1840'; c.lineWidth = 6; c.beginPath(); c.moveTo(w / 2, 2); c.lineTo(w / 2, 22); c.stroke();
    const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, c2); gr.addColorStop(0.35, c1); gr.addColorStop(1, c2);
    c.fillStyle = gr; c.beginPath(); c.roundRect(4, 20, w - 8, h - 24, 14); c.fill();
    c.lineWidth = 5; c.strokeStyle = '#1a0b3a'; c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(14, 26, w - 28, 6);
    if (cracked) { c.strokeStyle = '#3a1a00'; c.lineWidth = 4; c.beginPath(); c.moveTo(40, 30); c.lineTo(60, 60); c.lineTo(50, 90); c.moveTo(110, 32); c.lineTo(100, 70); c.stroke(); }
  });
  candle('cnd-g', '#7dffb8', '#1f9e5c'); candle('cnd-r', '#ff6a80', '#a01834'); candle('cnd-c', '#ffc95c', '#a8661a', true);
  k.texture('fx-flame', 64, 90, (c, w, h) => {
    const gr = c.createRadialGradient(w / 2, h * 0.65, 2, w / 2, h * 0.6, w / 2); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, '#ffd23f'); gr.addColorStop(0.7, '#ff5a2a'); gr.addColorStop(1, 'rgba(255,60,40,0)');
    c.fillStyle = gr; c.beginPath(); c.moveTo(w / 2, 2); c.quadraticCurveTo(w, h * 0.6, w / 2, h - 4); c.quadraticCurveTo(0, h * 0.6, w / 2, 2); c.fill();
  });
  k.texture('fx-pop', 44, 44, (c, w) => {
    const gr = c.createRadialGradient(w * 0.4, w * 0.4, 2, w / 2, w / 2, w / 2); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.4, '#ff8fc8'); gr.addColorStop(1, 'rgba(255,60,140,0.2)');
    c.fillStyle = gr; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 2, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#ff3b8c'; c.lineWidth = 3; c.stroke();
  });
  k.texture('boss-fb', 240, 420, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#8c1028'); gr.addColorStop(0.4, '#ff4d6a'); gr.addColorStop(1, '#8c1028');
    c.fillStyle = gr; c.beginPath(); c.roundRect(20, 40, w - 40, h - 40, 30); c.fill(); c.lineWidth = 8; c.strokeStyle = '#3a0812'; c.stroke();
    const co = k.coins[1];
    if (co && s.textures.exists(co.key)) { c.save(); c.beginPath(); c.arc(w / 2, 150, 90, 0, Math.PI * 2); c.clip(); c.drawImage(s.textures.get(co.key).getSourceImage(), w / 2 - 90, 60, 180, 180); c.restore(); }
    else { c.fillStyle = '#ffe0c0'; c.beginPath(); c.arc(w / 2, 150, 80, 0, Math.PI * 2); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(w / 2, 180, 26, 0, Math.PI * 2); c.fill(); }
  });
}
