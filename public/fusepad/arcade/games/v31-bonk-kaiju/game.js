// BONKZILLA. BONK walks through a city built from its real 48h chart. Each skyscraper is one real hourly
// candle. Stomp the red ones and they grow back green. The real dump is a crater where the Mecha Bear waits
// (HP = BONK's market cap). Drag = walk, tap = jump-stomp (tap again in the air = slam).

const C = {
  SP: 290, TW: 150, MARGIN: 520,
  hero: { hp: 100, speed: 360, jump: 1380, grav: 3300, h: 330, stompR: 170 },
  ranks: [[0, 'PAPER PAW'], [25, 'BONK PUP'], [55, 'CANDLE CRUSHER'], [90, 'BEAR BREAKER'], [140, 'GIGA BONKZILLA']],
  copy: { crush: ['BONK!', 'PUMP!', 'CRUNCH!', 'SEND IT!', 'GREEN!'], heli: ['SWATTED!', 'BONKED!', 'GROUNDED!'], tank: ['FLATTENED!', 'PANCAKE!', 'REKT!'] },
  revive: 'HODL! BONK gets back up with half HP. Free, once per rampage.',
};
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const towerX = (g, i) => C.MARGIN + i * C.SP;
const heroIdx = (g) => cl(Math.round((g.hx - C.MARGIN) / C.SP), 0, g.N - 1);
const body = (g) => ({ x: g.hx, y: g.groundY - g.alt - C.hero.h * 0.5 });
const chainMul = (g) => 1 + Math.min(8, Math.max(0, g.chain - 1)) * 0.25;
const pumpPct = (g) => Math.round((g.crushedTotal / g.redCount) * 100);
const mcap = (k) => { const m = k.coins[0] && k.coins[0].chain ? k.coins[0].chain.marketCap : null; return typeof m === 'number' && m > 0 ? m : null; };
const symOf = (k) => String((k.coins[0] && k.coins[0].symbol) || 'BONK').replace('$', '').toUpperCase();
const rankOf = (p) => { let r = C.ranks[0][1]; C.ranks.forEach(([t, n]) => { if (p >= t) r = n; }); return r; };
function killObj(s, o) { if (o && o.active) { s.tweens.killTweensOf(o); o.destroy(); } }
function tele(s, o) { s.g.teles.push(o); s.tweens.add({ targets: o, alpha: { from: 0.5, to: 1 }, yoyo: true, repeat: -1, duration: 150 }); return o; }

FUSE.game({
  title: 'BONKZILLA',
  tagline: 'Stomp the red candles. Pump the chart.',
  hint: 'Drag to walk. Tap to jump-stomp.',
  controls: 'stick',
  keys: "WASD / arrows walk · Space jump-stomp",
  verbs: [{ does: 'move', touch: 'drag', key: 'ArrowLeft ArrowRight' }, { does: 'jump', touch: 'tap', key: 'Space' }],
  font: 'bungee',
  background: 0x120a26,
  music: 'drive',
  cover: 'cover',
  meta: {
    currency: { name: 'BONES', icon: 'bone' },
    upgrades: [
      { id: 'hide', title: 'THICK HIDE', desc: '+20 max HP', icon: 'walk-1', cost: [30, 70, 130, 220] },
      { id: 'stomp', title: 'BIG STOMP', desc: '+25 stomp radius', icon: 'stomp', cost: [30, 70, 130, 220] },
      { id: 'rage', title: 'BONK RAGE', desc: 'Rage fills 20% faster', icon: 'roar', cost: [30, 70, 130, 220] },
    ],
    medals: [5000, 15000, 35000, 70000],
    line: (sv) => `BEST PUMP +${sv.bestPump || 0}% · MECHA BEARS DOWN ${sv.bosses || 0}`,
  },

  create(s, k) {
    makeArt(s, k);
    const coin = k.coins[0] || null;
    const raw = coin && coin.chain && Array.isArray(coin.chain.candles) ? coin.chain.candles : [];
    const candles = raw.length >= 12
      ? raw.map((c) => ({ c: cl(Number(c.c) || 0, 0, 1), up: !!c.up }))
      : Array.from({ length: 48 }, (_, i) => ({ c: i >= 23 && i <= 27 ? 0.04 + Math.abs(i - 25) * 0.06 : 0.55 + Math.sin(i * 0.45) * 0.3, up: i % 3 === 0 }));
    const N = candles.length;
    if (candles.filter((c) => !c.up).length < N * 0.35) candles.forEach((c, i) => { if (i % 2) c.up = false; });
    let dump = -1, low = 9;
    candles.forEach((c, i) => { if (i >= 6 && i <= N - 6 && c.c < low) { low = c.c; dump = i; } });
    if (dump < 0) dump = Math.floor(N / 2);
    const groundY = k.H - 170, worldW = C.MARGIN * 2 + (N - 1) * C.SP;
    k.world(worldW, k.H);
    s.g = {
      N, candles, dump, groundY, worldW, phase: 'camp', hx: 260, alt: 0, vyUp: 0, air: false, slam: false, face: 1, kx: 0, lastMv: 0,
      invuln: 0, dead: false, trans: false, hp: C.hero.hp, maxHp: C.hero.hp, stompR: C.hero.stompR, rageMul: 1, rage: 0, roarT: 0,
      stepT: 0, stepF: 0, pose: '', towers: [], helis: [], tanks: [], missiles: [], shells: [], teles: [], fences: [], boss: null,
      arena: false, bossDone: false, arenaL: 0, arenaR: worldW, lap: 1, district: 1, stageN: 1, heliT: 4, tankT: 3, diff: 1, press: 1,
      chain: 0, lastHit: -9, crushedTotal: 0, kills: 0, bossKills: 0, redCount: N,
    };
    const g = s.g;
    // sky + far city (parallax)
    const sky = s.add.image(k.cx, k.cy, k.art('bg') || 'kz-sky').setScrollFactor(0).setDepth(-100);
    sky.setScale(Math.max(k.W / sky.width, k.H / sky.height));
    const far = s.add.graphics().setScrollFactor(0.3).setDepth(-50);
    const span = worldW * 0.3 + k.W + 300;
    for (let x = -100, i = 0; x < span; i++) {
      const w = 70 + hash(i) * 90, h = 120 + hash(i + 50) * 320;
      far.fillStyle(i % 2 ? 0x231842 : 0x1a1236, 1); far.fillRect(x, groundY - h, w, h + 10);
      far.fillStyle(0xffd36a, 0.22);
      for (let y = groundY - h + 16; y < groundY - 20; y += 30) for (let wx = x + 10; wx < x + w - 14; wx += 22) if (hash(i * 13 + y * 0.37 + wx * 0.11) > 0.6) far.fillRect(wx, y, 8, 10);
      x += w + 12;
    }
    // ground
    const gr = s.add.graphics().setDepth(1);
    gr.fillStyle(0x17112b, 1); gr.fillRect(-300, groundY, worldW + 600, k.H - groundY + 60);
    gr.fillStyle(0x3b2a66, 1); gr.fillRect(-300, groundY, worldW + 600, 10);
    gr.fillStyle(0xffd36a, 0.3); for (let x = 0; x < worldW; x += 120) gr.fillRect(x, groundY + 80, 60, 8);
    // the crater at the real dump
    const bx = towerX(g, dump);
    if (k.art('crater')) { const cr = s.add.image(bx, groundY + 30, k.art('crater')).setDepth(4); cr.setScale(640 / cr.width); }
    else s.add.ellipse(bx, groundY + 24, 620, 80, 0x07040f, 0.85).setDepth(4);
    buildTowers(s, k);
    // hero
    g.heroFallback = coin ? coin.key : k.shape('circle', 128, 0xff9a1f);
    g.hero = s.add.image(g.hx, groundY, k.art('walk-1') || g.heroFallback).setOrigin(0.5, 1).setDepth(30);
    k.player(g.hero); // the robot's controls check measures it
    g.hero.setScale(C.hero.h / g.hero.height);
    if (k.art('walk-1')) cropHero(g);
    g.shadow = s.add.ellipse(g.hx, groundY + 6, 220, 40, 0x000000, 0.4).setDepth(6);
    k.follow(g.hero, 0.1);
    // HUD
    g.hpBar = k.bar(40, 132, 280, 22, { color: 0x4cff7a });
    k.hud(k.text(180, 143, 'HP', { size: 16, color: '#ffffff', stroke: null }), 1001);
    g.rageBar = k.bar(k.W - 320, 132, 280, 22, { color: 0xffa63c }); g.rageBar.set(0);
    g.rageLabel = k.hud(k.text(k.W - 180, 143, 'RAGE', { size: 16, color: '#ffffff', stroke: null }), 1001);
    g.spark = k.hud(s.add.graphics(), 1000);
    g.pumpText = k.hud(k.text(k.W - 40, 194, 'CHART +0%', { size: 24, color: '#7dff9a', originX: 1 }), 1001);
    g.hourText = k.hud(k.text(40, 240, '', { size: 18, color: '#cfc6ff', originX: 0, stroke: null }), 1001);
    g.chainText = k.hud(k.text(k.cx, 350, '', { size: 34, color: '#ffe14d' }), 1001);
    g.ring = k.hud(s.add.circle(0, 0, 66).setStrokeStyle(4, 0xffffff, 0.25).setVisible(false), 900);
    g.knob = k.hud(s.add.circle(0, 0, 24, 0xffffff, 0.22).setVisible(false), 900);
    k.input.onTap(() => doJump(s, k));
    drawSpark(s, k);
  },

  start(s, k) {
    const g = s.g;
    g.maxHp = C.hero.hp + 20 * k.level('hide'); g.hp = g.maxHp;
    g.stompR = C.hero.stompR + 25 * k.level('stomp'); g.rageMul = 1 + 0.2 * k.level('rage');
    const ch = k.coins[0] && k.coins[0].chain ? k.coins[0].chain.change24h : null;
    g.press = typeof ch === 'number' && ch < 0 ? 1 + Math.min(0.3, -ch / 15) : 1;
    g.phase = 'play';
    k.setStage(1, 'DOWNTOWN DIP', 'Stomp red candles to pump the chart');
    if (typeof ch === 'number') k.after(2800, () => k.announce(ch < 0 ? 'BEAR PRESSURE' : 'BULL WIND', `${symOf(k)} ${ch > 0 ? '+' : ''}${ch.toFixed(1)}% in 24h · ${ch < 0 ? 'bears fire faster' : 'bears are nervous'}`, { color: ch < 0 ? '#ff5c7a' : '#7dff9a', hold: 900 }));
    g.coach = k.coach('kz-controls', 'DRAG TO WALK · TAP TO JUMP-STOMP', { arrow: 'tap', y: k.H * 0.45, ms: 4500 });
  },

  autopilot(s, k) {
    const g = s.g; if (g.phase !== 'play' || g.dead) return { x: 0, y: 0 };
    let tx = g.hx + 400;
    if (g.arena && g.boss && g.boss.alive) tx = g.boss.x;
    else { const t = g.towers.find((t) => t.red && !t.crushed && t.x > g.hx - 60); if (t) tx = t.x; }
    const dx = tx - g.hx, heliNear = g.helis.some((h) => Math.abs(h.x - g.hx) < 130);
    if (!g.air && (Math.abs(dx) < 70 || heliNear)) doJump(s, k);
    return { x: Math.abs(dx) < 40 ? 0 : Math.sign(dx), y: 0 };
  },

  update(s, k, dt) {
    const g = s.g;
    if (g.phase !== 'play' || g.trans) return;
    const o = k.input.stickOrigin, st = k.input.stick;
    g.ring.setVisible(!!o); g.knob.setVisible(!!o);
    if (o) { g.ring.setPosition(o.x, o.y); g.knob.setPosition(o.x + st.x * 66, o.y + st.y * 66); }
    if (g.dead) return;
    g.invuln -= dt; g.roarT -= dt;
    g.diff = g.press * (1 + 0.12 * (g.district - 1) + 0.3 * (g.lap - 1) + Math.min(0.5, k.time * 0.002));
    // hero movement
    // the kaiju always lumbers forward on its own; drag to speed up, stop or turn back
    let mv = Math.abs(st.x) > 0.15 ? cl(st.x, -1, 1) : g.arena ? 0 : 0.32;
    if (g.roarT > 0) mv *= 0.3;
    g.lastMv = mv;
    if (mv) g.face = mv > 0 ? 1 : -1;
    g.hx += (mv * C.hero.speed + g.kx) * dt; g.kx *= Math.pow(0.03, dt);
    const lo = g.arena ? g.arenaL + 90 : 150, hi = g.arena ? g.arenaR - 90 : g.worldW - 120;
    g.hx = cl(g.hx, lo, hi);
    if (g.air) { g.alt += g.vyUp * dt; g.vyUp -= C.hero.grav * dt; if (g.alt <= 0) { g.alt = 0; g.air = false; const sl = g.slam; g.slam = false; stomp(s, k, sl); } }
    // pose
    if (g.roarT > 0) setPose(s, k, 'roar');
    else if (g.air) setPose(s, k, 'stomp');
    else if (mv) {
      g.stepT -= dt;
      if (g.stepT <= 0) { g.stepT = 0.22; g.stepF = 1 - g.stepF; k.shake(0.003, 60); k.sfx('thud', { pitch: k.rand(0.4, 0.5) }); k.burst(g.hx - g.face * 40, g.groundY, { color: 0x6a5a8a, count: 4, speed: 140, size: 8 }); }
      setPose(s, k, g.stepF ? 'walk-2' : 'walk-1');
    } else setPose(s, k, 'walk-1');
    const h = g.hero;
    h.setPosition(g.hx, g.groundY - g.alt).setFlipX(g.face < 0);
    if (!k.art('walk-1')) h.rotation = g.air ? g.face * 0.2 : mv ? Math.sin(k.time * 12) * 0.08 : 0;
    else h.rotation = mv && !g.air ? Math.sin(k.time * 9) * 0.03 : 0;
    h.setAlpha(g.invuln > 0 && Math.sin(k.time * 40) < 0 ? 0.45 : 1);
    g.shadow.setPosition(g.hx, g.groundY + 6).setScale(Math.max(0.4, 1 - g.alt / 700));
    if (g.rage >= 1 && !g.air && g.roarT <= 0) roar(s, k);

    // spawns
    if (!g.arena && k.time > 3) {
      g.heliT -= dt;
      if (g.heliT <= 0) { g.heliT = k.rand(3.2, 5) / g.diff; if (g.helis.length < 2 + g.lap + (g.district >= 4 ? 2 : 0)) spawnHeli(s, k); }
      if (g.district >= 2 || g.lap > 1) {
        g.tankT -= dt;
        if (g.tankT <= 0) { g.tankT = k.rand(4, 6) / g.diff; if (g.tanks.length < 1 + g.lap + (g.district >= 4 ? 1 : 0)) spawnTank(s, k); }
      }
    }
    const bd = body(g);
    // helicopters
    g.helis = g.helis.filter((he) => {
      if (!he.alive) return false;
      const dx = g.hx + he.off - he.x;
      he.x += Math.sign(dx) * Math.min(Math.abs(dx), 210 * dt);
      he.y = he.baseY + Math.sin(k.time * 2.4 + he.ph) * 24;
      he.img.setPosition(he.x, he.y).setFlipX(he.x < g.hx).setRotation(Math.sin(k.time * 3 + he.ph) * 0.06);
      he.ft -= dt;
      if (he.ft <= 0) { he.ft = k.rand(2.6, 3.8) / g.diff; he.img.setTint(0xff5c5c); k.after(420, () => { if (!he.alive) return; he.img.clearTint(); fireMissile(s, k, he); }); }
      if (Math.hypot(he.x - bd.x, he.y - bd.y) < 185) { killHeli(s, k, he); return false; }
      if (he.x < -700 || he.x > g.worldW + 700) { he.img.destroy(); return false; }
      return true;
    });
    // missiles
    g.missiles = g.missiles.filter((m) => {
      m.x += m.vx * dt; m.y += m.vy * dt; m.life -= dt; m.img.setPosition(m.x, m.y);
      if (Math.hypot(m.x - bd.x, m.y - bd.y) < 115) { m.img.destroy(); k.burst(m.x, m.y, { color: [0xff6a3c, 0xffe14d], count: 14 }); hurtHero(s, k, 12, 'Shot down by a bear helicopter.'); return false; }
      if (m.y > g.groundY || m.life <= 0) { k.burst(m.x, Math.min(m.y, g.groundY), { color: [0xff6a3c, 0x888888], count: 8, speed: 200 }); m.img.destroy(); return false; }
      return true;
    });
    // tanks
    g.tanks = g.tanks.filter((t) => {
      if (!t.alive) return false;
      const dx = g.hx - t.x;
      if (Math.abs(dx) > t.keep) t.x += Math.sign(dx) * 120 * dt;
      else if (Math.abs(dx) < t.keep - 150) t.x -= Math.sign(dx) * 80 * dt;
      t.img.x = t.x; t.img.y = g.groundY + 4 + Math.sin(k.time * 20 + t.x) * 1.5; t.img.setFlipX(t.x < g.hx);
      t.ft -= dt;
      if (t.ft <= 0 && Math.abs(dx) < 900) { t.ft = k.rand(2.8, 4) / g.diff; tankFire(s, k, t); }
      return true;
    });
    // shells
    g.shells = g.shells.filter((sh) => {
      sh.t += dt; const u = Math.min(1, sh.t / sh.dur);
      const x = sh.x0 + (sh.x1 - sh.x0) * u, y = sh.y0 + (sh.y1 - sh.y0) * u - 460 * 4 * u * (1 - u);
      sh.img.setPosition(x, y);
      if (u >= 1) {
        killObj(s, sh.img); killObj(s, sh.zone); boomAt(s, k, x, g.groundY - 10, 115);
        if (Math.abs(g.hx - sh.x1) < 125 && g.alt < 150) hurtHero(s, k, 15, 'A bear tank shelled you.');
        return false;
      }
      return true;
    });
    updateBoss(s, k, dt);

    // progression
    if (g.district === 1 && (g.hx > towerX(g, Math.floor(g.dump * 0.45)) || k.time > 35)) { g.district = 2; k.setStage(++g.stageN, 'TANK ALLEY', 'The bears brought armor. Stomp it flat.'); }
    if (!g.arena && !g.bossDone && g.hx > towerX(g, g.dump) - 520) startArena(s, k);
    if (!g.arena && g.hx > towerX(g, g.N - 1) + 250) { newLap(s, k); return; }
    // HUD
    g.hpBar.set(Math.max(0, g.hp / g.maxHp)); g.rageBar.set(g.rage);
    g.rageLabel.setText(g.rage >= 1 ? 'GIGA BONK!' : 'RAGE');
    g.pumpText.setText(`CHART +${pumpPct(g)}%`);
    g.hourText.setText(`${symOf(k)} 48H CHART · HOUR ${heroIdx(g) + 1}/${g.N}${g.arena ? ' · THE DUMP' : ''}${g.lap > 1 ? ' · LAP ' + g.lap : ''}`);
    g.chainText.setText(g.chain >= 2 && k.time - g.lastHit < 2.5 ? `CHAIN ×${chainMul(g)}` : '');
    drawSpark(s, k);
  },
});

// ───────────── city ─────────────
function buildTowers(s, k) {
  const g = s.g;
  g.towers = g.candles.map((cd, i) => {
    const x = towerX(g, i), h = Math.round(110 + cd.c * 430), red = true; // the whole city is red candles; real closes set the heights
    const bodyS = s.add.tileSprite(x, g.groundY, C.TW, h, red ? 'tw-red' : 'tw-green').setOrigin(0.5, 1).setDepth(3);
    const wick = s.add.rectangle(x, g.groundY - h, 12, 36 + cd.c * 40, red ? 0xff8ca0 : 0x9dffc0).setOrigin(0.5, 1).setDepth(2.9);
    return { i, x, h, c: cd.c, red, crushed: false, gone: false, body: bodyS, wick };
  });
}
function destroyTowers(s) {
  s.g.towers.forEach((t) => { t.gone = true; [t.body, t.wick, t.rubble, t.green, t.gwick].forEach((o) => killObj(s, o)); });
  s.g.towers = [];
}

function crush(s, k, t) {
  const g = s.g;
  if (!t || !t.red || t.crushed || t.gone || g.dead) return false;
  t.crushed = true; g.crushedTotal++;
  const top = g.groundY - t.h;
  k.addScore(Math.round((100 + t.h * 0.4) * chainMul(g)));
  k.earn(1); g.rage = Math.min(1, g.rage + 0.07 * g.rageMul);
  k.tween({ targets: t.body, scaleY: 0.06, duration: 200, ease: 'Quad.easeIn' });
  t.wick.setVisible(false);
  k.burst(t.x, top + t.h * 0.4, { color: [0xff3b5c, 0xffd36a, 0xffffff], count: 22, speed: 520, size: 12, gravity: 900 });
  k.sfx('explode', { pitch: 1.2 + Math.min(g.chain, 8) * 0.08 });
  k.popText(t.x, top - 30, `+${(100 / g.redCount).toFixed(1)}%`, { size: 30, color: '#7dff9a' });
  if (k.chance(0.35)) k.popText(t.x, top - 90, k.pick(C.copy.crush), { size: 34, color: '#ffe14d' });
  t.rubble = s.add.image(t.x, g.groundY + 4, k.art('rubble') || 'kz-rubble').setOrigin(0.5, 1).setDepth(5);
  t.rubble.setScale(170 / t.rubble.width);
  k.after(600, () => {
    if (t.gone) return;
    t.body.setVisible(false);
    const nh = Math.min(560, t.h * 1.15 + 50);
    t.green = s.add.tileSprite(t.x, g.groundY, C.TW, nh, 'tw-green').setOrigin(0.5, 1).setDepth(3).setScale(1, 0.01);
    t.gwick = s.add.rectangle(t.x, g.groundY - nh, 12, 50, 0x9dffc0).setOrigin(0.5, 1).setDepth(2.9).setAlpha(0);
    k.tween({ targets: t.green, scaleY: 1, duration: 500, ease: 'Back.easeOut' });
    k.tween({ targets: t.gwick, alpha: 1, delay: 400, duration: 200 });
    k.sfx('coin', { pitch: 1.3 });
    killObj(s, t.rubble); t.rubble = null;
  });
  return true;
}

// ───────────── hero actions ─────────────
function doJump(s, k) {
  const g = s.g;
  if (g.phase !== 'play' || g.dead || g.trans) return;
  if (g.coach) { g.coach.done(); g.coach = null; }
  if (!g.air) { g.air = true; g.vyUp = C.hero.jump; g.slam = false; k.sfx('jump', { pitch: 0.6 }); k.squash(g.hero, { x: 0.88, y: 1.12, ms: 90 }); }
  else if (g.alt > 60 && !g.slam) { g.slam = true; g.vyUp = -2600; k.sfx('whoosh', { pitch: 0.7 }); }
}

function setPose(s, k, name) {
  const g = s.g; if (g.pose === name) return; g.pose = name;
  const key = k.art(name); if (!key) return;
  g.hero.setTexture(key); g.hero.setScale(C.hero.h / g.hero.height); cropHero(g);
}
function cropHero(g) { const f = g.hero.frame; if (f && f.width) g.hero.setCrop(f.width * 0.13, 0, f.width * 0.74, f.height); } // trims sprite-sheet bleed at the cell edges

function stomp(s, k, slam) {
  const g = s.g, R = g.stompR * (slam ? 1.3 : 1);
  k.shake(slam ? 0.022 : 0.012, slam ? 260 : 160); k.sfx('thud', { pitch: 0.5 }); k.sfx('boom', { pitch: slam ? 0.7 : 1.1 });
  k.ring(g.hx, g.groundY, 0xffa63c, R, 300);
  k.burst(g.hx, g.groundY - 10, { color: [0x8a7aa8, 0xffffff], count: 16, speed: 420, size: 12 });
  k.squash(g.hero, { x: 1.2, y: 0.82, ms: 110 });
  let n = 0;
  g.towers.forEach((t) => { if (Math.abs(t.x - g.hx) < R + C.TW * 0.4 && crush(s, k, t)) n++; });
  g.tanks.forEach((t) => { if (t.alive && Math.abs(t.x - g.hx) < R + 40) { killTank(s, k, t); n++; } });
  const b = g.boss;
  if (b && b.alive && b.state !== 'enter' && Math.abs(b.x - g.hx) < 250) {
    hitBoss(s, k, slam ? 10 : 7);
    g.air = true; g.vyUp = 1250; g.kx = (g.hx < b.x ? -1 : 1) * 520; g.invuln = Math.max(g.invuln, 0.5); k.hitstop(70); n++;
  }
  if (n) {
    if (k.time - g.lastHit < 2.5) g.chain++; else g.chain = 1;
    g.lastHit = k.time;
    if (n >= 3) k.popText(g.hx, g.groundY - 440, `${n}× CRUSH!`, { size: 48, color: '#ffe14d' });
  }
}

function roar(s, k) {
  const g = s.g; g.rage = 0; g.roarT = 0.8; setPose(s, k, 'roar');
  k.sfx('charge');
  k.after(180, () => {
    if (g.dead) return;
    k.sfx('laser', { pitch: 0.5 }); k.sfx('explode', { pitch: 0.8 }); k.shake(0.03, 500); k.flash(0xffa63c, 160);
    const f = g.face, y = g.groundY - g.alt - C.hero.h * 0.7, x0 = g.hx + f * 90, L = 1250;
    const beam = s.add.rectangle(x0 + (f * L) / 2, y, L, 110, 0xffa63c, 0.85).setDepth(36).setBlendMode('ADD').setScale(1, 0.2);
    const core = s.add.rectangle(x0 + (f * L) / 2, y, L, 36, 0xffffff, 0.95).setDepth(37).setBlendMode('ADD').setScale(1, 0.2);
    k.tween({ targets: [beam, core], scaleY: 1.3, duration: 120, yoyo: true, hold: 250, onComplete: () => { beam.destroy(); core.destroy(); } });
    const inF = (x) => (x - g.hx) * f > -40 && Math.abs(x - g.hx) < L + 80;
    g.helis.forEach((he) => { if (he.alive && inF(he.x)) killHeli(s, k, he); });
    g.helis = g.helis.filter((he) => he.alive);
    g.tanks.forEach((t) => { if (t.alive && inF(t.x)) killTank(s, k, t); });
    g.tanks = g.tanks.filter((t) => t.alive);
    g.missiles = g.missiles.filter((m) => { if (inF(m.x)) { m.img.destroy(); return false; } return true; });
    g.towers.forEach((t) => { if (inF(t.x)) crush(s, k, t); });
    if (g.boss && g.boss.alive && inF(g.boss.x)) hitBoss(s, k, 12);
    k.popText(g.hx + f * 300, y - 120, 'GIGA BONK!', { size: 60, color: '#ffa63c' });
    k.mark('roar');
  });
}

function hurtHero(s, k, dmg, why) {
  const g = s.g;
  if (g.invuln > 0 || g.dead || g.trans) return;
  if (!(k.test && k.test.god)) g.hp -= dmg;
  g.invuln = 0.9;
  k.shake(0.02, 220); k.flash(0xff2244, 120); k.sfx('hit', { pitch: 0.6 });
  k.popText(g.hx, g.groundY - g.alt - C.hero.h - 20, `-${dmg}`, { size: 34, color: '#ff5c7a' });
  k.mark('hurt', why);
  g.hpBar.set(Math.max(0, g.hp / g.maxHp));
  if (g.hp <= 0) die(s, k, why);
}

function die(s, k, why) {
  const g = s.g; g.dead = true; g.hp = 0; g.hpBar.set(0);
  g.hero.setTint(0x8a8aff); k.sfx('lose'); k.shake(0.03, 500); k.slowmo(0.4, 600);
  const p = pumpPct(g), sv = k.saved;
  k.save({ bestPump: Math.max(sv.bestPump || 0, p) });
  const pic = chartPicture(s, k), title = rankOf(p);
  k.after(800, () => k.over({
    title, reason: `${why} Chart pumped +${p}% · ${g.crushedTotal} red candles crushed`, picture: pic,
    share: `My BONKZILLA pumped the ${symOf(k)} chart +${p}% and earned the rank ${title}. Can you stomp more?`,
    revive: { text: C.revive, then: () => revive(s, k) },
  }));
}

function revive(s, k) {
  const g = s.g;
  g.dead = false; g.hp = Math.round(g.maxHp * 0.5); g.invuln = 2.5; g.hero.clearTint();
  g.missiles.forEach((m) => m.img.destroy()); g.missiles = [];
  g.shells.forEach((sh) => { killObj(s, sh.img); killObj(s, sh.zone); }); g.shells = [];
  k.ring(g.hx, g.groundY - 160, 0x7dff9a, 260); k.announce('HODL!', 'BONK is back up', { color: '#7dff9a', hold: 700 });
}

// ───────────── bears ─────────────
function spawnHeli(s, k, atX) {
  const g = s.g, cam = s.cameras.main, side = k.chance(0.75) ? g.face : -g.face;
  const x = atX != null ? atX : cam.scrollX + (side > 0 ? k.W + 140 : -140);
  const img = s.add.image(x, 0, k.art('heli') || 'kz-heli').setDepth(22); img.setScale(160 / img.width);
  const he = { img, x, baseY: g.groundY - k.rand(440, 610), off: (k.chance(0.5) ? 1 : -1) * k.rand(180, 340), ft: k.rand(1.6, 2.6), ph: k.rand(0, 6), alive: true };
  he.y = he.baseY; img.y = he.y; g.helis.push(he); k.sfx('whoosh', { pitch: 0.6 });
  return he;
}

function fireMissile(s, k, he) {
  const g = s.g; if (g.dead || g.missiles.length > 25) return;
  const b = body(g), a = Math.atan2(b.y - he.y, b.x - he.x), sp = 470 + 40 * (g.lap - 1);
  const img = s.add.image(he.x, he.y + 20, k.art('missile') || 'kz-missile').setDepth(35);
  img.setScale(70 / img.width); img.rotation = a + Math.PI;
  g.missiles.push({ img, x: he.x, y: he.y + 20, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 4 });
  k.sfx('shoot', { pitch: 0.8 });
}

function killHeli(s, k, he) {
  const g = s.g; he.alive = false; g.kills++;
  k.addScore(Math.round(150 * chainMul(g)), he.x, he.y - 60); k.earn(1);
  g.rage = Math.min(1, g.rage + 0.1 * g.rageMul);
  k.sfx('hit', { pitch: 1.4 }); k.sfx('explode', { pitch: 1.5 }); k.hitstop(40);
  k.burst(he.x, he.y, { color: [0xff6a3c, 0xffe14d, 0x6b4226], count: 20, speed: 480 });
  k.popText(he.x, he.y - 100, k.pick(C.copy.heli), { size: 32, color: '#ffe14d' });
  if (k.time - g.lastHit < 2.5) g.chain++; else g.chain = 1;
  g.lastHit = k.time;
  const img = he.img, d = he.x < g.hx ? -1 : 1;
  k.tween({ targets: img, y: g.groundY - 30, x: img.x + d * 160, angle: d * 540, duration: 650, ease: 'Quad.easeIn', onComplete: () => {
    k.burst(img.x, img.y, { color: [0xff6a3c, 0xffe14d], count: 16 }); k.shake(0.008, 120); k.sfx('boom', { pitch: 1.3 });
    const t = g.towers.find((t) => Math.abs(t.x - img.x) < 100);
    if (t && !g.dead) crush(s, k, t);
    img.destroy();
  } });
}

function spawnTank(s, k) {
  const g = s.g, cam = s.cameras.main, side = k.chance(0.7) ? g.face : -g.face;
  const x = cl(cam.scrollX + (side > 0 ? k.W + 160 : -160), 100, g.worldW - 100);
  const img = s.add.image(x, g.groundY + 4, k.art('tank') || 'kz-tank').setOrigin(0.5, 1).setDepth(20); img.setScale(170 / img.width);
  g.tanks.push({ img, x, keep: k.rand(320, 480), ft: k.rand(1.5, 2.5), alive: true });
  k.sfx('thud', { pitch: 0.8 });
}

function tankFire(s, k, t) {
  const g = s.g, dir = g.hx > t.x ? 1 : -1;
  const tx = cl(g.hx + g.lastMv * C.hero.speed * 0.7, g.arena ? g.arenaL + 60 : 60, g.arena ? g.arenaR - 60 : g.worldW - 60);
  const zone = s.add.ellipse(tx, g.groundY + 6, 230, 56, 0xff3b5c, 0.25).setStrokeStyle(4, 0xff3b5c, 0.9).setDepth(4);
  s.tweens.add({ targets: zone, alpha: { from: 0.5, to: 1 }, yoyo: true, repeat: -1, duration: 150 });
  const img = s.add.image(t.x + dir * 80, g.groundY - 80, 'kz-shell').setDepth(35);
  g.shells.push({ img, zone, x0: t.x + dir * 80, y0: g.groundY - 80, x1: tx, y1: g.groundY - 10, t: 0, dur: 1.05 });
  k.sfx('shoot', { pitch: 0.5 }); k.squash(t.img, { x: 1.15, y: 0.85 });
  k.burst(t.x + dir * 90, g.groundY - 80, { color: [0xaaaaaa, 0xffe14d], count: 8, speed: 180 });
}

function killTank(s, k, t) {
  const g = s.g; t.alive = false; g.kills++;
  k.addScore(Math.round(250 * chainMul(g)), t.x, g.groundY - 120); k.earn(2);
  g.rage = Math.min(1, g.rage + 0.12 * g.rageMul);
  k.burst(t.x, g.groundY - 30, { color: [0x7a5232, 0xff6a3c, 0xffffff], count: 20, speed: 420 });
  k.popText(t.x, g.groundY - 180, k.pick(C.copy.tank), { size: 32, color: '#ffe14d' });
  k.sfx('explode', { pitch: 1 });
  const img = t.img;
  k.tween({ targets: img, scaleY: img.scaleY * 0.2, duration: 120, onComplete: () => k.tween({ targets: img, alpha: 0, delay: 300, duration: 300, onComplete: () => img.destroy() }) });
}

function boomAt(s, k, x, y, r) {
  k.burst(x, y, { color: [0xff6a3c, 0xffe14d, 0xffffff], count: 18, speed: 420 });
  k.ring(x, y, 0xff6a3c, r, 250); k.sfx('boom', { pitch: 1.2 }); k.shake(0.008, 120);
}

// ───────────── the dump: Mecha Bear ─────────────
function startArena(s, k) {
  const g = s.g, bx = towerX(g, g.dump);
  g.arena = true; g.arenaL = g.hx - 260; g.arenaR = bx + 760;
  [g.arenaL, g.arenaR].forEach((x) => { const f = s.add.rectangle(x, g.groundY - 350, 16, 700, 0xff3b5c, 0.4).setDepth(26); s.tweens.add({ targets: f, alpha: 0.15, yoyo: true, repeat: -1, duration: 300 }); g.fences.push(f); });
  k.setStage(++g.stageN, '⚠ THE DUMP', `Hour ${g.dump + 1}: the real crash. MECHA BEAR INCOMING`);
  k.flash(0xff2244, 220); k.sfx('warning'); k.music('tense');
  k.after(1600, () => spawnBoss(s, k));
}

function spawnBoss(s, k) {
  const g = s.g, x = Math.min(g.arenaR - 200, g.hx + 700);
  const img = s.add.image(x, -200, k.art('mecha') || 'kz-mecha').setOrigin(0.5, 1).setDepth(25);
  img.setScale(520 / img.height);
  const hp = 100 * (1 + 0.5 * (g.lap - 1));
  const b = { img, x, hp, maxHp: hp, alive: true, state: 'enter', t: 1.2, step: 0, enraged: false, cdir: -1, ct: 0, done: null };
  g.boss = b;
  k.tween({ targets: img, y: g.groundY, duration: 700, ease: 'Quad.easeIn', onComplete: () => {
    k.shake(0.045, 700); k.sfx('explode'); k.flash(0xff3b5c, 250); k.ring(b.x, g.groundY, 0xff3b5c, 400, 600);
    k.burst(b.x, g.groundY - 20, { color: [0x8a7aa8, 0xffffff], count: 40, speed: 700, size: 14 });
    b.state = 'idle';
  } });
  const mc = mcap(k);
  g.bossBar = k.bar(70, 262, k.W - 140, 24, { color: 0xff3b5c });
  g.bossName = k.hud(k.text(k.cx, 306, mc ? `MECHA BEAR · HP = ${symOf(k)} MCAP $${k.fmt(mc)}` : 'MECHA BEAR', { size: 20, color: '#ff9aa8' }), 1100);
  g.bossHp = k.hud(k.text(k.cx, 274, '', { size: 18, color: '#ffffff', stroke: null }), 1101);
  updateBossBar(s, k);
  k.mark('boss', 'MECHA BEAR');
}

function updateBossBar(s, k) {
  const g = s.g, b = g.boss; if (!b || !g.bossBar) return;
  const f = Math.max(0, b.hp / b.maxHp), mc = mcap(k);
  g.bossBar.set(f); g.bossHp.setText(mc ? `$${k.fmt(mc * f)}` : `${Math.ceil(f * 100)}%`);
}

function updateBoss(s, k, dt) {
  const g = s.g, b = g.boss;
  if (!b || !b.alive || b.state === 'enter') return;
  const dir = g.hx < b.x ? -1 : 1;
  if (b.state !== 'charge') b.img.setFlipX(dir > 0);
  if (b.state === 'idle') {
    if (Math.abs(g.hx - b.x) > 260) b.x += dir * (b.enraged ? 110 : 75) * dt;
    b.t -= dt;
    if (b.t <= 0) {
      b.state = 'busy';
      const list = b.enraged ? ['laser', 'missiles', 'charge', 'summon', 'laser', 'charge'] : ['missiles', 'charge', 'laser', 'missiles', 'charge'];
      bossAttack(s, k, list[b.step++ % list.length], () => { if (b.alive) { b.state = 'idle'; b.t = b.enraged ? 0.9 : 1.5; } });
    }
  } else if (b.state === 'charge') {
    b.x += b.cdir * 1300 * dt; b.ct -= dt;
    if (Math.abs(g.hx - b.x) < 170 && g.alt < 240) { hurtHero(s, k, 22, 'Run over by the Mecha Bear.'); g.kx = (g.hx < b.x ? -1 : 1) * 700; }
    if (b.ct <= 0 || b.x <= g.arenaL + 150 || b.x >= g.arenaR - 150) { b.state = 'busy'; k.shake(0.025, 250); k.sfx('thud', { pitch: 0.5 }); k.after(450, () => b.done && b.done()); }
  }
  b.x = cl(b.x, g.arenaL + 150, g.arenaR - 150);
  b.img.x = b.x;
  b.img.y = g.groundY - (b.state === 'idle' ? Math.abs(Math.sin(k.time * 5)) * 6 : 0);
  if (b.state !== 'charge' && Math.abs(g.hx - b.x) < 160 && g.alt < 280) { hurtHero(s, k, 16, 'Clawed by the Mecha Bear.'); g.kx = (g.hx < b.x ? -1 : 1) * 700; }
}

function bossAttack(s, k, atk, done) {
  const g = s.g, b = g.boss, E = b.enraged; b.done = done;
  if (atk === 'missiles') {
    const n = E ? 7 : 5; k.sfx('warning'); k.squash(b.img, { x: 1.08, y: 0.92 });
    for (let i = 0; i < n; i++) {
      const x = cl(i === 0 ? g.hx : g.hx + k.rand(-300, 300), g.arenaL + 60, g.arenaR - 60);
      const z = tele(s, s.add.ellipse(x, g.groundY + 6, 200, 50, 0xff3b5c, 0.25).setStrokeStyle(4, 0xff3b5c, 0.9).setDepth(4));
      k.after(950 + i * 150, () => {
        killObj(s, z); if (!b.alive) return;
        const m = s.add.image(x, 240, k.art('missile') || 'kz-missile').setDepth(35);
        m.setScale(80 / m.width).setRotation(-Math.PI / 2);
        k.tween({ targets: m, y: g.groundY - 10, duration: 260, ease: 'Quad.easeIn', onComplete: () => {
          m.destroy(); boomAt(s, k, x, g.groundY - 10, 105);
          if (Math.abs(g.hx - x) < 110 && g.alt < 200) hurtHero(s, k, 14, 'Caught in the Mecha Bear missile rain.');
        } });
      });
    }
    k.after(950 + n * 150 + 400, done);
  } else if (atk === 'charge') {
    const dir = g.hx < b.x ? -1 : 1, L = 1100;
    const z = tele(s, s.add.rectangle(b.x + (dir * L) / 2, g.groundY - 90, L, 180, 0xff3b5c, 0.2).setDepth(4));
    k.sfx('charge'); k.squash(b.img, { x: 0.85, y: 1.1, ms: 300 });
    k.after(E ? 550 : 800, () => { killObj(s, z); if (!b.alive) return; b.state = 'charge'; b.cdir = dir; b.ct = 0.8; k.sfx('dash', { pitch: 0.6 }); });
  } else if (atk === 'laser') {
    const dir = g.hx < b.x ? -1 : 1, L = 1400, y = g.groundY - 70;
    const z = tele(s, s.add.rectangle(b.x + (dir * L) / 2, y, L, 12, 0xff3b5c, 0.6).setDepth(4));
    const eye = s.add.circle(b.x + dir * 50, g.groundY - 420, 30, 0xff2244, 0.8).setDepth(27).setBlendMode('ADD');
    k.tween({ targets: eye, scale: 2, alpha: 0.3, yoyo: true, repeat: 2, duration: 150, onComplete: () => eye.destroy() });
    k.sfx('charge');
    k.after(E ? 650 : 900, () => {
      killObj(s, z); if (!b.alive) return;
      const beam = s.add.rectangle(b.x + (dir * L) / 2, y, L, 80, 0xff2244, 0.85).setDepth(36).setBlendMode('ADD');
      k.sfx('laser', { pitch: 0.6 }); k.shake(0.015, 300);
      const bx = b.x, check = () => { if ((g.hx - bx) * dir > 0 && g.alt < 140) hurtHero(s, k, 18, 'Melted by the Mecha Bear laser.'); };
      check(); k.after(200, check);
      k.tween({ targets: beam, alpha: 0, scaleY: 0.2, duration: 450, onComplete: () => beam.destroy() });
      k.after(700, done);
    });
  } else if (atk === 'summon') {
    k.sfx('warning');
    for (let i = 0; i < 2; i++) k.after(i * 250, () => { if (b.alive && g.helis.length < 6) spawnHeli(s, k, b.x + k.rand(-250, 250)); });
    k.after(800, done);
  } else done();
}

function hitBoss(s, k, dmg) {
  const g = s.g, b = g.boss;
  if (!b || !b.alive || b.state === 'enter') return;
  b.hp -= dmg;
  const mc = mcap(k);
  k.popText(b.x + k.rand(-60, 60), g.groundY - 560, mc ? `-$${k.fmt((mc * dmg) / b.maxHp)}` : `-${dmg}`, { size: 40, color: '#ffe14d' });
  k.sfx('hit', { pitch: 0.7 }); k.shake(0.015, 180);
  b.img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
  s.time.delayedCall(70, () => { if (!b.img.active) return; b.img.setTintMode(Phaser.TintModes.MULTIPLY); if (b.enraged && !k.art('mecha-rage')) b.img.setTint(0xff8080); else b.img.clearTint(); });
  if (!b.enraged && b.hp <= b.maxHp * 0.5 && b.hp > 0) {
    b.enraged = true; b.step = 0;
    if (k.art('mecha-rage')) { b.img.setTexture(k.art('mecha-rage')); b.img.setScale(520 / b.img.height); } else b.img.setTint(0xff8080);
    k.announce('PHASE 2', 'The Mecha Bear is overheating', { color: '#ff5c7a', sound: 'warning', hold: 900 }); k.shake(0.03, 500);
  }
  updateBossBar(s, k);
  if (b.hp <= 0) bossDie(s, k);
}

function bossDie(s, k) {
  const g = s.g, b = g.boss; b.alive = false;
  g.teles.forEach((o) => killObj(s, o)); g.teles = [];
  if (g.bossBar) g.bossBar.destroy(); killObj(s, g.bossName); killObj(s, g.bossHp); g.bossBar = null;
  k.hitstop(180); k.slowmo(0.3, 1200); k.flash(0xffffff, 300); k.shake(0.05, 1000); k.sfx('explode');
  k.ring(b.x, g.groundY - 250, 0xffe14d, 600, 900);
  for (let i = 0; i < 6; i++) k.after(i * 120, () => k.burst(b.x + k.rand(-150, 150), g.groundY - k.rand(80, 450), { color: [0xff6a3c, 0xffe14d, 0xffffff], count: 30, speed: 600, size: 16 }));
  k.tween({ targets: b.img, y: g.groundY + 200, angle: 20, alpha: 0, duration: 1400, onComplete: () => b.img.destroy() });
  k.addScore(5000 * g.lap, b.x, g.groundY - 500, { size: 60, color: '#ffe14d' }); k.earn(40);
  g.bossKills++; k.save({ bosses: (k.saved.bosses || 0) + 1 }); k.mark('boss-down');
  for (let i = g.dump - 3; i <= g.dump + 3; i++) { const t = g.towers[i]; if (t) k.after(300 + Math.abs(i - g.dump) * 120, () => crush(s, k, t)); }
  k.announce('BEAR MARKET OVER', 'The dump got bought back. Keep stomping.', { color: '#7dff9a', hold: 1100, sound: 'win' });
  g.arena = false; g.bossDone = true; g.fences.forEach((f) => killObj(s, f)); g.fences = [];
  g.district = Math.max(g.district, 4); k.music('drive');
  k.after(2600, () => k.setStage(++g.stageN, 'RECOVERY RALLY', `Helis and tanks together. Ride it to hour ${g.N}`));
}

// ───────────── laps ─────────────
function newLap(s, k) {
  const g = s.g; g.trans = true; k.sfx('whoosh');
  const fade = k.hud(s.add.rectangle(k.cx, k.cy, k.W, k.H, 0x000000, 0), 1500);
  k.tween({ targets: fade, fillAlpha: 1, duration: 250, onComplete: () => {
    g.lap++; g.bossDone = false; g.district = 2; g.boss = null;
    g.helis.forEach((h) => h.img.destroy()); g.helis = [];
    g.tanks.forEach((t) => t.img.destroy()); g.tanks = [];
    g.missiles.forEach((m) => m.img.destroy()); g.missiles = [];
    g.shells.forEach((sh) => { killObj(s, sh.img); killObj(s, sh.zone); }); g.shells = [];
    destroyTowers(s); buildTowers(s, k);
    g.hx = 260; g.alt = 0; g.air = false; g.kx = 0; g.hero.setPosition(g.hx, g.groundY);
    s.cameras.main.scrollX = 0;
    k.addScore(2000 * (g.lap - 1));
    k.setStage(++g.stageN, `LAP ${g.lap}`, 'The bears rebuilt the whole city red. Stomp it again.');
    k.music('drive');
    k.tween({ targets: fade, fillAlpha: 0, duration: 300, onComplete: () => { fade.destroy(); g.trans = false; } });
  } });
}

// ───────────── HUD chart + share picture ─────────────
function drawSpark(s, k) {
  const g = s.g, G = g.spark, x0 = 40, w = k.W - 320, y0 = 172, h = 40;
  G.clear(); G.fillStyle(0x000000, 0.4); G.fillRoundedRect(x0 - 10, y0 - 6, w + 20, h + 12, 10);
  const bw = w / g.N, idx = heroIdx(g);
  g.towers.forEach((t, i) => {
    const cc = t.crushed ? Math.min(1, t.c + 0.15) : t.c, bh = 3 + cc * (h - 3);
    G.fillStyle(t.red && !t.crushed ? 0xff3b5c : 0x3ee07a, 1);
    G.fillRect(x0 + i * bw + 0.5, y0 + h - bh, Math.max(1.5, bw - 1.5), bh);
  });
  const mx = x0 + (idx + 0.5) * bw;
  G.fillStyle(0xffffff, 1); G.fillTriangle(mx - 6, y0 + h + 12, mx + 6, y0 + h + 12, mx, y0 + h + 4);
}

function chartPicture(s, k) {
  const g = s.g, key = `kz-final-${g.crushedTotal}-${Math.floor(k.time * 100)}`, p = pumpPct(g), sym = symOf(k);
  k.texture(key, 420, 220, (c, w, h) => {
    c.fillStyle = '#140c2a'; c.beginPath(); c.roundRect(0, 0, w, h, 18); c.fill();
    const bw = (w - 40) / Math.max(1, g.towers.length);
    g.towers.forEach((t, i) => { const cc = t.crushed ? Math.min(1, t.c + 0.15) : t.c, bh = 14 + cc * 140; c.fillStyle = t.red && !t.crushed ? '#ff3b5c' : '#3ee07a'; c.fillRect(20 + i * bw + 1, h - 20 - bh, Math.max(2, bw - 2), bh); });
    c.fillStyle = '#ffe14d'; c.font = `26px "${k.fontFamily || 'sans-serif'}", sans-serif`; c.textAlign = 'left'; c.fillText(`${sym} 48H · +${p}%`, 20, 38);
  });
  return key;
}

// ───────────── fallback art ─────────────
function makeArt(s, k) {
  k.texture('kz-sky', 360, 640, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b0620'); gr.addColorStop(0.6, '#2a1450'); gr.addColorStop(1, '#5a1f4a');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.7)'; for (let i = 0; i < 40; i++) c.fillRect((i * 97) % w, (i * 53) % (h * 0.6), 2, 2);
    c.fillStyle = '#f6e7c8'; c.beginPath(); c.arc(w * 0.75, h * 0.2, 40, 0, Math.PI * 2); c.fill();
  });
  const tower = (key, bodyC, dark, lit) => k.texture(key, 150, 90, (c, w, h) => {
    c.fillStyle = bodyC; c.fillRect(0, 0, w, h);
    c.fillStyle = dark; c.fillRect(0, 0, 10, h); c.fillRect(w - 10, 0, 10, h);
    for (let col = 0; col < 3; col++) for (let row = 0; row < 2; row++) { const on = (col * 7 + row * 3) % 4 !== 0; c.fillStyle = on ? lit : 'rgba(0,0,0,0.35)'; c.fillRect(22 + col * 38, 12 + row * 42, 26, 28); }
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(14, 0, 6, h);
  });
  tower('tw-red', '#d8283f', '#7a0f22', '#ffd36a');
  tower('tw-green', '#22b85a', '#0c5a2a', '#d4ffe0');
  k.texture('kz-heli', 160, 90, (c) => {
    c.fillStyle = '#6b4226'; c.beginPath(); c.ellipse(60, 52, 48, 28, 0, 0, Math.PI * 2); c.fill(); c.fillRect(90, 44, 60, 12);
    c.fillStyle = '#9fe8ff'; c.beginPath(); c.ellipse(36, 46, 18, 14, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#4a2c18'; c.beginPath(); c.arc(50, 26, 9, 0, Math.PI * 2); c.arc(72, 26, 9, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#222'; c.fillRect(10, 8, 110, 6); c.fillRect(60, 12, 6, 14); c.fillRect(30, 80, 70, 5);
  });
  k.texture('kz-tank', 180, 100, (c) => {
    c.fillStyle = '#2a2a2a'; c.beginPath(); c.roundRect(10, 62, 160, 34, 16); c.fill();
    c.fillStyle = '#7a5232'; c.beginPath(); c.roundRect(20, 36, 140, 34, 10); c.fill();
    c.beginPath(); c.roundRect(60, 12, 70, 34, 12); c.fill();
    c.fillStyle = '#5a3a20'; c.fillRect(0, 22, 70, 10);
    c.beginPath(); c.arc(72, 12, 8, 0, Math.PI * 2); c.arc(118, 12, 8, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ff3b5c'; c.fillRect(80, 26, 8, 6); c.fillRect(100, 26, 8, 6);
  });
  k.texture('kz-mecha', 280, 380, (c) => {
    c.fillStyle = '#5a3a26'; c.beginPath(); c.arc(70, 60, 34, 0, Math.PI * 2); c.arc(210, 60, 34, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.roundRect(50, 40, 180, 130, 30); c.fill();
    c.fillStyle = '#ff2244'; c.beginPath(); c.arc(105, 105, 14, 0, Math.PI * 2); c.arc(175, 105, 14, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#6e4a30'; c.beginPath(); c.roundRect(30, 170, 220, 170, 24); c.fill();
    c.fillStyle = '#ff3b5c'; c.beginPath(); c.arc(140, 250, 30, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#3a2618'; c.fillRect(60, 330, 60, 50); c.fillRect(160, 330, 60, 50); c.fillRect(0, 190, 34, 110); c.fillRect(246, 190, 34, 110);
  });
  k.texture('kz-missile', 80, 24, (c) => {
    c.fillStyle = '#6b4226'; c.beginPath(); c.roundRect(14, 6, 52, 12, 5); c.fill();
    c.fillStyle = '#ff3b5c'; c.beginPath(); c.moveTo(0, 12); c.lineTo(16, 4); c.lineTo(16, 20); c.closePath(); c.fill();
    c.fillStyle = '#ffa63c'; c.beginPath(); c.moveTo(66, 6); c.lineTo(80, 12); c.lineTo(66, 18); c.closePath(); c.fill();
  });
  k.texture('kz-shell', 30, 30, (c) => { c.fillStyle = '#2a2230'; c.beginPath(); c.arc(15, 15, 13, 0, Math.PI * 2); c.fill(); c.fillStyle = '#ff6a3c'; c.beginPath(); c.arc(11, 11, 4, 0, Math.PI * 2); c.fill(); });
  k.texture('kz-rubble', 160, 50, (c) => {
    for (let i = 0; i < 14; i++) { c.fillStyle = i % 3 ? '#8a2030' : '#5a5068'; const x = 10 + hash(i) * 130, y = 20 + hash(i + 9) * 24, r = 8 + hash(i + 3) * 14; c.beginPath(); c.moveTo(x, y + r); c.lineTo(x + r, y); c.lineTo(x + r * 1.6, y + r); c.closePath(); c.fill(); }
  });
}
