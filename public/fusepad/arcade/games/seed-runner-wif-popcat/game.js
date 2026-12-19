// FUSE seed: RUNNER (Subway Surfers-style), hand-made. Fusion: WIF runs, POPCAT chases.
// A pseudo-3D track (3 lanes in perspective) drawn every frame; objects live in world space (lane, z = distance ahead,
// h = height) and are projected to the screen. Trains are real boxes (side, roof, front) you can run on: climb a ramp
// or super-jump onto the roof, hop from roof to roof. Swipe left/right = lane, up = jump, down = slide (or arrow keys).
// The chase: a hit makes you stumble and POPCAT runs right behind you for a few seconds (red edges + a timer). Hit
// something again in that window and she catches you; survive it and she falls back. A hoverboard eats one crash.
// Meta (kit): HATS currency, Subway Surfers-style power-up upgrades, tiered missions. CONTENT is the director's part.

const CONTENT = {
  copy: {
    title: 'TRENCH RUN', tagline: 'POPCAT wants your hat. Run.', caught: 'POPCAT got your hat.',
    stumble: ['WATCH OUT!', 'CLOSE ONE!', 'SHE SEES YOU!'], crash: ['CRASH!', 'OOF!', 'BONK!'], escaped: ['ESCAPED!', 'LOST HER!', 'PHEW!'],
  },
  word: 'WIF', // letters to collect during a run: spell it for a bonus
  speed: { start: 760, max: 1600, perSecond: 5 }, // top speed after ~170 s
  chase: { window: 4 }, // seconds POPCAT stays right behind you after a stumble
  powerups: { magnet: 8, jetpack: 6, board: 15, sneakers: 9, x2: 10 }, // seconds
  perLevel: { magnet: 2, jetpack: 1.5, board: 4, sneakers: 2, x2: 2 }, // seconds added per upgrade level
  stageEvery: 30,
  city: [[0x2a1840, 0x3a2358, 0xff3bb8], [0x1d2440, 0x2b3560, 0x3fd8ff], [0x301a2e, 0x452642, 0xffd23f], [0x221b3a, 0x342a55, 0x7dff9a]], // wall, front, neon
  revive: 'POPCAT tripped on her own tail! Free, once per run.', // the free second chance
  train: { body: 0xc8203a, dark: 0x6e0f20, roof: 0x8c1a2f, roofEdge: 0xe2485e, roofLine: 0xa82238, vent: 0x3a1020, stripe: 0xffd23f, window: 0x22143a, glow: 0xffe39a },
};

const LANE = 210, F = 420, Z = 1.15; // lane spacing, focal length of the fake camera, zoom (screen px per unit at the player)
const TH = 360, TW = 196, CAR = 760, GAP = 26, RAMP = 560, GRAV = 3700; // train roof height/width, car length, ramp length
const COST = [40, 100, 200, 350, 600];

FUSE.game({
  title: CONTENT.copy.title,
  tagline: CONTENT.copy.tagline,
  hint: 'Swipe to dodge. Climb the ramps.',
  controls: 'swipe',
  keys: "A D / ← → switch lane · W / ↑ jump · S / ↓ slide",
  font: 'bungee',
  background: 0x1a0f2e,
  music: 'chip',
  cover: 'cover',
  meta: {
    multiplier: true, // every mission tier raises the score multiplier for good (max ×10)
    currency: { name: 'HATS', icon: 'coin' },
    upgrades: [
      { id: 'magnet', title: 'MAGNET', desc: `+${CONTENT.perLevel.magnet} s pull time`, icon: 'pu-magnet', cost: COST },
      { id: 'board', title: 'HOVERBOARD', desc: `+${CONTENT.perLevel.board} s crash shield`, icon: 'pu-board', cost: COST },
      { id: 'jetpack', title: 'JETPACK', desc: `+${CONTENT.perLevel.jetpack} s flight`, icon: 'pu-jetpack', cost: COST },
      { id: 'sneakers', title: 'SUPER SNEAKERS', desc: `+${CONTENT.perLevel.sneakers} s super jumps`, icon: 'pu-sneakers', cost: COST },
      { id: 'x2', title: '2× SCORE', desc: `+${CONTENT.perLevel.x2} s double score`, icon: 'pu-x2', cost: COST },
    ],
    missions: [
      { id: 'hats', text: 'Collect {n} hats in one run', stat: 'hats', goals: [100, 250, 500, 1000], reward: [40, 80, 150, 300] },
      { id: 'run', text: 'Run {n} m in one run', stat: 'm', goals: [300, 800, 1500, 3000], reward: [40, 80, 150, 300] },
      { id: 'roof', text: 'Run {n} m on train roofs', stat: 'roof', goals: [25, 100, 250], reward: [50, 100, 200] },
      { id: 'jump', text: 'Jump {n} times in one run', stat: 'jump', goals: [15, 40, 90], reward: [30, 60, 120] },
      { id: 'word', text: `Spell ${CONTENT.word} {n} times`, stat: 'word', goals: [1, 5, 20], reward: [60, 120, 250], total: true },
      { id: 'power', text: 'Grab {n} power-ups in one run', stat: 'power', goals: [3, 6, 12], reward: [40, 80, 160] },
    ],
  },

  create(s, k) {
    const horizon = k.H * 0.24, ground = k.H * 0.8; // low, close camera: small sky, big hero
    s.g = {
      horizon, ground, dist: 0, score: 0, speed: CONTENT.speed.start, mult: 1, stage: 1, stageT: 0,
      lane: 0, x: 0, h: 0, vy: 0, camH: 0, speedScale: 1, tut: [], tutStep: 0, base: 1, slide: 0, danger: 0, chaseIntro: 0, invuln: 0, phase: 'ready', step: 0, runFlip: 0,
      objs: [], nextZ: 1300, letters: '', hats: 0,
      pu: { magnet: 0, jetpack: 0, board: 0, sneakers: 0, x2: 0 }, puMax: { ...CONTENT.powerups },
      track: s.add.graphics().setDepth(1),
    };
    const g = s.g;
    if (k.art('sky')) { // the image's own street vanishes at ~74% of its height: put that point on the track's horizon
      const sky = s.add.image(k.cx, horizon, k.art('sky')).setOrigin(0.5, 0.74).setDepth(0);
      sky.setScale(Math.max((k.W * 1.6) / sky.width, (horizon + 10) / (sky.height * 0.74)));
      const bottom = horizon + sky.displayHeight * 0.26; // where the image ends: fade its street into dark ground
      const fade = k.texture('street-fade', 4, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(20,13,34,0)'); gr.addColorStop(0.55, 'rgba(20,13,34,0.92)'); gr.addColorStop(1, 'rgba(20,13,34,1)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
      s.add.image(k.cx, bottom - 160, fade).setOrigin(0.5, 0).setDisplaySize(k.W, 220).setDepth(0.5);
      s.add.rectangle(k.cx, bottom + 60, k.W, k.H, 0x140d22, 1).setOrigin(0.5, 0).setDepth(0.4);
    } else k.bg('gradient', { color: 0x3a1f5c, color2: 0x120a22 });
    makeArt(s, k);
    g.board = s.add.image(k.cx, ground, k.art('pu-board') || k.shape('square', 64, 0xff5ca8)).setDepth(499.5).setVisible(false);
    g.hero = s.add.image(k.cx, ground, k.art('run-1') || k.art('hero-run') || 'coin0').setOrigin(0.5, 1).setDepth(500);
    g.heroScale = (k.H * 0.19) / g.hero.height; g.hero.setScale(g.heroScale); // the hero is ~20% of the screen height
    g.board.setScale((g.hero.displayWidth * 0.95) / g.board.width);
    g.heroShadow = s.add.ellipse(k.cx, ground + 4, g.hero.displayWidth * 0.75, 40, 0x000000, 0.35).setDepth(499);
    g.chaser = s.add.image(k.cx, k.H + 400, k.art('chaser-back') || 'coin1').setOrigin(0.5, 1).setDepth(520);
    g.chaser.setScale((k.H * 0.26) / g.chaser.height);
    // HUD
    g.coinText = k.hud(k.text(k.W - 92, 150, '0', { size: 34, color: '#ffd84d', originX: 1 }));
    k.hud(s.add.image(k.W - 58, 150, k.art('coin') || k.shape('circle', 32, 0xffd84d)).setDisplaySize(40, 40));
    g.multText = k.hud(k.text(40, 150, '×1', { size: 34, color: '#7dff9a', originX: 0 }));
    g.distText = k.hud(k.text(40, 196, '0 m', { size: 24, color: '#ffffff', originX: 0, stroke: null }));
    g.wordText = [...CONTENT.word].map((ch, i) => k.hud(k.text(42 + i * 34, 236, ch, { size: 28, color: '#5d5478', originX: 0 })));
    g.danger0 = k.hud(s.add.image(k.cx, k.cy, 'fx-danger').setDisplaySize(k.W, k.H).setAlpha(0), 940);
    g.dangerBar = k.bar(k.cx - 140, 236, 280, 16, { color: 0xff3b5c, depth: 1001 }); g.dangerBar.graphics.setVisible(false);
    g.dangerText = k.hud(k.text(k.cx, 214, 'POPCAT!', { size: 24, color: '#ff5c7a' }), 1002).setVisible(false);
    g.puG = k.hud(s.add.graphics(), 1000);
    g.puIcons = Object.fromEntries(Object.keys(g.pu).map((id) => { const im = k.hud(s.add.image(0, 0, k.art(`pu-${id}`) || k.shape('star', 40, 0x6cf2ff)), 1001).setVisible(false); im.setScale(42 / Math.max(im.width, im.height)); return [id, im]; }));
    k.input.onSwipe((dir) => act(s, k, dir));
    k.input.onTap((x) => { if (g.phase === 'run' && !k.test.auto) act(s, k, x < k.cx - 80 ? 'left' : x > k.cx + 80 ? 'right' : 'up'); }); // taps work too
    drawTrack(s, k);
  },

  start(s, k) {
    const g = s.g;
    for (const id in g.puMax) g.puMax[id] = CONTENT.powerups[id] + k.level(id) * CONTENT.perLevel[id];
    g.base = k.multiplier; g.mult = g.base; g.multText.setText(`×${g.mult}`); // missions raise the base multiplier for good
    g.phase = 'run'; g.chaseIntro = 2.2;
    if (k.firstRun) { // guided first run: three real obstacles, one move each, the world slows until you do it
      const z = 1500; lanes3.forEach((l) => obj(s, k, 'barrier', l, z)); lanes3.forEach((l) => obj(s, k, 'banner', l, z + 1300)); train(s, k, 0, z + 2600, 2);
      g.tut = [{ wz: z, move: 'up', id: 'run-jump', text: 'SWIPE UP TO JUMP' }, { wz: z + 1300, move: 'down', id: 'run-slide', text: 'SWIPE DOWN TO SLIDE' }, { wz: z + 2600, move: 'side', id: 'run-dodge', text: 'SWIPE ← OR → TO DODGE' }];
      g.nextZ = z + 2600 + 2 * (CAR + GAP) + 400;
    }
    k.setStage(1, 'RUN!', 'POPCAT is right behind you');
  },

  // FUSE playtest robot (?auto=1): look ahead, dodge train fronts (ramps are fine), jump barriers, slide under banners.
  autopilot(s, k) {
    const g = s.g; if (g.phase !== 'run' || g.pu.jetpack > 0) return { x: 0, y: 0 };
    const onRoof = g.h >= TH - 45;
    const front = (l, near) => g.objs.some((o) => o.kind === 'train' && Math.round(o.lane) === l && o.z > 0 && o.z < near + (o.v ? 600 : 0) && (!o.ramp || o.v));
    const ahead = (kind, a, b) => g.objs.some((o) => o.kind === kind && Math.round(o.lane) === g.lane && o.z > a && o.z < b);
    if (!onRoof && front(g.lane, 700)) {
      const free = [-1, 0, 1].filter((l) => Math.abs(l - g.lane) === 1 && !front(l, 900) && !trainBody(s, l));
      if (free.length && g.step <= 0) { act(s, k, free[0] < g.lane ? 'left' : 'right'); g.step = 0.25; }
    } else if (ahead('barrier', 30, 230) && g.h <= surface(s, g.lane, 0) + 2) act(s, k, 'up');
    else if (ahead('banner', 30, 210) && g.slide <= 0) act(s, k, 'down');
    return { x: 0, y: 0 };
  },

  update(s, k, dt) {
    const g = s.g;
    if (g.phase !== 'run') { drawTrack(s, k); return; }
    g.step -= dt; g.invuln -= dt;
    // speed, distance, stages, power-up timers
    g.speed = Math.min(CONTENT.speed.max, g.speed + CONTENT.speed.perSecond * dt);
    coachStep(s, k);
    const dz = g.speed * dt * g.speedScale; g.dist += dz / 10; k.stat('m', dz / 40);
    g.stageT += dt;
    if (g.stageT > CONTENT.stageEvery) { g.stageT = 0; g.stage++; g.mult = g.base + g.stage - 1; g.multText.setText(`×${g.mult}`); k.setStage(g.stage, `SPEED UP ×${g.mult}`, null); }
    for (const id in g.pu) if (g.pu[id] > 0) { g.pu[id] -= dt; if (g.pu[id] <= 0) powerEnd(s, k, id); }
    g.score += (dz / 10) * g.mult * (g.pu.x2 > 0 ? 2 : 1); k.setScore(Math.floor(g.score));
    g.distText.setText(`${Math.floor(g.dist / 4)} m`);
    // hero: lane tween, height over whatever is under the feet (rails, ramp, roof), slide, run animation
    g.x += (g.lane * LANE - g.x) * Math.min(1, dt * 16);
    const lane = Math.round(g.x / LANE), floor = surface(s, lane, 0);
    g.camH += ((g.pu.jetpack > 0 ? g.h * 0.55 : floor * 0.62) - g.camH) * Math.min(1, dt * 5); // the camera rises with you onto the roofs
    if (g.pu.jetpack > 0) { g.h += (TH + 150 - g.h) * Math.min(1, dt * 5); g.vy = 0; }
    else if (g.h > floor + 1 || g.vy > 0) {
      g.vy -= GRAV * dt; g.h += g.vy * dt;
      if (g.h <= floor) { const hard = g.vy < -900; g.h = floor; g.vy = 0; if (hard) { k.squash(g.hero, { x: 1.18, y: 0.86 }); k.sfx('thud', { pitch: 1.3 }); } }
    } else if (floor - g.h < 70) g.h = floor; // walking up a ramp
    if (floor >= TH - 1 && g.h <= floor + 4) k.stat('roof', dz / 40);
    g.slide -= dt;
    // pose: slide, jump, or the run cycle (4 frames when there is art, else a flip-step)
    const air = g.h > floor + 4, cycle = k.art('run-1') && k.art('run-4');
    g.runFlip -= dt;
    if (g.slide > 0) setPose(s, k, 'hero-slide', 0.9);
    else if (air) setPose(s, k, 'hero-jump', 1);
    else if (cycle) { if (g.runFlip <= 0) { g.runFlip = 0.075; g.frame = ((g.frame || 0) % 4) + 1; setPose(s, k, `run-${g.frame}`, 1); } }
    else { setPose(s, k, 'hero-run', 1); if (g.runFlip <= 0) { g.runFlip = 0.11; g.hero.setFlipX(!g.hero.flipX); } }
    g.hero.x = k.cx + g.x * Z; g.hero.y = g.ground + (g.camH - g.h) * Z + (!air && g.slide <= 0 ? Math.abs(Math.sin(k.time * 21)) * -10 : 0);
    g.hero.rotation = (g.lane * LANE - g.x) * -0.0022; // lean into lane changes
    g.heroShadow.setPosition(g.hero.x, g.ground + (g.camH - floor) * Z + 4).setScale(1 - Math.min(0.6, (g.h - floor) / 600));
    g.hero.setAlpha(g.invuln > 0 && Math.sin(k.time * 40) < 0 ? 0.5 : 1);
    g.board.setVisible(g.pu.board > 0).setPosition(g.hero.x, g.hero.y + 2 + Math.sin(k.time * 9) * 4);
    if (g.pu.board > 0 && g.pu.board < 2) g.board.setAlpha(Math.sin(k.time * 30) > 0 ? 1 : 0.3); else g.board.setAlpha(1);
    // the chase: POPCAT runs right behind you at the start and after a stumble, then falls back
    g.chaseIntro -= dt;
    if (g.danger > 0) { g.danger -= dt; if (g.danger <= 0) escaped(s, k); }
    const close = g.danger > 0 || g.chaseIntro > 0, chaseY = g.danger > 0 ? k.H + k.H * 0.05 : close ? k.H + k.H * 0.1 : k.H + k.H * 0.3;
    g.chaser.y += (chaseY - g.chaser.y) * Math.min(1, dt * 3); g.chaser.x += (g.hero.x - g.chaser.x) * Math.min(1, dt * 2);
    g.chaser.setFlipX(Math.sin(k.time * 20) > 0);
    g.danger0.setAlpha(g.danger > 0 ? 0.45 + Math.sin(k.time * 12) * 0.25 : 0);
    g.dangerBar.graphics.setVisible(g.danger > 0); g.dangerText.setVisible(g.danger > 0); if (g.danger > 0) g.dangerBar.set(g.danger / CONTENT.chase.window);
    drawPowerHud(s, k);
    // world: spawn ahead, move toward the player, collide at the player plane
    while (g.nextZ < g.dist * 10 + 3600) spawnChunk(s, k);
    g.objs = g.objs.filter((o) => {
      if (o.v) o.wz -= o.v * dt * g.speedScale; // oncoming trains
      o.z = o.wz - g.dist * 10;
      if (o.z + (o.len || 0) < -320) { destroyObj(o); return false; }
      if (o.kind === 'train') { trainStep(s, k, o, lane); drawTrain(s, k, o); return true; }
      if (o.kind === 'coin' && g.pu.magnet > 0 && o.z < 700 && !o.got) { o.lane += (lane - o.lane) * Math.min(1, dt * 6); o.wz -= dz * 1.2; o.h += (g.h + 60 - o.h) * Math.min(1, dt * 6); }
      if (!o.done && o.z < 40 && o.z > -40) collide(s, k, o, lane);
      place(s, k, o);
      return true;
    });
    drawTrack(s, k);
  },
});

// ───────────── projection, track, trains ─────────────
// sc = perspective at distance z; p.s = screen px per world unit there; y = where height 0 (the rails) lands on screen
const proj = (s, z) => { const g = s.g, sc = F / (F + Math.max(-F * 0.75, z)); return { sc, s: sc * Z, y: g.horizon + (g.ground - g.horizon) * sc + g.camH * Z * sc }; };
const P3 = (s, k, lx, z, h) => { const p = proj(s, z); return { x: k.cx + lx * LANE * p.s, y: p.y - h * p.s }; };

function place(s, k, o) {
  const p = proj(s, o.z);
  o.img.x = k.cx + o.lane * LANE * p.s; o.img.y = p.y - (o.h || 0) * p.s;
  o.img.setScale(o.base * p.s);
  o.img.setDepth(400 - o.z / 20);
  o.img.setAlpha(o.z > 2800 ? Math.max(0, (3600 - o.z) / 800) : 1); // fade in from the haze
  o.img.setVisible(!o.got && o.z > -60); // never a giant sprite at the bottom edge
}

/** Height of what is under lane `lane` at distance z: 0 (rails), a ramp slope, or a train roof. */
function surface(s, lane, z) {
  let h = 0;
  for (const o of s.g.objs) {
    if (o.kind !== 'train' || Math.round(o.lane) !== lane) continue;
    if (z >= o.z - 10 && z <= o.z + o.len) h = TH;
    else if (o.ramp && z >= o.z - RAMP && z < o.z) h = Math.max(h, (TH * (z - (o.z - RAMP))) / RAMP);
  }
  return h;
}
const trainBody = (s, lane) => s.g.objs.some((o) => o.kind === 'train' && Math.round(o.lane) === lane && o.z < 50 && o.z + o.len > -50);

function drawTrain(s, k, o) {
  const c = CONTENT.train, gr = o.gfx, zn = -F * 0.6, z0 = o.z, z1 = o.z + o.len;
  gr.clear();
  const d = 400 - Math.max(zn, z1) / 20; gr.setDepth(d); o.img.setDepth(d + 0.01); // the far end decides: things on the roof draw on top
  gr.setAlpha(z0 > 2800 ? Math.max(0, (3600 - z0) / 800) : 1);
  const hw = TW / 2 / LANE, xl = o.lane - hw, xr = o.lane + hw, a0 = Math.max(zn, z0), a1 = Math.max(zn, z1);
  const Q = (pts, col, a) => { gr.fillStyle(col, a == null ? 1 : a); gr.fillPoints(pts.map(([lx, z, h]) => P3(s, k, lx, z, h)), true); };
  const side = o.lane < -0.1 ? xr : o.lane > 0.1 ? xl : null; // the inner side faces the camera
  const span = (zA, zB, f) => { const u0 = Math.max(a0, zA), u1 = Math.min(a1, zB); if (u1 > u0) f(u0, u1); };
  if (a1 > a0) {
    for (let i = 0; i < o.cars; i++) {
      const cz0 = z0 + i * (CAR + GAP), cz1 = cz0 + CAR;
      if (side != null) {
        span(cz0, cz1, (u0, u1) => { Q([[side, u0, 0], [side, u1, 0], [side, u1, TH], [side, u0, TH]], c.body); Q([[side, u0, 0], [side, u1, 0], [side, u1, TH * 0.12], [side, u0, TH * 0.12]], c.dark); Q([[side, u0, TH * 0.78], [side, u1, TH * 0.78], [side, u1, TH * 0.83], [side, u0, TH * 0.83]], c.stripe); });
        for (let w = 0; w < 4; w++) { const wz0 = cz0 + 70 + (w * (CAR - 140)) / 4, wz1 = wz0 + (CAR - 140) / 4 - 46; span(wz0, wz1, (u0, u1) => { Q([[side, u0, TH * 0.38], [side, u1, TH * 0.38], [side, u1, TH * 0.7], [side, u0, TH * 0.7]], c.window); Q([[side, u0, TH * 0.56], [side, u1, TH * 0.56], [side, u1, TH * 0.68], [side, u0, TH * 0.68]], c.glow, 0.35); }); }
      }
      span(cz0, cz1, (u0, u1) => {
        Q([[xl, u0, TH], [xr, u0, TH], [xr, u1, TH], [xl, u1, TH]], c.roof);
        Q([[o.lane - 0.2, u0, TH], [o.lane + 0.2, u0, TH], [o.lane + 0.2, u1, TH], [o.lane - 0.2, u1, TH]], c.roofLine);
        [[xl, xl + 0.06], [xr - 0.06, xr]].forEach(([e0, e1]) => Q([[e0, u0, TH], [e1, u0, TH], [e1, u1, TH], [e0, u1, TH]], c.roofEdge));
      });
      [0.22, 0.62].forEach((f) => span(cz0 + CAR * f, cz0 + CAR * f + 90, (u0, u1) => Q([[o.lane - 0.28, u0, TH], [o.lane + 0.28, u0, TH], [o.lane + 0.28, u1, TH], [o.lane - 0.28, u1, TH]], c.vent))); // roof vents
      if (i > 0 && side != null) span(cz0 - GAP, cz0, (u0, u1) => Q([[side, u0, TH * 0.1], [side, u1, TH * 0.1], [side, u1, TH * 0.9], [side, u0, TH * 0.9]], 0x1a1424));
    }
  }
  if (z0 <= zn + 40 && a1 > a0) Q([[xl, a0, 0], [xr, a0, 0], [xr, a0, TH], [xl, a0, TH]], c.dark); // the cut end near the camera is solid
  if (o.ramp && z0 > zn) { // yellow ramp up to the roof; it hides the front from this camera
    const r0 = o.z - RAMP, b0 = Math.max(zn, r0), hb = (TH * (b0 - r0)) / RAMP;
    if (side != null) Q([[side, b0, 0], [side, z0, 0], [side, z0, TH], [side, b0, hb]], 0x8a6410);
    Q([[xl, b0, hb], [xr, b0, hb], [xr, z0, TH], [xl, z0, TH]], 0xffc93c);
    for (let t = 0; t < 6; t++) { const za = r0 + ((t + 0.3) * RAMP) / 6, zb = za + RAMP / 14; if (za < b0) continue; Q([[xl, za, (TH * (za - r0)) / RAMP], [xr, za, (TH * (za - r0)) / RAMP], [xr, zb, (TH * (zb - r0)) / RAMP], [xl, zb, (TH * (zb - r0)) / RAMP]], 0x2a1a00, 0.8); }
  }
  const showFront = !o.ramp && z0 > zn + 40;
  if (!o.ramp && z0 > zn + 40) Q([[xl, z0, 0], [xr, z0, 0], [xr, z0, TH], [xl, z0, TH]], c.dark); // solid front behind the art (no gaps at its edges)
  o.img.setVisible(showFront);
  if (showFront) { const p = proj(s, z0); o.img.setPosition(k.cx + o.lane * LANE * p.s, p.y).setDisplaySize(TW * 1.1 * p.s, TH * 1.04 * p.s).setAlpha(gr.alpha); }
  if (o.lamp) { o.lamp.setVisible(showFront); if (showFront) { const p = proj(s, z0); o.lamp.setPosition(k.cx + o.lane * LANE * p.s, p.y - TH * 0.25 * p.s).setScale(p.s * (2 + Math.sin(s.k.time * 16) * 0.4)).setDepth(d + 0.02); } }
}

/** A train front reaching the player plane: a head-on crash unless you are up on the roof (ramp, jump, jetpack). */
function trainStep(s, k, o, lane) {
  const g = s.g;
  if (o.frontDone || o.z > 30) return;
  o.frontDone = true;
  if (Math.round(o.lane) !== lane || g.h >= TH - 45 || g.pu.jetpack > 0) return;
  crash(s, k, o);
}

function drawTrack(s, k) {
  const g = s.g, t = g.track; t.clear();
  const zf = 4200, zn = -300, off = (g.dist * 10) % 140;
  const P = (lx, z, h = 0) => P3(s, k, lx, z, h);
  t.fillStyle(0x221a2c, 1); t.fillPoints([P(-2.1, zf), P(2.1, zf), P(2.1, zn), P(-2.1, zn)], true); // sidewalks
  t.fillStyle(0x3a2f2a, 1); t.fillPoints([P(-1.75, zf), P(1.75, zf), P(1.75, zn), P(-1.75, zn)], true);
  // oncoming trains light their lane red
  g.objs.forEach((o) => { if (o.v && o.z > 0 && o.z < 3400) { t.fillStyle(0xff2244, 0.16 + Math.sin(k.time * 14) * 0.08); t.fillPoints([P(o.lane - 0.48, 0), P(o.lane + 0.48, 0), P(o.lane + 0.48, o.z), P(o.lane - 0.48, o.z)], true); } });
  for (let z = zn - off + 140; z < zf; z += 140) { const l = P(-1.6, z), r = P(1.6, z), p = proj(s, z); t.fillStyle(0x5a4030, Math.min(1, p.sc * 2.5)); t.fillRect(l.x, l.y - 9 * p.s, r.x - l.x, 18 * p.s); }
  [-1, 0, 1].forEach((lane) => [-0.32, 0.32].forEach((o) => { const n = P(lane + o, zn), f = P(lane + o, zf); t.lineStyle(7, 0xb8c2d8, 1); t.lineBetween(n.x, n.y, f.x, f.y); }));
  [-1.75, 1.75].forEach((lx) => { const n = P(lx, zn), f = P(lx, zf); t.lineStyle(10, lx < 0 ? 0xff3bb8 : 0x3fd8ff, 0.9); t.lineBetween(n.x, n.y, f.x, f.y); });
  // city blocks on both sides, far to near: inner wall with windows and a neon sign, then the front face
  const SEG = 560, ws = g.dist * 10, first = Math.floor((ws + zn) / SEG), last = Math.floor((ws + zf) / SEG);
  for (let i = last; i >= first; i--) {
    const z0 = i * SEG - ws, z1 = z0 + SEG - 60;
    [-1, 1].forEach((side) => {
      const r = hash(i * 2 + (side > 0 ? 1 : 0)); if (r < 0.12) return; // an alley now and then
      const hgt = 520 + r * 900, xin = side * 2.15, xout = side * 4.6, pal = CONTENT.city[Math.floor(r * 97) % CONTENT.city.length];
      const u0 = Math.max(zn, z0), u1 = Math.max(zn, z1); if (u1 <= u0) return;
      const Qd = (pts, col, a) => { t.fillStyle(col, a == null ? 1 : a); t.fillPoints(pts.map(([lx, z, h]) => P(lx, z, h)), true); };
      Qd([[xin, u0, 0], [xin, u1, 0], [xin, u1, hgt], [xin, u0, hgt]], pal[0]);
      for (let fl = 1; fl * 120 < hgt - 60; fl++) for (let w = 0; w < 4; w++) { // windows, some lit
        if (hash(i * 131 + fl * 17 + w * 7 + side) < 0.45) continue;
        const wz0 = z0 + 50 + w * ((SEG - 160) / 4), wz1 = wz0 + (SEG - 160) / 4 - 40; if (wz1 <= zn) continue;
        Qd([[xin, Math.max(zn, wz0), fl * 120], [xin, wz1, fl * 120], [xin, wz1, fl * 120 + 60], [xin, Math.max(zn, wz0), fl * 120 + 60]], hash(i + fl + w) < 0.3 ? 0x6cf2ff : 0xffcf6a, 0.75);
      }
      if (r > 0.5) Qd([[xin, Math.max(zn, z0 + 120), hgt * 0.55], [xin, Math.max(zn, z0 + 420), hgt * 0.55], [xin, Math.max(zn, z0 + 420), hgt * 0.55 + 70], [xin, Math.max(zn, z0 + 120), hgt * 0.55 + 70]], pal[2], 0.9); // neon sign
      if (z0 > zn) Qd([[xin, z0, 0], [xout, z0, 0], [xout, z0, hgt], [xin, z0, hgt]], pal[1]);
    });
  }
  // neon lamp posts between the track and the buildings (speed feeling), far ones first
  const poff = (g.dist * 10) % 420;
  for (let z = zf - ((zf + poff) % 420); z > zn + 60; z -= 420) {
    const p = proj(s, z); if (p.sc < 0.08) continue;
    [-1.95, 1.95].forEach((lx, i) => { const base = P(lx, z), hgt = 380 * p.s; t.lineStyle(Math.max(2, 9 * p.s), 0x2a2140, 1); t.lineBetween(base.x, base.y, base.x, base.y - hgt); t.fillStyle(i ? 0x3fd8ff : 0xff3bb8, 0.9); t.fillCircle(base.x, base.y - hgt, Math.max(2, 16 * p.s)); t.fillStyle(i ? 0x3fd8ff : 0xff3bb8, 0.18); t.fillCircle(base.x, base.y - hgt, Math.max(4, 46 * p.s)); });
  }
}
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }; // stable per block

function drawPowerHud(s, k) {
  const g = s.g, G = g.puG; G.clear(); let i = 0;
  for (const id in g.pu) {
    const on = g.pu[id] > 0, ic = g.puIcons[id]; ic.setVisible(on); if (!on) continue;
    const y = 290 + i * 54, x = k.W - 230; ic.setPosition(x, y);
    G.fillStyle(0x000000, 0.5); G.fillRoundedRect(x + 30, y - 9, 170, 18, 9); G.fillStyle(0x6cf2ff, 1); G.fillRoundedRect(x + 30, y - 9, Math.max(18, 170 * (g.pu[id] / g.puMax[id])), 18, 9);
    i++;
  }
}

// ───────────── spawning ─────────────
const KEYS = { barrier: 'ob-barrier', banner: 'ob-banner', coin: 'coin', magnet: 'pu-magnet', jetpack: 'pu-jetpack', board: 'pu-board', sneakers: 'pu-sneakers', x2: 'pu-x2', box: 'pu-box' };
const SIZES = { barrier: 190, banner: 230, coin: 64, magnet: 90, jetpack: 100, board: 110, sneakers: 100, x2: 90, box: 100, letter: 96 };
const PICKUPS = ['magnet', 'jetpack', 'board', 'sneakers', 'x2', 'box'];

function obj(s, k, kind, lane, wz, extra) {
  const g = s.g, key = kind === 'letter' ? `lt-${extra.ch}` : k.art(KEYS[kind]) || k.shape(kind === 'coin' ? 'circle' : 'square', 64, kind === 'coin' ? 0xffd84d : 0xff3b5c);
  const img = s.add.image(-999, -999, key).setOrigin(0.5, 1);
  const o = { kind, lane, wz, z: wz, h: 0, img, base: SIZES[kind] / Math.max(img.width, img.height), ...extra };
  if (kind !== 'barrier' && kind !== 'banner') o.h = o.h || 50;
  if (kind !== 'coin' && kind !== 'barrier' && kind !== 'banner') k.tween({ targets: img, angle: { from: -8, to: 8 }, yoyo: true, repeat: -1, duration: 500 });
  g.objs.push(o); return o;
}

function train(s, k, lane, wz, cars, extra = {}) {
  const g = s.g, img = s.add.image(-999, -999, k.art('ob-train') || k.shape('square', 64, 0xc8203a)).setOrigin(0.5, 1);
  const o = { kind: 'train', lane, wz, z: wz, h: 0, cars, len: cars * CAR + (cars - 1) * GAP, img, gfx: s.add.graphics(), ...extra };
  if (o.v) { o.lamp = s.add.image(-999, -999, 'fx-lamp').setBlendMode('ADD'); k.after(300, () => k.sfx('warning', { pitch: 0.6 })); }
  g.objs.push(o); return o;
}

function destroyObj(o) { o.img.destroy(); if (o.gfx) o.gfx.destroy(); if (o.lamp) o.lamp.destroy(); }

function coinLine(s, k, lane, wz, n, arc, h0 = 50) { for (let i = 0; i < n; i++) obj(s, k, 'coin', lane, wz + i * 110, { h: h0 + (arc ? Math.sin((i / Math.max(1, n - 1)) * Math.PI) * 190 : 0) }); }

/** True when nothing static sits in `lane` between world z a and b (an oncoming train needs an empty lane). */
const laneClear = (s, lane, a, b) => !s.g.objs.some((o) => Math.round(o.lane) === lane && o.wz + (o.len || 0) > a && o.wz < b && o.kind !== 'coin');

const lanes3 = [-1, 0, 1];
// chunk kinds with weights and the first tier they appear at (tier = every 350 distance units)
const CHUNKS = [
  ['barrier', 10, 0], ['mixed', 8, 0], ['trains', 22, 0], ['corridor', 14, 0], ['staircase', 8, 1], ['jumpAll', 7, 0],
  ['slideAll', 5, 2], ['oncoming', 8, 1], ['roofRun', 6, 1], ['pickup', 8, 0], ['letter', 4, 0],
];

function spawnChunk(s, k) {
  const g = s.g, z = g.nextZ, free = k.pick(lanes3), other = lanes3.filter((l) => l !== free);
  const tier = Math.min(4, Math.floor(g.dist / 350)), pool = CHUNKS.filter((c) => tier >= c[2]);
  let r = k.rand() * pool.reduce((a, c) => a + c[1], 0), kind = pool[0][0];
  for (const c of pool) { r -= c[1]; if (r <= 0) { kind = c[0]; break; } }
  let len = 600;
  if (kind === 'barrier') { obj(s, k, 'barrier', k.pick(other), z); coinLine(s, k, free, z - 200, 5); }
  else if (kind === 'mixed') { obj(s, k, 'banner', other[0], z); obj(s, k, 'barrier', other[1], z); coinLine(s, k, free, z - 200, 5); }
  else if (kind === 'trains') { // one with a ramp (climb it: hats on the roof), one plain, one free lane
    const ramped = k.pick(other), plain = other.find((l) => l !== ramped), cars = k.randInt(2, 3);
    train(s, k, ramped, z + RAMP, cars, { ramp: true });
    coinLine(s, k, ramped, z + RAMP + 120, Math.floor((cars * CAR) / 150), false, TH + 50);
    train(s, k, plain, z + RAMP + k.rand(-150, 450), k.randInt(1, 3));
    coinLine(s, k, free, z, 6);
    len = RAMP + cars * (CAR + GAP);
  } else if (kind === 'corridor') { // long trains on both sides, the middle lane is a coin street with a hurdle
    const cars = k.randInt(2, 3); [-1, 1].forEach((l) => train(s, k, l, z + k.rand(0, 200), cars));
    coinLine(s, k, 0, z + 100, 8); obj(s, k, k.chance(0.5) ? 'barrier' : 'banner', 0, z + cars * CAR * 0.6);
    len = cars * (CAR + GAP);
  } else if (kind === 'staircase') { // ramp → roof → hop to the next roof in the next lane
    const a = k.pick([-1, 1]), b2 = 0;
    train(s, k, a, z + RAMP, 2, { ramp: true }); train(s, k, b2, z + RAMP + CAR * 1.4, 2);
    coinLine(s, k, a, z + RAMP + 100, 8, false, TH + 50); coinLine(s, k, b2, z + RAMP + CAR * 1.4 + 100, 8, false, TH + 50);
    len = RAMP + CAR * 1.4 + 2 * (CAR + GAP);
  } else if (kind === 'jumpAll') { lanes3.forEach((l) => obj(s, k, 'barrier', l, z)); coinLine(s, k, free, z - 330, 7, true); }
  else if (kind === 'slideAll') { lanes3.forEach((l) => obj(s, k, 'banner', l, z)); coinLine(s, k, free, z - 200, 4); }
  else if (kind === 'oncoming') { // an oncoming train: its lane glows red, get out of it
    const l = [free, ...other].find((x) => laneClear(s, x, z - 1800, z + 1900));
    if (l != null) { train(s, k, l, z + 1500, 1, { v: 380 + tier * 50 }); lanes3.filter((x) => x !== l).forEach((x, i) => coinLine(s, k, x, z + i * 300, 4)); }
    len = 900;
  } else if (kind === 'roofRun') { // all three lanes blocked, only the ramp gets you through
    const ramped = k.pick(lanes3);
    lanes3.forEach((l) => train(s, k, l, z + RAMP + (l === ramped ? 0 : k.rand(80, 300)), l === ramped ? 3 : 2, { ramp: l === ramped }));
    coinLine(s, k, ramped, z + 60, 5, false, 60); coinLine(s, k, ramped, z + RAMP + 200, 12, false, TH + 50);
    len = RAMP + 3 * (CAR + GAP);
  } else if (kind === 'pickup') { obj(s, k, k.pick(PICKUPS), free, z, { h: 70 }); obj(s, k, 'barrier', other[0], z); train(s, k, other[1], z - 200, 2); coinLine(s, k, free, z + 200, 4); len = 2 * CAR; }
  else { // a letter of the word, sometimes up on a roof
    const ch = CONTENT.word[g.letters.length % CONTENT.word.length];
    if (k.chance(0.5)) { train(s, k, free, z + RAMP, 2, { ramp: true }); obj(s, k, 'letter', free, z + RAMP + 700, { ch, h: TH + 70 }); len = RAMP + 2 * (CAR + GAP); }
    else { obj(s, k, 'letter', free, z, { ch, h: 70 }); obj(s, k, 'barrier', k.pick(other), z); }
  }
  g.nextZ += len + Math.max(200, 420 - tier * 50) + k.rand(0, 200);
}

/** Guided first run: when a tutorial obstacle is close, the world slows down and an arrow shows the move. */
function coachStep(s, k) {
  const g = s.g, t = g.tut[g.tutStep]; if (!t) return;
  const z = t.wz - g.dist * 10;
  if (!t.shown && z < 900) { t.shown = true; t.h = k.coach(t.id, t.text, { arrow: t.move === 'side' ? 'right' : t.move, y: k.H * 0.42, ms: 6000 }); if (t.h) g.speedScale = 0.18; }
  if (z < -40 || t.ok) { if (t.h) t.h.done(); g.speedScale = 1; g.tutStep++; }
}

function setPose(s, k, key, f) {
  const g = s.g, tex = k.art(key); if (!tex || g.hero.texture.key === tex) return;
  g.hero.setTexture(tex); g.hero.setScale(g.heroScale * f);
}

// ───────────── controls, hits, the chase ─────────────
function act(s, k, dir) {
  const g = s.g; if (g.phase !== 'run') return;
  const t = g.tut[g.tutStep]; if (t && t.shown && (t.move === dir || (t.move === 'side' && (dir === 'left' || dir === 'right')))) t.ok = true;
  const floor = surface(s, Math.round(g.x / LANE), 0), grounded = g.h <= floor + 2 && g.pu.jetpack <= 0;
  if (dir === 'left' || dir === 'right') {
    const to = g.lane + (dir === 'left' ? -1 : 1);
    if (to < -1 || to > 1) { k.squash(g.hero, { x: 0.9, y: 1.05 }); return; }
    if (g.pu.jetpack <= 0 && g.h < TH - 45 && trainBody(s, to)) return sideBump(s, k, dir); // into the side of a train
    g.lane = to; k.sfx('whoosh', { pitch: 1.6 });
  } else if (dir === 'up' && grounded) {
    g.vy = g.pu.sneakers > 0 ? 1850 : 1350; g.h += 0.01; g.slide = 0; k.stat('jump');
    k.sfx('jump', { pitch: g.pu.sneakers > 0 ? 0.8 : 1 }); k.squash(g.hero, { x: 0.86, y: 1.18 });
    if (g.pu.sneakers > 0) k.ring(g.hero.x, g.hero.y, 0xff5c7a, 90, 260);
  } else if (dir === 'down') { if (!grounded && g.pu.jetpack <= 0) g.vy = -2400; g.slide = 0.75; k.sfx('dash'); }
}

function collide(s, k, o, lane) {
  const g = s.g;
  if (o.kind === 'coin') { if (Math.abs(o.lane - g.x / LANE) < 0.5 && Math.abs((o.h || 0) - g.h - 40) < 130) take(s, k, o); return; }
  if (Math.round(o.lane) !== lane) return;
  o.done = true;
  if (o.kind === 'letter') { if (Math.abs(o.h - g.h - 60) < 160) letter(s, k, o); else o.done = false; return; }
  if (PICKUPS.includes(o.kind)) { if (Math.abs(o.h - g.h - 60) < 160) { o.got = true; powerUp(s, k, o.kind); } else o.done = false; return; }
  if (g.pu.jetpack > 0 || g.invuln > 0) return;
  const hit = (o.kind === 'barrier' && g.h < 70) || (o.kind === 'banner' && g.slide <= 0 && g.h < 200);
  if (!hit) { k.addScore(25 * g.mult); if (k.chance(0.35)) k.popText(g.hero.x, g.hero.y - 200, k.pick(['NICE!', 'SMOOTH', 'EZ']), { size: 30, color: '#6cf2ff' }); return; }
  knock(s, k, o);
  if (shield(s, k)) return;
  if (g.danger > 0) return caught(s, k, o.kind);
  stumble(s, k, k.pick(CONTENT.copy.stumble));
}

function knock(s, k, o) { k.tween({ targets: o.img, angle: k.pick([-70, 70]), alpha: 0, y: o.img.y - 80, duration: 380, onComplete: () => o.img.setVisible(false) }); o.got = true; k.burst(o.img.x, o.img.y - 60, { color: [0xff3b5c, 0xffffff], count: 14 }); }

/** The hoverboard eats one crash. */
function shield(s, k) {
  const g = s.g; if (g.pu.board <= 0) return false;
  g.pu.board = 0; g.invuln = 1.4; powerEnd(s, k, 'board');
  k.shake(0.02, 240); k.sfx('explode'); k.burst(g.hero.x, g.hero.y, { color: [0xff5ca8, 0x6cf2ff, 0xffffff], count: 26, speed: 520 });
  k.popText(k.cx, g.horizon + 160, 'BOARD SAVED YOU!', { size: 46, color: '#6cf2ff' }); k.mark('shield');
  return true;
}

function stumble(s, k, label) {
  const g = s.g;
  g.danger = CONTENT.chase.window; g.invuln = 0.9; g.speed *= 0.85;
  k.shake(0.02, 260); k.flash(0xff2244, 150); k.sfx('hit', { pitch: 0.7 }); k.sfx('warning'); k.mark('stumble', label);
  k.popText(k.cx, g.horizon + 140, label, { size: 52, color: '#ff5c7a' });
  k.popText(k.cx, g.horizon + 210, `don't get hit for ${CONTENT.chase.window} s!`, { size: 26, color: '#ffffff', hold: 900 });
}

function escaped(s, k) { const g = s.g; k.popText(k.cx, g.horizon + 160, k.pick(CONTENT.copy.escaped), { size: 46, color: '#7dff9a' }); k.sfx('power', { pitch: 1.4 }); k.mark('escaped'); }

function crash(s, k, o) { // head-on into a train front: thrown up onto its roof, and POPCAT is on you
  const g = s.g; if (g.invuln > 0) return;
  if (shield(s, k)) { g.h = TH; g.vy = 300; return; }
  if (g.danger > 0) return caught(s, k, 'train');
  k.hitstop(110); k.shake(0.035, 380); k.sfx('boom', { pitch: 1.2 });
  g.h = TH + 30; g.vy = 420; k.squash(g.hero, { x: 1.3, y: 0.7 });
  stumble(s, k, k.pick(CONTENT.copy.crash));
}

function sideBump(s, k, dir) {
  const g = s.g; g.x += (dir === 'left' ? -1 : 1) * 70; // bounce off and back to the old lane
  k.sfx('thud'); k.shake(0.012, 150);
  if (g.invuln > 0 || shield(s, k)) return;
  if (g.danger > 0) return caught(s, k, 'side');
  stumble(s, k, 'BUMP!');
}

function caught(s, k, what) {
  const g = s.g; if (g.phase !== 'run') return;
  if (k.test.god) { g.invuln = 1.2; k.mark('hit', what); return; }
  g.phase = 'caught'; k.shake(0.04, 600); k.sfx('boom', { pitch: 0.7 });
  k.tween({ targets: g.hero, angle: -360, duration: 400 }); // crash flip
  const face = s.add.image(k.cx, k.H, k.art('chaser-front') || 'coin1').setOrigin(0.5, 1).setDepth(900).setScale(0.2);
  k.tween({ targets: face, scale: (k.H * 0.55) / face.height, duration: 450, ease: 'Back.easeOut' });
  k.after(900, () => k.over({
    title: 'CAUGHT!', reason: `${CONTENT.copy.caught} ${Math.floor(g.dist / 4)} m · ${g.hats} hats`,
    share: `POPCAT caught me after ${Math.floor(g.dist / 4)} m in ${CONTENT.copy.title}. Can you run further?`,
    revive: { text: CONTENT.revive, then: () => { // clear the track ahead, POPCAT falls back, run on
      face.destroy(); g.hero.angle = 0; g.danger = 0; g.invuln = 2.5; g.h = 0; g.vy = 0;
      g.objs = g.objs.filter((o) => { if (o.z < 1600) { destroyObj(o); return false; } return true; });
      g.phase = 'run'; k.announce('RUN!', 'second chance', { size: 70, hold: 600 });
    } },
  }));
}

function take(s, k, o) {
  const g = s.g; o.got = true; o.done = true; g.hats++; g.coinText.setText(String(g.hats));
  k.earn(1); k.stat('hats'); g.score += 10 * g.mult * (g.pu.x2 > 0 ? 2 : 1);
  k.sfx('coin', { pitch: 1 + (g.hats % 8) * 0.06 }); if (g.hats % 25 === 0) k.popText(g.hero.x, g.hero.y - 220, `${g.hats} HATS!`, { size: 40, color: '#ffd84d' });
}

function letter(s, k, o) {
  const g = s.g, word = CONTENT.word; o.got = true; g.letters += o.ch;
  k.sfx('power', { pitch: 1.2 }); k.ring(g.hero.x, g.hero.y - 80, 0xffd23f, 160);
  g.wordText.forEach((t, i) => t.setColor(i < g.letters.length ? '#ffd23f' : '#5d5478'));
  k.squash(g.wordText[g.letters.length - 1], { x: 1.5, y: 1.5, ms: 120 });
  if (g.letters.length >= word.length) {
    g.letters = ''; k.stat('word'); k.earn(100); g.hats += 100; g.coinText.setText(String(g.hats));
    k.announce(`${word}!`, '+100 hats', { color: '#ffd23f', hold: 900 }); k.burst(k.cx, g.horizon + 200, { color: [0xffd23f, 0xff5ca8], count: 40, speed: 600 });
    k.after(900, () => g.wordText.forEach((t) => t.setColor('#5d5478')));
  }
}

function powerUp(s, k, kind) {
  const g = s.g; k.sfx('power'); k.ring(g.hero.x, g.hero.y - 80, 0x6cf2ff, 200); k.stat('power'); k.mark('powerup', kind);
  if (kind === 'box') { // mystery box: hats or a random power-up
    const r = k.rand();
    if (r < 0.5) { const n = k.pick([25, 50, 100]); k.earn(n); g.hats += n; g.coinText.setText(String(g.hats)); k.popText(g.hero.x, g.hero.y - 220, `+${n} HATS!`, { size: 46, color: '#ffd84d' }); }
    else powerUp(s, k, k.pick(['magnet', 'board', 'sneakers', 'x2']));
    return;
  }
  g.pu[kind] = g.puMax[kind];
  const label = { magnet: 'MAGNET!', jetpack: 'JETPACK!', board: 'HOVERBOARD!', sneakers: 'SUPER SNEAKERS!', x2: '2× SCORE!' }[kind];
  k.popText(g.hero.x, g.hero.y - 220, label, { size: 46, color: '#ffb43c' });
  if (kind === 'jetpack') { g.h = Math.max(g.h, 1); for (let i = 0; i < 20; i++) obj(s, k, 'coin', [-1, 0, 1][Math.floor(i / 7) % 3], g.dist * 10 + 500 + i * 160, { h: TH + 210 }); }
}

function powerEnd(s, k, id) {
  const g = s.g; g.pu[id] = 0;
  if (id === 'jetpack') { g.vy = 0; g.invuln = 1; k.announce('LANDING', null, { size: 50, hold: 500, sound: 'whoosh' }); }
}

// ───────────── generated helper textures ─────────────
function makeArt(s, k) {
  [...new Set(CONTENT.word)].forEach((ch) => k.texture(`lt-${ch}`, 112, 112, (c, w) => {
    const gr = c.createRadialGradient(w * 0.4, w * 0.35, 4, w / 2, w / 2, w / 2); gr.addColorStop(0, '#fff6c4'); gr.addColorStop(0.6, '#ffd23f'); gr.addColorStop(1, '#c78a00');
    c.fillStyle = gr; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 5, 0, Math.PI * 2); c.fill(); c.lineWidth = 6; c.strokeStyle = '#7a4a00'; c.stroke();
    c.fillStyle = '#4a1d6e'; c.font = `64px "${k.fontFamily}", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, w / 2, w / 2 + 4);
  }));
  k.texture('fx-danger', 180, 320, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, h * 0.62); gr.addColorStop(0, 'rgba(255,30,70,0)'); gr.addColorStop(1, 'rgba(255,30,70,0.85)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  k.texture('fx-lamp', 128, 128, (c, w) => { const gr = c.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,250,200,1)'); gr.addColorStop(0.3, 'rgba(255,220,120,0.6)'); gr.addColorStop(1, 'rgba(255,200,80,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, w); });
}
