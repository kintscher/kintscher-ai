// T-POSE AIRLINES: Lorenzo T-poses on the wing of the pink AudaCity biplane. Skim close for the AUDACITY meter x1..x10
// (a crash resets it), 9 lives, 5 stages of about 20 s; then he leaps, skydives in T-pose, grows and hugs the whole Earth.
const STAGE_S = 20;
const STAGES = [
  { name: 'BEACH PASS', sub: 'Low over the sand. Skim the roofs.', tint: 0xffffff, speed: 360, gap: 540 },
  { name: 'SKYLINE SLALOM', sub: 'Thread the towers and the cranes', tint: 0xfff3e6, speed: 390, gap: 520 },
  { name: 'UNDER THE BRIDGE', sub: 'Stay under the deck', tint: 0xffe8dc, speed: 420, gap: 440 },
  { name: 'STORM FRONT', sub: 'Turbulence. Lightning. Fly it.', tint: 0x8c88aa, speed: 440, gap: 450 },
  { name: 'FULL AUDACITY', sub: 'Everything at once. Fortune favors the bold.', tint: 0xffdcef, speed: 480, gap: 400 },
];
const RANKS = ['CABIN CREW', 'CO-PILOT', 'STUNT PILOT', 'WING WALKER', 'CAPTAIN AUDACITY'];
// the plane's hit spots (offsets from its centre at 240 px wide, radius): tail, fuselage, nose, wheels, Lorenzo
const HIT = [[-90, -8, 22], [0, 18, 30], [94, 15, 26], [38, 62, 22], [17, -42, 24]];
const PLANE_W = 240;

FUSE.game({
  title: 'T-POSE AIRLINES',
  tagline: 'Fly close. Earn audacity.',
  hint: 'Drag up and down to fly. Skim close for AUDACITY. Tap or Space to boost.',
  controls: 'stick',
  keys: 'W S / ↑ ↓ fly · A D / ← → drift · Space boost',
  verbs: [
    { does: 'move', touch: 'drag', key: 'ArrowLeft ArrowRight' },
    { does: 'mark', mark: 'boost', touch: 'tap', key: 'Space' },
  ],
  font: 'lilita',
  background: 0x8fd3ff,
  music: 'drive',
  cover: 'cover',
  meta: {
    medals: [3000, 12000, 40000, 120000],
    line: (sv) => `BEST STAGE ${sv.stage || 0}/5 · EARTH HUGS ${sv.hugs || 0}`,
  },

  create(s, k) {
    makeArt(s, k);
    s.g = {
      phase: 'ready', stage: 1, stT: 0, aud: 0, next: 600, first: true, obs: [], vx: 0, vy: 0,
      boostT: 0, boostCd: 0, diveT: 0, fx: [], ended: false, skims: 0, hugs: 0, cloudT: 0, starT: 0, gullT: 0,
      q: [], qT: 0, forPts: 0, forN: 0, peak: 1, lastM: 1, boltT: 3, turbT: 2, bridgeX: 0, deckY: 0, alt: 0,
    };
    const g = s.g;
    const bgKey = k.art('bg');
    if (bgKey) {
      g.bg = [0, 1].map((i) => { const im = s.add.image(0, 0, bgKey).setOrigin(0, 0).setDepth(0); im.setScale(k.H / im.height); im.setFlipX(i === 1); return im; });
      g.bg[1].x = g.bg[0].displayWidth;
    } else k.bg('gradient', { color: 0x8fd3ff, color2: 0xfff1e0 });
    g.sky = s.add.rectangle(k.cx, k.cy, k.W, k.H, 0x2a2350, 0).setDepth(5);
    g.rain = s.add.tileSprite(k.cx, k.cy, k.W, k.H, 'rain').setDepth(18).setAlpha(0);
    g.sand = s.add.tileSprite(k.cx, k.H, k.W, 84, 'sand').setOrigin(0.5, 1).setDepth(12); // the beach the city stands on
    g.planeKey = k.art('plane') || 'fb-plane';
    g.hero = s.add.image(230, k.H * 0.42, g.planeKey).setDepth(20);
    setHero(s, g.planeKey, PLANE_W);
    k.player(g.hero);
    g.trail = null;
    // HUD: the AUDACITY meter and the stage
    g.audBar = k.bar(40, 140, 440, 28, { color: 0xff2d95 });
    g.audBar.set(0);
    g.audText = k.hud(k.text(k.W - 40, 154, 'AUDACITY x1', { size: 30, color: '#ff4fa3', originX: 1 }));
    g.stageText = k.hud(k.text(k.W - 40, 200, 'STAGE 1/5', { size: 22, color: '#ffffff', originX: 1 }));
    g.altText = k.hud(k.text(k.cx, 250, '', { size: 30, color: '#ffd166' })).setVisible(false);
    k.input.onTap(() => boost(s, k), { quick: true });
  },

  start(s, k) {
    const g = s.g;
    k.setLives(9);
    g.phase = 'fly';
    k.setStage(1, STAGES[0].name, STAGES[0].sub);
    if (k.team) k.after(2400, () => say(s, k, `FLY IT FOR $${k.team.mine.symbol}!`, { color: '#ffd166', pri: 1 }));
    g.coach = k.coach('tpose-skim', 'DRAG DOWN: SKIM THE ROOF CLOSE!', { arrow: 'down', x: 260, y: k.H * 0.55, ms: 4500 });
  },

  autopilot(s, k) {
    const g = s.g, h = g.hero;
    if (g.phase === 'dive') {
      const gull = g.fx.find((f) => f.kind === 'gull' && Math.abs(f.x - h.x) < 140 && f.y > h.y && f.y - h.y < 420);
      const star = g.fx.find((f) => f.kind === 'star' && f.y > h.y);
      let tx = star ? star.x : k.cx; if (gull) tx = gull.x > h.x ? h.x - 220 : h.x + 220;
      return { x: k.clamp((tx - h.x) / 100, -1, 1), y: 0 };
    }
    if (g.phase !== 'fly') return { x: 0, y: 0 };
    let ty = k.H * 0.5;
    const o = g.obs.filter((o) => o.x + o.w / 2 > h.x - 80 && !o.done && o.kind !== 'deck').sort((a, b) => a.x - b.x)[0];
    if (o) {
      if (o.ground) ty = o.top - 135;
      else if (o.kind === 'crane' || o.kind === 'bolt') ty = o.bottom + 115;
      else ty = o.sh[0].dy > k.H * 0.5 ? o.sh[0].dy - 150 : o.sh[0].dy + 150;
    }
    const deck = g.obs.find((d) => d.kind === 'deck' && Math.abs(d.x - h.x) < d.w / 2 + 160);
    if (deck) ty = Math.max(ty, deck.bottom + 110);
    ty = k.clamp(ty, 290, k.H - 130);
    return { x: k.clamp((230 - h.x) / 150, -1, 1), y: k.clamp((ty - h.y) / 90, -1, 1) };
  },

  update(s, k, dt) {
    const g = s.g, h = g.hero, st = k.input.stick;
    if (g.phase === 'fly') g.sand.tilePositionX += speedOf(g) * dt;
    if (g.bg && g.phase === 'fly') { const sc = speedOf(g) * dt * 0.12; g.bg.forEach((im) => (im.x -= sc)); const w = g.bg[0].displayWidth; g.bg.forEach((im) => { if (im.x <= -w) im.x += w * 2; }); }
    if (g.rain.alpha > 0) { g.rain.tilePositionX += 900 * dt; g.rain.tilePositionY -= 1500 * dt; }
    g.boostT -= dt; g.boostCd -= dt;
    if (g.phase === 'fly') fly(s, k, dt, st);
    else if (g.phase === 'dive') dive(s, k, dt, st);
    else if (g.phase === 'hug') moveFx(s, k, dt);
    if (g.phase === 'fly' || g.phase === 'dive') h.setAlpha(k.invulnerable && Math.sin(k.time * 40) < 0 ? 0.45 : 1);
    runSay(s, k, dt);
    smokeTick(s, k, dt);
  },
});

// Lorenzo's pink smoke flare: thicker and longer with AUDACITY
function puff(s, k, big) {
  const g = s.g, h = g.hero; g.smoke = g.smoke || [];
  if (g.smoke.length > 80) { g.smoke.shift().im.destroy(); }
  const sc = h.displayWidth / PLANE_W, a = g.aud;
  const im = s.add.image(h.x + 5 * sc + k.rand(-4, 4), h.y - 48 * sc + k.rand(-4, 4), 'smoke').setDepth(19);
  const sz = (0.35 + a * 0.08) * big;
  im.setScale(sz).setAlpha(Math.min(0.75, 0.35 + a * 0.04));
  g.smoke.push({ im, t: 0, life: (0.55 + a * 0.13) * (big > 1 ? 1.3 : 1), sz, vy: k.rand(-30, 10) });
}
function smokeTick(s, k, dt) {
  const g = s.g; if (!g.smoke) return;
  const sp = g.phase === 'fly' ? speedOf(g) * 0.75 : 150;
  g.smoke = g.smoke.filter((p) => {
    p.t += dt; const f = p.t / p.life;
    if (f >= 1) { p.im.destroy(); return false; }
    p.im.x -= sp * dt; p.im.y += p.vy * dt;
    p.im.setScale(p.sz * (1 + f * 1.6)).setAlpha(p.im.alpha * (1 - dt / Math.max(0.05, p.life - p.t + dt)));
    return true;
  });
}
function setHero(s, key, w) { const h = s.g.hero; h.setTexture(key); h.base = w / h.width; h.setScale(h.base); }
const speedOf = (g) => STAGES[g.stage - 1].speed * (g.boostT > 0 ? 1.6 : 1);
const mult = (g) => Math.min(10, 1 + Math.floor(g.aud));

// ───────── callouts: one at a time at the top, never on top of each other ─────────
function say(s, k, text, o = {}) {
  const g = s.g, pri = o.pri || 0;
  if (g.q.length >= 3) {
    const low = g.q.reduce((m, c, i) => (m < 0 || c.pri < g.q[m].pri ? i : m), -1);
    if (g.q[low].pri >= pri) return;
    g.q.splice(low, 1);
  }
  g.q.push({ text, color: o.color || '#ff4fa3', size: o.size || 38, pri, at: k.time });
}
function runSay(s, k, dt) {
  const g = s.g;
  g.qT -= dt;
  if (g.qT > 0) return;
  while (g.q.length && g.q[0].pri === 0 && k.time - g.q[0].at > 1.6) g.q.shift(); // a stale skim line goes
  const c = g.q.shift();
  if (!c) return;
  k.popText(k.cx, 320, c.text, { size: c.size, color: c.color, rise: 60, hold: 300 });
  g.qT = 0.95; // a pop lives 0.82 s (scale-in, hold, fade): the next waits until it is gone
}

// ───────── flight ─────────
function fly(s, k, dt, st) {
  const g = s.g, h = g.hero, S = STAGES[g.stage - 1];
  const sp = 520;
  g.vx += (st.x * 320 - g.vx) * Math.min(1, dt * 12); g.vy += (st.y * sp - g.vy) * Math.min(1, dt * 12);
  h.x = k.clamp(h.x + g.vx * dt, 120, 470); h.y = k.clamp(h.y + g.vy * dt, 280, k.H - 110);
  h.rotation = g.vy * 0.0005 + (g.boostT > 0 ? -0.05 : 0);
  h.setScale(h.base * (1 + g.aud * 0.02));
  const speed = speedOf(g);
  g.dist = (g.dist || 0) + speed * dt; if (g.dist > 400) { g.dist -= 400; k.addScore(1); }
  g.aud = Math.max(0, g.aud - dt * 0.03);
  g.smokeT = (g.smokeT || 0) - dt;
  if (g.smokeT <= 0) { g.smokeT = 0.06 - g.aud * 0.003; puff(s, k, 1); }
  updAud(s, k);
  if (g.stage === 4) storm(s, k, dt);
  else if (g.stage === 5) { g.boltT -= dt; if (g.boltT <= 0) { g.boltT = k.rand(4.5, 6.5); bolt(s, k); } }
  // spawning
  g.next -= speed * dt;
  if (g.next <= 0) spawn(s, k);
  // the bridge: deck segments end to end while it lasts (stage 3, 1.5–17 s)
  if (g.stage === 3 && g.stT > 1.5 && g.stT < 17 && (!g.lastDeck || g.lastDeck.x + 150 < k.W + 220)) g.lastDeck = deck(s, k, g.lastDeck && g.lastDeck.x + 150 >= k.W - 200 ? g.lastDeck.x + 300 : k.W + 160);
  const sc = h.displayWidth / PLANE_W;
  const pts = HIT.map(([dx, dy, r]) => [h.x + dx * sc, h.y + dy * sc, r * sc]);
  g.obs = g.obs.filter((o) => {
    o.x -= (speed + (o.vx || 0)) * dt; o.t += dt;
    if (o.kind === 'gull') o.sh[0].dy = o.y0 + Math.sin(o.t * 4) * 26;
    if (o.kind === 'bolt') boltTick(s, k, o, dt);
    o.imgs.forEach((p) => { p.im.x = o.x + p.dx; if (p.follow) p.im.y = o.sh[0].dy + (p.dy || 0); });
    if (!o.hit && o.live !== false) {
      let c = 1e9; pts.forEach(([px, py, r]) => (c = Math.min(c, clearance(o, px, py) - r)));
      o.minC = Math.min(o.minC, c);
      if (c < 0) crash(s, k, o);
    }
    if (!o.done && o.x + o.w / 2 < h.x - 60) { o.done = true; if (!o.hit && o.minC < 120) skim(s, k, o); }
    if (o.x + o.w / 2 < -260) { o.imgs.forEach((p) => p.im.destroy()); return false; }
    return true;
  });
  // the stage clock
  g.stT += dt;
  if (g.stage < 5 && g.stT >= STAGE_S) nextStage(s, k);
  else if (g.stage === 5 && (g.stT >= STAGE_S || (g.aud >= 10 && g.stT >= 8))) startDive(s, k);
}

function nextStage(s, k) {
  const g = s.g;
  g.stage++; g.stT = 0; g.first = true;
  const S = STAGES[g.stage - 1];
  if (g.bg) g.bg.forEach((im) => im.setTint(S.tint));
  k.tween({ targets: g.sky, fillAlpha: g.stage === 4 ? 0.38 : 0, duration: 900 });
  k.tween({ targets: g.rain, alpha: g.stage === 4 ? 0.5 : 0, duration: 900 });
  g.stageText.setText(`STAGE ${g.stage}/5`);
  k.setStage(g.stage, S.name, S.sub);
  if (g.stage === 3) g.bridgeX = 0;
  if (g.stage === 4) { g.boltT = 2.5; g.turbT = 2; }
  if (g.stage === 5) g.boltT = 5;
  k.sfx('levelup');
}

function clearance(o, px, py) {
  let m = 1e9;
  for (const sh of o.sh) {
    if (sh.t === 'r') {
      const l = o.x + (sh.dx || 0) - sh.w / 2, t = sh.dy;
      const dx = Math.max(l - px, 0, px - (l + sh.w)), dy = Math.max(t - py, 0, py - (t + sh.h));
      m = Math.min(m, Math.hypot(dx, dy));
    } else m = Math.min(m, Math.hypot(px - (o.x + (sh.dx || 0)), py - sh.dy) - sh.r);
  }
  return m;
}

function spawn(s, k) {
  const g = s.g, st = g.stage, S = STAGES[st - 1], x = k.W + 160;
  g.next = S.gap + k.rand(0, 140);
  if (g.first) { g.first = false; building(s, k, x, k.H - 300); g.next = 560; return; }
  const low = () => k.rand(k.H * 0.64, k.H - 240);
  if (st === 1) {
    const r = k.rand();
    if (r < 0.5) building(s, k, x, low()); else if (r < 0.78) palm(s, k, x, low()); else billboard(s, k, x, low());
    if (g.stT > 9 && k.chance(0.25)) sky(s, k, 'gull', x + g.next * 0.5, k.rand(360, k.H * 0.45));
  } else if (st === 2) {
    // slalom: a tall tower, then a crane hook from above, then low roofs
    g.slal = ((g.slal || 0) + 1) % 3;
    if (g.slal === 1) building(s, k, x, k.rand(k.H * 0.48, k.H * 0.56));
    else if (g.slal === 2) crane(s, k, x, k.rand(k.H * 0.36, k.H * 0.46));
    else { if (k.chance(0.5)) palm(s, k, x, low()); else billboard(s, k, x, low()); if (k.chance(0.4)) sky(s, k, 'gull', x + g.next * 0.5, k.rand(360, k.H * 0.4)); }
  } else if (st === 3) {
    // under the bridge (its deck spawns in fly): low roofs, palms and gulls
    const r = k.rand();
    const top = k.rand(k.H * 0.7, k.H - 230);
    if (r < 0.45) building(s, k, x, top); else if (r < 0.75) palm(s, k, x, top); else billboard(s, k, x, top);
    if (k.chance(0.35)) sky(s, k, 'gull', x + g.next * 0.5, k.rand(k.H * 0.56, k.H * 0.64));
  } else if (st === 4) {
    const r = k.rand();
    if (r < 0.45) building(s, k, x, k.rand(k.H * 0.64, k.H - 240)); else if (r < 0.7) palm(s, k, x, low()); else billboard(s, k, x, low());
  } else {
    const r = k.rand();
    if (r < 0.3) building(s, k, x, k.rand(k.H * 0.42, k.H - 240));
    else if (r < 0.48) crane(s, k, x, k.rand(k.H * 0.4, k.H * 0.52));
    else if (r < 0.66) palm(s, k, x, low());
    else if (r < 0.82) billboard(s, k, x, low());
    else { for (let i = 0; i < 3; i++) deck(s, k, x + i * 300, true); building(s, k, x + 300, k.rand(k.H * 0.72, k.H - 230)); g.next += 600; }
    if (k.chance(0.32)) { const n = k.randInt(1, 2), y = k.rand(360, k.H * 0.5); for (let i = 0; i < n; i++) sky(s, k, 'gull', x + g.next * 0.5 + i * 70, y + i * 50); }
  }
}

function ob(kind, x, w, ground) { return { kind, x, w, ground, sh: [], imgs: [], t: 0, minC: 1e9, done: false, hit: false }; }

function building(s, k, x, top) {
  const g = s.g, o = ob('roof', x, 190, true);
  const a = k.chance(0.5), key = k.art(a ? 'roof-a' : 'roof-b');
  const rw = 210;
  const roof = s.add.image(x, top, key || 'fb-roof').setOrigin(0.5, 0).setDepth(10); roof.setScale(rw / roof.width);
  const rh = roof.displayHeight, ww = rw * 0.9;
  const wall = s.add.tileSprite(x, top + rh - 4, ww, k.H - top - rh + 10, a ? 'wall-a' : 'wall-b').setOrigin(0.5, 0).setDepth(9);
  const body = top + rh * (a ? 0.36 : 0.42);
  o.top = top + rh * (a ? 0.12 : 0.18);
  o.sh.push({ t: 'r', w: ww, h: k.H - body, dy: body }, { t: 'r', w: rw * (a ? 0.3 : 0.32), dx: a ? rw * 0.24 : 0, h: body - o.top, dy: o.top });
  o.imgs.push({ im: wall, dx: 0 }, { im: roof, dx: 0 }); g.obs.push(o);
}
function palm(s, k, x, top) {
  const g = s.g, o = ob('palm', x, 120, true); o.top = top;
  const im = s.add.image(x, k.H + 10, k.art('palm') || 'fb-palm').setOrigin(0.5, 1).setDepth(10);
  im.setScale((k.H + 10 - top) / im.height);
  const cw = Math.min(150, im.displayWidth);
  o.sh.push({ t: 'c', r: cw * 0.36, dy: top + cw * 0.32 }, { t: 'r', w: 26, h: k.H - top - cw * 0.5, dy: top + cw * 0.5 });
  o.imgs.push({ im, dx: 0 }); g.obs.push(o);
}
function billboard(s, k, x, top) {
  const g = s.g, o = ob('billboard', x, 220, true); o.top = top;
  const im = s.add.image(x, top, k.art('billboard') || 'fb-board').setOrigin(0.5, 0).setDepth(10); im.setScale(220 / im.width);
  const bh = im.displayHeight;
  const pole = s.add.rectangle(x, top + bh - 6, 20, k.H - top, 0x2b2b33).setOrigin(0.5, 0).setDepth(9);
  o.sh.push({ t: 'r', w: 214, h: bh * 0.72, dy: top + 2 }, { t: 'r', w: 20, h: k.H - top, dy: top + bh * 0.7 });
  o.imgs.push({ im: pole, dx: 0 }, { im, dx: 0 }); g.obs.push(o);
}
function crane(s, k, x, bottom) {
  const g = s.g, o = ob('crane', x, 80, false); o.bottom = bottom;
  const arm = s.add.tileSprite(x, 0, 36, bottom - 60, 'lattice').setOrigin(0.5, 0).setDepth(10);
  const hook = s.add.image(x, bottom - 64, 'hook').setOrigin(0.5, 0).setDepth(10);
  o.sh.push({ t: 'r', w: 36, h: bottom - 60, dy: 0 }, { t: 'r', w: 74, h: 64, dy: bottom - 64 });
  o.imgs.push({ im: arm, dx: 0 }, { im: hook, dx: 0 }); g.obs.push(o);
}
function deck(s, k, x, short) {
  const g = s.g, o = ob('deck', x, 300, false);
  g.bridgeX += 1;
  const bottom = short ? k.H * 0.42 : k.H * (0.4 + Math.sin(g.bridgeX * 0.35) * 0.02);
  o.bottom = bottom;
  const truss = s.add.tileSprite(x, 0, 302, bottom - 34, 'truss').setOrigin(0.5, 0).setDepth(9);
  const slab = s.add.image(x, bottom - 40, 'slab').setOrigin(0.5, 0).setDepth(10);
  o.sh.push({ t: 'r', w: 300, h: bottom, dy: 0 });
  o.imgs.push({ im: truss, dx: 0 }, { im: slab, dx: 0 }); g.obs.push(o);
  return o;
}
function sky(s, k, kind, x, y) {
  const g = s.g; y = k.clamp(y, 330, k.H - 300);
  const o = ob(kind, x, 100, false); o.y0 = y;
  const im = s.add.image(x, y, k.art('gull') || k.shape('triangle', 80, 0xffffff)).setDepth(11);
  im.setScale(100 / im.width);
  o.vx = 110;
  o.sh.push({ t: 'c', r: 30, dy: y });
  o.imgs.unshift({ im, dx: 0, dy: 0, follow: true }); g.obs.push(o);
}

// ───────── the storm: lightning that warns first, turbulence jolts ─────────
function storm(s, k, dt) {
  const g = s.g;
  g.boltT -= dt; g.turbT -= dt;
  if (g.boltT <= 0) { g.boltT = k.rand(2.3, 3.4); bolt(s, k); }
  if (g.turbT <= 0) {
    g.turbT = k.rand(1.8, 2.8);
    g.vy += k.pick([-1, 1]) * k.rand(260, 380);
    k.shake(0.012, 260); k.sfx('thud', { pitch: 0.6 });
  }
}
function bolt(s, k) {
  const g = s.g, h = g.hero, speed = speedOf(g);
  const x = h.x + 0.8 * speed + k.rand(-10, 140), bottom = g.stage === 5 ? k.rand(k.H * 0.3, k.H * 0.38) : k.rand(k.H * 0.36, k.H * 0.46);
  const o = ob('bolt', x, 60, false); o.bottom = bottom; o.live = false; o.warn = 0.8; o.strike = 0.4;
  const line = s.add.rectangle(x, 0, 6, bottom, 0xffffff, 0.5).setOrigin(0.5, 0).setDepth(12);
  const im = s.add.image(x, 0, 'bolt').setOrigin(0.5, 0).setDepth(12).setAlpha(0);
  im.setScale(1, bottom / im.height);
  o.sh.push({ t: 'r', w: 44, h: bottom, dy: 0 });
  o.imgs.push({ im: line, dx: 0 }, { im, dx: 0 }); o.line = line; o.im = im; g.obs.push(o);
  k.sfx('warning', { pitch: 1.3 });
}
function boltTick(s, k, o, dt) {
  if (o.warn > 0) {
    o.warn -= dt; o.line.setAlpha(Math.sin(o.t * 40) > 0 ? 0.7 : 0.15);
    if (o.warn <= 0) { o.live = true; o.line.setAlpha(0); o.im.setAlpha(1); k.flash(0xe8e4ff, 90); k.sfx('explode', { pitch: 1.4 }); k.shake(0.01, 160); }
  } else if (o.live) {
    o.strike -= dt; o.im.setAlpha(Math.sin(o.t * 60) > -0.3 ? 1 : 0.5);
    if (o.strike <= 0) { const was = o.done; o.live = false; o.done = true; if (!was && !o.hit && o.minC < 120) skim(s, k, o); o.im.setAlpha(0); }
  }
}

function skim(s, k, o) {
  const g = s.g, h = g.hero, close = k.clamp(1 - o.minC / 120, 0, 1);
  const whisker = o.minC < 32, bonus = o.kind === 'bolt' ? 1.6 : o.kind === 'deck' ? 0.5 : 1;
  const gain = (0.15 + close * 0.38) * bonus * (g.boostT > 0 ? 1.3 : 1);
  g.aud = Math.min(10, g.aud + gain); g.skims++;
  const m = mult(g), pts = Math.round((10 + close * 40) * m * bonus * (g.boostT > 0 ? 1.5 : 1));
  k.addScore(pts);
  k.mark('skim-multiplier');
  if (g.coach) { g.coach.done(); g.coach = null; }
  if (whisker) say(s, k, `WHISKER MISS! +${pts}`, { color: '#ffd166', size: 40 });
  else if (o.minC < 70) say(s, k, `FLY IT! +${pts}`, { color: '#ff4fa3' });
  k.sfx('coin', { pitch: 0.9 + m * 0.1 });
  k.burst(h.x - 40, h.y + 30, { color: [0xff2d95, 0xffd166, 0xffffff], count: 8 + m * 2, speed: 300, size: 9 });
  if (whisker) { k.ring(h.x, h.y, 0xffd166, 120, 300); k.shake(0.006, 90); for (let i = 0; i < 6; i++) puff(s, k, 2.2); }
  k.squash(h, { x: 1.1, y: 0.92, ms: 70 });
  updAud(s, k);
  if (k.team) {
    g.forPts += pts; g.forN++;
    if (g.forN >= 6) { say(s, k, `+${g.forPts} for $${k.team.mine.symbol}`, { color: '#ffffff', size: 34, pri: 1 }); g.forPts = 0; g.forN = 0; }
  }
}

function crash(s, k, o) {
  const g = s.g, h = g.hero;
  if (k.invulnerable) return;
  o.hit = true; o.done = true; g.lastHit = o.kind;
  k.burst(h.x + 40, h.y, { color: [0xff2d95, 0xffffff, 0xffd166], count: 24, speed: 450 });
  if (o.kind !== 'bolt' && o.kind !== 'deck') o.imgs.forEach((p) => k.tween({ targets: p.im, alpha: 0.35, duration: 200 }));
  if (g.stage === 1 && g.stT < 8) { // a first-timer's first seconds: a warning, not a life
    say(s, k, 'WHOA! FLY CLOSE, NOT INTO IT', { color: '#ffd166', size: 32, pri: 2 }); k.sfx('thud'); return;
  }
  k.sfx('boom');
  const why = { roof: 'Clipped a rooftop.', palm: 'Met a palm tree.', billboard: 'Flew into a billboard.', gull: 'Gull strike.', crane: 'Caught on a crane hook.', deck: 'Hit the bridge.', bolt: 'Struck by lightning.' }[o.kind];
  if (k.hurt({ reason: why })) {
    const lost = mult(g);
    g.aud = 0; updAud(s, k);
    say(s, k, lost >= 3 ? `TOO BOLD! x${lost} GONE` : 'TOO BOLD!', { color: '#ff5c7a', size: 40, pri: 2 });
    if (k.lives > 0) say(s, k, k.lives === 1 ? '1 LIFE LEFT' : `${k.lives} LIVES LEFT`, { color: '#ffffff', size: 36, pri: 2 });
    if (k.lives <= 0 && !k.test.god && !g.ended) endRun(s, k, why);
  }
}

function boost(s, k) {
  const g = s.g, h = g.hero;
  if (g.phase !== 'fly' && g.phase !== 'dive') return;
  k.mark('boost');
  if (g.boostCd > 0) return;
  g.boostCd = 0.45; g.boostT = 0.6;
  k.sfx('dash'); k.sfx('whoosh', { pitch: 0.8 });
  k.burst(h.x - 110, h.y - 30, { color: [0xff2d95, 0xff7ac0, 0xffffff], count: 18, speed: 380, angleMin: 150, angleMax: 210, size: 16 });
  k.squash(h, { x: 1.18, y: 0.88, ms: 90 });
}

function updAud(s, k) {
  const g = s.g; g.audBar.set(g.aud / 10);
  const m = mult(g);
  if (m === g.lastM) return;
  const up = m > g.lastM; g.lastM = m;
  g.audText.setText(m >= 10 ? 'FULL AUDACITY' : `AUDACITY x${m}`);
  k.squash(g.audText, { x: 1.3, y: 1.3, ms: 90 });
  // full in stage 5 is the leap: its banner says it, the callout doesn't repeat it
  if (up && m >= 2 && !(m >= 10 && g.stage === 5 && g.stT >= 8)) { say(s, k, m >= 10 ? 'FULL AUDACITY!' : `AUDACITY x${m}!`, { color: '#ff2d95', size: m >= 7 ? 46 : 40, pri: 1 }); if (m >= 5) k.sfx('levelup', { pitch: 0.8 + m * 0.06 }); }
  g.peak = Math.max(g.peak, m);
}

// ───────── the finale: leap, skydive in T-pose, grow, hug the whole Earth ─────────
function startDive(s, k) {
  const g = s.g, h = g.hero;
  g.phase = 'dive'; g.diveT = 0; g.earth = null; g.finalM = mult(g);
  g.q = g.q.filter((c) => c.pri >= 1 && !/AUDACITY/.test(c.text)); // the leap banner takes the screen
  k.mark('skydive-finale'); k.mark('twist');
  if (g.trail) { g.trail.stop(); g.trail = null; }
  g.obs.forEach((o) => o.imgs.forEach((p) => { k.burst(p.im.x, p.im.y, { color: [0xffd166, 0xff2d95], count: 6 }); p.im.destroy(); })); g.obs = [];
  k.announce(g.finalM >= 10 ? 'FULL AUDACITY!' : `AUDACITY x${g.finalM}!`, 'Lorenzo leaps! Steer the T-pose down to Earth', { color: '#ff4fa3', hold: 1100, sound: 'levelup' });
  k.flash(0xff2d95, 200); k.shake(0.02, 300);
  const decoy = s.add.image(h.x, h.y, g.planeKey).setDepth(19); decoy.setScale(h.scaleX);
  k.tween({ targets: decoy, x: k.W + 340, y: h.y - 220, duration: 1400, ease: 'Cubic.easeIn', onComplete: () => decoy.destroy() });
  setHero(s, k.art('dive') || 'fb-plane', 150);
  h.rotation = 0; h.y = Math.max(h.y - 60, 320);
  k.tween({ targets: g.sky, fillAlpha: 0, duration: 600 });
  k.tween({ targets: [g.rain, g.sand], alpha: 0, duration: 600 });
  if (g.bg) k.tween({ targets: g.bg, alpha: 0.35, duration: 900 });
  g.altText.setVisible(true);
  g.alt = 12000;
}

function dive(s, k, dt, st) {
  const g = s.g, h = g.hero, D = 8;
  g.diveT += dt;
  g.vx += (st.x * 520 - g.vx) * Math.min(1, dt * 12); g.vy += (st.y * 300 - g.vy) * Math.min(1, dt * 12);
  h.x = k.clamp(h.x + g.vx * dt, 90, k.W - 90); h.y = k.clamp(h.y + g.vy * dt, 320, k.H * 0.6);
  h.rotation = g.vx * 0.0004;
  const grow = 1 + Math.min(1, g.diveT / D) * 1.3; // bigger and bigger
  h.setScale(h.base * grow * (1 + Math.sin(k.time * 8) * 0.03));
  const fast = g.boostT > 0 ? 1.6 : 1;
  const left = Math.max(0, 1 - g.diveT / D);
  g.altText.setText(`ALTITUDE ${k.fmt(Math.round(g.alt * left))} FT`);
  g.cloudT -= dt; g.starT -= dt; g.gullT -= dt;
  if (g.cloudT <= 0) { g.cloudT = 0.2; addFx(s, k, 'cloud', k.rand(0, k.W), k.rand(700, 1100) * fast); }
  if (g.starT <= 0) { g.starT = 0.45 / fast; addFx(s, k, 'star', k.rand(90, k.W - 90), 650 * fast); }
  if (g.gullT <= 0 && g.diveT < D - 1.5) { g.gullT = 1.3; addFx(s, k, 'gull', k.rand(90, k.W - 90), 560 * fast); }
  moveFx(s, k, dt);
  const r = 70 * grow;
  g.fx = g.fx.filter((f) => {
    if (f.kind === 'star' && k.dist(f, h) < r) { k.addScore(50); k.sfx('coin', { pitch: 1.4 }); k.burst(f.x, f.y, { color: 0xffd166, count: 10 }); f.im.destroy(); return false; }
    if (f.kind === 'gull' && !f.hit && k.dist(f, h) < r * 0.8 && !k.invulnerable) {
      f.hit = true;
      if (k.hurt({ reason: 'Gull strike mid-dive.' })) { k.burst(h.x, h.y, { color: 0xffffff, count: 16 }); say(s, k, k.lives === 1 ? '1 LIFE LEFT' : `${k.lives} LIVES LEFT`, { color: '#ffffff', pri: 2 }); if (k.lives <= 0 && !k.test.god && !g.ended) endRun(s, k, 'Gull strike mid-dive.'); }
    }
    return true;
  });
  if (g.diveT >= D && !g.earth) hugEarth(s, k);
}

function addFx(s, k, kind, x, v) {
  const g = s.g; if (g.fx.length > 60) return;
  const key = kind === 'cloud' ? 'cloud' : kind === 'star' ? k.shape('star', 56, 0xffd166) : k.art('gull') || k.shape('triangle', 60, 0xffffff);
  const im = s.add.image(x, k.H + 80, key).setDepth(kind === 'cloud' ? 6 : 15);
  if (kind === 'cloud') im.setScale(k.rand(0.7, 1.5)).setAlpha(0.8); else if (kind === 'gull') im.setScale(90 / im.width);
  g.fx.push({ kind, x, y: k.H + 80, v, im });
}
function moveFx(s, k, dt) {
  const g = s.g;
  g.fx = g.fx.filter((f) => { f.y -= f.v * dt; f.im.setPosition(f.x, f.y); if (f.y < -150) { f.im.destroy(); return false; } return true; });
}

function hugEarth(s, k) {
  const g = s.g, h = g.hero;
  g.phase = 'hug';
  g.altText.setVisible(false);
  const earth = s.add.image(k.cx, k.H + 700, k.art('earth') || 'fb-earth').setDepth(14);
  earth.setScale(Math.min(k.W * 1.25, k.H * 0.8) / earth.width); g.earth = earth;
  const ey = k.H * 0.62;
  k.sfx('charge');
  k.tween({ targets: earth, y: ey, duration: 1200, ease: 'Cubic.easeOut' });
  k.tween({ targets: h, x: k.cx, y: ey - earth.displayHeight * 0.08, rotation: 0, scaleX: (k.W * 0.62) / h.width, scaleY: (k.W * 0.62) / h.width, duration: 1300, ease: 'Quad.easeIn', onComplete: () => {
    k.slowmo(0.4, 700); k.flash(0xffffff, 250); k.shake(0.035, 600); k.sfx('explode'); k.sfx('win');
    k.ring(h.x, h.y, 0xff2d95, 520, 700); k.ring(h.x, h.y, 0xffd166, 720, 900);
    k.burst(h.x, h.y, { color: [0xff2d95, 0xffd166, 0x2a9d8f, 0xffffff], count: 90, speed: 900, size: 16 });
    k.squash(earth, { x: 1.08, y: 0.94, ms: 220 });
    k.addScore(2000);
    const m = g.finalM || 1, before = k.score;
    k.setScore(Math.round(before * m));
    g.hugs++; k.save({ hugs: (k.saved.hugs || 0) + 1, stage: 5 });
    k.announce('EARTH HUGGED!', `SCORE x${m} · ${k.fmt(k.score)}`, { color: '#ffd166', hold: 1400 });
    if (k.team) k.after(1700, () => say(s, k, `+${k.fmt(k.score)} for $${k.team.mine.symbol}`, { color: '#ffd166', size: 40, pri: 2 }));
    k.after(2600, () => onTheHill(s, k, true));
  } });
}

// the end screen: the green hill under a blue sky, Lorenzo T-posing on it, the pink biplane passing above
function onTheHill(s, k, won, why) {
  const g = s.g;
  g.phase = 'end';
  const hk = k.art('hill');
  if (hk && !g.hill) {
    const im = s.add.image(k.cx, k.cy, hk).setDepth(30).setAlpha(0);
    im.setScale(Math.max(k.W / im.width, k.H / im.height));
    const cat = s.add.image(k.cx, k.H * 0.6, k.art('dive') || 'fb-plane').setOrigin(0.5, 1).setDepth(31).setAlpha(0);
    cat.setScale((won ? 300 : 230) / cat.width);
    const plane = s.add.image(-200, k.H * 0.2, g.planeKey).setDepth(31); plane.setScale(170 / plane.width);
    k.tween({ targets: plane, x: k.W + 240, duration: 5200 });
    g.hill = [im, cat, plane];
    k.tween({ targets: [im, cat], alpha: 1, duration: 600 });
  }
  g.fx.forEach((f) => f.im.destroy()); g.fx = [];
  if (g.earth) { g.earth.destroy(); g.earth = null; }
  g.hero.setVisible(false);
  if (won) {
    g.ended = true;
    k.after(900, () => k.win({ title: 'CAPTAIN AUDACITY', reason: `5 stages · Earth hugged · AUDACITY x${g.finalM || 1} · ${g.skims} skims`, share: `Lorenzo T-posed through all 5 stages of T-POSE AIRLINES and hugged the whole Earth. ${k.score} points. Your turn.` }));
  }
}

function endRun(s, k, why) {
  const g = s.g; g.ended = true;
  const rank = RANKS[Math.min(4, g.stage - 1)];
  k.save({ stage: Math.max(k.saved.stage || 0, g.stage - 1) });
  onTheHill(s, k, false);
  k.over({
    title: rank, reason: `${why} Stage ${g.stage}/5 · peak AUDACITY x${g.peak || 1}`,
    share: `Rank ${rank} in T-POSE AIRLINES, stage ${g.stage}/5, ${k.score} points. Fly closer than me.`,
    revive: { text: 'A cat has more lives than that. Free, once per run.', then: () => {
      g.ended = false; k.setLives(3);
      if (g.hill) { g.hill.forEach((im) => im.destroy()); g.hill = null; }
      g.hero.setVisible(true);
      g.obs.forEach((o) => o.imgs.forEach((p) => p.im.destroy())); g.obs = []; g.next = 500;
      g.phase = g.diveT > 0 && g.stage === 5 && g.finalM ? 'dive' : 'fly';
      if (g.bg && g.phase === 'fly') { g.bg.forEach((im) => im.setAlpha(1)); g.sand.setAlpha(1); }
      say(s, k, 'STILL T-POSING!', { color: '#ff4fa3', size: 40, pri: 2 });
    } },
  });
}

// ───────── drawn art: walls, the bridge, cranes, lightning, rain, clouds ─────────
function makeArt(s, k) {
  const wall = (key, base, edge, glass) => k.texture(key, 190, 70, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h); c.fillStyle = edge; c.fillRect(0, 0, 7, h); c.fillRect(w - 7, 0, 7, h); c.fillRect(0, h - 8, w, 8);
    const gr = c.createLinearGradient(0, 12, 0, 52); gr.addColorStop(0, glass[0]); gr.addColorStop(1, glass[1]);
    c.fillStyle = gr; for (let i = 0; i < 4; i++) c.fillRect(16 + i * 42, 12, 32, 40);
    c.fillStyle = 'rgba(255,255,255,0.45)'; for (let i = 0; i < 4; i++) c.fillRect(18 + i * 42, 14, 8, 36);
  });
  wall('wall-a', '#f4f1ea', '#d9d4c8', ['#7fb6c9', '#2f6f86']);
  wall('wall-b', '#f6c9cf', '#e3a7b0', ['#8fd6cf', '#3a8f8c']);
  k.texture('truss', 300, 240, (c, w, h) => {
    c.fillStyle = 'rgba(30,20,40,0.08)'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#c8402e'; c.lineWidth = 12; c.lineCap = 'square';
    c.beginPath(); c.moveTo(0, 6); c.lineTo(w, 6); c.moveTo(0, h - 6); c.lineTo(w, h - 6);
    for (let x = 0; x <= w; x += 150) { c.moveTo(x, 0); c.lineTo(x, h); c.moveTo(x, 0); c.lineTo(x + 150, h); c.moveTo(x + 150, 0); c.lineTo(x, h); }
    c.stroke();
    c.strokeStyle = '#8f2a1f'; c.lineWidth = 4; c.stroke();
  });
  k.texture('slab', 302, 48, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5c5a66'); gr.addColorStop(1, '#2c2a33');
    c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#c8402e'; c.fillRect(0, 0, w, 8);
    c.fillStyle = '#ffd166'; for (let x = 20; x < w; x += 60) c.fillRect(x, h - 10, 18, 5);
  });
  k.texture('lattice', 36, 72, (c, w, h) => {
    c.strokeStyle = '#f2b705'; c.lineWidth = 6; c.beginPath(); c.moveTo(4, 0); c.lineTo(4, h); c.moveTo(w - 4, 0); c.lineTo(w - 4, h); c.moveTo(4, 0); c.lineTo(w - 4, h / 2); c.lineTo(4, h); c.stroke();
    c.strokeStyle = '#7a5a00'; c.lineWidth = 2; c.stroke();
  });
  k.texture('hook', 74, 64, (c, w, h) => {
    c.fillStyle = '#2b2b33'; c.fillRect(6, 0, w - 12, 34);
    c.fillStyle = '#f2b705'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(6 + i * 16, 0); c.lineTo(18 + i * 16, 0); c.lineTo(6 + i * 16 + 4, 34); c.lineTo(6 + i * 16 - 8, 34); c.closePath(); c.fill(); }
    c.strokeStyle = '#c9ccd6'; c.lineWidth = 7; c.beginPath(); c.arc(w / 2, 46, 12, -0.3, Math.PI * 1.2); c.stroke();
  });
  k.texture('bolt', 90, 600, (c, w, h) => {
    const path = () => { c.beginPath(); let x = w / 2; c.moveTo(x, 0); for (let y = 40; y <= h; y += 40) { x = w / 2 + (((y * 37) % 50) - 25); c.lineTo(x, y); } };
    c.shadowColor = '#b9a8ff'; c.shadowBlur = 24; c.strokeStyle = 'rgba(200,190,255,0.8)'; c.lineWidth = 16; path(); c.stroke();
    c.shadowBlur = 0; c.strokeStyle = '#ffffff'; c.lineWidth = 6; path(); c.stroke();
  });
  k.texture('rain', 256, 256, (c, w, h) => {
    c.strokeStyle = 'rgba(220,230,255,0.55)'; c.lineWidth = 2;
    for (let i = 0; i < 40; i++) { const x = (i * 97) % w, y = (i * 61) % h; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 14, y + 34); c.stroke(); }
  });
  k.texture('sand', 256, 84, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f7e3b5'); gr.addColorStop(1, '#e2c48a');
    c.fillStyle = gr; c.fillRect(0, 10, w, h - 10);
    c.fillStyle = 'rgba(255,255,255,0.85)'; for (let x = 0; x < w; x += 32) { c.beginPath(); c.ellipse(x + 16, 11, 18, 5, 0, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = 'rgba(160,120,70,0.25)'; for (let i = 0; i < 60; i++) c.fillRect((i * 53) % w, 20 + ((i * 29) % (h - 24)), 3, 2);
  });
  k.texture('smoke', 64, 64, (c) => { const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,90,175,0.9)'); gr.addColorStop(0.5, 'rgba(255,120,190,0.5)'); gr.addColorStop(1, 'rgba(255,150,205,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); });
  k.texture('cloud', 200, 110, (c) => { c.fillStyle = 'rgba(255,255,255,0.95)'; [[60, 65, 45], [105, 50, 55], [150, 68, 40], [100, 78, 42]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }); });
  k.texture('fb-roof', 190, 120, (c, w, h) => { c.fillStyle = '#f4f1ea'; c.fillRect(0, 30, w, h - 30); c.fillStyle = '#9aa0a8'; c.fillRect(120, 0, 40, 30); });
  k.texture('fb-palm', 120, 400, (c, w, h) => { c.fillStyle = '#8a5a3c'; c.fillRect(w / 2 - 10, 60, 20, h - 60); c.fillStyle = '#3fbf6a'; for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(w / 2 + Math.cos(i * 1.3) * 30, 50 + Math.sin(i * 1.3) * 18, 44, 14, i * 1.3, 0, Math.PI * 2); c.fill(); } });
  k.texture('fb-board', 220, 120, (c, w, h) => { c.fillStyle = '#111'; c.fillRect(4, 4, w - 8, h - 8); c.fillStyle = '#ff2d95'; c.font = 'bold 48px sans-serif'; c.fillText('FLY IT', 30, 78); });
  k.texture('fb-earth', 400, 400, (c, w) => { c.fillStyle = '#2b6fd6'; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 6, 0, Math.PI * 2); c.fill(); c.fillStyle = '#3fbf6a'; [[140, 120, 60], [260, 200, 70], [160, 280, 45]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }); });
  k.texture('fb-plane', 240, 150, (c) => {
    c.fillStyle = '#ff2d95'; c.beginPath(); c.ellipse(120, 100, 95, 24, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#111'; c.fillRect(60, 72, 130, 10); c.fillRect(60, 116, 130, 10); c.fillRect(212, 84, 8, 34);
    c.fillStyle = '#9b7a5a'; c.fillRect(132, 20, 16, 52); c.fillRect(100, 34, 80, 10);
  });
}
