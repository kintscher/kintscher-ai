// FUSE ARENA foundation v0 (hand-made): Archero-style room raid. This file has two parts:
//   CONTENT: everything a game director (later: the AI) changes per coin: hero, enemies, rooms, boss, abilities, copy.
//   ENGINE:  rooms, doors, movement, stand-still auto-shooting, enemy behaviours, telegraphed attacks, bosses,
//            level-up cards with rarities, special rooms (bonus, rug pull, dev wallet), HP, juice, music per phase.
// Controls: drag anywhere = joystick. Standing still = auto-shoot the nearest enemy (Archero's core tension).

// ───────────────────────────── CONTENT (the director's part) ─────────────────────────────
const CONTENT = {
  hero: { name: 'SUPER INU', art: 'coin0', hp: 120, speed: 380, atkEvery: 0.48, dmg: 12, bolt: 0xffe14d, trail: 0xff3b3b },
  copy: { kill: ['BONKED', 'REKT', 'NGMI', 'SOLD'], death: 'Super Inu got rugged.', win: 'RAID CLEARED', boss: 'THE BEAR MARKET' },
  enemies: {
    paper:   { name: 'Paper Hand', kind: 'walker',  hp: 26,  speed: 95,  dmg: 14, size: 82,  color: 0xf4efe2, xp: 1 },
    jeet:    { name: 'Jeet',       kind: 'dasher',  hp: 30,  speed: 70,  dmg: 18, size: 76,  color: 0xff5ca8, xp: 2 },
    fud:     { name: 'FUD Bat',    kind: 'shooter', hp: 24,  speed: 80,  dmg: 12, size: 78,  color: 0x9b6bff, xp: 2 },
    bear:    { name: 'Bear Brute', kind: 'brute',   hp: 95,  speed: 55,  dmg: 26, size: 128, color: 0x8a4b2a, xp: 5 },
    rugmage: { name: 'Rug Mage',   kind: 'mage',    hp: 46,  speed: 0,   dmg: 12, size: 90,  color: 0xd83b52, xp: 4 },
    bags:    { name: 'Bag Holder', kind: 'spawner', hp: 80,  speed: 0,   dmg: 10, size: 110, color: 0x4fbf6a, xp: 5 },
  },
  rooms: [ // 10 rooms: enemies + obstacles (normalized 0..1 inside the room) + special rules
    { enemies: ['paper', 'paper', 'paper', 'paper'], obstacles: [] },
    { enemies: ['paper', 'paper', 'jeet', 'jeet'], obstacles: [['crate', 0.25, 0.45], ['crate', 0.75, 0.45]] },
    { special: 'pump', title: 'PUMP ROOM', sub: 'Golden enemies. Triple XP. Go go go.', enemies: ['paper', 'paper', 'jeet', 'paper', 'paper', 'jeet'], obstacles: [] },
    { enemies: ['fud', 'fud', 'paper', 'paper', 'jeet'], obstacles: [['candle', 0.5, 0.38], ['crate', 0.2, 0.6], ['crate', 0.8, 0.6]] },
    { boss: 'minijeet', title: 'MINI BOSS', sub: 'THE GIANT JEET', enemies: [], obstacles: [['candle', 0.2, 0.35], ['candle', 0.8, 0.35]] },
    { enemies: ['bear', 'fud', 'fud', 'paper'], obstacles: [['crate', 0.5, 0.5]] },
    { special: 'rug', title: 'RUG PULL!', sub: 'Watch your step.', enemies: ['rugmage', 'jeet', 'jeet', 'paper', 'paper'], obstacles: [] },
    { enemies: ['bags', 'fud', 'bear', 'jeet'], obstacles: [['candle', 0.3, 0.42], ['candle', 0.7, 0.42], ['crate', 0.5, 0.62]] },
    { special: 'devwallet', title: 'DEV WALLET', sub: 'Unlocked. Pick your reward.', enemies: [], obstacles: [] },
    { boss: 'bearmarket', title: 'BOSS', sub: 'THE BEAR MARKET', enemies: [], obstacles: [['candle', 0.18, 0.3], ['candle', 0.82, 0.3], ['candle', 0.18, 0.7], ['candle', 0.82, 0.7]] },
  ],
  bosses: {
    minijeet:   { name: 'THE GIANT JEET', hp: 420, size: 270, color: 0xff3d8f, speed: 70, attacks: ['dash3', 'ring', 'dash3', 'summon:jeet'], phase2: ['dash3', 'clones', 'ring', 'dash3'] },
    bearmarket: { name: 'THE BEAR MARKET', hp: 1300, size: 360, color: 0x6e3216, speed: 55, attacks: ['ring', 'charge', 'spiral', 'summon:paper', 'slam', 'ring', 'charge'], phase2: ['candles', 'charge', 'spiral', 'slam', 'candles', 'ring'], chainLabel: true },
  },
  abilities: [ // id, title, desc, rarity, apply(h)
    ['multishot', 'MULTISHOT', 'Fire a 2nd bolt right after', 'epic'],
    ['front', 'FRONT BOLT +1', '+1 bolt side by side', 'rare'],
    ['diagonal', 'DIAGONAL BOLTS', '+2 bolts at an angle', 'rare'],
    ['ricochet', 'RICOCHET', 'Bolts bounce to the next enemy', 'epic'],
    ['pierce', 'PIERCE', 'Bolts go through enemies', 'rare'],
    ['bouncy', 'BOUNCY WALLS', 'Bolts bounce off walls', 'common'],
    ['fire', 'FIRE BONK', 'Hits burn over time', 'rare'],
    ['ice', 'ICE BONK', 'Hits slow enemies', 'rare'],
    ['chain', 'LIGHTNING', 'Hits zap 2 nearby enemies', 'epic'],
    ['orbit', 'ORBIT PUPS', 'Two shiba pups circle you', 'epic'],
    ['speed', 'ATTACK SPEED', 'Shoot 25% faster', 'common'],
    ['crit', 'CRIT +15%', 'Crits deal triple damage', 'common'],
    ['hp', 'DIAMOND PAWS', '+40 max HP and heal 40', 'common'],
    ['dodge', 'ZOOMIES', '+15% move speed, +10% dodge', 'common'],
    ['laser', 'LASER EYES', 'Every 4 s: a beam at the nearest enemy', 'legendary'],
    ['shield', 'CAPE SHIELD', 'Block one hit every 6 s', 'legendary'],
  ],
  maxStacks: { multishot: 2, front: 4, diagonal: 2, ricochet: 3, pierce: 1, bouncy: 1, fire: 1, ice: 1, chain: 1, orbit: 2, laser: 1, shield: 1 },
  // evolutions: own both parts and the next level-up offers the evolved form (the build goal)
  evolutions: [
    { id: 'flamelance', title: 'EVO: FLAME LANCE', desc: 'Fire + Pierce: huge burning bolts', needs: { fire: 1, pierce: 1 } },
    { id: 'storm', title: 'EVO: STORM PUPS', desc: 'Lightning + Orbit: pups zap everything', needs: { chain: 1, orbit: 1 } },
    { id: 'gigabeam', title: 'EVO: 100× LASER', desc: 'Laser + Crit: a beam every 2 s, double damage', needs: { laser: 1, crit: 1 } },
    { id: 'barrage', title: 'EVO: BULL RUN', desc: 'Front ×2 + Multishot: +2 bolts, 20% faster', needs: { front: 2, multishot: 1 } },
  ],
  chapters: { hpPerChapter: 0.4, wavesPerChapter: 1 }, // a clear unlocks the next chapter: tougher, one more wave per room
  revive: 'HODL: back with 50% HP. Free, once per raid.',
};

// ───────────────────────────── ENGINE ─────────────────────────────
FUSE.game({
  title: 'SUPER INU: RUG RAID',
  tagline: '10 rooms. One Bear Market. Save the chart.',
  hint: 'Drag to move. Stand still to shoot.',
  // meta: Archero-style permanent upgrades bought with coins from raids, plus the chapter progress on the home screen
  meta: {
    currency: { name: 'COINS', icon: 'gem-gold' },
    upgrades: [
      { id: 'atk', title: 'ATTACK', desc: '+8% damage', icon: 'ic-crit', cost: [20, 45, 70, 95, 120, 150, 180, 210] },
      { id: 'hp', title: 'HEALTH', desc: '+15 max HP', icon: 'ic-hp', cost: [20, 45, 70, 95, 120, 150, 180, 210] },
      { id: 'spd', title: 'ATTACK SPEED', desc: '+5% attack speed', icon: 'ic-speed', cost: [20, 45, 70, 95, 120, 150, 180, 210] },
    ],
    line: (saved) => `CHAPTER ${saved.chapter || 1} · BEST ROOM ${saved.best || 0}/${CONTENT.rooms.length}`,
  },
  controls: 'stick',
  keys: "WASD / arrows move · stand still to shoot",
  font: 'luckiest',
  background: 0x0c1430,
  music: 'drive',

  create(s, k) {
    makeArt(s, k);
    const R = { x0: 40, x1: k.W - 40, y0: 310, y1: k.H - 50 }; // a 70 px wall face sits above y0 (2.5D)
    const h = CONTENT.hero;
    s.g = {
      R, room: 0, phase: 'fight', enemies: [], shots: [], bullets: [], gems: [], obstacles: [], hazards: [], fx: [], orbs: [],
      hero: null, still: 0, atkT: 0, level: 1, xp: 0, need: 3, kills: 0, wave: 0, waves: 0, waveT: 0, chests: [], chapter: 1, chMul: 1, specialXpMul: 1, door: null, transition: false,
      st: { hp: h.hp, maxHp: h.hp, speed: h.speed, atkEvery: h.atkEvery, dmg: h.dmg, multishot: 0, front: 0, diagonal: 0, ricochet: 0, pierce: 0, bouncy: 0, fire: 0, ice: 0, chain: 0, orbit: 0, crit: 0.05, dodge: 0, laser: 0, shield: 0, flame: 0, storm: 0, giga: 0 },
      taken: {}, invuln: 0, shieldT: 0, laserT: 2, boss: null, coins: 0,
      shadows: s.add.graphics().setDepth(4),
      bars: s.add.graphics().setDepth(40),
      floor: k.art('floor')
        ? s.add.tileSprite(k.cx, (R.y0 + R.y1) / 2, R.x1 - R.x0, R.y1 - R.y0, k.art('floor')).setTileScale(0.7).setDepth(-20) // generated floor tile
        : s.add.image(k.cx, (R.y0 + R.y1) / 2, 'arena-floor').setDepth(-20),
      walls: s.add.graphics().setDepth(-10),
    };
    const g = s.g;
    if (!k.art('floor')) g.floor.setDisplaySize(R.x1 - R.x0, R.y1 - R.y0);
    g.heroKey = k.art('hero') || CONTENT.hero.art; // generated hero, or the coin logo
    g.hero = s.add.image(k.cx, R.y1 - 90, g.heroKey).setDepth(20);
    setupLights(s, k);
    if (k.art('hero')) g.hero.setScale(150 / g.hero.height); else g.hero.setDisplaySize(92, 92);
    g.hero.r = 34; g.foot = k.art('hero') ? 70 : 44; // where the feet are: shadow and HP bar go there
    g.heroRing = s.add.ellipse(g.hero.x, g.hero.y + g.foot, 70, 20, 0x000000, 0.35).setDepth(5);
    k.trail(g.hero, { color: CONTENT.hero.trail, size: 36, every: 45, alpha: 0.35 });
    lit(g, g.floor); lit(g, g.walls); // the hero stays unlit: its art is already lit, and the hero light would wash it out
    // HUD
    g.hpBar = k.bar(40, 150, 300, 22, { color: 0x4cff7a });
    g.hpText = k.hud(k.text(190, 151, '', { size: 18, color: '#ffffff', stroke: null }));
    g.xpBar = k.bar(380, 150, k.W - 420, 14, { color: 0x6cf2ff }).set(0);
    g.lvText = k.hud(k.text(k.W - 40, 186, 'LV 1', { size: 24, color: '#6cf2ff', originX: 1 }));
    g.roomText = k.hud(k.text(40, 190, 'ROOM 1/10', { size: 22, color: '#ffe14d', originX: 0 }));
    g.strip = k.hud(s.add.graphics(), 1000);
    g.coinText = k.hud(k.text(k.W - 40, 222, '🪙 0', { size: 22, color: '#ffd84d', originX: 1, stroke: null }));
    g.owned = []; // ability icons along the wall face
    g.ring = k.hud(s.add.circle(0, 0, 66).setStrokeStyle(4, 0xffffff, 0.22).setVisible(false), 900);
    g.knob = k.hud(s.add.circle(0, 0, 24, 0xffffff, 0.2).setVisible(false), 900);
    drawWalls(s, k, false);
    updateHud(s, k);
    drawStrip(s, k);
    g.phase = 'camp';
  },

  start(s, k) { // permanent upgrades (bought on the home screen) apply to this raid
    const g = s.g;
    g.st.dmg *= 1 + k.level('atk') * 0.08; g.st.maxHp += k.level('hp') * 15; g.st.hp = g.st.maxHp; g.st.atkEvery *= Math.pow(0.95, k.level('spd'));
    g.chapter = Math.max(1, k.saved.chapter || 1); g.chMul = 1 + (g.chapter - 1) * CONTENT.chapters.hpPerChapter;
    if (g.chapter > 1) g.floor.setTint(0xffd0c0);
    updateHud(s, k); g.phase = 'fight'; enterRoom(s, k, 0);
    k.after(700, () => offerAbilities(s, k, ['rare', 'epic'], 'PICK YOUR START')); // a build from second one
  },

  // FUSE playtest robot (?auto=1): kite away from close enemies and bullets, stand still to shoot, walk to the door.
  autopilot(s, k) {
    const g = s.g, h = g.hero;
    if (g.phase === 'door') {
      const wall = g.obstacles.find((o) => o.y < h.y && Math.abs(h.x - o.x) < o.w / 2 + h.r + 6 && h.y - o.y < o.h / 2 + 140);
      if (wall) return { x: h.x < wall.x ? -1 : 1, y: 0.15 }; // step around the obstacle first
      return { x: (k.cx - h.x) / 120, y: -1 };
    }
    let dx = 0, dy = 0;
    for (const e of g.enemies) { if (!e.alive) continue; const d = k.dist(e, h); if (d < 240 + e.r) { dx += (h.x - e.x) / d; dy += (h.y - e.y) / d; } }
    for (const b of g.bullets) { const d = k.dist(b, h); if (d < 130) { dx += (h.x - b.x) / d * 1.5; dy += (h.y - b.y) / d * 1.5; } }
    if (Math.hypot(dx, dy) < 0.4) {
      const alive = g.enemies.filter((e) => e.alive);
      if (alive.length && !alive.some((e) => clearShot(g, h, e))) { const t = nearest(alive, h); return { x: (t.x - h.x) / 200, y: (t.y - h.y) / 200 }; } // nobody in sight: reposition
      return { x: 0, y: 0 };
    }
    dx += (k.cx - h.x) / 600; dy += ((g.R.y0 + g.R.y1) / 2 - h.y) / 600; // drift back to the middle, away from corners
    return { x: dx, y: dy };
  },

  update(s, k, dt) {
    const g = s.g, h = g.hero, st = g.st, R = g.R;
    if (g.transition || g.phase === 'camp') return;
    // movement (joystick in screen space) with obstacle collision
    const stick = k.input.stick, o = k.input.stickOrigin, mag = Math.hypot(stick.x, stick.y);
    g.ring.setVisible(!!o); g.knob.setVisible(!!o);
    if (o) { g.ring.setPosition(o.x, o.y); g.knob.setPosition(o.x + stick.x * 66, o.y + stick.y * 66); }
    const slow = g.hazards.some((z) => z.kind === 'pit' && inRect(h, z)) ? 0.5 : 1;
    h.x += stick.x * st.speed * slow * dt; h.y += stick.y * st.speed * slow * dt;
    collide(s, h, h.r);
    if (mag > 0.1) { g.still = 0; h.setFlipX(stick.x < 0); h.rotation = Math.sin(k.time * 18) * 0.08; }
    else { g.still += dt; h.rotation = 0; }
    g.heroRing.setPosition(h.x, h.y + g.foot);
    h.setDepth(10 + h.y / 100); // 2.5D: lower on screen = in front
    g.invuln -= dt; g.shieldT -= dt;
    h.setAlpha(g.invuln > 0 && Math.sin(k.time * 40) < 0 ? 0.4 : 1);

    // shoot when standing still (Archero's rule)
    g.atkT -= dt;
    if (g.still > 0.06 && g.atkT <= 0 && g.enemies.length && g.phase === 'fight') {
      const t = target(g, h);
      if (t) { g.atkT = st.atkEvery; volley(s, k, Math.atan2(t.y - (t.z || 0) - h.y, t.x - h.x)); for (let m = 1; m <= st.multishot; m++) k.after(110 * m, () => { const t2 = target(g, h); if (t2) volley(s, k, Math.atan2(t2.y - (t2.z || 0) - h.y, t2.x - h.x)); }); }
    }
    // laser eyes
    if (st.laser && g.phase === 'fight' && (g.laserT -= dt) <= 0) { g.laserT = st.giga ? 2 : 4; laser(s, k); }
    // storm pups: each pup zaps the nearest enemy now and then
    if (st.storm && g.phase === 'fight' && (g.stormT = (g.stormT || 0) - dt) <= 0) { g.stormT = 1.1; g.orbs.forEach((p) => { const t = nearest(g.enemies.filter((e) => k.dist(e, p) < 320), p); if (t) { zap(s, k, p, t); hit(s, k, t, st.dmg * 0.9, false, '#9fe8ff'); } }); }
    // orbit pups
    g.orbs.forEach((p, i) => { const a = k.time * 3.6 + (i * Math.PI * 2) / g.orbs.length; p.setPosition(h.x + Math.cos(a) * 110, h.y + Math.sin(a) * 110); p.rotation += dt * 6; g.enemies.forEach((e) => { if (e.alive && k.dist(p, e) < e.r + 22 && !(e.orbCd > 0)) { e.orbCd = 0.35; hit(s, k, e, st.dmg * 0.8, false); } }); });

    // hero shots
    g.shots = g.shots.filter((b) => {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.x < R.x0 || b.x > R.x1 || b.y < R.y0 || b.y > R.y1 || blocked(g, b)) {
        if (st.bouncy && b.bounces < 2) { b.bounces++; if (b.x < R.x0 || b.x > R.x1) b.vx *= -1; else b.vy *= -1; b.x = k.clamp(b.x, R.x0 + 2, R.x1 - 2); b.y = k.clamp(b.y, R.y0 + 2, R.y1 - 2); b.rotation = Math.atan2(b.vy, b.vx) + Math.PI / 2; }
        else { k.burst(b.x, b.y, { color: CONTENT.hero.bolt, count: 5, speed: 160, size: 6 }); b.destroy(); return false; }
      }
      for (const e of g.enemies) {
        if (!e.alive || b.hitSet.has(e)) continue;
        if (Math.hypot(b.x - e.x, b.y - (e.y - (e.z || 0))) < e.r + 12) { // hit where the body is drawn (flyers are up in the air)
          b.hitSet.add(e); hit(s, k, e, st.dmg * b.mul, true);
          if (st.ricochet > 0 && b.rico < st.ricochet) { const n = nearest(g.enemies.filter((x) => !b.hitSet.has(x)), b); if (n) { b.rico++; const a = Math.atan2(n.y - b.y, n.x - b.x); b.vx = Math.cos(a) * 1100; b.vy = Math.sin(a) * 1100; b.rotation = a + Math.PI / 2; continue; } }
          if (!st.pierce) { b.life = 0; break; }
        }
      }
      if (b.life <= 0) { b.destroy(); return false; }
      return true;
    });

    // enemies + boss
    g.enemies.forEach((e) => { if (e.alive) { think(s, k, e, dt); e.setDepth(10 + e.y / 100 + (e.isBoss ? 0.5 : 0)); lift(e); } });
    g.gems.forEach(lift);
    moveLights(s, k);
    g.enemies = g.enemies.filter((e) => e.alive || (e.destroy(), false));

    // enemy bullets
    g.bullets = g.bullets.filter((b) => {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; b.rotation += dt * 6;
      if (b.life <= 0 || b.x < R.x0 - 20 || b.x > R.x1 + 20 || b.y < R.y0 - 20 || b.y > R.y1 + 20 || blocked(g, b)) { b.destroy(); return false; }
      if (k.dist(b, h) < h.r + b.r) { hurtHero(s, k, b.dmg, b.src); b.destroy(); return false; }
      return true;
    });

    // hazards (rug pull spikes)
    g.hazards.forEach((z) => { if (z.kind === 'spikes' && z.active && inRect(h, z)) hurtHero(s, k, 16, 'Spikes from the rug pull.'); });

    // gems: magnet + collect
    g.gems = g.gems.filter((gem) => {
      const d = k.dist(gem, h), pull = g.phase !== 'fight' ? 2200 : 220;
      if (d < pull) { const a = Math.atan2(h.y - gem.y, h.x - gem.x), v = g.phase !== 'fight' ? 1400 : 700; gem.x += Math.cos(a) * v * dt; gem.y += Math.sin(a) * v * dt; }
      if (d < 40) { gem.destroy(); gainXp(s, k, gem.value); return false; }
      return true;
    });

    // waves: the next one comes when two or fewer are left, or after 8 s
    if (g.phase === 'fight' && !g.pending && g.wave < g.waves) { g.waveT += dt; if (g.enemies.filter((e) => e.alive).length <= 1 || g.waveT > 12) spawnWave(s, k); }
    // chests from elites: walk over to open
    g.chests = g.chests.filter((c) => { if (k.dist(c, h) < 70) { openChest(s, k, c); return false; } return true; });
    // room clear → door
    if (g.phase === 'fight' && !g.enemies.length && !g.pending && g.wave >= g.waves) roomCleared(s, k);
    if (g.phase === 'door' && g.door && Math.abs(h.x - k.cx) < 70 && h.y < R.y0 + 70) nextRoom(s, k);
    drawBars(s, k);
  },
});

// ───────────── rooms ─────────────
function enterRoom(s, k, i) {
  const g = s.g, room = CONTENT.rooms[i], R = g.R;
  g.room = i; g.phase = 'fight'; g.specialXpMul = 1; g.door = null;
  g.obstacles.forEach((o) => o.destroy()); g.obstacles = [];
  g.hazards.forEach((z) => z.img?.destroy()); g.hazards = [];
  g.roomText.setText(`ROOM ${i + 1}/${CONTENT.rooms.length}`); drawStrip(s, k);
  drawWalls(s, k, false);
  g.floor.setTint(room.special === 'pump' ? 0xffe9a0 : room.boss ? 0xffb0b0 : 0xffffff);
  for (const [kind, nx, ny] of room.obstacles) {
    const o = s.add.image(R.x0 + nx * (R.x1 - R.x0), R.y0 + ny * (R.y1 - R.y0), kind === 'crate' ? 'ob-crate' : 'ob-candle').setDepth(10);
    o.w = kind === 'crate' ? 84 : 56; o.h = kind === 'crate' ? 84 : 130; g.obstacles.push(o);
    o.setDepth(10 + (o.y + o.h / 2) / 100); // sorts with the units by its base
    lit(g, o, true);
    o.setScale(0); k.tween({ targets: o, scale: 1, duration: 260, ease: 'Back.easeOut', delay: 80 });
  }
  const chap = g.chapter > 1 ? `CHAPTER ${g.chapter} · ` : '';
  if (room.boss) { k.setStage(i + 1, '⚠ WARNING', `${room.sub} INCOMING`); k.flash(0xff2244, 220); k.sfx('warning'); }
  else if (room.title) k.setStage(i + 1, room.title, room.sub);
  else k.setStage(i + 1, `${chap}ROOM ${i + 1}`, null);
  g.wave = 0; g.waveT = 0; g.waves = room.boss || room.special === 'devwallet' ? 0 : (i < 3 ? 3 : 5) + (g.chapter - 1) * CONTENT.chapters.wavesPerChapter;
  k.music(room.boss === 'bearmarket' ? 'tense' : room.boss ? 'chip' : 'drive');
  if (room.boss) { g.pending = true; k.after(1500, () => { spawnBoss(s, k, room.boss); g.pending = false; }); return; }
  if (room.special === 'devwallet') { g.phase = 'wait'; k.after(700, () => devWallet(s, k)); return; }
  g.pending = true; k.after(450, () => { g.pending = false; }); // the update loop sends the waves
  if (room.special === 'pump') g.specialXpMul = 3;
  if (room.special === 'rug') k.after(5000, () => rugPull(s, k));
}

/** One wave of the room: its enemy list (+1 paper hand per extra wave); from room 3 the first wave has an elite. */
function spawnWave(s, k) {
  const g = s.g, room = CONTENT.rooms[g.room], n = ++g.wave; g.waveT = 0; g.pending = true;
  const list = room.enemies.concat(Array(n - 1).fill(n > 3 ? 'jeet' : 'paper')); // each wave is a bit bigger
  if (g.waves > 1) { k.popText(k.cx, g.R.y0 + 90, `WAVE ${n}/${g.waves}`, { size: 44, color: n === g.waves ? '#ff9aa8' : '#ffe14d', hold: 500 }); if (n > 1) k.sfx('warning', { pitch: 1.3 }); }
  const eliteAt = n === g.waves && g.room >= 3 && g.room % 2 === 1 && !room.special ? k.randInt(0, list.length - 1) : -1; // an elite (and its chest) every other room, in the last wave
  list.forEach((id, j) => k.after(j * 120, () => { const e = spawnEnemy(s, k, id); if (room.special === 'pump') goldify(k, e); if (j === eliteAt && id !== 'bags') elite(s, k, e); }));
  k.after(list.length * 120 + 60, () => { g.pending = false; });
}

/** Elites: bigger, glowing, 3× HP; they drop a chest. */
function elite(s, k, e) {
  e.elite = true; e.hp *= 3; e.maxHp = e.hp; e.base *= 1.45; e.r *= 1.4;
  e.glow = s.add.circle(e.x, e.y, e.r * 1.5, 0xffe14d, 0.18).setStrokeStyle(4, 0xffe14d, 0.8).setDepth(4);
  s.tweens.add({ targets: e.glow, scale: 1.15, yoyo: true, repeat: -1, duration: 400 });
  k.popText(e.x, e.y - 90, 'ELITE!', { size: 34, color: '#ffe14d' });
}

function openChest(s, k, c) {
  k.sfx('levelup'); k.burst(c.x, c.y, { color: [0xffe14d, 0xffffff], count: 40, speed: 600, size: 14 }); k.ring(c.x, c.y, 0xffe14d, 220, 500);
  const rays = s.add.image(c.x, c.y, 'chest-rays').setDepth(19).setBlendMode('ADD').setTint(0xffe14d).setScale(0.2);
  k.tween({ targets: rays, scale: 0.9, angle: 90, alpha: 0, duration: 900, onComplete: () => rays.destroy() });
  c.destroy(); k.mark('chest');
  k.after(400, () => offerAbilities(s, k, ['rare', 'epic', 'legendary'], 'CHEST!'));
}

function roomCleared(s, k) {
  const g = s.g;
  if (g.room === CONTENT.rooms.length - 1) return; // the boss decides the end
  g.phase = 'door';
  drawWalls(s, k, true);
  k.sfx('win'); k.popText(k.cx, g.R.y0 + 120, 'ROOM CLEAR', { size: 52, color: '#7dff9a', hold: 500 });
  g.door = s.add.text(k.cx, g.R.y0 + 30, '▲', { fontSize: '54px', color: '#7dff9a' }).setOrigin(0.5).setDepth(30);
  k.tween({ targets: g.door, y: g.R.y0 + 14, yoyo: true, repeat: -1, duration: 380 });
  g.hazards.forEach((z) => { z.active = false; z.img?.setAlpha(0.25); });
}

function nextRoom(s, k) {
  const g = s.g;
  g.transition = true; g.door?.destroy(); g.door = null;
  k.sfx('whoosh');
  const fade = k.hud(s.add.rectangle(k.cx, k.cy, k.W, k.H, 0x000000, 0), 1500);
  k.tween({ targets: fade, fillAlpha: 1, duration: 220, onComplete: () => {
    g.hero.setPosition(k.cx, g.R.y1 - 90); g.shots.forEach((b) => b.destroy()); g.shots = []; g.bullets.forEach((b) => b.destroy()); g.bullets = [];
    enterRoom(s, k, g.room + 1);
    k.tween({ targets: fade, fillAlpha: 0, duration: 260, onComplete: () => { fade.destroy(); g.transition = false; } });
  } });
}

function rugPull(s, k) {
  const g = s.g, R = g.R;
  if (g.phase !== 'fight') return;
  k.sfx('warning'); k.announce('RUG PULL!', 'The floor got pulled. Avoid the spikes.', { color: '#ff5c7a', sound: 'explode', hold: 1100 });
  k.shake(0.025, 500); k.flash(0xff2244, 200);
  // the carpet slides off and spike strips appear in a pattern (they blink before they hurt)
  const carpet = s.add.image(k.cx, (R.y0 + R.y1) / 2, 'rug-carpet').setDepth(-15).setDisplaySize(R.x1 - R.x0 - 60, (R.y1 - R.y0) * 0.7);
  k.tween({ targets: carpet, x: k.W + 500, angle: 25, duration: 700, ease: 'Cubic.easeIn', onComplete: () => carpet.destroy() });
  const rows = [0.3, 0.52, 0.74];
  rows.forEach((ny, i) => {
    const gapAt = k.randInt(0, 2), w = (R.x1 - R.x0) / 3;
    for (let c = 0; c < 3; c++) {
      if (c === gapAt) continue;
      const z = { kind: 'spikes', x: R.x0 + c * w + w / 2, y: R.y0 + ny * (R.y1 - R.y0), w: w - 16, h: 44, active: false };
      z.img = s.add.image(z.x, z.y, 'hz-spikes').setDisplaySize(z.w, z.h).setDepth(2).setAlpha(0.3);
      k.tween({ targets: z.img, alpha: 0.9, yoyo: true, repeat: 3, duration: 140, onComplete: () => { z.active = g.phase === 'fight'; z.img.setAlpha(1); } });
      g.hazards.push(z);
    }
  });
  g.enemies.forEach((e) => { e.stun = 0.8; k.squash(e, { x: 1.3, y: 0.7 }); }); // they got rugged too
  k.mark('rugpull');
}

function devWallet(s, k) {
  const g = s.g;
  const epic = pickAbilities(k, 1, ['epic', 'legendary'])[0];
  const leg = pickAbilities(k, 1, ['legendary'])[0];
  k.choose([
    { title: 'HEAL 50%', desc: 'Back to fighting shape', rarity: 'common', icon: 'ic-heal' },
    { title: epic[1], desc: epic[2], rarity: epic[3], icon: `ic-${epic[0]}` },
    { title: 'DEVIL DEAL', desc: `Sell 25% max HP for ${leg[1]}`, rarity: 'legendary', icon: 'ic-devil', color: 0xff3b5c },
  ], (i) => {
    if (i === 0) { g.st.hp = Math.min(g.st.maxHp, g.st.hp + g.st.maxHp * 0.5); k.popText(g.hero.x, g.hero.y - 70, '+HP', { color: '#4cff7a' }); }
    else if (i === 1) applyAbility(s, k, epic);
    else { g.st.maxHp = Math.round(g.st.maxHp * 0.75); g.st.hp = Math.min(g.st.hp, g.st.maxHp); k.flash(0xff2244, 200); k.sfx('boom', { pitch: 0.6 }); applyAbility(s, k, leg); k.mark('devil'); }
    updateHud(s, k); g.phase = 'fight'; g.enemies = []; roomCleared(s, k);
  }, { title: 'DEV WALLET', sub: 'The dev left the keys. Take one.' });
}

// ───────────── enemies ─────────────
function spawnEnemy(s, k, id, at) {
  const g = s.g, d = CONTENT.enemies[id], R = g.R;
  let x, y, tries = 0;
  do { x = k.rand(R.x0 + 60, R.x1 - 60); y = k.rand(R.y0 + 60, R.y0 + (R.y1 - R.y0) * 0.6); tries++; } while (tries < 20 && (k.dist({ x, y }, g.hero) < 300 || blocked(g, { x, y, r: d.size / 2 })));
  if (at) { x = at.x; y = at.y; }
  const e = s.add.image(x, y, k.art(`en-${id}`) || `en-${id}`).setDepth(15);
  Object.assign(e, { id, def: d, kind: d.kind, alive: true, hp: d.hp * (1 + s.g.room * 0.08) * s.g.chMul, r: d.size * 0.36, t: k.rand(0.8, 1.8), state: 'idle', stun: 0, slow: 0, burn: 0, burnT: 0, vx: 0, vy: 0, baseY: y });
  e.maxHp = e.hp; e.base = k.art(`en-${id}`) ? (d.size * 1.3) / Math.max(e.width, e.height) : d.size / e.width; // show at the defined size
  e.z = d.kind === 'shooter' ? 55 : 0; // FUD bats fly: drawn above their shadow
  lit(g, e, true);
  e.setScale(0); k.tween({ targets: e, scale: e.base, duration: 260, ease: 'Back.easeOut' });
  k.burst(x, y, { color: d.color, count: 10, speed: 200, size: 10 });
  g.enemies.push(e);
  return e;
}
function goldify(k, e) { e.setTint(0xffd84d); e.gold = true; e.hp *= 0.8; }

function spawnBoss(s, k, id) {
  const g = s.g, b = CONTENT.bosses[id], R = g.R;
  const e = s.add.image(k.cx, R.y0 + 220, k.art(`boss-${id}`) || `boss-${id}`).setDepth(16);
  Object.assign(e, { id, def: b, kind: 'boss', isBoss: true, alive: true, hp: b.hp * g.chMul, maxHp: b.hp * g.chMul, r: b.size * 0.38, t: 1.6, step: 0, state: 'idle', stun: 0, slow: 0, burn: 0, burnT: 0, vx: 0, vy: 0, base: k.art(`boss-${id}`) ? (b.size * 1.35) / Math.max(e.width, e.height) : b.size / e.width });
  e.setScale(0); k.tween({ targets: e, scale: e.base, duration: 600, ease: 'Bounce.easeOut' });
  k.shake(0.03, 600); k.sfx('explode'); k.flash(b.color, 220);
  g.boss = e; g.enemies.push(e); e.z = 0; lit(g, e, true);
  const label = b.chainLabel && k.coins[0]?.chain.marketCap ? `HP = ${k.coins[0].symbol} MCAP $${k.fmt(k.coins[0].chain.marketCap)}` : '';
  g.bossBar = k.bar(70, R.y0 + 22, k.W - 140, 26, { color: 0xff3b5c, depth: 1100 });
  g.bossName = k.hud(k.text(k.cx, R.y0 + 64, `${b.name}${label ? ' · ' + label : ''}`, { size: 24, color: '#ff9aa8' }), 1100);
  k.mark('boss', b.name);
}

function think(s, k, e, dt) {
  const g = s.g, h = g.hero;
  if (e.burn > 0) { e.burn -= dt; e.burnT -= dt; if (e.burnT <= 0) { e.burnT = 0.5; hit(s, k, e, g.st.dmg * 0.35, false, '#ff9a3c'); if (!e.alive) return; } }
  e.slow = Math.max(0, e.slow - dt);
  if (e.stun > 0) { e.stun -= dt; return; }
  const sp = (e.slow > 0 ? 0.5 : 1);
  const toHero = Math.atan2(h.y - e.y, h.x - e.x), dist = k.dist(e, h);
  const contact = () => { if (dist < e.r + h.r - 6) hurtHero(s, k, e.def.dmg, `A ${e.def.name} got you.`); };
  e.t -= dt * sp;
  if (e.isBoss) return bossThink(s, k, e, dt * sp, toHero, dist, contact);
  switch (e.kind) {
    case 'walker':
      e.x += Math.cos(toHero) * e.def.speed * sp * dt; e.y += Math.sin(toHero) * e.def.speed * sp * dt;
      e.setScale(e.base * (1 + Math.sin(k.time * 9 + e.y) * 0.05), e.base * (1 - Math.sin(k.time * 9 + e.y) * 0.05));
      collide(s, e, e.r); contact(); break;
    case 'dasher':
      if (e.state === 'idle') { e.x += Math.cos(toHero) * e.def.speed * 0.6 * sp * dt; e.y += Math.sin(toHero) * e.def.speed * 0.6 * sp * dt; collide(s, e, e.r); if (e.t <= 0) { e.state = 'aim'; e.t = 0.65; e.aim = toHero; e.line = telegraphLine(s, e, e.aim, 520); } }
      else if (e.state === 'aim') { if (e.t <= 0) { e.line?.destroy(); e.state = 'dash'; e.t = 0.42; k.sfx('dash', { pitch: 1.3 }); } }
      else if (e.state === 'dash') { e.x += Math.cos(e.aim) * 980 * sp * dt; e.y += Math.sin(e.aim) * 980 * sp * dt; if (collide(s, e, e.r) || e.t <= 0) { e.state = 'idle'; e.t = k.rand(1.4, 2.2); } }
      contact(); break;
    case 'shooter':
      e.x += Math.cos(k.time * 1.4 + e.baseY) * 70 * sp * dt; e.y = e.baseY + Math.sin(k.time * 2.2 + e.x * 0.01) * 26; e.z = 55 + Math.sin(k.time * 5 + e.baseY) * 10;
      if (e.t <= 0) { e.t = 1.7; charge(s, k, e, () => shoot(s, k, e, Math.atan2(h.y - e.y, h.x - e.x), 360, 1)); }
      contact(); break;
    case 'brute':
      if (e.state === 'idle') { e.x += Math.cos(toHero) * e.def.speed * sp * dt; e.y += Math.sin(toHero) * e.def.speed * sp * dt; collide(s, e, e.r); if (dist < 230 && e.t <= 0) { e.state = 'slam'; e.t = 0.75; e.zone = telegraphCircle(s, e.x, e.y, 170); k.squash(e, { x: 0.8, y: 1.25, ms: 300 }); } }
      else if (e.state === 'slam' && e.t <= 0) { e.zone.destroy(); e.state = 'idle'; e.t = 2.2; k.shake(0.018, 220); k.sfx('thud'); k.ring(e.x, e.y, 0xff6a3c, 170, 260); if (k.dist(e, h) < 170 + h.r) hurtHero(s, k, e.def.dmg, 'A Bear Brute slammed you.'); }
      contact(); break;
    case 'mage':
      if (e.t <= 0) {
        e.t = 3; k.tween({ targets: e, alpha: 0, scale: 0.4, duration: 220, onComplete: () => {
          const R = g.R; e.x = k.rand(R.x0 + 80, R.x1 - 80); e.y = k.rand(R.y0 + 80, R.y0 + (R.y1 - R.y0) * 0.55); collide(s, e, e.r);
          k.tween({ targets: e, alpha: 1, scale: 1, duration: 220, onComplete: () => charge(s, k, e, () => ring(s, k, e, 8, 260, k.rand(Math.PI))) });
        } });
      }
      contact(); break;
    case 'spawner':
      e.setScale(e.base * (1 + Math.sin(k.time * 4) * 0.04));
      if (e.t <= 0 && (e.spawned || 0) < 6 && g.enemies.filter((x) => x.fromBags).length < 4) { e.t = 3.4; e.spawned = (e.spawned || 0) + 2; /* capped: the room must end */ k.squash(e, { x: 1.25, y: 0.8 }); k.sfx('pop'); for (let i = 0; i < 2; i++) { const m = spawnEnemy(s, k, 'paper', { x: e.x + (i ? 50 : -50), y: e.y + 40 }); m.fromBags = true; m.hp *= 0.6; } }
      contact(); break;
  }
  keepInside(g, e);
}

function bossThink(s, k, e, dt, toHero, dist, contact) {
  const g = s.g, b = e.def, h = g.hero, enraged = e.hp < e.maxHp * 0.5;
  if (enraged && !e.enraged) { e.enraged = true; e.step = 0; e.setTint(0xff8080); k.announce('PHASE 2', 'New attacks. Faster. Hold on.', { color: '#ff5c7a', sound: 'warning', hold: 900 }); k.shake(0.03, 500); }
  const rate = enraged ? 1.45 : 1;
  if (e.state === 'idle') {
    e.x += Math.cos(toHero) * b.speed * dt; e.y += Math.sin(toHero) * b.speed * 0.5 * dt; collide(s, e, e.r);
    e.setScale(e.base * (1 + Math.sin(k.time * 3) * 0.03));
    if ((e.t -= dt * (rate - 1)) <= 0) {
      const list = enraged && b.phase2 ? b.phase2 : b.attacks, atk = list[e.step % list.length]; e.step++;
      e.state = 'busy'; e.t = 99;
      bossAttack(s, k, e, atk, enraged, () => { e.state = 'idle'; e.t = (enraged ? 0.9 : 1.5); });
    }
  } else if (e.state === 'charging') {
    e.x += Math.cos(e.aim) * 900 * dt; e.y += Math.sin(e.aim) * 900 * dt;
    if (collide(s, e, e.r) || (e.ct -= dt) <= 0) { e.state = 'busy'; k.shake(0.02, 200); k.sfx('thud', { pitch: 0.7 }); ring(s, k, e, enraged ? 10 : 6, 240, k.rand(Math.PI)); k.after(400, () => e.done?.()); }
  }
  keepInside(g, e);
  contact();
}

function bossAttack(s, k, e, atk, enraged, done) {
  const g = s.g, h = g.hero;
  e.done = done;
  if (atk === 'ring') { charge(s, k, e, () => { ring(s, k, e, enraged ? 20 : 14, 250, k.rand(Math.PI)); k.after(380, () => ring(s, k, e, enraged ? 20 : 14, 250, k.rand(Math.PI))); k.after(700, done); }); }
  else if (atk === 'charge' || atk === 'dash3') {
    const times = atk === 'dash3' ? 3 : 1; let n = 0;
    const one = () => { const a = Math.atan2(h.y - e.y, h.x - e.x); const line = telegraphLine(s, e, a, 900, e.r * 1.4); k.after(enraged ? 420 : 600, () => { line.destroy(); e.aim = a; e.ct = 0.55; e.state = 'charging'; k.sfx('dash', { pitch: 0.8 }); e.done = () => { n++; if (n < times) { e.state = 'busy'; k.after(200, one); } else done(); }; }); };
    one();
  } else if (atk === 'spiral') {
    let n = 0; const total = enraged ? 36 : 26, base = k.rand(Math.PI * 2);
    const tick = () => { if (!e.alive) return; for (let j = 0; j < 2; j++) shoot(s, k, e, base + n * 0.32 + j * Math.PI, 230, 1); n++; if (n < total) k.after(70, tick); else done(); };
    k.sfx('charge'); tick();
  } else if (atk === 'slam') {
    const zone = telegraphCircle(s, e.x, e.y, 260);
    k.tween({ targets: e, z: 170, duration: 380, ease: 'Quad.easeOut', yoyo: true, hold: 40 }); // jumps, lands on the impact
    k.after(800, () => { zone.destroy(); k.shake(0.03, 400); k.sfx('explode', { pitch: 0.8 }); k.ring(e.x, e.y, 0xff6a3c, 260, 320); if (k.dist(e, h) < 260 + h.r) hurtHero(s, k, 30, `${e.def.name} slammed you.`); ring(s, k, e, 16, 200, 0); k.after(400, done); });
  } else if (atk === 'candles') { // red candles crash down on marked spots around you
    k.sfx('warning'); const R = g.R;
    for (let i = 0; i < (enraged ? 7 : 5); i++) {
      const x = k.clamp(h.x + k.rand(-260, 260), R.x0 + 50, R.x1 - 50), y = k.clamp(h.y + k.rand(-260, 260), R.y0 + 60, R.y1 - 40), zone = telegraphCircle(s, x, y, 70);
      k.after(700 + i * 90, () => { zone.destroy(); const c = s.add.image(x, y - 600, 'ob-candle').setDepth(25).setScale(1.3); k.tween({ targets: c, y, duration: 160, ease: 'Quad.easeIn', onComplete: () => { k.shake(0.012, 120); k.burst(x, y, { color: [0xff3b5c, 0xffffff], count: 12 }); if (Math.hypot(h.x - x, h.y - y) < 70 + h.r) hurtHero(s, k, 18, 'Crushed by a red candle.'); k.tween({ targets: c, alpha: 0, duration: 300, onComplete: () => c.destroy() }); } }); });
    }
    k.after(1600, done);
  } else if (atk === 'clones') { // the giant jeet splits off fast copies
    k.sfx('warning'); for (let i = 0; i < 3; i++) k.after(i * 150, () => { if (e.alive) { const c = spawnEnemy(s, k, 'jeet', { x: e.x + k.rand(-120, 120), y: e.y + k.rand(40, 120) }); c.hp *= 0.6; } });
    k.after(800, done);
  } else if (atk.startsWith('summon:')) {
    const id = atk.split(':')[1]; k.sfx('warning');
    for (let i = 0; i < (enraged ? 3 : 2); i++) k.after(i * 160, () => { if (e.alive) spawnEnemy(s, k, id, { x: e.x + k.rand(-160, 160), y: e.y + k.rand(60, 160) }); });
    k.after(700, done);
  } else done();
}

// ───────────── combat ─────────────
function volley(s, k, a) {
  const g = s.g, st = g.st, h = g.hero, angles = [];
  const fronts = 1 + st.front;
  for (let i = 0; i < fronts; i++) angles.push([a, (i - (fronts - 1) / 2) * 22]);
  if (st.diagonal) { angles.push([a - 0.5, 0]); angles.push([a + 0.5, 0]); }
  if (st.diagonal > 1) { angles.push([a - 0.95, 0]); angles.push([a + 0.95, 0]); }
  angles.forEach(([ang, off]) => {
    const ox = Math.cos(ang + Math.PI / 2) * off, oy = Math.sin(ang + Math.PI / 2) * off;
    const b = s.add.image(h.x + ox, h.y + oy, 'fx-bolt').setDepth(18).setBlendMode('ADD');
    Object.assign(b, { vx: Math.cos(ang) * 1100, vy: Math.sin(ang) * 1100, life: 0.9, mul: st.flame ? 1.5 : 1, hitSet: new Set(), rico: 0, bounces: 0, r: st.flame ? 18 : 10 });
    if (st.flame) b.setScale(1.8).setTint(0xff8a2b);
    b.rotation = ang + Math.PI / 2; g.shots.push(b);
  });
  k.sfx('laser', { pitch: 1.4 + k.rand(0.2) });
  k.squash(h, { x: 1.08, y: 0.92, ms: 50 });
}

function hit(s, k, e, base, fromBolt, color) {
  const g = s.g, st = g.st;
  if (!e.alive) return;
  const crit = fromBolt && k.chance(st.crit), dmg = Math.round(base * (crit ? 3 : 1) * (e.gold ? 1.2 : 1));
  e.hp -= dmg;
  k.popText(e.x + k.rand(-20, 20), e.y - e.r, crit ? `${dmg}!` : `${dmg}`, { size: crit ? 40 : 26, color: color || (crit ? '#ffe14d' : '#ffffff'), rise: 60, hold: 120 });
  e.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL); s.time.delayedCall(55, () => { if (!e.active) return; e.setTintMode(Phaser.TintModes.MULTIPLY); if (e.gold) e.setTint(0xffd84d); else if (e.enraged) e.setTint(0xff8080); else e.clearTint(); });
  if (fromBolt) {
    k.sfx('hit', { pitch: 1 + k.rand(0.4) });
    if (st.fire) { e.burn = st.flame ? 4 : 2.5; e.burnT = 0.5; }
    if (st.ice) { e.slow = 1.5; }
    if (st.chain) { g.enemies.filter((x) => x !== e && x.alive && k.dist(x, e) < 260).slice(0, 2).forEach((x) => { zap(s, k, e, x); hit(s, k, x, base * 0.5, false, '#9fe8ff'); }); }
    if (!e.isBoss) { const kb = e.elite ? 8 : 22, a = Math.atan2(e.y - g.hero.y, e.x - g.hero.x); e.x += Math.cos(a) * kb; e.y += Math.sin(a) * kb; }
  }
  if (e.isBoss) g.bossBar?.set(Math.max(0, e.hp / e.maxHp));
  if (e.hp <= 0) kill(s, k, e);
}

function kill(s, k, e) {
  const g = s.g;
  e.alive = false; e.line?.destroy(); e.zone?.destroy(); e.glow?.destroy();
  if (e.elite) { const c = s.add.image(e.x, e.y, 'chest').setDepth(9); c.setScale(0); k.tween({ targets: c, scale: 1, duration: 400, ease: 'Back.easeOut' }); k.tween({ targets: c, y: c.y - 8, yoyo: true, repeat: -1, duration: 500 }); g.chests.push(c); k.popText(e.x, e.y - 70, 'CHEST!', { size: 36, color: '#ffe14d' }); }
  g.kills++;
  const pts = (e.isBoss ? 5000 : e.def.xp * 25) * (e.gold ? 3 : 1);
  k.addScore(pts);
  const gold = (e.isBoss ? 60 : e.def.xp) * (e.gold ? 3 : 1); g.coins += gold; k.earn(gold); g.coinText.setText(`🪙 ${g.coins}`);
  if (k.chance(0.3) && !e.isBoss) k.popText(e.x, e.y - 30, k.pick(CONTENT.copy.kill), { size: 30, color: '#ffe14d' });
  k.burst(e.x, e.y, { color: [e.def.color, 0xffffff], count: e.isBoss ? 120 : 18, speed: e.isBoss ? 1100 : 440, size: e.isBoss ? 24 : 12 });
  const gems = e.isBoss ? 16 : Math.max(1, Math.round(e.def.xp / 2));
  for (let i = 0; i < gems; i++) {
    const gem = s.add.image(e.x + k.rand(-30, 30), e.y + k.rand(-30, 30), e.gold ? 'gem-gold' : 'gem').setDepth(8);
    gem.value = (e.isBoss ? 3 : e.def.xp / gems) * g.specialXpMul * (e.gold ? 1 : 1); g.gems.push(gem);
    gem.z = 0; k.tween({ targets: gem, z: 70 + k.rand(40), duration: 230, ease: 'Quad.easeOut', yoyo: true }); // pops out in an arc
    k.tween({ targets: gem, angle: 360, duration: 1200, repeat: -1 });
  }
  if (e.isBoss) {
    k.hitstop(200); k.slowmo(0.25, 1200); k.shake(0.04, 900); k.flash(0xffffff, 300); k.sfx('explode'); k.ring(e.x, e.y, 0xffe14d, 600, 900);
    g.bullets.forEach((b) => b.destroy()); g.bullets = [];
    g.bossBar?.destroy(); g.bossName?.destroy(); g.boss = null;
    g.enemies.forEach((x) => { if (x !== e && x.alive) kill(s, k, x); });
    if (g.room === CONTENT.rooms.length - 1) k.after(1600, () => { endRun(s, k, true); k.win({ title: CONTENT.copy.win, reason: `Chapter ${g.chapter} cleared · ${g.kills} enemies bonked`, icons: buildIcons(g), share: `${CONTENT.hero.name} cleared chapter ${g.chapter} of ${CONTENT.copy.boss}'s raid. Your turn.` }); });
    else { k.announce('MINI BOSS DOWN', 'Pick a reward', { color: '#7dff9a', sound: 'win', hold: 900 }); k.after(1000, () => offerAbilities(s, k, ['rare', 'epic', 'legendary'])); }
  } else if (g.kills % 6 === 0) k.hitstop(30);
}

function hurtHero(s, k, dmg, why) {
  const g = s.g, st = g.st;
  if (g.invuln > 0 || g.transition) return;
  if (st.dodge && k.chance(st.dodge)) { k.popText(g.hero.x, g.hero.y - 60, 'DODGE', { size: 30, color: '#9fe8ff' }); g.invuln = 0.3; return; }
  if (st.shield && g.shieldT <= 0) { g.shieldT = 6; g.invuln = 0.4; k.ring(g.hero.x, g.hero.y, 0x6cf2ff, 90, 260); k.sfx('select'); k.popText(g.hero.x, g.hero.y - 60, 'BLOCKED', { size: 30, color: '#6cf2ff' }); return; }
  if (!k.test.god) st.hp -= dmg; g.invuln = 0.7;
  k.shake(0.016, 200); k.flash(0xff2244, 120); k.sfx('hit', { pitch: 0.6 });
  k.popText(g.hero.x, g.hero.y - 60, `-${dmg}`, { size: 32, color: '#ff5c7a' });
  k.mark('hurt', why);
  updateHud(s, k);
  if (st.hp <= 0) {
    st.hp = 0; updateHud(s, k); k.burst(g.hero.x, g.hero.y, { color: [0xff3355, 0xffffff], count: 40, speed: 600 }); g.hero.setVisible(false); endRun(s, k, false);
    k.over({
      reason: `${why} Room ${g.room + 1}/${CONTENT.rooms.length} · +${g.coins} coins`, icons: buildIcons(g),
      share: `${CONTENT.hero.name} fell in room ${g.room + 1}/${CONTENT.rooms.length} of ${CONTENT.copy.boss}'s raid. Can you get further?`,
      revive: { text: CONTENT.revive, then: () => { st.hp = Math.round(st.maxHp / 2); g.invuln = 2.5; g.hero.setVisible(true); g.bullets.forEach((b) => b.destroy()); g.bullets = []; updateHud(s, k); k.ring(g.hero.x, g.hero.y, 0x7dff9a, 240); k.announce('HODL!', 'back in the fight', { color: '#7dff9a', hold: 700 }); } },
    });
  }
}

function shoot(s, k, e, a, speed, n) {
  const g = s.g;
  const b = s.add.image(e.x, e.y - (e.z || 0), 'fx-enemy-bullet').setDepth(17);
  Object.assign(b, { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 4, r: 12, dmg: e.isBoss ? 16 : e.def.dmg, src: `Hit by ${e.def.name}.` });
  g.bullets.push(b);
}
function ring(s, k, e, n, speed, off) { for (let i = 0; i < n; i++) shoot(s, k, e, off + (i / n) * Math.PI * 2, speed, 1); k.sfx('boom', { pitch: 1.5 }); k.ring(e.x, e.y, 0xff3b5c, e.r * 2, 260); }
function charge(s, k, e, then) { const c = s.add.circle(e.x, e.y, e.r * 1.4, 0xff3b5c, 0.35).setDepth(14); k.tween({ targets: c, scale: 0.2, alpha: 0.9, duration: 420, onComplete: () => { c.destroy(); if (e.alive) then(); } }); }
function telegraphLine(s, e, a, len, w = 34) { const r = s.add.rectangle(e.x + Math.cos(a) * len / 2, e.y + Math.sin(a) * len / 2, len, w, 0xff3b5c, 0.28).setDepth(3); r.rotation = a; return r; }
function telegraphCircle(s, x, y, r) { const c = s.add.circle(x, y, r, 0xff3b5c, 0.18).setStrokeStyle(4, 0xff3b5c, 0.8).setDepth(3); s.tweens.add({ targets: c, fillAlpha: 0.38, yoyo: true, repeat: -1, duration: 160 }); return c; }
function zap(s, k, a, b) { const l = s.add.line(0, 0, a.x, a.y, b.x, b.y, 0x9fe8ff).setOrigin(0).setLineWidth(5).setDepth(19).setBlendMode('ADD'); k.tween({ targets: l, alpha: 0, duration: 180, onComplete: () => l.destroy() }); }
function laser(s, k) {
  const g = s.g, t = nearest(g.enemies, g.hero); if (!t) return;
  const a = Math.atan2(t.y - g.hero.y, t.x - g.hero.x), len = 1400;
  const beam = s.add.rectangle(g.hero.x + Math.cos(a) * len / 2, g.hero.y + Math.sin(a) * len / 2, len, 26, 0xff2b2b, 0.85).setDepth(19).setBlendMode('ADD'); beam.rotation = a;
  k.sfx('laser', { pitch: 0.6 }); k.shake(0.01, 150);
  g.enemies.forEach((e) => { const dx = e.x - g.hero.x, dy = e.y - g.hero.y, along = dx * Math.cos(a) + dy * Math.sin(a), across = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)); if (along > 0 && across < e.r + 14) hit(s, k, e, g.st.dmg * (g.st.giga ? 6 : 3), false, '#ff6a6a'); });
  k.tween({ targets: beam, alpha: 0, scaleY: 0.2, duration: 260, onComplete: () => beam.destroy() });
}

// ───────────── progression ─────────────
function gainXp(s, k, v) {
  const g = s.g;
  g.xp += v; k.sfx('coin', { pitch: 1 + Math.min(0.6, g.xp / g.need / 2) });
  if (g.xp >= g.need) { g.xp -= g.need; g.level++; g.need = Math.round(g.need * 1.6 + 4); g.lvText.setText(`LV ${g.level}`); k.ring(g.hero.x, g.hero.y, 0x6cf2ff, 180); offerAbilities(s, k); }
  g.xpBar.set(g.xp / g.need);
}

function pickAbilities(k, n, allowed) {
  const weights = { common: 5, rare: 3, epic: 1.6, legendary: 0.6 };
  const pool = CONTENT.abilities.filter((a) => !allowed || allowed.includes(a[3]));
  const out = [];
  while (out.length < n && pool.length) {
    const total = pool.reduce((t, a) => t + weights[a[3]], 0); let r = k.rand(total), i = 0;
    while (r > weights[pool[i][3]]) { r -= weights[pool[i][3]]; i++; }
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}

function offerAbilities(s, k, allowed, title) {
  const g = s.g;
  if (k.state !== 'play') { k.after(300, () => offerAbilities(s, k, allowed, title)); return; }
  const capped = (id) => (g.taken[id] || 0) >= (CONTENT.maxStacks[id] || 99);
  const picks = pickAbilities(k, 6, allowed).filter((a) => !capped(a[0])).slice(0, 3);
  const evo = CONTENT.evolutions.find((v) => !g.taken[`evo:${v.id}`] && Object.entries(v.needs).every(([id, n]) => (g.taken[id] || 0) >= n));
  if (evo) picks[0] = [`evo:${evo.id}`, evo.title, evo.desc, 'legendary']; // the build goal shows up as soon as it is ready
  if (!picks.length) return;
  k.choose(picks.map(([id, t, desc, rarity]) => ({ title: t, desc: g.taken[id] ? `${desc} (×${g.taken[id] + 1})` : desc, rarity, icon: `ic-${id.replace('evo:', '')}` })), (i) => applyAbility(s, k, picks[i]), title ? { title } : undefined);
}

const buildIcons = (g) => Object.entries(g.taken).map(([id, n]) => ({ key: `ic-${id.replace('evo:', '')}`, n }));

function applyAbility(s, k, [id, title]) {
  const g = s.g, st = g.st;
  g.taken[id] = (g.taken[id] || 0) + 1;
  switch (id) {
    case 'multishot': st.multishot++; st.atkEvery *= 1.08; break;
    case 'front': st.front++; break;
    case 'diagonal': st.diagonal++; break;
    case 'ricochet': st.ricochet++; break;
    case 'pierce': st.pierce = 1; break;
    case 'bouncy': st.bouncy = 1; break;
    case 'fire': st.fire = 1; break;
    case 'ice': st.ice = 1; break;
    case 'chain': st.chain = 1; break;
    case 'orbit': st.orbit++; for (let i = 0; i < 2; i++) { const p = s.add.image(g.hero.x, g.hero.y, g.heroKey); p.setScale(48 / Math.max(p.width, p.height)); p.setDepth(21); g.orbs.push(p); } break;
    case 'speed': st.atkEvery *= 0.75; break;
    case 'crit': st.crit += 0.15; break;
    case 'hp': st.maxHp += 40; st.hp = Math.min(st.maxHp, st.hp + 40); break;
    case 'dodge': st.speed *= 1.15; st.dodge = Math.min(0.4, st.dodge + 0.1); break;
    case 'laser': st.laser = 1; g.laserT = 1; break;
    case 'shield': st.shield = 1; g.shieldT = 0; break;
    case 'evo:flamelance': st.flame = 1; st.fire = 1; st.pierce = 1; break;
    case 'evo:storm': st.storm = 1; break;
    case 'evo:gigabeam': st.giga = 1; break;
    case 'evo:barrage': st.front += 2; st.atkEvery *= 0.8; break;
  }
  if (id.startsWith('evo:')) { k.flash(0xffe14d, 250); k.shake(0.02, 300); k.burst(g.hero.x, g.hero.y, { color: [0xffe14d, 0xff8a2b, 0xffffff], count: 60, speed: 700, size: 16 }); k.announce('EVOLVED!', title.replace('EVO: ', ''), { color: '#ffe14d', hold: 900 }); k.mark('evo', id); }
  drawOwned(s, k);
  k.popText(g.hero.x, g.hero.y - 90, title, { size: 34, color: '#6cf2ff' });
  updateHud(s, k);
}

/** The build so far, as small icons along the wall face. */
function drawOwned(s, k) {
  const g = s.g; g.owned.forEach((o) => o.destroy()); g.owned = [];
  Object.entries(g.taken).forEach(([id, n], i) => {
    const key = `ic-${id.replace('evo:', '')}`; if (!s.textures.exists(key)) return;
    const im = k.hud(s.add.image(56 + i * 42, 262, key), 1000); im.setScale(36 / im.width); g.owned.push(im);
    if (n > 1) g.owned.push(k.hud(k.text(im.x + 14, 274, `${n}`, { size: 16, color: '#ffffff' }), 1001));
  });
}

// ───────────── helpers ─────────────
/** Archero targeting: the nearest enemy with a clear line of fire; the nearest one when nobody is in sight. */
function target(g, h) {
  let best = null, bd = Infinity;
  for (const e of g.enemies) { if (!e.alive || !clearShot(g, h, e)) continue; const d = (e.x - h.x) ** 2 + (e.y - h.y) ** 2; if (d < bd) { bd = d; best = e; } }
  return best || nearest(g.enemies, h);
}
function clearShot(g, a, b) {
  for (const o of g.obstacles) { // sample the segment against the obstacle box
    for (let t = 0.1; t < 1; t += 0.1) { const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t; if (Math.abs(x - o.x) < o.w / 2 + 8 && Math.abs(y - o.y) < o.h / 2 + 8) return false; }
  }
  return true;
}
/** Keep a unit inside the room by its visible size (generated art can be wider than the hitbox). */
function keepInside(g, e) {
  const hw = Math.max(e.r, Math.abs(e.displayWidth) * 0.42), hh = Math.max(e.r, Math.abs(e.displayHeight) * 0.36);
  e.x = Math.min(Math.max(e.x, g.R.x0 + hw), g.R.x1 - hw); e.y = Math.min(Math.max(e.y, g.R.y0 + hh), g.R.y1 - hh * 0.6);
}
function nearest(list, p) { let best = null, bd = Infinity; for (const e of list) { if (!e.alive) continue; const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2; if (d < bd) { bd = d; best = e; } } return best; }
function inRect(p, z) { return Math.abs(p.x - z.x) < z.w / 2 && Math.abs(p.y - z.y) < z.h / 2; }
function blocked(g, p) { return g.obstacles.some((o) => Math.abs(p.x - o.x) < o.w / 2 + (p.r || 0) && Math.abs(p.y - o.y) < o.h / 2 + (p.r || 0)); }
/** Push a circle out of walls and obstacles. Returns true when it hit something. */
function collide(s, p, r) {
  const g = s.g, R = g.R; let hitSomething = false;
  if (p.x < R.x0 + r) { p.x = R.x0 + r; hitSomething = true; } if (p.x > R.x1 - r) { p.x = R.x1 - r; hitSomething = true; }
  if (p.y < R.y0 + r) { p.y = R.y0 + r; hitSomething = true; } if (p.y > R.y1 - r) { p.y = R.y1 - r; hitSomething = true; }
  for (const o of g.obstacles) {
    const cx = Math.max(o.x - o.w / 2, Math.min(p.x, o.x + o.w / 2)), cy = Math.max(o.y - o.h / 2, Math.min(p.y, o.y + o.h / 2));
    const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
    if (d < r) { hitSomething = true; if (d === 0) { p.y = o.y + o.h / 2 + r; } else { p.x = cx + (dx / d) * r; p.y = cy + (dy / d) * r; } }
  }
  return hitSomething;
}
function updateHud(s, k) { const g = s.g; g.hpBar.set(g.st.hp / g.st.maxHp); g.hpText.setText(`${Math.ceil(g.st.hp)} / ${g.st.maxHp}`); }
function drawBars(s, k) {
  const g = s.g, b = g.bars, sh = g.shadows; b.clear(); sh.clear();
  sh.fillStyle(0x000000, 0.32);
  for (const e of g.enemies) if (e.alive) { const f = 1 - Math.min(0.6, (e.z || 0) / 260); sh.fillStyle(0x000000, 0.32 * f); sh.fillEllipse(e.x, e.y + e.r * 1.05, e.r * 2.1 * f, e.r * 0.6 * f); } // 2.5D: shadows stay on the floor, smaller when up high
  sh.fillStyle(0x000000, 0.22);
  for (const b of g.shots) sh.fillEllipse(b.x, b.y + 26, 14, 6);
  for (const gem of g.gems) sh.fillEllipse(gem.x, gem.y + 10, 16, 6);
  for (const o of g.obstacles) sh.fillEllipse(o.x + 10, o.y + o.h / 2, o.w * 1.1, 22);
  for (const e of g.enemies) { if (!e.alive) continue;
    if (e.isBoss) { const w = e.r * 2, x = e.x - w / 2, y = e.y - e.r * 1.35 - (e.z || 0); b.fillStyle(0x000000, 0.6); b.fillRect(x - 2, y - 2, w + 4, 12); b.fillStyle(0xff3b5c, 1); b.fillRect(x, y, w * Math.max(0, e.hp / e.maxHp), 8); continue; } const w = e.r * 1.6, x = e.x - w / 2, y = e.y - e.r - 18 - (e.z || 0); b.fillStyle(0x000000, 0.6); b.fillRect(x - 2, y - 2, w + 4, 10); b.fillStyle(e.burn > 0 ? 0xff9a3c : e.slow > 0 ? 0x9fe8ff : 0xff3b5c, 1); b.fillRect(x, y, w * Math.max(0, e.hp / e.maxHp), 6); }
  const h = g.hero, w = 70; b.fillStyle(0x000000, 0.6); b.fillRect(h.x - w / 2 - 2, h.y + g.foot + 8, w + 4, 10); b.fillStyle(0x4cff7a, 1); b.fillRect(h.x - w / 2, h.y + g.foot + 10, w * (g.st.hp / g.st.maxHp), 6);
}
function drawWalls(s, k, open) {
  const g = s.g, R = g.R, w = g.walls; w.clear();
  // the back wall has height: a lit top edge, a darker face with bricks, then the floor (reads as a tilted room)
  w.fillStyle(0x1d2a63, 1); w.fillRect(R.x0 - 14, R.y0 - 70, R.x1 - R.x0 + 28, 70);
  w.fillStyle(0x3b4fa8, 1); w.fillRect(R.x0 - 14, R.y0 - 78, R.x1 - R.x0 + 28, 10);
  w.lineStyle(2, 0x2c3c78, 1);
  for (let row = 0; row < 3; row++) for (let x = R.x0 - 14 + (row % 2) * 30; x < R.x1 + 14; x += 60) w.strokeRect(x, R.y0 - 68 + row * 22, 60, 22);
  w.fillStyle(0x000000, 0.25); w.fillRect(R.x0, R.y0, R.x1 - R.x0, 26); // the wall's shadow on the floor
  w.fillStyle(open ? 0x7dff9a : 0x0a1030, 1); w.fillRect(k.cx - 60, R.y0 - 68, 120, 68); // the door opening
  w.lineStyle(14, 0x2c3c78, 1); w.strokeRoundedRect(R.x0 - 7, R.y0 - 7, R.x1 - R.x0 + 14, R.y1 - R.y0 + 14, 18);
  w.lineStyle(4, 0x5b74d6, 0.8); w.strokeRoundedRect(R.x0 - 2, R.y0 - 2, R.x1 - R.x0 + 4, R.y1 - R.y0 + 4, 14);
  w.fillStyle(open ? 0x7dff9a : 0x1a2450, 1); w.fillRoundedRect(k.cx - 70, R.y0 - 16, 140, 22, 8);
  if (open) { w.fillStyle(0x7dff9a, 0.18); w.fillRect(k.cx - 70, R.y0, 140, 90); }
}

/** Draw a sprite `z` px above its floor position (height axis). The game logic keeps using the floor position. */
function lift(o) { if (!o.active) return; o.setOrigin(0.5, 0.5 + (o.z || 0) / Math.max(1, o.height * Math.abs(o.scaleY || 1))); }

/** Phaser 4 lights (WebGL only): a dimmer room, a warm light on the hero, lights on the bolts, a red boss glow. */
function setupLights(s, k) {
  const g = s.g, R = g.R;
  g.lit = !!(s.lights && s.sys.renderer && s.sys.renderer.type === Phaser.WEBGL);
  if (!g.lit) return;
  s.lights.enable(); s.lights.setAmbientColor(0xb4b9dc);
  g.heroLight = s.lights.addLight(k.cx, R.y1 - 90, 560, 0xffe2a8, 1.8); // lights the floor around the hero
  g.boltLights = [0, 1, 2, 3].map(() => s.lights.addLight(-500, -500, 220, 0xffe14d, 0));
  g.bossLight = s.lights.addLight(-500, -500, 360, 0xff3b5c, 0);
  [[R.x0 + 40, R.y0 + 40], [R.x1 - 40, R.y0 + 40], [R.x0 + 40, R.y1 - 40], [R.x1 - 40, R.y1 - 40]].forEach(([x, y]) => s.lights.addLight(x, y, 520, 0x3fd8ff, 1.4)); // neon corners
}
function lit(g, o, shade) { if (!g.lit || !o) return; o.setLighting(true); if (shade && o.setSelfShadow) o.setSelfShadow(true, 0.5, 1 / 3); }
function moveLights(s, k) {
  const g = s.g; if (!g.lit) return;
  g.heroLight.x = g.hero.x; g.heroLight.y = g.hero.y;
  g.boltLights.forEach((l, i) => { const b = g.shots[g.shots.length - 1 - i]; if (b) { l.x = b.x; l.y = b.y; l.intensity = 2; } else l.intensity = 0; });
  if (g.boss?.alive) { g.bossLight.x = g.boss.x; g.bossLight.y = g.boss.y; g.bossLight.intensity = 1.2 + Math.sin(k.time * 4) * 0.3; } else g.bossLight.intensity = 0;
}

function drawStrip(s, k) {
  const g = s.g, b = g.strip, n = CONTENT.rooms.length, x0 = 230, x1 = k.W - 150, y = 200; b.clear();
  b.lineStyle(4, 0x2c3c78, 1); b.lineBetween(x0, y, x1, y);
  CONTENT.rooms.forEach((r, i) => {
    const x = x0 + (i / (n - 1)) * (x1 - x0), boss = !!r.boss, done = i < g.room, now = i === g.room;
    b.fillStyle(done ? 0x4cff7a : now ? 0xffe14d : 0x2c3c78, 1);
    if (boss) { b.fillRoundedRect(x - 11, y - 11, 22, 22, 5); } else b.fillCircle(x, y, now ? 9 : 6);
    if (now) { b.lineStyle(3, 0xffffff, 0.9); b.strokeCircle(x, y, 14); }
  });
}

function endRun(s, k, won) {
  const g = s.g, sv = k.saved;
  const best = won ? CONTENT.rooms.length : Math.max(sv.best || 0, g.room);
  k.save({ best: Math.max(sv.best || 0, best), clears: (sv.clears || 0) + (won ? 1 : 0), chapter: won ? Math.max(sv.chapter || 1, g.chapter + 1) : sv.chapter || 1 });
}

// ───────────── placeholder art (generated mascot art replaces the hero/enemy textures later) ─────────────
function makeArt(s, k) {
  const css = k.css;
  const critter = (key, size, color, extra) => k.texture(key, size, size, (c, w) => {
    const r = w * 0.4, cx = w / 2, cy = w * 0.55;
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(cx, w * 0.94, r * 0.8, r * 0.14, 0, 0, Math.PI * 2); c.fill();
    if (extra.wings) { c.fillStyle = css(k.shade(color, -0.3)); [-1, 1].forEach((sd) => { c.beginPath(); c.moveTo(cx + sd * r * 0.5, cy - r * 0.2); c.quadraticCurveTo(cx + sd * r * 1.5, cy - r * 1.1, cx + sd * r * 1.25, cy + r * 0.2); c.quadraticCurveTo(cx + sd * r * 1.0, cy - r * 0.1, cx + sd * r * 0.5, cy + r * 0.2); c.fill(); }); }
    if (extra.ears) { c.fillStyle = css(k.shade(color, -0.2)); [-1, 1].forEach((sd) => { c.beginPath(); c.arc(cx + sd * r * 0.62, cy - r * 0.82, r * 0.28, 0, Math.PI * 2); c.fill(); }); }
    const gr = c.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.1, cx, cy, r * 1.1); gr.addColorStop(0, css(k.shade(color, 0.4))); gr.addColorStop(0.65, css(color)); gr.addColorStop(1, css(k.shade(color, -0.4)));
    c.fillStyle = gr; c.beginPath(); c.ellipse(cx, cy, r, r * (extra.tall ? 1.05 : 0.92), 0, 0, Math.PI * 2); c.fill();
    c.lineWidth = Math.max(3, w * 0.03); c.strokeStyle = css(k.shade(color, -0.6)); c.stroke();
    if (extra.hat) { c.fillStyle = '#3b1f6e'; c.beginPath(); c.moveTo(cx - r * 0.7, cy - r * 0.6); c.lineTo(cx + r * 0.1, cy - r * 1.75); c.lineTo(cx + r * 0.7, cy - r * 0.6); c.closePath(); c.fill(); c.fillStyle = '#ffe14d'; c.fillRect(cx - r * 0.7, cy - r * 0.72, r * 1.4, r * 0.14); }
    if (extra.dollar) { c.fillStyle = 'rgba(255,255,255,0.85)'; c.font = `bold ${r * 0.9}px sans-serif`; c.textAlign = 'center'; c.fillText('$', cx, cy + r * 0.55); }
    if (extra.paper) { c.strokeStyle = 'rgba(0,0,0,0.15)'; c.lineWidth = 2; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(cx - r * 0.7, cy + r * (i * 0.2 - 0.1)); c.lineTo(cx + r * 0.7, cy + r * (i * 0.2 - 0.05)); c.stroke(); } }
    const ey = cy - r * 0.18, ex = r * 0.34, er = r * 0.19;
    [-1, 1].forEach((sd) => {
      c.fillStyle = '#fff'; c.beginPath(); c.ellipse(cx + sd * ex, ey, er, er * 1.15, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = extra.eye || '#111'; c.beginPath(); c.arc(cx + sd * ex + er * 0.15, ey + er * 0.2, er * 0.55, 0, Math.PI * 2); c.fill();
      if (extra.angry) { c.strokeStyle = '#111'; c.lineWidth = w * 0.035; c.beginPath(); c.moveTo(cx + sd * (ex + er * 1.1), ey - er * 1.5); c.lineTo(cx + sd * (ex - er * 0.7), ey - er * 0.8); c.stroke(); }
    });
    c.strokeStyle = '#111'; c.lineWidth = w * 0.028; c.beginPath();
    if (extra.angry) { c.moveTo(cx - r * 0.25, cy + r * 0.42); c.quadraticCurveTo(cx, cy + r * 0.25, cx + r * 0.25, cy + r * 0.42); }
    else { c.ellipse(cx, cy + r * 0.38, r * 0.12, r * 0.15, 0, 0, Math.PI * 2); }
    c.stroke();
    if (extra.teeth) { c.fillStyle = '#fff'; c.fillRect(cx - r * 0.18, cy + r * 0.3, r * 0.12, r * 0.14); c.fillRect(cx + r * 0.06, cy + r * 0.3, r * 0.12, r * 0.14); }
  });
  const E = CONTENT.enemies;
  critter('en-paper', 128, E.paper.color, { paper: true });
  critter('en-jeet', 128, E.jeet.color, { angry: true, ears: true, teeth: true });
  critter('en-fud', 128, E.fud.color, { wings: true, angry: true, eye: '#ff3b5c' });
  critter('en-bear', 192, E.bear.color, { ears: true, angry: true, tall: true });
  critter('en-rugmage', 160, E.rugmage.color, { hat: true, angry: true });
  critter('en-bags', 160, E.bags.color, { dollar: true });
  critter('boss-minijeet', 256, CONTENT.bosses.minijeet.color, { angry: true, ears: true, teeth: true });
  critter('boss-bearmarket', 320, CONTENT.bosses.bearmarket.color, { ears: true, angry: true, tall: true, teeth: true });
  k.texture('arena-floor', 320, 320, (c, w) => { c.fillStyle = '#121c44'; c.fillRect(0, 0, w, w); for (let x = 0; x < w; x += 80) for (let y = 0; y < w; y += 80) { c.fillStyle = (x + y) % 160 ? '#16214f' : '#132048'; c.fillRect(x + 2, y + 2, 76, 76); } c.strokeStyle = 'rgba(120,150,255,0.08)'; c.lineWidth = 2; for (let i = 0; i <= w; i += 80) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, w); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } });
  k.texture('ob-crate', 84, 84, (c, w) => { c.fillStyle = '#8a5a2b'; c.fillRect(2, 2, w - 4, w - 4); c.strokeStyle = '#4e2f12'; c.lineWidth = 6; c.strokeRect(4, 4, w - 8, w - 8); c.beginPath(); c.moveTo(6, 6); c.lineTo(w - 6, w - 6); c.moveTo(w - 6, 6); c.lineTo(6, w - 6); c.stroke(); });
  k.texture('ob-candle', 56, 130, (c, w, h) => { c.strokeStyle = '#ff9aa8'; c.lineWidth = 4; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke(); c.fillStyle = '#e8304f'; c.fillRect(6, 22, w - 12, h - 44); c.strokeStyle = '#ffc2cc'; c.lineWidth = 4; c.strokeRect(6, 22, w - 12, h - 44); });
  k.texture('hz-spikes', 200, 44, (c, w, h) => { c.fillStyle = '#3a0d18'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff3b5c'; for (let x = 0; x < w; x += 20) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 10, 4); c.lineTo(x + 20, h); c.fill(); } });
  k.texture('rug-carpet', 300, 300, (c, w) => { c.fillStyle = '#b3243c'; c.fillRect(0, 0, w, w); c.strokeStyle = '#ffd84d'; c.lineWidth = 10; c.strokeRect(14, 14, w - 28, w - 28); c.fillStyle = '#7a1428'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(w / 2, w / 2, 120 - i * 20, 0, Math.PI * 2); c.lineWidth = 6; c.strokeStyle = i % 2 ? '#ffd84d' : '#7a1428'; c.stroke(); } });
  k.texture('fx-bolt', 26, 60, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, css(CONTENT.hero.bolt)); gr.addColorStop(1, 'rgba(255,200,0,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(w * 0.6, 0); c.lineTo(w * 0.15, h * 0.52); c.lineTo(w * 0.5, h * 0.52); c.lineTo(w * 0.35, h); c.lineTo(w * 0.85, h * 0.42); c.lineTo(w * 0.52, h * 0.42); c.closePath(); c.fill(); });
  k.texture('fx-enemy-bullet', 30, 30, (c, w) => { const gr = c.createRadialGradient(w / 2, w / 2, 1, w / 2, w / 2, w / 2); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, '#ff5c7a'); gr.addColorStop(1, 'rgba(255,40,80,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, w); });
  k.texture('gem', 28, 28, (c, w) => { c.fillStyle = '#6cf2ff'; c.beginPath(); c.moveTo(w / 2, 2); c.lineTo(w - 4, w / 2); c.lineTo(w / 2, w - 2); c.lineTo(4, w / 2); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(w / 2 - 3, 6, 4, 8); });
  k.texture('gem-gold', 30, 30, (c, w) => { c.fillStyle = '#ffd84d'; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 2, 0, Math.PI * 2); c.fill(); c.fillStyle = '#b8860b'; c.font = 'bold 18px sans-serif'; c.textAlign = 'center'; c.fillText('$', w / 2, w / 2 + 6); });
  // ability icons: a coloured badge with a glyph
  k.texture('chest', 96, 80, (c, w, h) => { c.fillStyle = '#7a4a12'; c.beginPath(); c.roundRect(4, 26, w - 8, h - 30, 10); c.fill(); c.fillStyle = '#b8741e'; c.beginPath(); c.roundRect(2, 8, w - 4, 30, 12); c.fill(); c.fillStyle = '#ffd84d'; c.fillRect(w / 2 - 8, 22, 16, 22); c.fillRect(4, 34, w - 8, 6); c.strokeStyle = '#ffd84d'; c.lineWidth = 4; c.strokeRect(4, 8, w - 8, h - 12); });
  k.texture('chest-rays', 256, 256, (c, w) => { c.translate(w / 2, w / 2); c.fillStyle = 'rgba(255,255,255,0.7)'; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, w / 2, (i * Math.PI) / 6, (i * Math.PI) / 6 + 0.18); c.closePath(); c.fill(); } });
  const glyph = { flamelance: '☄', storm: '⛈', gigabeam: '💯', barrage: '🐂', devil: '😈', multishot: '»', front: '‖', diagonal: '⋀', ricochet: '↯', pierce: '➶', bouncy: '◫', fire: '🔥', ice: '❄', chain: '⚡', orbit: '◎', speed: '⏩', crit: '✷', hp: '♥', dodge: '💨', laser: '👁', shield: '🛡', heal: '✚' };
  Object.entries(glyph).forEach(([id, ch]) => k.texture(`ic-${id}`, 96, 96, (c, w) => { c.fillStyle = '#2a2550'; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 4, 0, Math.PI * 2); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 4; c.stroke(); c.fillStyle = '#ffffff'; c.font = `bold ${w * 0.5}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, w / 2, w / 2 + 3); }));
}
