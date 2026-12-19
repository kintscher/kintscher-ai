// FUSE seed: PHYSICS SPORTS vs AI (Head Soccer-style), hand-made. Fusion: SI plays a cup and WIF is the final boss.
// Portrait: score bar on top, a side-view pitch in the middle, thumb buttons at the bottom (◀ ▶ | POWER, JUMP, KICK).
// 1v1 with big heads, a bouncy ball; first to 5 goals wins (60 s cap, golden goal on a tie). A power meter fills over time and on
// touches; POWER near the ball fires the character's special shot. Win to meet the next rival on the ladder (each
// with its own stats, power and AI level); the last one is coin B. Lose: one free rematch, then the cup is over.
// Meta: the ladder is the progress line, plus medals by cup points. CONTENT is the director's part.

const CONTENT = {
  copy: {
    title: 'SI × WIF: HEAD CUP', tagline: 'Five rivals. One cup. Big heads only.', hint: '◀ ▶ move · JUMP · KICK · POWER when it glows',
    goal: ['GOAL!', 'GOLAZO!', 'BONK!'], conceded: ['OUCH!', 'NOOO!', 'REKT!'], golden: 'NEXT GOAL WINS',
  },
  match: { seconds: 60, goals: 5 }, // first to 5 wins; the clock is only a cap (leader wins, golden goal on a tie)
  hero: { name: 'SI', art: 'h-si', color: 0x3d7bff, speed: 430, jump: 1250, kick: 1150, power: 'bolt' },
  // the ladder: stats 0.6–1.3, ai = reaction (s) and how sharp it plays; the last one is coin B (the boss)
  ladder: [
    { name: 'PAPER HANDS', art: 'h-paper', color: 0xd9c08a, speed: 0.75, jump: 0.85, kick: 0.8, power: 'fire', ai: { react: 0.32, aim: 0.35, jump: 0.35 } },
    { name: 'THE JEET', art: 'h-jeet', color: 0xff5c7a, speed: 1.1, jump: 0.9, kick: 0.9, power: 'fire', ai: { react: 0.24, aim: 0.25, jump: 0.5 } },
    { name: 'BEAR MARKET', art: 'h-bear', color: 0x8a5a3c, speed: 0.85, jump: 0.9, kick: 1.25, power: 'giant', ai: { react: 0.2, aim: 0.2, jump: 0.55 }, size: 1.12 },
    { name: 'THE WHALE', art: 'h-whale', color: 0x4fb6ff, speed: 0.8, jump: 1.05, kick: 1.1, power: 'giant', ai: { react: 0.16, aim: 0.15, jump: 0.6 }, size: 1.28 },
    { name: 'WIF', art: 'h-wif', color: 0xff8fb0, speed: 1.15, jump: 1.15, kick: 1.15, power: 'freeze', ai: { react: 0.1, aim: 0.08, jump: 0.75 }, boss: true },
  ],
  powers: { bolt: 'LIGHTNING SHOT', fire: 'FIRE SHOT', giant: 'GIANT BALL', freeze: 'HAT FREEZE' },
  points: { win: 1000, goal: 100, cleanSheet: 300 },
};

const R = 64, BR = 30, GRAV = 2700, BALL_G = 1700; // head radius, ball radius, gravity for players and the ball

FUSE.game({
  title: CONTENT.copy.title,
  tagline: CONTENT.copy.tagline,
  hint: CONTENT.copy.hint,
  controls: 'buttons',
  keys: "A D / ← → move · W / ↑ jump · Space kick · E power",
  font: 'luckiest',
  background: 0x0c1430,
  music: 'drive',
  cover: 'cover',
  meta: {
    medals: [1500, 3500, 6000, 8000],
    line: (saved) => (saved.cups ? `CUPS WON ×${saved.cups}` : `BEST: ROUND ${saved.round || 0}/${CONTENT.ladder.length}`),
  },

  create(s, k) {
    const ground = Math.round(k.H * 0.62), barY = ground - 250;
    s.g = { ground, barY, round: 0, phase: 'wait', t: CONTENT.match.seconds, golden: false, score: [0, 0], keys: {}, held: {}, beaten: [], conceded: 0 };
    const g = s.g;
    makeArt(s, k);
    if (k.art('bg')) { const bg = s.add.image(k.cx, ground, k.art('bg')).setOrigin(0.5, 0.555).setDepth(-10); bg.setScale(Math.max(k.W / bg.width, ground / (bg.height * 0.555))); } // the stands end on our grass line
    else k.bg('gradient', { color: 0x1b2a6b, color2: 0x070c1e });
    drawPitch(s, k);
    g.ball = { x: k.cx, y: barY, vx: 0, vy: 0, r: BR, img: s.add.image(k.cx, barY, k.art('ball') || k.shape('circle', 60, 0xffffff)).setDepth(40), giant: 0, fx: null };
    g.ball.img.setScale((BR * 2.15) / g.ball.img.width);
    g.ballShadow = s.add.ellipse(k.cx, ground + 6, 60, 14, 0x000000, 0.35).setDepth(9);
    g.p = [player(s, k, 0, CONTENT.hero), player(s, k, 1, CONTENT.ladder[0])];
    scoreBar(s, k);
    controls(s, k);
  },

  start(s, k) { startRound(s, k, 0); },

  // FUSE playtest robot (?auto=1): our side plays with the same brain as the opponent.
  autopilot(s, k) { const g = s.g; if (g.phase === 'play') g.robot = brain(s, k, g.p[0], { react: 0.12, aim: 0.15, jump: 0.6 }, g.robot); return { x: 0, y: 0 }; },

  update(s, k, dt) {
    const g = s.g;
    g.p.forEach((pl) => { pl.freeze -= dt; pl.kickT -= dt; });
    if (g.phase === 'play') {
      g.t -= dt;
      if (g.t <= 0 && !g.golden) { if (g.score[0] !== g.score[1]) return endMatch(s, k); g.golden = true; k.announce(CONTENT.copy.golden, null, { color: '#ffe14d', hold: 900 }); }
      // input: buttons and keys for us, the brain for the rival
      const me = g.p[0], ctl = k.test.auto ? g.robot || {} : { left: g.held.left || g.keys.left, right: g.held.right || g.keys.right };
      if (me.freeze <= 0) { me.vx = ((ctl.right ? 1 : 0) - (ctl.left ? 1 : 0)) * me.speed; if (ctl.jump || g.keys.jump) jump(s, k, me); if (ctl.kick) kick(s, k, me); if (ctl.power) power(s, k, me); } else me.vx = 0;
      g.ai = brain(s, k, g.p[1], g.p[1].def.ai, g.ai);
      const ai = g.p[1];
      if (ai.freeze <= 0) { ai.vx = ((g.ai.right ? 1 : 0) - (g.ai.left ? 1 : 0)) * ai.speed; if (g.ai.jump) jump(s, k, ai); if (g.ai.kick) kick(s, k, ai); if (g.ai.power) power(s, k, ai); } else ai.vx = 0;
      g.p.forEach((pl) => { pl.meter = Math.min(1, pl.meter + dt / 9); });
      physics(s, k, dt);
      checkGoal(s, k);
    }
    draw(s, k, dt);
  },
});

// ───────────── players ─────────────
function player(s, k, side, def) {
  const g = s.g, size = def.size || 1, pl = { side, def, x: side ? k.W - 170 : 170, y: g.ground - R * size, vx: 0, vy: 0, r: R * size, facing: side ? -1 : 1, meter: 0, kickT: 0, freeze: 0 };
  const hero = side === 0;
  pl.speed = hero ? def.speed : CONTENT.hero.speed * def.speed; pl.jumpV = hero ? def.jump : CONTENT.hero.jump * def.jump; pl.kickV = hero ? def.kick : CONTENT.hero.kick * def.kick;
  pl.shadow = s.add.ellipse(pl.x, g.ground + 6, pl.r * 1.6, 18, 0x000000, 0.35).setDepth(9);
  pl.img = s.add.image(pl.x, pl.y, k.art(def.art) || (side ? 'coin1' : 'coin0')).setDepth(30);
  pl.img.setScale((pl.r * 2.3) / Math.max(pl.img.width, pl.img.height)); pl.img.setFlipX(side === 1);
  return pl;
}

function setRival(s, k, i) {
  const g = s.g, old = g.p[1]; [old.img, old.shadow].forEach((o) => o.destroy());
  g.p[1] = player(s, k, 1, CONTENT.ladder[i]);
}

function jump(s, k, pl) { if (pl.y >= s.g.ground - pl.r - 1) { pl.vy = -pl.jumpV; k.sfx('jump', { pitch: pl.side ? 0.9 : 1.1 }); k.squash(pl.img, { x: 0.9, y: 1.12, ms: 70 }); } }
function kick(s, k, pl) {
  if (pl.kickT > -0.12) return;
  pl.kickT = 0.2; pl.kicked = false; k.sfx('whoosh', { pitch: 1.4 });
  const sw = s.add.arc(pl.x + pl.facing * pl.r * 0.7, pl.y + pl.r * 0.75, 46, pl.facing > 0 ? 200 : -20, pl.facing > 0 ? 340 : 160, false).setStrokeStyle(8, 0xffffff, 0.8).setDepth(31); // kick swoosh
  k.tween({ targets: sw, alpha: 0, scale: 1.4, duration: 200, onComplete: () => sw.destroy() });
}

function power(s, k, pl) {
  const g = s.g, b = g.ball; if (pl.meter < 1 || Math.hypot(b.x - pl.x, b.y - pl.y) > 210) return;
  pl.meter = 0; const kind = pl.def.power, dir = pl.facing; k.mark('power', kind);
  k.hitstop(80); k.flash(pl.def.color, 120); k.shake(0.02, 220); k.sfx('charge'); k.sfx('boom', { pitch: 1.3 });
  k.popText(pl.x, pl.y - 140, CONTENT.powers[kind], { size: 40, color: '#ffe14d' });
  if (kind === 'bolt') { b.vx = dir * 1700; b.vy = -60; b.straight = 0.6; setFx(s, k, 'bolt'); }
  else if (kind === 'fire') { b.vx = dir * 1500; b.vy = -420; setFx(s, k, 'fire'); }
  else if (kind === 'giant') { b.giant = 4; b.vx = dir * 900; b.vy = -900; }
  else if (kind === 'freeze') { const foe = g.p[1 - pl.side]; foe.freeze = 1.4; foe.img.setTint(0x9fe8ff); k.after(1400, () => foe.img && foe.img.active && foe.img.clearTint()); b.vx = dir * 1300; b.vy = -500; }
}

function setFx(s, k, kind) {
  const b = s.g.ball; if (b.fx) b.fx.stop();
  b.fx = k.trail(b.img, { color: kind === 'bolt' ? 0x6cf2ff : 0xff8a2b, size: 46, every: 18, life: 300, alpha: 0.8 });
  k.after(900, () => { if (b.fx) { b.fx.stop(); b.fx = null; } });
}

/** The rival's brain (also our robot in tests): re-plans every `react` seconds; aims to stand behind the ball. */
function brain(s, k, pl, ai, last) {
  const g = s.g, b = g.ball, now = k.time, foeGoalDir = pl.facing;
  if (last && now - last.at < ai.react) return { ...last, jump: false, kick: false, power: false };
  const behind = b.x - foeGoalDir * (pl.r + 34), mine = pl.side ? b.x > k.W * 0.42 : b.x < k.W * 0.58;
  let tx = mine || Math.abs(b.x - pl.x) < 260 ? behind : pl.side ? k.W * 0.7 : k.W * 0.3;
  if ((pl.side ? b.x > pl.x + 10 : b.x < pl.x - 10) && Math.abs(b.x - pl.x) < 300) tx = b.x - foeGoalDir * (pl.r + 60); // ball got past: run around it
  const d = Math.hypot(b.x - (pl.x + pl.facing * 55), b.y - (pl.y + pl.r * 0.7));
  const high = b.y < pl.y - 40 && Math.abs(b.x - pl.x) < 170 && b.vy > -200;
  return {
    at: now, left: tx < pl.x - 14, right: tx > pl.x + 14,
    jump: high && k.chance(ai.jump), kick: d < 120 && k.chance(1 - ai.aim), power: pl.meter >= 1 && Math.hypot(b.x - pl.x, b.y - pl.y) < 190 && k.chance(0.6),
  };
}

// ───────────── physics ─────────────
function physics(s, k, dt) {
  const g = s.g, b = g.ball;
  g.p.forEach((pl) => {
    pl.vy += GRAV * dt; pl.x += pl.vx * dt; pl.y += pl.vy * dt;
    if (pl.y > g.ground - pl.r) { pl.y = g.ground - pl.r; pl.vy = 0; }
    pl.x = Math.max(70 + pl.r * 0.6, Math.min(k.W - 70 - pl.r * 0.6, pl.x));
  });
  const [a, c] = g.p, dx = c.x - a.x, overlap = a.r + c.r - Math.abs(dx); // heads push each other
  if (overlap > 0 && Math.abs(a.y - c.y) < a.r + c.r) { const sgn = dx >= 0 ? 1 : -1; a.x -= (sgn * overlap) / 2; c.x += (sgn * overlap) / 2; }
  // ball
  const giant = b.giant > 0; b.giant -= dt; b.r = giant ? BR * 2 : BR;
  if (b.straight > 0) b.straight -= dt; else b.vy += BALL_G * dt;
  b.vx *= 1 - 0.15 * dt;
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.y > g.ground - b.r) { b.y = g.ground - b.r; if (b.vy > 120) k.sfx('thud', { pitch: 1.6 }); b.vy = -Math.abs(b.vy) * 0.72; b.vx *= 0.96; if (Math.abs(b.vy) < 60) b.vy = 0; }
  if (b.y < 140) { b.y = 140; b.vy = Math.abs(b.vy) * 0.6; }
  [[0, 1], [k.W, -1]].forEach(([wx, dir]) => { if ((wx - b.x) * dir > -b.r && b.y < g.barY - 6) { b.x = wx + dir * b.r; b.vx = dir * Math.abs(b.vx) * 0.7; } }); // walls above the goals
  // crossbars: the ball bounces off their top and bottom
  [[0, 90], [k.W - 90, k.W]].forEach(([x0, x1]) => {
    if (b.x > x0 - b.r * 0.5 && b.x < x1 + b.r * 0.5 && Math.abs(b.y - g.barY) < b.r + 7) { const up = b.y < g.barY; b.y = g.barY + (up ? -1 : 1) * (b.r + 7); b.vy = (up ? -1 : 1) * Math.abs(b.vy) * 0.65; k.sfx('hit', { pitch: 1.8 }); }
  });
  // heads, feet and kicks
  g.p.forEach((pl) => {
    bounceOff(s, k, pl.x, pl.y, pl.r, pl.vx, pl.vy, 0.85, pl);
    const fx = pl.x + pl.facing * pl.r * 0.75, fy = pl.y + pl.r * 0.8;
    if (pl.kickT > 0 && !pl.kicked && Math.hypot(b.x - fx, b.y - fy) < b.r + 70) {
      pl.kicked = true; const aim = pl.side ? (1 - pl.def.ai.aim * k.rand()) : 1;
      b.vx = pl.facing * pl.kickV * aim + pl.vx * 0.4; b.vy = -k.rand(380, 820) - Math.max(0, -pl.vy) * 0.3;
      k.sfx('hit', { pitch: 1.2 }); k.burst(b.x, b.y, { color: [0xffffff, pl.def.color], count: 10 }); pl.meter = Math.min(1, pl.meter + 0.08); k.mark('kick', pl.side);
    } else bounceOff(s, k, fx, fy, 24, pl.vx, pl.vy, 0.6, null);
  });
  const sp = Math.hypot(b.vx, b.vy); if (sp > 1900) { b.vx *= 1900 / sp; b.vy *= 1900 / sp; }
}

function bounceOff(s, k, x, y, r, vx, vy, e, pl) {
  const b = s.g.ball, dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy), min = r + b.r;
  if (d >= min || d === 0) return;
  const nx = dx / d, ny = dy / d; b.x = x + nx * min; b.y = y + ny * min;
  const rv = (b.vx - vx) * nx + (b.vy - vy) * ny;
  if (rv < 0) { b.vx -= (1 + e) * rv * nx; b.vy -= (1 + e) * rv * ny; if (pl) { b.vy -= 120; pl.meter = Math.min(1, pl.meter + 0.03); if (-rv > 500) { k.sfx('pop', { pitch: 0.8 }); k.squash(pl.img, { x: 1.1, y: 0.9, ms: 60 }); } } }
}

function checkGoal(s, k) {
  const g = s.g, b = g.ball, inL = b.x < 80 - b.r * 0.4 && b.y > g.barY + 8, inR = b.x > k.W - 80 + b.r * 0.4 && b.y > g.barY + 8;
  if (!inL && !inR) return;
  const scorer = inR ? 0 : 1; g.score[scorer]++; g.phase = 'goal'; updateBar(s, k);
  const pl = g.p[scorer];
  k.slowmo(0.3, 600); k.shake(0.025, 400); k.sfx(scorer ? 'lose' : 'win'); k.mark('goal', scorer ? 'rival' : 'us');
  k.announce(scorer ? k.pick(CONTENT.copy.conceded) : k.pick(CONTENT.copy.goal), `${g.score[0]} – ${g.score[1]}`, { color: scorer ? '#ff5c7a' : '#7dff9a', hold: 1000 });
  k.burst(inR ? k.W - 60 : 60, b.y, { color: [pl.def.color, 0xffffff, 0xffe14d], count: 50, speed: 700, size: 14 });
  k.squash(pl.img, { x: 0.85, y: 1.25, ms: 120 });
  if (scorer === 0) k.addScore(CONTENT.points.goal); else g.conceded++;
  k.after(1500, () => { if (g.golden || g.score[scorer] >= CONTENT.match.goals) return endMatch(s, k); kickoff(s, k, scorer === 0 ? 1 : 0); });
}

// ───────────── rounds and matches ─────────────
function startRound(s, k, i) {
  const g = s.g; g.round = i; g.score = [0, 0]; g.t = CONTENT.match.seconds; g.golden = false; g.ai = null;
  if (i > 0 || g.p[1].def !== CONTENT.ladder[0]) setRival(s, k, i);
  const R0 = CONTENT.ladder[i];
  k.setStage(i + 1, `${CONTENT.hero.name} vs ${R0.name}`, R0.boss ? 'FINAL · the boss' : `ROUND ${i + 1}/${CONTENT.ladder.length} · power: ${CONTENT.powers[R0.power]}`);
  updateBar(s, k); k.save({ round: Math.max(k.saved.round || 0, i + 1) });
  if (i === 0) g.coach = k.coach('cup-controls', 'MOVE ◀ ▶ · JUMP · KICK', { arrow: 'down', y: k.H * 0.72, textY: g.ground - 330, ms: 3000 });
  kickoff(s, k, 0, 1400);
}

function kickoff(s, k, toward, wait = 600) {
  const g = s.g, b = g.ball; g.phase = 'wait';
  g.p.forEach((pl) => { pl.x = pl.side ? k.W - 170 : 170; pl.y = g.ground - pl.r; pl.vx = pl.vy = 0; pl.kickT = 0; });
  b.x = k.cx; b.y = g.barY - 80; b.vx = (toward ? 1 : -1) * 60; b.vy = 0; b.giant = 0; b.straight = 0;
  const go = k.text(k.cx, g.barY - 140, '3', { size: 90, color: '#ffffff' }).setDepth(2600);
  [['3', 0], ['2', 1], ['1', 2], ['GO!', 3]].forEach(([t, n]) => k.after(wait + n * 260, () => { go.setText(t); k.squash(go, { x: 1.4, y: 1.4, ms: 80 }); k.sfx(n === 3 ? 'whoosh' : 'tick'); }));
  k.after(wait + 3 * 260 + 200, () => { go.destroy(); g.phase = 'play'; });
}

function endMatch(s, k) {
  const g = s.g; g.phase = 'done';
  const [us, them] = g.score, R0 = CONTENT.ladder[g.round], won = us > them;
  if (won) {
    k.addScore(CONTENT.points.win * (g.round + 1) + (them === 0 ? CONTENT.points.cleanSheet : 0));
    g.beaten.push(R0.art); k.mark('won', R0.name);
    k.tween({ targets: g.p[0].img, y: g.p[0].img.y - 120, yoyo: true, repeat: 2, duration: 220 }); g.p[1].img.setTint(0x8ab4ff); // winner jumps, loser goes blue
    if (g.round + 1 >= CONTENT.ladder.length) {
      k.save({ cups: (k.saved.cups || 0) + 1 });
      return k.after(1400, () => k.win({ title: 'CUP WINNER!', reason: `${CONTENT.hero.name} beat ${R0.name} ${us}–${them} in the final`, icons: icons(s, k), share: `${CONTENT.hero.name} beat ${R0.name} ${us}–${them} and won the ${CONTENT.copy.title}! Can you?` }));
    }
    k.announce('YOU WIN!', `${us} – ${them}${them === 0 ? ' · clean sheet!' : ''}`, { color: '#7dff9a', hold: 1300 });
    return k.after(2000, () => startRound(s, k, g.round + 1));
  }
  g.p[0].img.setTint(0x8ab4ff); k.tween({ targets: g.p[1].img, y: g.p[1].img.y - 120, yoyo: true, repeat: 2, duration: 220 });
  k.after(1200, () => k.over({
    title: 'KNOCKED OUT', reason: `${R0.name} won ${them}–${us} · round ${g.round + 1}/${CONTENT.ladder.length}`, icons: icons(s, k),
    share: `${R0.name} knocked my ${CONTENT.hero.name} out of the ${CONTENT.copy.title} in round ${g.round + 1}. Go get revenge!`,
    revive: { text: `Free rematch vs ${R0.name}, once per cup`, then: () => { g.p[0].img.clearTint(); startRound(s, k, g.round); } },
  }));
}

const icons = (s, k) => s.g.beaten.map((a) => ({ key: k.art(a) })).filter((x) => x.key);

// ───────────── drawing ─────────────
function draw(s, k, dt) {
  const g = s.g, b = g.ball;
  g.p.forEach((pl) => {
    pl.img.setPosition(pl.x, pl.y + Math.sin(k.time * 10 + pl.side) * (Math.abs(pl.vx) > 10 && pl.vy === 0 ? 3 : 0));
    const kickA = pl.kickT > 0 ? Math.sin((1 - pl.kickT / 0.2) * Math.PI) * 0.45 : 0;
    pl.img.setRotation(-pl.facing * kickA); // lean back into the kick
    pl.shadow.setPosition(pl.x, g.ground + 6).setScale(Math.max(0.4, 1 - (g.ground - pl.r - pl.y) / 500));
  });
  b.img.setPosition(b.x, b.y).setScale((b.r * 2.15) / b.img.width); b.img.rotation += (b.vx / 40) * dt;
  g.ballShadow.setPosition(b.x, g.ground + 6).setScale(Math.max(0.3, 1 - (g.ground - b.y) / 700));
  // HUD: clock and power meters
  const sec = Math.max(0, Math.ceil(g.t)); g.clock.setText(g.golden ? 'GOLDEN GOAL' : `0:${String(sec).padStart(2, '0')}`).setColor(sec <= 10 && !g.golden ? '#ff5c7a' : '#ffffff');
  const pm = g.p[0].meter, pc = g.powerBtn; pc.ring.clear(); pc.ring.lineStyle(12, pm >= 1 ? 0xffe14d : 0x6aa8ff, 1); pc.ring.beginPath(); pc.ring.arc(pc.x, pc.y, 72, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pm); pc.ring.strokePath();
  pc.label.setColor(pm >= 1 ? '#ffe14d' : '#8890b8'); pc.glow.setVisible(pm >= 1).setScale(1 + Math.sin(k.time * 10) * 0.08);
  g.rivalMeter.clear(); g.rivalMeter.fillStyle(0x000000, 0.4); g.rivalMeter.fillRoundedRect(k.W - 190, 214, 150, 10, 5); g.rivalMeter.fillStyle(g.p[1].meter >= 1 ? 0xffe14d : 0xff8fb0, 1); g.rivalMeter.fillRoundedRect(k.W - 190, 214, 150 * g.p[1].meter, 10, 5);
}

function drawPitch(s, k) {
  const g = s.g, G = s.add.graphics().setDepth(5);
  // grass with mowing stripes, the side line, the halfway line
  for (let i = 0; i < 12; i++) { G.fillStyle(i % 2 ? 0x2f9e4a : 0x37b356, 1); G.fillRect((i * k.W) / 12, g.ground, k.W / 12 + 1, k.H * 0.06); }
  G.fillStyle(0x1d6b32, 1); G.fillRect(0, g.ground + k.H * 0.06, k.W, 8);
  G.lineStyle(5, 0xffffff, 0.8); G.lineBetween(0, g.ground + 2, k.W, g.ground + 2); G.lineBetween(k.cx, g.ground, k.cx, g.ground + k.H * 0.06);
  // goals: net, posts, crossbar
  [[0, 1], [k.W, -1]].forEach(([x, dir]) => {
    const x0 = dir > 0 ? 0 : k.W - 90;
    s.add.image(x0 + 45, (g.barY + g.ground) / 2, 'net').setDisplaySize(90, g.ground - g.barY).setDepth(6);
    G.fillStyle(0xffffff, 1); G.fillRoundedRect(x0, g.barY - 7, 90, 14, 7); G.fillRect(dir > 0 ? 82 : k.W - 90, g.barY, 8, g.ground - g.barY);
  });
}

function scoreBar(s, k) {
  const g = s.g, y = 168, bar = k.hud(s.add.graphics(), 990);
  bar.fillStyle(0x000000, 0.5); bar.fillRoundedRect(30, y - 40, k.W - 60, 80, 40);
  g.face = [k.hud(s.add.image(80, y, k.art(CONTENT.hero.art) || 'coin0'), 991), k.hud(s.add.image(k.W - 80, y, k.art(CONTENT.ladder[0].art) || 'coin1'), 991)];
  g.face.forEach((f) => f.setScale(64 / Math.max(f.width, f.height))); g.face[1].setFlipX(true);
  g.names = [k.hud(k.text(124, y, CONTENT.hero.name, { size: 24, color: '#ffffff', originX: 0 }), 991), k.hud(k.text(k.W - 124, y, '', { size: 24, color: '#ffffff', originX: 1 }), 991)];
  g.scoreText = k.hud(k.text(k.cx, y - 6, '0 – 0', { size: 46, color: '#ffe14d' }), 991);
  g.clock = k.hud(k.text(k.cx, y + 30, '1:00', { size: 20, color: '#ffffff', stroke: null }), 991);
  g.firstTo = k.hud(k.text(k.cx, y + 58, `FIRST TO ${CONTENT.match.goals}`, { size: 16, color: '#9fb4ff', stroke: null }), 991);
  g.rivalMeter = k.hud(s.add.graphics(), 991);
}

function updateBar(s, k) {
  const g = s.g, R0 = CONTENT.ladder[g.round];
  g.scoreText.setText(`${g.score[0]} – ${g.score[1]}`); k.squash(g.scoreText, { x: 1.3, y: 1.3, ms: 90 });
  g.names[1].setText(R0.name.length > 11 ? R0.name.split(' ').pop() : R0.name);
  if (k.art(R0.art)) g.face[1].setTexture(k.art(R0.art)).setScale(64 / Math.max(g.face[1].width, g.face[1].height));
}

/** Thumb buttons under the pitch. Each tracks its own finger, so moving and jumping at once works. */
function controls(s, k) {
  const g = s.g, top = Math.round(k.H * 0.68), mid = (top + k.H) / 2 + 10, pad = k.hud(s.add.graphics(), 980);
  pad.fillStyle(0x070b1c, 0.88); pad.fillRect(0, top - 20, k.W, k.H - top + 20); pad.lineStyle(3, 0x2c3c78, 1); pad.lineBetween(0, top - 20, k.W, top - 20);
  const btn = (x, y, r, label, col, id) => {
    const c = k.hud(s.add.circle(x, y, r, col, 0.9), 981).setStrokeStyle(5, 0xffffff, 0.35);
    const t = k.hud(k.text(x, y, label, { size: Math.round(r * 0.42), color: '#ffffff' }), 982);
    c.setInteractive(); c.on('pointerdown', () => { g.held[id] = true; c.setScale(0.92); if (id === 'jump') jump(s, k, g.p[0]); if (id === 'kick') kick(s, k, g.p[0]); if (id === 'power') power(s, k, g.p[0]); });
    const up = () => { g.held[id] = false; c.setScale(1); }; c.on('pointerup', up); c.on('pointerout', up);
    return { c, t };
  };
  btn(95, mid + 30, 78, '◀', 0x2c3c78, 'left'); btn(265, mid + 30, 78, '▶', 0x2c3c78, 'right');
  btn(k.W - 95, mid + 60, 82, 'KICK', 0xff5c3b, 'kick'); btn(k.W - 255, mid + 60, 70, 'JUMP', 0x3d7bff, 'jump');
  const pb = btn(k.W - 175, mid - 95, 58, '', 0x1b1f3a, 'power');
  g.powerBtn = { x: k.W - 175, y: mid - 95, ring: k.hud(s.add.graphics(), 983), label: k.hud(k.text(k.W - 175, mid - 95, 'POWER', { size: 20, color: '#8890b8' }), 984), glow: k.hud(s.add.circle(k.W - 175, mid - 95, 80, 0xffe14d, 0.25), 979).setVisible(false) };
  pb.t.setVisible(false);
  if (s.input.keyboard) { // keys: arrows/AD move, W/↑ jump, space kick, E power
    const K = s.input.keyboard.addKeys('LEFT,RIGHT,UP,A,D,W,SPACE,E');
    s.events.on('update', () => { g.keys.left = K.LEFT.isDown || K.A.isDown; g.keys.right = K.RIGHT.isDown || K.D.isDown; g.keys.jump = K.UP.isDown || K.W.isDown; });
    s.input.keyboard.on('keydown-SPACE', () => kick(s, k, g.p[0])); s.input.keyboard.on('keydown-E', () => power(s, k, g.p[0]));
  }
}

function makeArt(s, k) {
  k.texture('net', 90, 250, (c, w, h) => { c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 2; for (let x = 0; x <= w; x += 15) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y <= h; y += 15) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } });
}
