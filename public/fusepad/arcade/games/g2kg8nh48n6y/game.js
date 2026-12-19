// ROOT CANAL ZILLA: tiny dentist arena inside Bonkzilla's mouth. Stand on dirty teeth to scrape; clean teeth bite the dentures.
FUSE.game({
  title: 'ROOT CANAL ZILLA',
  tagline: "Scrape fast. He's about to roar.",
  hint: 'Drag to run. Stand on a dirty tooth to scrape. Tap to whip floss.',
  controls: 'stick',
  keys: 'WASD / arrows move · stand still to scrape · Space floss whip',
  verbs: [
    { does: 'move', touch: 'drag', key: 'ArrowLeft ArrowRight' },
    { does: 'action', touch: 'tap', key: 'Space' },
  ],
  font: 'lilita',
  background: 0x5a0f35,
  music: 'bounce',
  cover: 'cover',
  meta: { medals: [1500, 4000, 9000, 16000] },

  create(s, k) {
    const CX = k.cx, CY = 230 + (k.H - 230) / 2, RX = 320, RY = Math.min(560, (k.H - 230) / 2 - 20);
    s.g = { CX, CY, RX, RY, teeth: [], en: [], wave: 0, waveT: 6, biteT: -1, roar: 0, roarCone: null, whipCd: 0, cleaned: 0, floss: 0,
      scrapeMul: 1, whipR: 160, speed: 360, bites: 0, boss: null, phase: 'play', regrowT: 12, twisted: false, kills: 0, vx: 0, vy: 0 };
    const g = s.g;
    makeArt(s, k);
    const back = s.add.graphics().setDepth(-20);
    back.fillStyle(0x5a0f35, 1); back.fillRect(0, 0, k.W, k.H);
    back.fillStyle(0xc2185b, 1); back.fillEllipse(CX, CY, RX * 2 + 120, RY * 2 + 120);
    if (k.art('bg')) { const bg = s.add.image(CX, CY, k.art('bg')).setDepth(-19); bg.setDisplaySize(RX * 2 - 20, RY * 2 - 20); const m = s.add.graphics().fillEllipse(CX, CY, RX * 2 - 20, RY * 2 - 20); m.setVisible(false); bg.setMask(m.createGeometryMask ? m.createGeometryMask() : null); }
    else { back.fillStyle(0xff6fb5, 1); back.fillEllipse(CX, CY, RX * 2 - 20, RY * 2 - 20); }
    back.fillStyle(0x2a0418, 0.9); back.fillCircle(CX, CY, 70); back.fillStyle(0x000000, 0.8); back.fillCircle(CX, CY, 46); // throat
    g.rope = s.add.graphics().setDepth(3);
    g.fx = s.add.graphics().setDepth(4);
    const N = 12;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 - Math.PI / 2, x = CX + Math.cos(a) * RX * 0.82, y = CY + Math.sin(a) * RY * 0.86;
      const img = s.add.image(x, y, k.art('tooth-clean') || 'f-tooth').setDepth(5);
      img.setScale(104 / Math.max(img.width, img.height));
      g.teeth.push({ x, y, img, base: img.scale, dirty: false, prog: 0, gunk: null });
    }
    [0, 2, 3, 5, 6, 8, 9, 11].forEach((i) => setDirty(s, k, g.teeth[i], true));
    g.hero = s.add.image(CX, CY + RY * 0.45, k.art('hero') || 'f-hero').setDepth(20);
    g.heroScale = 84 / Math.max(g.hero.width, g.hero.height); g.hero.setScale(g.heroScale);
    k.player(g.hero);
    g.ring = k.hud(s.add.circle(0, 0, 66).setStrokeStyle(4, 0xffffff, 0.3).setVisible(false), 900);
    g.knob = k.hud(s.add.circle(0, 0, 24, 0xffffff, 0.25).setVisible(false), 900);
    g.roarBar = k.bar(40, 150, 300, 20, { color: 0xff3b5c });
    k.hud(k.text(190, 182, 'ROAR', { size: 20, color: '#ffb0c0', stroke: null }));
    g.flossText = k.hud(k.text(k.W - 40, 150, 'FLOSS 0', { size: 28, color: '#ff6fb5', originX: 1 }));
    const ch = k.coins[1] && k.coins[1].chain ? k.coins[1].chain.change24h : null;
    g.mood = 1 + (ch != null ? k.clamp(ch, 0, 100) / 200 : 0);
    g.moodText = k.hud(k.text(k.W - 40, 190, ch != null ? `ZILLA 24H ${ch >= 0 ? '+' : ''}${ch.toFixed(0)}% = ${ch > 20 ? 'ANGRY' : 'SORE'} TOOTH` : 'SORE TOOTH', { size: 18, color: '#ffd59a', originX: 1, stroke: null }));
    g.waveText = k.hud(k.text(40, 214, 'WAVE 0', { size: 20, color: '#7fe3ff', originX: 0, stroke: null }));
    k.input.onTap(() => whip(s, k), { quick: true });
    k.setLives(3);
  },

  start(s, k) {
    const g = s.g;
    k.setStage(1, 'OPEN WIDE', 'Stand on the red gunk to scrape it');
    const t = g.teeth[6];
    g.coach = k.coach('zilla-scrape', 'STAND ON A DIRTY TOOTH', { arrow: 'down', x: t.x, y: t.y - 80, ms: 4000 });
  },

  update(s, k, dt) {
    const g = s.g, h = g.hero;
    if (g.phase !== 'play') return;
    // movement
    const st = k.input.stick, o = k.input.stickOrigin, mag = Math.hypot(st.x, st.y);
    g.ring.setVisible(!!o); g.knob.setVisible(!!o);
    if (o) { g.ring.setPosition(o.x, o.y); g.knob.setPosition(o.x + st.x * 66, o.y + st.y * 66); }
    g.vx += (st.x * g.speed - g.vx) * Math.min(1, dt * 12); g.vy += (st.y * g.speed - g.vy) * Math.min(1, dt * 12);
    h.x += g.vx * dt; h.y += g.vy * dt;
    const nx = (h.x - g.CX) / (g.RX * 0.9), ny = (h.y - g.CY) / (g.RY * 0.93), e = Math.hypot(nx, ny);
    if (e > 1) { h.x = g.CX + nx / e * g.RX * 0.9; h.y = g.CY + ny / e * g.RY * 0.93; }
    if (k.dist(h, { x: g.CX, y: g.CY }) < 44) { // the throat: pushed back out
      const a = Math.atan2(h.y - g.CY, h.x - g.CX) || 1.57; h.x = g.CX + Math.cos(a) * 60; h.y = g.CY + Math.sin(a) * 60;
    }
    if (mag > 0.15) { h.setFlipX(st.x < 0); h.rotation = Math.sin(k.time * 18) * 0.1; setPose(s, k, 'hero-run'); } else h.rotation = 0;
    h.setDepth(10 + h.y / 100);
    // scraping
    const tooth = g.teeth.find((t) => k.dist(t, h) < 64);
    if (tooth && tooth.dirty && mag < 0.15) {
      tooth.prog += dt / 1.1 * g.scrapeMul; setPose(s, k, 'hero-scrape');
      h.rotation = Math.sin(k.time * 40) * 0.2;
      if (Math.random() < dt * 20) { k.burst(tooth.x + k.rand(-30, 30), tooth.y + k.rand(-30, 30), { color: [0xffffff, 0xff3b5c], count: 3, speed: 200, size: 7 }); k.sfx('tick', { pitch: 1 + tooth.prog }); }
      if (tooth.prog >= 1) cleanTooth(s, k, tooth);
    } else if (mag < 0.15) setPose(s, k, 'hero');
    // gunk regrows
    g.regrowT -= dt;
    if (g.regrowT <= 0) { g.regrowT = Math.max(4, 9 - g.wave * 0.5); const cl = g.teeth.filter((t) => !t.dirty); if (cl.length) setDirty(s, k, k.pick(cl), true); }
    // roar
    const dirty = g.teeth.filter((t) => t.dirty).length;
    if (!g.roarCone && k.time > 14) {
      g.roar += dt * (0.025 + dirty * 0.009) * g.mood;
      if (g.roar >= 1) startRoar(s, k);
    }
    g.roarBar.set(Math.min(1, g.roar));
    drawRope(s, k);
    // waves
    if (g.biteT < 0) { g.waveT -= dt; if (g.waveT <= 0) spawnWave(s, k); }
    else { g.biteT -= dt; if (g.biteT <= 0) bite(s, k); }
    g.whipCd -= dt;
    // enemies
    g.en = g.en.filter((en) => {
      if (!en.alive) { en.img.destroy(); return false; }
      en.stun -= dt;
      if (en.kind === 'drill') {
        if (!en.target || en.target.dirty) { const cl = g.teeth.filter((t) => !t.dirty); en.target = cl.length ? k.pick(cl) : null; }
        if (en.target) { const a = k.angle(en, en.target); if (k.dist(en, en.target) > 10) { en.x += Math.cos(a) * 160 * dt; en.y += Math.sin(a) * 160 * dt; } else { en.t = (en.t || 0) + dt; if (en.t > 2.5) { setDirty(s, k, en.target, true); k.popText(en.x, en.y - 50, 'DRILLED!', { size: 26, color: '#ff5c7a' }); en.alive = false; } } }
        en.img.rotation += dt * 14;
      } else if (en.stun <= 0) {
        const a = k.angle(en, h), sp = (en.kind === 'bear' ? 75 : 95) + g.wave * 7;
        en.x += Math.cos(a) * sp * dt; en.y += Math.sin(a) * sp * dt;
        en.img.setScale(en.base * (1 + Math.sin(k.time * 20) * 0.08), en.base);
      }
      en.img.setPosition(en.x, en.y).setDepth(15 + en.y / 100).setAlpha(en.stun > 0 ? 0.6 : 1);
      if (en.stun <= 0 && k.dist(en, h) < en.r + 28) { hurt(s, k, 'A flying denture bit you.'); en.stun = 1.5; const a = k.angle(h, en); en.x += Math.cos(a) * 140; en.y += Math.sin(a) * 140; k.burst(en.x, en.y, { color: 0xf4e6c8, count: 8 }); }
      return true;
    });
    // boss
    const b = g.boss;
    if (b) {
      b.t += dt; b.img.x = g.CX + Math.sin(b.t * 0.7) * 160; b.img.y = g.CY - g.RY * 0.35 + Math.sin(b.t * 1.3) * 60;
      b.spawn -= dt; if (b.spawn <= 0 && g.en.length < 20) { b.spawn = 3.5; for (let i = 0; i < 3; i++) spawnEnemy(s, k, i ? 'denture' : 'drill', b.img.x, b.img.y); }
      if (k.dist(b.img, h) < 110) hurt(s, k, 'The Denture Queen chomped you.');
    }
  },
});

function setPose(s, k, name) { const g = s.g, t = k.art(name); if (t && g.hero.texture.key !== t) { g.hero.setTexture(t); g.hero.setScale(84 / Math.max(g.hero.width, g.hero.height)); } }

function setDirty(s, k, t, d) {
  t.dirty = d; t.prog = 0;
  if (d) {
    if (k.art('tooth-dirty')) { t.img.setTexture(k.art('tooth-dirty')); t.img.clearTint(); } else t.img.setTint(0xe8c060);
    if (!t.gunk) { t.gunk = s.add.image(t.x, t.y, k.art('gunk') || 'f-gunk').setDepth(6); t.gunk.setScale(0); k.tween({ targets: t.gunk, scale: 60 / Math.max(t.gunk.width, t.gunk.height), duration: 250, ease: 'Back.easeOut' }); }
  } else {
    t.img.setTexture(k.art('tooth-clean') || 'f-tooth'); t.img.clearTint();
    if (t.gunk) { const gk = t.gunk; t.gunk = null; k.tween({ targets: gk, y: gk.y - 80, alpha: 0, angle: 180, duration: 300, onComplete: () => gk.destroy() }); }
  }
}

function cleanTooth(s, k, t) {
  const g = s.g;
  setDirty(s, k, t, false); g.cleaned++; g.floss++;
  g.flossText.setText(`FLOSS ${g.floss}`); k.squash(g.flossText, { x: 1.3, y: 1.3 });
  const clean = g.teeth.filter((x) => !x.dirty).length;
  k.addScore(50 * clean, t.x, t.y - 60, { color: '#ff6fb5' });
  k.sfx('coin', { pitch: 0.8 + clean * 0.08 }); k.ring(t.x, t.y, 0xffffff, 90, 300);
  k.burst(t.x, t.y, { color: [0xffffff, 0x7fe3ff, 0xff6fb5], count: 18, speed: 380 });
  k.squash(t.img, { x: 1.25, y: 1.25 }); g.roar = Math.max(0, g.roar - 0.08);
  if (g.coach) { g.coach.done(); g.coach = null; }
  if (clean === 12) { k.announce('PERFECT SMILE!', 'Every tooth sparkles · +500', { color: '#7fe3ff' }); k.addScore(500); }
}

function drawRope(s, k) {
  const g = s.g, r = g.rope; r.clear();
  r.lineStyle(8, 0xff6fb5, 0.85);
  const n = g.teeth.length;
  for (let i = 0; i < n; i++) { const a = g.teeth[i], b = g.teeth[(i + 1) % n]; if (!a.dirty && !b.dirty) { const w = Math.sin(k.time * 4 + i) * 10; r.beginPath(); r.moveTo(a.x, a.y); r.lineTo((a.x + b.x) / 2 + w, (a.y + b.y) / 2 + w); r.lineTo(b.x, b.y); r.strokePath(); } }
}

function startRoar(s, k) {
  const g = s.g, h = g.hero, ang = Math.atan2(h.y - g.CY, h.x - g.CX), half = 0.5;
  g.roarCone = { ang };
  k.sfx('warning'); k.popText(g.CX, g.CY - 90, 'ROAR INCOMING!', { size: 40, color: '#ff3b5c' });
  const fx = g.fx; let t = 0;
  const draw = () => { fx.clear(); fx.fillStyle(0xff3b5c, 0.18 + 0.15 * Math.sin(t)); fx.slice(g.CX, g.CY, 900, ang - half, ang + half); fx.fillPath(); };
  draw(); const ev = s.time.addEvent({ delay: 60, repeat: 18, callback: () => { t += 1; draw(); } });
  k.after(1200, () => {
    ev.remove(); fx.clear(); g.roarCone = null; g.roar = 0;
    k.shake(0.03, 500); k.sfx('boom', { pitch: 0.6 }); k.flash(0xff6f6f, 150);
    for (let i = 0; i < 20; i++) k.burst(g.CX + Math.cos(ang) * i * 40, g.CY + Math.sin(ang) * i * 40, { color: 0xffd0e0, count: 2, speed: 300, size: 10 });
    let d = Math.atan2(h.y - g.CY, h.x - g.CX) - ang; d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) < half) { h.x += Math.cos(ang) * 120; h.y += Math.sin(ang) * 120; hurt(s, k, 'Blown out by the roar.'); }
    else k.popText(h.x, h.y - 60, 'DODGED!', { size: 30, color: '#7fe3ff' });
  });
}

function spawnEnemy(s, k, kind, x, y) {
  const g = s.g; if (g.en.length > 50) return;
  if (x == null) { const a = k.rand(0, Math.PI * 2); x = g.CX + Math.cos(a) * 420; y = g.CY + Math.sin(a) * (g.RY + 120); }
  const key = { denture: 'en-denture', bear: 'en-bear', drill: 'en-drill' }[kind];
  const img = s.add.image(x, y, k.art(key) || 'f-' + kind).setDepth(15), size = kind === 'bear' ? 96 : kind === 'drill' ? 60 : 74;
  const base = size / Math.max(img.width, img.height); img.setScale(base);
  g.en.push({ kind, x, y, img, base, r: size * 0.4, hp: kind === 'bear' ? 3 : 1, stun: 0.5, alive: true });
}

function spawnWave(s, k) {
  const g = s.g; g.wave++;
  g.waveText.setText(`WAVE ${g.wave}`);
  if (g.wave === 8) return spawnBoss(s, k);
  k.setStage(g.wave + 1, `WAVE ${g.wave}`, g.wave === 1 ? 'Dentures incoming! Clean teeth will bite them' : g.wave === 3 ? 'Bear riders join the fight' : g.wave === 5 ? 'Drills make teeth dirty again!' : 'Keep the smile clean');
  const n = 2 + g.wave;
  for (let i = 0; i < n; i++) k.after(i * 300, () => spawnEnemy(s, k, g.wave >= 3 && i % 3 === 0 ? 'bear' : 'denture'));
  if (g.wave >= 5) for (let i = 0; i < Math.floor(g.wave / 3); i++) k.after(500 + i * 600, () => spawnEnemy(s, k, 'drill'));
  g.biteT = 9;
}

function spawnBoss(s, k) {
  const g = s.g;
  k.setStage(9, '⚠ DENTURE QUEEN', 'Clean every tooth. Each clean tooth bites her!');
  k.music('tense'); k.sfx('explode'); k.shake(0.03, 600); k.flash(0xffd84d, 250); k.mark('boss', 'queen');
  const img = s.add.image(g.CX, g.CY - g.RY * 0.35, k.art('boss-queen') || 'f-queen').setDepth(25);
  img.setScale(0); k.tween({ targets: img, scale: 220 / Math.max(img.width, img.height), duration: 700, ease: 'Bounce.easeOut' });
  const mc = k.coins[1] && k.coins[1].chain ? k.coins[1].chain.marketCap : null;
  g.boss = { img, hp: 40, max: 40, t: 0, spawn: 2 };
  g.bossBar = k.bar(70, 250, k.W - 140, 22, { color: 0xffd84d });
  g.bossName = k.hud(k.text(k.cx, 290, `DENTURE QUEEN${mc ? ' · ZILLA MCAP $' + k.fmt(mc) : ''}`, { size: 22, color: '#ffd84d' }));
  g.biteT = 8;
}

function bite(s, k) {
  const g = s.g;
  k.popText(g.CX, g.CY, 'BITE!', { size: 90, color: '#ffffff', hold: 300 }); k.sfx('warning', { pitch: 1.4 });
  g.biteT = -1;
  k.after(500, () => {
    if (!g.twisted) { g.twisted = true; k.mark('twist'); }
    const top = s.add.image(k.cx, -200, 'f-jaw').setOrigin(0.5, 1).setDepth(50), bot = s.add.image(k.cx, k.H + 200, 'f-jaw').setOrigin(0.5, 1).setFlipY(true).setDepth(50);
    top.setDisplaySize(k.W + 40, 300); bot.setDisplaySize(k.W + 40, 300); bot.setOrigin(0.5, 0);
    k.tween({ targets: top, y: g.CY, duration: 140, ease: 'Quad.easeIn', yoyo: true, hold: 120, onComplete: () => top.destroy() });
    k.tween({ targets: bot, y: g.CY, duration: 140, ease: 'Quad.easeIn', yoyo: true, hold: 120, onComplete: () => bot.destroy() });
    k.after(140, () => {
      k.hitstop(120); k.shake(0.04, 400); k.flash(0xffffff, 150); k.sfx('explode'); g.bites++;
      const clean = g.teeth.filter((t) => !t.dirty); let kills = 0;
      clean.forEach((t) => {
        k.ring(t.x, t.y, 0xff6fb5, 190, 350); k.squash(t.img, { x: 1.3, y: 0.8 });
        g.en.forEach((en) => { if (en.alive && k.dist(en, t) < 190) { en.alive = false; kills++; k.burst(en.x, en.y, { color: [0xf4e6c8, 0x8a5a2b], count: 14, speed: 420 }); } });
      });
      for (let i = 0; i < 24; i++) k.burst(k.rand(0, k.W), k.rand(260, k.H), { color: 0xff6fb5, count: 2, speed: 200, size: 9 });
      if (kills) k.addScore(kills * 40 * Math.max(1, clean.length / 3), g.CX, g.CY + 80, { size: 50, color: '#ffd84d' });
      k.popText(g.CX, g.CY - 120, `${clean.length}/12 TEETH BIT!`, { size: 40, color: clean.length > 8 ? '#7fe3ff' : '#ffb0c0' });
      if (g.boss) {
        g.boss.hp -= clean.length; g.bossBar.set(Math.max(0, g.boss.hp / g.boss.max)); k.squash(g.boss.img, { x: 1.3, y: 0.7 });
        if (g.boss.hp <= 0) return winGame(s, k);
        g.biteT = 7;
      } else {
        g.waveT = 4;
        if (g.wave % 2 === 0) k.after(900, () => upgrade(s, k));
      }
    });
  });
}

function upgrade(s, k) {
  const g = s.g;
  const opts = [
    { title: 'TURBO SCRAPER', desc: 'Scrape 35% faster', rarity: 'rare', id: 'scrape', icon: k.art('hero-scrape') || k.shape('bolt', 96, 0x7fe3ff) },
    { title: 'LONG FLOSS', desc: 'Bigger floss whip', rarity: 'common', id: 'whip', icon: k.art('floss') || k.shape('star', 96, 0xff6fb5) },
    { title: 'MOUTHWASH', desc: 'Heal one heart', rarity: 'common', id: 'heal', icon: k.shape('heart', 96, 0xff6fb5) },
    { title: 'COMFY CROCS', desc: '+15% run speed', rarity: 'rare', id: 'speed', icon: k.art('hero-run') || k.shape('diamond', 96, 0xffd84d) },
  ];
  const pick = [k.pick(opts.slice(0, 2)), k.pick(opts.slice(2))];
  pick.push(opts.find((o) => !pick.includes(o)));
  k.choose(pick, (i, o) => {
    if (o.id === 'scrape') g.scrapeMul *= 1.35; else if (o.id === 'whip') g.whipR += 50; else if (o.id === 'heal') k.setLives(Math.min(5, k.lives + 1)); else g.speed *= 1.15;
  }, { title: 'DENTIST UPGRADE' });
}

function whip(s, k) {
  const g = s.g, h = g.hero; if (k.state && k.state !== 'play') return; if (g.whipCd > 0) return;
  g.whipCd = 0.4;
  k.sfx('whoosh', { pitch: 1.5 }); k.ring(h.x, h.y, 0xff6fb5, g.whipR, 250); k.burst(h.x, h.y, { color: 0xff6fb5, count: 10, speed: 300 });
  k.squash(h, { x: 1.2, y: 0.85 });
  g.en.forEach((en) => {
    if (!en.alive || k.dist(en, h) > g.whipR) return;
    en.hp--; en.stun = 1.2; const a = k.angle(h, en); en.x += Math.cos(a) * 60; en.y += Math.sin(a) * 60;
    k.sfx('hit');
    if (en.hp <= 0) { en.alive = false; g.kills++; k.addScore(25, en.x, en.y - 40); k.burst(en.x, en.y, { color: [0xf4e6c8, 0xffffff], count: 12 }); }
  });
}

function hurt(s, k, why) {
  const g = s.g;
  if (k.hurt({ reason: why })) {
    setPose(s, k, 'hero-hurt'); k.sfx('hit', { pitch: 0.6 });
    if (k.lives <= 0 && !k.test.god) endGame(s, k, why);
  }
}

function rank(sc) { return sc >= 16000 ? 'DIAMOND GRIN' : sc >= 9000 ? 'MOVIE STAR SMILE' : sc >= 4000 ? 'MINTY FRESH' : sc >= 1500 ? 'NEEDS FLOSSING' : 'BAD BREATH'; }

function endGame(s, k, why) {
  const g = s.g; if (g.phase !== 'play') return; g.phase = 'over';
  k.over({
    title: rank(k.score), reason: `${why} Wave ${g.wave} · ${g.cleaned} teeth cleaned`,
    share: `I scraped ${g.cleaned} teeth in Bonkzilla's mouth: ${rank(k.score)} (${k.score}). Can you beat my smile?`,
    revive: { text: 'Mouthwash rinse! Back with 2 hearts. Free, once.', then: () => { g.phase = 'play'; k.setLives(2); g.en.forEach((e) => (e.alive = false)); g.roar = 0; k.announce('RINSED!', 'back to work, doc', { color: '#7fe3ff', hold: 700 }); } },
  });
}

function winGame(s, k) {
  const g = s.g; g.phase = 'over';
  k.slowmo(0.3, 1000); k.burst(g.boss.img.x, g.boss.img.y, { color: [0xffd84d, 0xffffff, 0xff6fb5], count: 120, speed: 900, size: 18 });
  g.boss.img.destroy(); k.addScore(5000); k.sfx('win');
  k.after(1400, () => k.win({ title: 'DIAMOND GRIN', reason: `The Denture Queen got chomped · ${g.cleaned} teeth cleaned`, share: `Bonkzilla chomped the Denture Queen with the smile I rebuilt. ${k.score} pts. Your turn, doc.` }));
}

function makeArt(s, k) {
  k.texture('f-tooth', 100, 100, (c, w) => { c.fillStyle = '#fff4e0'; c.beginPath(); c.roundRect(10, 10, 80, 80, 30); c.fill(); c.strokeStyle = '#c9b48f'; c.lineWidth = 5; c.stroke(); c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillRect(25, 22, 20, 10); });
  k.texture('f-gunk', 60, 60, (c) => { c.fillStyle = '#e8304f'; c.fillRect(20, 6, 20, 48); c.fillStyle = '#7a1428'; c.fillRect(28, 0, 4, 60); c.fillStyle = '#fff'; c.fillRect(23, 20, 5, 5); c.fillRect(32, 20, 5, 5); });
  k.texture('f-hero', 80, 80, (c) => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(40, 46, 28, 0, 7); c.fill(); c.fillStyle = '#f0c8a0'; c.beginPath(); c.arc(40, 28, 18, 0, 7); c.fill(); c.fillStyle = '#7fe3ff'; c.beginPath(); c.arc(40, 16, 8, 0, 7); c.fill(); c.strokeStyle = '#ff6fb5'; c.lineWidth = 6; c.beginPath(); c.moveTo(62, 40); c.lineTo(78, 20); c.stroke(); });
  k.texture('f-denture', 80, 60, (c) => { c.fillStyle = '#c2185b'; c.beginPath(); c.roundRect(4, 10, 72, 40, 18); c.fill(); c.fillStyle = '#f4e6c8'; for (let i = 0; i < 6; i++) { c.fillRect(10 + i * 11, 14, 9, 14); c.fillRect(10 + i * 11, 32, 9, 14); } });
  k.texture('f-bear', 90, 90, (c) => { c.fillStyle = '#8a5a2b'; c.beginPath(); c.arc(45, 48, 34, 0, 7); c.fill(); c.beginPath(); c.arc(20, 20, 12, 0, 7); c.arc(70, 20, 12, 0, 7); c.fill(); c.fillStyle = '#111'; c.fillRect(32, 40, 6, 6); c.fillRect(52, 40, 6, 6); });
  k.texture('f-drill', 60, 60, (c) => { c.fillStyle = '#9aa0a8'; c.beginPath(); c.moveTo(30, 2); c.lineTo(52, 58); c.lineTo(8, 58); c.closePath(); c.fill(); c.strokeStyle = '#555'; c.lineWidth = 3; for (let y = 15; y < 58; y += 10) { c.beginPath(); c.moveTo(14, y + 6); c.lineTo(46, y); c.stroke(); } });
  k.texture('f-queen', 220, 180, (c) => { c.fillStyle = '#ffd84d'; c.beginPath(); c.roundRect(10, 50, 200, 120, 50); c.fill(); c.fillStyle = '#fff4e0'; for (let i = 0; i < 8; i++) { c.fillRect(30 + i * 20, 70, 16, 34); c.fillRect(30 + i * 20, 116, 16, 34); } c.fillStyle = '#ffd84d'; c.beginPath(); c.moveTo(60, 50); c.lineTo(80, 5); c.lineTo(110, 40); c.lineTo(140, 5); c.lineTo(160, 50); c.fill(); c.fillStyle = '#e8304f'; c.beginPath(); c.arc(110, 30, 10, 0, 7); c.fill(); });
  k.texture('f-jaw', 720, 300, (c, w, h) => { c.fillStyle = '#c2185b'; c.fillRect(0, 0, w, h - 90); c.fillStyle = '#fff4e0'; for (let x = 0; x < w; x += 72) { c.beginPath(); c.moveTo(x + 4, h - 100); c.lineTo(x + 68, h - 100); c.lineTo(x + 36, h); c.closePath(); c.fill(); } });
}
