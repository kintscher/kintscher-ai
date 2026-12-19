// BONK RUSH: top-down open-city smash and chase. Drag/WASD to drive, tap/Space fires your roof stack backward.
const CELL = 520, BS = 320, COLS = 6, ROWS = 8, WW = CELL * COLS, WH = CELL * ROWS;
const PROPS = [['bl-crate', 0xb8742e], ['bl-kiosk', 0xffb3c8], ['bl-hydrant', 0xe8302e], ['bl-palm', 0x5cc96b], ['bl-bench', 0x9a6a3a], ['bl-umbrella', 0x3fc3e0], ['bl-cone', 0xff8a1f]];
const HEAT_SUB = ['', 'Smash stuff. Stack cubes.', 'Cops incoming. TAP to fire the stack!', 'Armored trucks ram you. Watch the red lines.', 'The helicopter spotlight is on you.', 'BEAR BLOCKADE! Blast it with your stack.'];

FUSE.game({
  title: 'BONK RUSH',
  tagline: 'Smash the city. Stack the loot. Outrun the heat.',
  hint: 'Drag anywhere to drive. Tap to fire your roof stack at the chasers.',
  controls: 'stick',
  keys: 'WASD / arrows drive · Space fire the stack',
  verbs: [
    { does: 'move', touch: 'drag', key: 'ArrowLeft ArrowRight' },
    { does: 'mark', mark: 'stack', touch: 'tap', key: 'Space' },
  ],
  font: 'lilita',
  background: 0x8f98a8,
  music: 'drive',
  cover: 'cover',
  meta: { medals: [1500, 5000, 12000, 25000] },

  create(s, k) {
    k.world(WW, WH);
    makeArt(s, k);
    s.g = { phase: 'wait', props: [], chasers: [], shots: [], blds: [], stack: 0, heat: 0, maxLvl: 1, lvl: 1, hp: 3, inv: 0, spawnT: 3, driveT: 0, fired: false, boss: null, bossDone: false, kills: 0, smashed: 0, bestStack: 0, vx: 0, vy: 0 };
    const g = s.g;
    // ground: asphalt + sidewalks + lane dashes
    const fl = k.art('floor');
    if (fl) s.add.tileSprite(WW / 2, WH / 2, WW, WH, fl).setTileScale(0.6).setDepth(-30).setAlpha(0.35);
    const gr = s.add.graphics().setDepth(-20);
    gr.fillStyle(0x7d8697, 0.85); gr.fillRect(0, 0, WW, WH);
    gr.fillStyle(0xffffff, 0.7);
    for (let i = 0; i <= COLS; i++) for (let y = 0; y < WH; y += 80) gr.fillRect(i * CELL - 4, y, 8, 40);
    for (let j = 0; j <= ROWS; j++) for (let x = 0; x < WW; x += 80) gr.fillRect(x, j * CELL - 4, 40, 8);
    const bKeys = ['b-house', 'b-hotel', 'b-shop', 'b-tower'];
    for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
      const x = (i + 0.5) * CELL, y = (j + 0.5) * CELL;
      gr.fillStyle(0xfff3d6, 1); gr.fillRoundedRect(x - BS / 2 - 22, y - BS / 2 - 22, BS + 44, BS + 44, 18);
      gr.fillStyle(0x000000, 0.18); gr.fillRect(x - BS / 2 + 18, y - BS / 2 + 18, BS, BS);
      const key = k.art(k.pick(bKeys)) || `bf-${(i + j) % 4}`;
      const im = s.add.image(x, y, key).setDepth(5); im.setDisplaySize(BS, BS);
      g.blds.push({ x, y });
    }
    // hero car
    g.car = s.add.image(3 * CELL, 4 * CELL + 60, k.art('hero') || 'coin0').setDepth(20);
    g.car.setScale(96 / Math.max(g.car.width, g.car.height));
    g.car.r = 34;
    k.player(g.car);
    k.follow(g.car, 0.15);
    g.shadow = s.add.ellipse(0, 0, 80, 40, 0x000000, 0.25).setDepth(19);
    g.cubes = [];
    for (let i = 0; i < 40; i++) g.cubes.push(s.add.image(0, 0, `cube-${i % 4}`).setDepth(30 + i * 0.01).setVisible(false));
    // starter crates right ahead
    [200, 330, 460].forEach((d) => addProp(s, k, 3 * CELL + k.rand(-30, 30), 4 * CELL - d, 0));
    [120, 240].forEach((d) => { addProp(s, k, 3 * CELL - d, 4 * CELL + 30, 1); addProp(s, k, 3 * CELL + d, 4 * CELL + 30, 6); addProp(s, k, 3 * CELL, 4 * CELL + 60 + d, 0); });
    for (let i = 0; i < 90; i++) spawnProp(s, k);
    // HUD
    g.heatBar = k.bar(40, 150, 300, 22, { color: 0xff8a1f });
    g.heatText = k.hud(k.text(40, 192, 'HEAT 1', { size: 26, color: '#ffb347', originX: 0 }));
    g.stackText = k.hud(k.text(k.W - 40, 150, 'STACK 0', { size: 30, color: '#fff3d6', originX: 1 }));
    g.multText = k.hud(k.text(k.W - 40, 192, '×1 POINTS', { size: 22, color: '#7dff9a', originX: 1 }));
    g.ring = k.hud(s.add.circle(0, 0, 66).setStrokeStyle(4, 0xffffff, 0.35).setVisible(false), 900);
    g.knob = k.hud(s.add.circle(0, 0, 24, 0xffffff, 0.3).setVisible(false), 900);
    try { k.minimap({ size: 150, x: k.W - 100, y: k.H - 110 }).track(g.car, 0xff8a1f, 8); } catch (e) {}
    k.setLives(3);
    k.input.onTap(() => fire(s, k), { quick: true });
  },

  start(s, k) {
    const g = s.g; g.phase = 'play';
    const ch = k.coins[0] && k.coins[0].chain ? k.coins[0].chain.change24h : null;
    if (ch != null && ch < 0) { g.heat = 8; k.popText(g.car.x, g.car.y - 120, `${k.coins[0].symbol} ${ch.toFixed(1)}% today: city starts hot`, { size: 24, color: '#ff9a6a' }); }
    k.setStage(1, 'HEAT 1', HEAT_SUB[1]);
    k.coach('bonk-drive', 'DRAG TO DRIVE · SMASH STUFF', { arrow: 'up', ms: 4000 });
  },

  update(s, k, dt) {
    const g = s.g, c = g.car; if (g.phase !== 'play') return;
    // driving
    const st = k.input.stick, o = k.input.stickOrigin;
    g.ring.setVisible(!!o); g.knob.setVisible(!!o);
    if (o) { g.ring.setPosition(o.x, o.y); g.knob.setPosition(o.x + st.x * 66, o.y + st.y * 66); }
    let sx = st.x, sy = st.y; const m = Math.hypot(sx, sy); if (m > 1) { sx /= m; sy /= m; }
    const SPD = 440, rate = 12 - Math.min(5, g.stack * 0.12);
    g.vx += (sx * SPD - g.vx) * Math.min(1, dt * rate); g.vy += (sy * SPD - g.vy) * Math.min(1, dt * rate);
    c.x += g.vx * dt; c.y += g.vy * dt;
    if (push(g, c, c.r) && Math.hypot(g.vx, g.vy) > 300) { k.shake(0.005, 80); }
    const sp = Math.hypot(g.vx, g.vy);
    if (sp > 40) c.rotation = Phaser.Math.Angle.RotateTo(c.rotation, Math.atan2(g.vy, g.vx) + Math.PI / 2, dt * 10);
    g.shadow.setPosition(c.x + 8, c.y + 10);
    g.inv -= dt; c.setAlpha(g.inv > 0 && Math.sin(k.time * 40) < 0 ? 0.4 : 1);
    g.distAcc = (g.distAcc || 0) + sp * dt; if (g.distAcc > 150) { g.distAcc -= 150; k.addScore(1); }
    if (sp > 200) { g.driveT += dt; if (g.driveT > 2) { g.driveT = 0; k.mark('open-drive'); k.addScore(5 * mult(g)); } }
    // heat
    g.heat += (sp / SPD) * 1.2 * dt - 0.6 * dt + 0.25 * dt * Math.min(4, k.time / 30); g.heat = k.clamp(g.heat, 0, 100);
    const lvl = Math.min(5, 1 + Math.floor(g.heat / 20));
    g.lvl = Math.max(lvl, g.maxLvl >= 5 ? 3 : 1);
    if (lvl > g.maxLvl) { g.maxLvl = lvl; k.mark('heat-meter'); k.setStage(lvl, `HEAT ${lvl}`, HEAT_SUB[lvl]); k.sfx('warning'); if (lvl >= 4 && k.music) k.music('tense'); if (lvl === 5 && !g.boss && !g.bossDone) spawnBoss(s, k); }
    else if (lvl > g.lastLvl) k.mark('heat-meter');
    g.lastLvl = lvl;
    g.heatBar.set(g.heat / 100); g.heatText.setText(`HEAT ${g.lvl}${'🔥'.repeat(g.lvl - 1)}`);
    // roof stack drawing
    const n = Math.min(40, g.stack), lagX = -g.vx / SPD, lagY = -g.vy / SPD;
    g.cubes.forEach((im, i) => {
      im.setVisible(i < n); if (i >= n) return;
      const w = Math.sin(k.time * 6 + i * 0.3) * i * 0.35;
      im.setPosition(c.x + lagX * i * 1.4 + w, c.y - 6 - i * 11 + lagY * i * 1.4).setRotation(w * 0.02);
    });
    // props: smash
    g.props = g.props.filter((p) => {
      if (k.dist(p, c) < c.r + 36 && sp > 40) { smash(s, k, p); return false; }
      return true;
    });
    if (g.props.length < 90) spawnProp(s, k);
    // chasers
    g.spawnT -= dt;
    const cap = g.lvl * 3;
    if (g.lvl >= 2 && g.spawnT <= 0 && g.chasers.length < cap) { g.spawnT = 5 / g.lvl; spawnChaser(s, k); }
    g.chasers = g.chasers.filter((e) => {
      if (!e.alive) return false;
      thinkChaser(s, k, e, dt);
      if (!e.boss && k.dist(e, c) > 1700) { kill(s, k, e, false); return false; }
      return e.alive;
    });
    // shots
    g.shots = g.shots.filter((b) => {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; b.rotation += dt * 8;
      for (const e of g.chasers) if (e.alive && k.dist(b, e) < e.r + 16) { hitChaser(s, k, e, 1); b.life = 0; break; }
      for (let i = 0; i < g.props.length; i++) if (k.dist(b, g.props[i]) < 40) { smash(s, k, g.props[i], true); g.props.splice(i, 1); break; }
      if (b.life <= 0) { b.destroy(); return false; }
      return true;
    });
  },
});

function mult(g) { return 1 + Math.floor(g.stack / 5); }

function push(g, p, r) {
  let hit = false;
  p.x = Math.max(r, Math.min(WW - r, p.x)); p.y = Math.max(r, Math.min(WH - r, p.y));
  const h = BS / 2 + 22;
  for (const b of g.blds) {
    const cx = Math.max(b.x - h, Math.min(p.x, b.x + h)), cy = Math.max(b.y - h, Math.min(p.y, b.y + h));
    const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
    if (d < r) { hit = true; if (d === 0) p.y = b.y + h + r; else { p.x = cx + (dx / d) * r; p.y = cy + (dy / d) * r; } }
  }
  return hit;
}

function roadSpot(k) {
  if (k.chance(0.5)) return { x: k.randInt(1, COLS - 1) * CELL + k.rand(-70, 70), y: k.rand(100, WH - 100) };
  return { x: k.rand(100, WW - 100), y: k.randInt(1, ROWS - 1) * CELL + k.rand(-70, 70) };
}

function addProp(s, k, x, y, kind) {
  const g = s.g, gold = kind === 'gold', d = gold ? ['bl-gold', 0xffd84d] : PROPS[kind];
  const im = s.add.image(x, y, k.art(d[0]) || (gold ? 'prop-gold' : `prop-${kind}`)).setDepth(10);
  im.setScale((gold ? 76 : 66) / Math.max(im.width, im.height));
  im.color = d[1]; im.gold = gold; im.r = 30;
  if (gold) k.tween({ targets: im, scale: im.scale * 1.15, yoyo: true, repeat: -1, duration: 400 });
  g.props.push(im);
}

function spawnProp(s, k) {
  const g = s.g;
  for (let t = 0; t < 8; t++) {
    const p = roadSpot(k);
    if (k.dist(p, g.car) > 420) { addProp(s, k, p.x, p.y, k.chance(0.08) ? 'gold' : k.randInt(0, PROPS.length - 1)); return; }
  }
}

function smash(s, k, p, byShot) {
  const g = s.g, c = g.car, gain = p.gold ? 5 : 1;
  k.mark('block-break');
  k.burst(p.x, p.y, { color: [p.color, 0xffffff, 0xf7a21b], count: 16, speed: 420, size: 12, shape: 'square' });
  k.sfx('hit', { pitch: 0.8 + Math.min(1, g.stack / 30) });
  g.smashed++; g.heat += p.gold ? 6 : 4;
  if (!byShot) {
    for (let i = 0; i < Math.min(3, gain + 1); i++) {
      const cube = s.add.image(p.x, p.y, `cube-${i % 4}`).setDepth(40);
      k.tween({ targets: cube, x: c.x, y: c.y - 20 - g.stack * 11, duration: 260 + i * 60, ease: 'Quad.easeIn', onComplete: () => cube.destroy() });
    }
    g.stack += gain; g.bestStack = Math.max(g.bestStack, g.stack); k.mark('stack');
    k.after(260, () => k.sfx('pop', { pitch: 1 + Math.min(1, g.stack * 0.03) }));
    if (g.stack % 10 === 0) k.popText(c.x, c.y - 160, `${g.stack} STACK!`, { size: 40, color: '#ffd84d' });
    if (p.gold) k.popText(p.x, p.y - 60, 'GOLDEN BONE +5', { size: 32, color: '#ffd84d' });
  }
  k.addScore(10 * mult(g) * gain, p.x, p.y - 30);
  updateHud(s, k);
  p.destroy();
}

function updateHud(s, k) {
  const g = s.g;
  g.stackText.setText(`STACK ${g.stack}`); g.multText.setText(`×${mult(g)} POINTS`);
}

function fire(s, k) {
  const g = s.g, c = g.car; if (g.phase !== 'play') return;
  k.mark('stack');
  if (g.stack <= 0) { k.popText(c.x, c.y - 90, 'SMASH STUFF FIRST', { size: 26, color: '#ffffff' }); k.sfx('blip', { pitch: 0.7 }); k.squash(c, { x: 1.1, y: 0.9 }); return; }
  const n = Math.min(30, g.stack), back = c.rotation - Math.PI / 2 + Math.PI;
  for (let i = 0; i < n; i++) {
    const a = back + k.rand(-0.45, 0.45), v = k.rand(800, 1100);
    const b = s.add.image(c.x, c.y - 20, `cube-${i % 4}`).setDepth(35).setScale(1.3);
    b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.life = 0.7; g.shots.push(b);
  }
  if (n >= 20) { k.slowmo(0.35, 600); k.announce('CUBE CANNON!', `${g.stack} cubes fired`, { color: '#ffd84d', hold: 700 }); }
  k.shake(0.012 + n * 0.0006, 250); k.sfx('explode', { pitch: 1.2 }); k.sfx('shoot');
  k.ring(c.x, c.y, 0xf7a21b, 140, 300);
  g.stack = 0; g.heat += 5; updateHud(s, k);
}

function spawnChaser(s, k) {
  const g = s.g, c = g.car;
  let kind = 'cop';
  if (g.lvl >= 3 && k.chance(0.3)) kind = 'truck';
  if (g.lvl >= 4 && !g.chasers.some((e) => e.kind === 'heli') && k.chance(0.4)) kind = 'heli';
  let p = roadSpot(k);
  for (let t = 0; t < 10 && (k.dist(p, c) < 700 || k.dist(p, c) > 1200); t++) p = roadSpot(k);
  const art = { cop: 'car-cop', truck: 'car-truck', heli: 'car-heli' }[kind];
  const e = s.add.image(p.x, p.y, k.art(art) || `fb-${kind}`).setDepth(kind === 'heli' ? 45 : 18);
  e.setScale((kind === 'truck' ? 120 : kind === 'heli' ? 130 : 96) / Math.max(e.width, e.height));
  Object.assign(e, { kind, alive: true, hp: kind === 'truck' ? 3 : kind === 'heli' ? 2 : 1, r: kind === 'truck' ? 44 : 36, t: 2, state: 'chase', speed: kind === 'cop' ? 320 + g.lvl * 15 : kind === 'truck' ? 240 : 300 });
  if (kind === 'heli') e.spot = s.add.circle(p.x, p.y, 120, 0xfff3a0, 0.25).setDepth(15);
  g.chasers.push(e);
  if (kind === 'cop' && !g.copHint) { g.copHint = true; k.announce('COPS!', 'TAP / SPACE: FIRE STACK', { color: '#7dd8ff', hold: 1000 }); }
  if (kind !== 'cop') k.popText(c.x, c.y - 140, kind === 'truck' ? 'ARMORED TRUCK!' : 'HELICOPTER!', { size: 32, color: '#ff6a5c' });
}

function spawnBoss(s, k) {
  const g = s.g, c = g.car, mc = k.coins[0] && k.coins[0].chain ? k.coins[0].chain.marketCap : null;
  const e = s.add.image(c.x, c.y - 700, k.art('car-truck') || 'fb-truck').setDepth(18).setTint(0xff9a8a);
  e.setScale(230 / Math.max(e.width, e.height));
  Object.assign(e, { kind: 'boss', boss: true, alive: true, hp: 40, maxHp: 40, r: 85, t: 2, state: 'chase', speed: 210 });
  push(g, e, e.r);
  g.boss = e; g.chasers.push(e);
  g.bossBar = k.bar(70, 250, k.W - 140, 24, { color: 0xff3b5c });
  g.bossName = k.hud(k.text(k.cx, 292, `BEAR BLOCKADE · HP = ${mc ? '$' + k.fmt(mc) + ' BONK MCAP' : 'BONK MCAP'}`, { size: 22, color: '#ff9aa8' }));
  k.announce('BEAR BLOCKADE!', 'Fire your stack at it. Lots of stack.', { color: '#ff5c7a', sound: 'explode', hold: 1200 });
  k.shake(0.03, 500); k.flash(0xff2244, 200); k.mark('boss');
}

function thinkChaser(s, k, e, dt) {
  const g = s.g, c = g.car, a = Math.atan2(c.y - e.y, c.x - e.x), d = k.dist(e, c);
  if (e.kind === 'heli') {
    e.x += Math.cos(a) * e.speed * dt; e.y += Math.sin(a) * e.speed * dt; e.rotation += dt * 2;
    e.spot.setPosition(e.x, e.y + 20);
    if (d < 130) { g.heat += 6 * dt; if (k.chance(dt * 0.4) && g.chasers.length < 18) spawnChaser(s, k); }
    return;
  }
  if (e.kind === 'truck' || e.kind === 'boss') {
    e.t -= dt;
    if (e.state === 'chase') { e.x += Math.cos(a) * e.speed * dt; e.y += Math.sin(a) * e.speed * dt; e.rotation = a + Math.PI / 2;
      if (e.t <= 0 && d < 600) { e.state = 'aim'; e.t = 0.7; e.aim = a; e.line = s.add.rectangle(e.x + Math.cos(a) * 300, e.y + Math.sin(a) * 300, 600, e.r * 1.4, 0xff3b5c, 0.3).setDepth(8); e.line.rotation = a; k.sfx('warning', { pitch: 1.4 }); } }
    else if (e.state === 'aim') { if (e.t <= 0) { e.line.destroy(); e.line = null; e.state = 'dash'; e.t = 0.5; k.sfx('dash'); } }
    else { e.x += Math.cos(e.aim) * 850 * dt; e.y += Math.sin(e.aim) * 850 * dt; if (e.t <= 0) { e.state = 'chase'; e.t = k.rand(1.8, 3); } }
  } else { e.x += Math.cos(a) * e.speed * dt; e.y += Math.sin(a) * e.speed * dt; e.rotation = Phaser.Math.Angle.RotateTo(e.rotation, a + Math.PI / 2, dt * 6); }
  push(g, e, e.r * 0.8);
  if (d < e.r + c.r - 4) {
    if (!e.boss && Math.hypot(g.vx, g.vy) > 380 && g.stack >= 10) { hitChaser(s, k, e, 3); return; } // heavy stack rams through
    crash(s, k, e);
  }
}

function hitChaser(s, k, e, dmg) {
  const g = s.g; if (!e.alive) return;
  e.hp -= dmg; k.sfx('hit', { pitch: 1.3 });
  if (!g.fired) { g.fired = true; k.mark('twist'); k.popText(e.x, e.y - 90, 'CUBE CANNON HIT!', { size: 34, color: '#ffd84d' }); }
  k.burst(e.x, e.y, { color: [0xf7a21b, 0xffffff], count: 8, speed: 300, size: 9, shape: 'square' });
  e.setTint(0xffffff);
  s.time.delayedCall(60, () => { if (e.active) { if (e.boss) e.setTint(0xff9a8a); else e.clearTint(); } });
  if (e.boss) g.bossBar.set(Math.max(0, e.hp / e.maxHp));
  if (e.hp <= 0) kill(s, k, e, true);
}

function kill(s, k, e, scored) {
  const g = s.g; e.alive = false; e.line?.destroy(); e.spot?.destroy();
  if (scored) {
    g.kills++;
    const pts = (e.boss ? 3000 : e.kind === 'truck' ? 150 : 60) * mult(g);
    k.addScore(pts, e.x, e.y - 40, { size: 34, color: '#ffd84d' });
    k.burst(e.x, e.y, { color: [0x3d7bff, 0xffffff, 0xff3b5c, 0xf7a21b], count: e.boss ? 90 : 22, speed: e.boss ? 900 : 500, size: e.boss ? 18 : 12, shape: 'square' });
    k.sfx('explode', { pitch: e.boss ? 0.6 : 1.3 });
    if (k.chance(0.35)) k.popText(e.x, e.y - 80, k.pick(['BONKED!', 'REKT!', 'WRECKED!', 'NGMI!']), { size: 32, color: '#fff3d6' });
    if (e.boss) {
      g.boss = null; g.bossDone = true; g.bossBar?.destroy(); g.bossName?.destroy();
      k.hitstop(150); k.slowmo(0.25, 1200); k.flash(0xffffff, 300); k.shake(0.04, 800);
      k.announce('BLOCKADE BONKED!', 'The city is yours. Keep the heat.', { color: '#7dff9a', sound: 'win', hold: 1400 });
      g.chasers.forEach((x) => { if (x !== e && x.alive) kill(s, k, x, true); });
      k.mark('bossdown');
    }
  }
  k.tween({ targets: e, alpha: 0, scale: e.scale * 1.3, duration: 200, onComplete: () => e.destroy() });
}

function crash(s, k, e) {
  const g = s.g, c = g.car; if (g.inv > 0) return;
  g.inv = 1.4;
  const lost = Math.ceil(g.stack / 2);
  if (lost) { g.stack -= lost; k.burst(c.x, c.y - 40, { color: [0xf7a21b, 0xfff3d6, 0x3fc3e0], count: lost + 8, speed: 500, size: 14, shape: 'square' }); k.popText(c.x, c.y - 120, `-${lost} CUBES`, { size: 32, color: '#ff6a5c' }); }
  updateHud(s, k);
  const a = Math.atan2(c.y - e.y, c.x - e.x); c.x += Math.cos(a) * 60; c.y += Math.sin(a) * 60; push(g, c, c.r);
  k.shake(0.025, 300); k.flash(0xff2244, 140); k.sfx('boom'); k.hitstop(70); k.mark('hurt', e.kind);
  if (!e.boss) kill(s, k, e, false);
  if (k.test.god) return;
  g.hp--; k.setLives(Math.max(0, g.hp));
  if (g.hp <= 0) {
    g.phase = 'over';
    const sc = k.score, rank = sc > 25000 ? 'DIAMOND BONK' : sc > 12000 ? 'GOLD BONK' : sc > 5000 ? 'STREET BONK' : sc > 1500 ? 'ROOKIE BONK' : 'PAPER BONK';
    k.over({
      title: rank, reason: `Busted at HEAT ${g.maxLvl} · ${g.smashed} smashed · best stack ${g.bestStack}`,
      share: `BONK hit HEAT ${g.maxLvl} with a ${g.bestStack}-cube stack in BONK RUSH: ${rank}. Beat it!`,
      revive: { text: 'HODL: back on the road with 2 hearts. Free, once.', then: () => {
        g.hp = 2; k.setLives(2); g.inv = 2.5; g.phase = 'play';
        g.chasers.forEach((x) => { if (!x.boss && k.dist(x, c) < 700) kill(s, k, x, false); });
        k.announce('HODL!', 'back on the road', { color: '#7dff9a', hold: 700 });
      } },
    });
  }
}

function makeArt(s, k) {
  const css = k.css;
  const cols = [0xf7a21b, 0xe8541e, 0xfff3d6, 0x3fc3e0];
  cols.forEach((col, i) => k.texture(`cube-${i}`, 28, 28, (c, w) => {
    c.fillStyle = css(k.shade(col, -0.35)); c.fillRect(2, 8, w - 4, w - 10);
    c.fillStyle = css(col); c.fillRect(2, 8, w - 10, w - 10);
    c.fillStyle = css(k.shade(col, 0.35)); c.fillRect(2, 2, w - 4, 8);
    c.strokeStyle = 'rgba(40,30,20,0.6)'; c.lineWidth = 2; c.strokeRect(2, 2, w - 4, w - 4);
  }));
  const pastel = [0xffb3c8, 0x9fe3d8, 0xffe39a, 0xc8d8ff];
  pastel.forEach((col, i) => k.texture(`bf-${i}`, 160, 160, (c, w) => {
    c.fillStyle = css(col); c.fillRect(0, 0, w, w);
    c.fillStyle = css(k.shade(col, 0.3)); c.fillRect(10, 10, w - 20, w * 0.45);
    c.fillStyle = css(k.shade(col, -0.25)); c.fillRect(10, w * 0.55, w - 20, w * 0.35);
    c.fillStyle = 'rgba(63,195,224,0.8)'; if (i === 1) c.fillRect(40, 40, 80, 50);
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, w - 6);
  }));
  PROPS.forEach((p, i) => k.texture(`prop-${i}`, 64, 64, (c, w) => {
    c.fillStyle = css(k.shade(p[1], -0.35)); c.fillRect(8, 16, w - 16, w - 20);
    c.fillStyle = css(p[1]); c.fillRect(8, 8, w - 22, w - 22);
    c.fillStyle = css(k.shade(p[1], 0.4)); c.fillRect(8, 8, w - 16, 12);
  }));
  k.texture('prop-gold', 64, 64, (c, w) => { c.fillStyle = '#ffd84d'; c.beginPath(); c.arc(w / 2, w / 2, 28, 0, Math.PI * 2); c.fill(); c.fillStyle = '#fff6c4'; c.fillRect(16, 26, 32, 12); c.beginPath(); c.arc(16, 32, 8, 0, 7); c.arc(48, 32, 8, 0, 7); c.fill(); });
  const car = (key, body, top, w, h) => k.texture(key, w, h, (c) => {
    c.fillStyle = '#222'; [[0, 10], [w - 8, 10], [0, h - 26], [w - 8, h - 26]].forEach(([x, y]) => c.fillRect(x, y, 8, 16));
    c.fillStyle = css(body); c.fillRect(6, 4, w - 12, h - 8);
    c.fillStyle = css(top); c.fillRect(12, h * 0.3, w - 24, h * 0.35);
    c.fillStyle = '#ff3b5c'; c.fillRect(10, h * 0.25, (w - 20) / 2, 6); c.fillStyle = '#3d7bff'; c.fillRect(w / 2, h * 0.25, (w - 20) / 2, 6);
  });
  car('fb-cop', 0xffffff, 0x3d7bff, 48, 84);
  car('fb-truck', 0x4a4f5c, 0x2b3a55, 60, 100);
  k.texture('fb-heli', 100, 100, (c, w) => { c.fillStyle = '#ffd23f'; c.beginPath(); c.ellipse(50, 55, 18, 28, 0, 0, 7); c.fill(); c.fillRect(46, 75, 8, 25); c.strokeStyle = '#333'; c.lineWidth = 6; c.beginPath(); c.moveTo(5, 50); c.lineTo(95, 50); c.moveTo(50, 5); c.lineTo(50, 95); c.stroke(); });
}
