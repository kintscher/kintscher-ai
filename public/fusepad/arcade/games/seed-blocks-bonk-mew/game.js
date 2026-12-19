// FUSE seed: BLOCK PUZZLE (Block Blast-style), hand-made. Fusion: BONK dogs and MEW cats share one board.
// 8×8 board, a tray of 3 pieces (new ones only when all 3 are placed), no rotation, no timer, nothing falls. Fill a
// row or a column to clear it. While you drag, the piece floats above your finger, a ghost shows where it snaps and
// the lines it would clear light up before you let go. Pieces come in both coins' skins: a line of ONE coin is a PURE
// clear (×2). Combos for clearing on moves in a row, a board-clear bonus, "rescue" pieces when the board is full.
// Game over when no tray piece fits. Meta: medals + a daily board (same pieces for everyone today). CONTENT = director.

const CONTENT = {
  copy: {
    title: 'BONK × MEW: BLOCK PARTY', tagline: 'Dogs and cats. One board. Clear it together.', hint: 'Drag blocks onto the board. Fill a row or column.',
    over: ['NO SPACE!', 'BOARD FULL!', 'STUCK!'], combo: ['NICE!', 'GREAT!', 'AMAZING!', 'INSANE!', 'LEGENDARY!'], pure: 'PURE {coin}!',
  },
  grid: 8,
  skins: [{ coin: 0, color: 0xff9a1f, name: 'BONK' }, { coin: 1, color: 0x9b6bff, name: 'MEW' }],
  // [cells, weight]: fixed shapes, no rotation (each turn is its own piece)
  pieces: [
    [[[0, 0]], 5], [[[0, 0], [1, 0]], 6], [[[0, 0], [0, 1]], 6], [[[0, 0], [1, 0], [2, 0]], 6], [[[0, 0], [0, 1], [0, 2]], 6],
    [[[0, 0], [1, 0], [2, 0], [3, 0]], 4], [[[0, 0], [0, 1], [0, 2], [0, 3]], 4], [[[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], 2], [[[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], 2],
    [[[0, 0], [1, 0], [0, 1], [1, 1]], 6], [[[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]], 2],
    [[[0, 0], [1, 0], [0, 1]], 3], [[[0, 0], [1, 0], [1, 1]], 3], [[[0, 0], [0, 1], [1, 1]], 3], [[[1, 0], [0, 1], [1, 1]], 3],
    [[[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]], 2], [[[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], 2], [[[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], 2], [[[2, 0], [2, 1], [2, 2], [1, 2], [0, 2]], 2],
    [[[0, 0], [1, 0], [2, 0], [1, 1]], 1], [[[1, 0], [0, 1], [1, 1], [2, 1]], 1], [[[1, 0], [2, 0], [0, 1], [1, 1]], 1], [[[0, 0], [1, 0], [1, 1], [2, 1]], 1],
  ],
  rescue: { full: 0.6, chance: 0.3 }, // board fuller than 60%: 30% chance one piece is swapped for a small one
  scoring: { cell: 1, line: 10, comboStep: 0.5, comboKeep: 3, boardClear: 500, pure: 2 },
};

FUSE.game({
  title: CONTENT.copy.title,
  tagline: CONTENT.copy.tagline,
  hint: CONTENT.copy.hint,
  controls: 'drag',
  keys: "Mouse: drag blocks onto the board",
  font: 'lilita',
  background: 0x1a1030,
  music: 'chill',
  cover: 'cover',
  meta: { medals: [2000, 6000, 15000, 30000], daily: true }, // pure skill: no upgrades; the daily board makes scores comparable

  create(s, k) {
    const N = CONTENT.grid, compact = k.H < 1350;
    const cell = Math.floor(Math.min(80, (k.H - 600) / 8.6, (k.W - 64) / N)), size = cell * N;
    const x0 = Math.round((k.W - size) / 2), y0 = compact ? 300 : Math.round(Math.min(400, k.H * 0.25));
    s.g = {
      N, cell, x0, y0, grid: Array.from({ length: N }, () => Array(N).fill(null)), tray: [null, null, null], trayY: y0 + size + 40 + cell * 1.6,
      combo: 0, sinceClear: 0, drag: null, ghosts: [], glows: [], moves: 0, lines: 0, bestCombo: 0, over: false, auto: 0,
    };
    const g = s.g;
    if (k.art('bg')) { const bg = s.add.image(k.cx, k.cy, k.art('bg')).setDepth(-10); bg.setScale(Math.max(k.W / bg.width, k.H / bg.height)); }
    else k.bg('dots', { color: 0x2a1850, color2: 0x120a22 });
    makeArt(s, k);
    // the board: a glassy panel with empty slots
    const b = s.add.graphics().setDepth(1);
    b.fillStyle(0x000000, 0.35); b.fillRoundedRect(x0 - 16, y0 - 16 + 8, size + 32, size + 32, 26);
    b.fillStyle(0x140c2a, 0.92); b.fillRoundedRect(x0 - 16, y0 - 16, size + 32, size + 32, 26);
    b.lineStyle(4, 0x5b3fa8, 0.9); b.strokeRoundedRect(x0 - 16, y0 - 16, size + 32, size + 32, 26);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { b.fillStyle(0x24184a, 1); b.fillRoundedRect(x0 + x * cell + 3, y0 + y * cell + 3, cell - 6, cell - 6, 10); }
    // mascots above the board: they cheer on clears and sweat when the board fills up
    const ms = compact ? 104 : 150;
    g.mascots = k.coins.slice(0, 2).map((c, i) => {
      const key = k.art(`m${i}-idle`) || c.key, im = s.add.image(i ? x0 + size - ms * 0.4 : x0 + ms * 0.4, y0 - 16, key).setOrigin(0.5, 1).setDepth(2);
      im.setScale(ms / Math.max(im.width, im.height)); im.base = im.scale; im.i = i; im.mood = 'idle'; im.moodT = 0;
      k.tween({ targets: im, y: im.y - 6, yoyo: true, repeat: -1, duration: 900 + i * 140, ease: 'Sine.easeInOut' });
      return im;
    });
    g.comboText = k.text(k.cx, y0 - 60, '', { size: 30, color: '#ffe14d' }).setDepth(3);
    // the tray: three equal slots, each a full third of the width as its hit area
    g.slotX = [0, 1, 2].map((i) => k.W / 6 + (i * k.W) / 3);
    const th = g.cell * 3.2, tray = s.add.graphics().setDepth(1); // a soft shelf under the three pieces
    tray.fillStyle(0x0b0618, 0.55); tray.fillRoundedRect(24, g.trayY - th / 2, k.W - 48, th, 30);
    tray.lineStyle(3, 0x5b3fa8, 0.5); tray.strokeRoundedRect(24, g.trayY - th / 2, k.W - 48, th, 30);
    [1, 2].forEach((i) => { tray.lineStyle(2, 0x5b3fa8, 0.35); tray.lineBetween((i * k.W) / 3, g.trayY - th / 2 + 18, (i * k.W) / 3, g.trayY + th / 2 - 18); });
    s.input.on('pointerdown', (p) => pick(s, k, p));
    s.input.on('pointermove', (p) => move(s, k, p));
    s.input.on('pointerup', (p) => drop(s, k, p));
    deal(s, k);
  },

  start(s, k) {
    const g = s.g;
    if (k.daily) { g.tray.forEach((t) => t && t.c.destroy()); g.tray = [null, null, null]; deal(s, k); } // today's pieces
    g.coach = k.coach('blocks-drag', 'DRAG A BLOCK ONTO THE BOARD', { arrow: 'up', x: g.slotX[1], y: g.trayY - g.cell * 2.2, textY: g.y0 + g.cell * 4, ms: 3500 });
  },

  // FUSE playtest robot (?auto=1): every 0.35 s, place the piece where it clears the most lines and leaves the fewest holes.
  autopilot(s, k) {
    const g = s.g; if (g.over || g.drag) return { x: 0, y: 0 };
    if (k.time < g.auto) return { x: 0, y: 0 };
    g.auto = k.time + 0.35;
    let best = null;
    g.tray.forEach((t, i) => { if (!t) return; for (let y = 0; y < g.N; y++) for (let x = 0; x < g.N; x++) { if (!fits(g, t.cells, x, y)) continue; const sc = evalMove(g, t.cells, x, y); if (!best || sc > best.sc) best = { i, x, y, sc }; } });
    if (best) place(s, k, best.i, best.x, best.y);
    return { x: 0, y: 0 };
  },

  update(s, k, dt) {
    const g = s.g;
    // mascots: worried when the board is crowded, back to idle after a cheer
    const fill = fillRatio(g);
    g.mascots.forEach((m) => { m.moodT -= dt; if (m.moodT <= 0) setMood(s, k, m, fill > 0.68 ? 'worry' : 'idle', 0); });
  },
});

// ───────────── board logic ─────────────
const fits = (g, cells, gx, gy) => cells.every(([x, y]) => gx + x >= 0 && gy + y >= 0 && gx + x < g.N && gy + y < g.N && !g.grid[gy + y][gx + x]);
const canPlaceAnywhere = (g, cells) => { for (let y = 0; y < g.N; y++) for (let x = 0; x < g.N; x++) if (fits(g, cells, x, y)) return true; return false; };
const fillRatio = (g) => g.grid.flat().filter(Boolean).length / (g.N * g.N);
const dims = (cells) => ({ w: Math.max(...cells.map((c) => c[0])) + 1, h: Math.max(...cells.map((c) => c[1])) + 1 });

/** Rows and columns that would be full after placing `cells` at gx, gy. */
function linesAfter(g, cells, gx, gy) {
  const filled = (x, y) => !!g.grid[y][x] || cells.some(([cx, cy]) => gx + cx === x && gy + cy === y);
  const rows = [], cols = [];
  for (let i = 0; i < g.N; i++) { let r = true, c = true; for (let j = 0; j < g.N; j++) { if (!filled(j, i)) r = false; if (!filled(i, j)) c = false; } if (r) rows.push(i); if (c) cols.push(i); }
  return { rows, cols };
}

function evalMove(g, cells, gx, gy) { // the robot's taste: clears first, then no lonely holes
  const L = linesAfter(g, cells, gx, gy); let holes = 0;
  const filled = (x, y) => x < 0 || y < 0 || x >= g.N || y >= g.N || !!g.grid[y][x] || cells.some(([cx, cy]) => gx + cx === x && gy + cy === y);
  for (let y = 0; y < g.N; y++) for (let x = 0; x < g.N; x++) if (!filled(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => filled(x + dx, y + dy)).length >= 3) holes++;
  return (L.rows.length + L.cols.length) * 100 - holes * 12 + cells.length;
}

/** Three new pieces: weighted random (seeded), at least one fits, and rescue pieces when the board is crowded. */
function deal(s, k) {
  const g = s.g, P = CONTENT.pieces, total = P.reduce((a, p) => a + p[1], 0);
  const draw = () => { let r = k.rand() * total; for (const p of P) { r -= p[1]; if (r <= 0) return p[0]; } return P[0][0]; };
  let set;
  for (let tries = 0; tries < 30; tries++) { set = [draw(), draw(), draw()]; if (set.some((c) => canPlaceAnywhere(g, c))) break; }
  if (!set.some((c) => canPlaceAnywhere(g, c))) set[0] = [[0, 0]];
  if (fillRatio(g) > CONTENT.rescue.full && k.chance(CONTENT.rescue.chance)) set[k.randInt(0, 2)] = k.pick([[[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [2, 0]]]);
  set.forEach((cells, i) => { g.tray[i] = trayPiece(s, k, cells, i); });
}

function trayPiece(s, k, cells, i) {
  const g = s.g, skin = k.coins.length > 1 ? k.randInt(0, 1) : 0, d = dims(cells), c = s.add.container(g.slotX[i], g.trayY).setDepth(20);
  cells.forEach(([x, y]) => { const im = s.add.image((x - (d.w - 1) / 2) * g.cell, (y - (d.h - 1) / 2) * g.cell, `blk-${skin}`); c.add(im); });
  const sc = Math.min(0.72, (k.W / 3 - 36) / (d.w * g.cell), (g.cell * 3.2 - 40) / (d.h * g.cell)); c.setScale(0); c.home = sc;
  k.tween({ targets: c, scale: sc, duration: 260, delay: i * 70, ease: 'Back.easeOut' });
  return { c, cells, skin, d };
}

// ───────────── drag and drop ─────────────
function pick(s, k, p) {
  const g = s.g; if (k.state !== 'play' || g.over || g.drag) return;
  if (p.y < g.trayY - g.cell * 2.6) return;
  const i = Math.max(0, Math.min(2, Math.floor(p.x / (k.W / 3)))), t = g.tray[i]; if (!t) return;
  g.drag = { i, t }; t.c.setDepth(30); k.sfx('select');
  if (g.coach) { g.coach.done(); g.coach = null; }
  k.tween({ targets: t.c, scale: 1, duration: 90 }); move(s, k, p);
}

/** Where the piece's top-left cell would land: the piece floats ~1.4 cells above the finger, so the finger never hides it. */
function target(s, p, t) {
  const g = s.g, cx = p.x, cy = p.y - (t.d.h * g.cell) / 2 - g.cell * 1.4;
  const left = cx - (t.d.w * g.cell) / 2, top = cy - (t.d.h * g.cell) / 2;
  return { cx, cy, gx: Math.round((left - g.x0) / g.cell), gy: Math.round((top - g.y0) / g.cell) };
}

function move(s, k, p) {
  const g = s.g, D = g.drag; if (!D) return;
  const T = target(s, p, D.t); D.t.c.setPosition(T.cx, T.cy);
  clearPreview(g);
  if (!fits(g, D.t.cells, T.gx, T.gy)) { D.at = null; return; }
  D.at = T;
  D.t.cells.forEach(([x, y]) => g.ghosts.push(s.add.image(g.x0 + (T.gx + x + 0.5) * g.cell, g.y0 + (T.gy + y + 0.5) * g.cell, `blk-${D.t.skin}`).setAlpha(0.35).setDepth(5)));
  const L = linesAfter(g, D.t.cells, T.gx, T.gy), col = CONTENT.skins[D.t.skin].color; // light up what would clear
  L.rows.forEach((r) => g.glows.push(s.add.rectangle(g.x0 + (g.N * g.cell) / 2, g.y0 + (r + 0.5) * g.cell, g.N * g.cell, g.cell, col, 0.32).setDepth(6)));
  L.cols.forEach((c) => g.glows.push(s.add.rectangle(g.x0 + (c + 0.5) * g.cell, g.y0 + (g.N * g.cell) / 2, g.cell, g.N * g.cell, col, 0.32).setDepth(6)));
}

function clearPreview(g) { g.ghosts.forEach((o) => o.destroy()); g.glows.forEach((o) => o.destroy()); g.ghosts = []; g.glows = []; }

function drop(s, k, p) {
  const g = s.g, D = g.drag; if (!D) return;
  move(s, k, p); clearPreview(g); g.drag = null;
  if (D.at) place(s, k, D.i, D.at.gx, D.at.gy);
  else { k.sfx('blip', { pitch: 0.6 }); k.tween({ targets: D.t.c, x: g.slotX[D.i], y: g.trayY, scale: D.t.c.home, duration: 150, ease: 'Cubic.easeOut', onComplete: () => D.t.c.setDepth(20) }); }
}

// ───────────── placing, clearing, scoring ─────────────
function place(s, k, i, gx, gy) {
  const g = s.g, t = g.tray[i], S = CONTENT.scoring; if (!t) return;
  t.c.destroy(); g.tray[i] = null; g.moves++;
  t.cells.forEach(([x, y]) => {
    const im = s.add.image(g.x0 + (gx + x + 0.5) * g.cell, g.y0 + (gy + y + 0.5) * g.cell, `blk-${t.skin}`).setDepth(8);
    g.grid[gy + y][gx + x] = { skin: t.skin, img: im }; k.squash(im, { x: 1.15, y: 0.85, ms: 70 });
  });
  k.sfx('thud', { pitch: k.rand(0.9, 1.2) });
  k.addScore(t.cells.length * S.cell);
  const L = linesAfter(g, [], 0, 0), n = L.rows.length + L.cols.length;
  if (n) clearLines(s, k, L); else { g.sinceClear++; if (g.sinceClear >= S.comboKeep && g.combo) { g.combo = 0; showCombo(s, k); } }
  if (g.tray.every((x) => !x)) deal(s, k);
  // game over: nothing in the tray fits anywhere
  if (!g.tray.some((x) => x && canPlaceAnywhere(g, x.cells))) k.after(n ? 700 : 300, () => endGame(s, k));
}

function clearLines(s, k, L) {
  const g = s.g, S = CONTENT.scoring, cells = new Map(), lines = [];
  L.rows.forEach((r) => lines.push(Array.from({ length: g.N }, (_, x) => [x, r])));
  L.cols.forEach((c) => lines.push(Array.from({ length: g.N }, (_, y) => [c, y])));
  // a line made of one coin is PURE: double points and that coin's mascot goes wild
  const pure = lines.map((ln) => { const sk = g.grid[ln[0][1]][ln[0][0]].skin; return ln.every(([x, y]) => g.grid[y][x].skin === sk) ? sk : -1; });
  lines.forEach((ln) => ln.forEach(([x, y]) => cells.set(`${x},${y}`, [x, y])));
  g.combo++; g.sinceClear = 0; g.lines += lines.length; g.bestCombo = Math.max(g.bestCombo, g.combo);
  const mult = 1 + (g.combo - 1) * S.comboStep, pureN = pure.filter((p) => p >= 0).length;
  const pts = Math.round(S.line * cells.size * lines.length * mult * (pureN ? S.pure : 1));
  // pop the cells in a wave
  let i = 0;
  cells.forEach(([x, y]) => {
    const c = g.grid[y][x]; g.grid[y][x] = null; const im = c.img, d = (i++ % g.N) * 28;
    k.tween({ targets: im, scale: im.scale * 1.35, alpha: 0, angle: k.rand(-25, 25), delay: d, duration: 260, onComplete: () => im.destroy() });
    k.after(d, () => k.burst(im.x, im.y, { color: [CONTENT.skins[c.skin].color, 0xffffff], count: 6, speed: 260, size: 9 }));
  });
  const midY = g.y0 + (g.N * g.cell) / 2;
  k.addScore(pts, k.cx, midY - 40, { size: 56, color: '#ffe14d' });
  k.sfx('coin', { pitch: 1 + Math.min(g.combo, 8) * 0.12 }); k.sfx('levelup', { pitch: 1 + lines.length * 0.15 });
  k.shake(0.004 * Math.min(4, lines.length + g.combo), 160);
  if (lines.length >= 2 || g.combo >= 2) k.popText(k.cx, midY + 40, CONTENT.copy.combo[Math.min(CONTENT.copy.combo.length - 1, lines.length + g.combo - 2)], { size: 60, color: '#ffffff' });
  pure.forEach((sk) => { if (sk < 0) return; const name = CONTENT.skins[sk].name; k.popText(k.cx, midY + 110, CONTENT.copy.pure.replace('{coin}', name), { size: 46, color: k.css(CONTENT.skins[sk].color) }); });
  g.mascots.forEach((m) => setMood(s, k, m, 'cheer', pure.includes(m.i) ? 1.8 : 1.1, pure.includes(m.i)));
  showCombo(s, k);
  if (g.grid.flat().every((c) => !c)) { // the whole board is empty: jackpot
    k.addScore(S.boardClear * mult); k.announce('BOARD CLEAR!', `+${Math.round(S.boardClear * mult)}`, { color: '#7dff9a' });
    k.burst(k.cx, midY, { color: CONTENT.skins.map((x) => x.color).concat(0xffffff), count: 60, speed: 700, size: 14 }); k.mark('boardclear');
  }
}

function showCombo(s, k) {
  const g = s.g;
  g.comboText.setText(g.combo >= 2 ? `COMBO ×${1 + (g.combo - 1) * CONTENT.scoring.comboStep}` : '');
  if (g.combo >= 2) k.squash(g.comboText, { x: 1.3, y: 1.3, ms: 90 });
}

function setMood(s, k, m, mood, secs, big) {
  if (m.mood === mood && mood !== 'cheer') return;
  m.mood = mood; m.moodT = secs;
  const key = k.art(`m${m.i}-${mood}`); if (key) m.setTexture(key);
  if (mood === 'cheer') { k.tween({ targets: m, scale: m.base * (big ? 1.25 : 1.1), duration: 120, yoyo: true }); if (big) k.burst(m.x, m.y - 60, { color: [0xffe14d, 0xffffff], count: 16 }); }
}

function endGame(s, k) {
  const g = s.g; if (g.over) return;
  g.over = true; k.shake(0.012, 300); k.sfx('thud', { pitch: 0.6 });
  g.mascots.forEach((m) => setMood(s, k, m, 'worry', 99));
  g.tray.forEach((t) => t && k.tween({ targets: t.c, alpha: 0.35, duration: 300 }));
  // a mini picture of the final board for the game-over card and the share image
  const key = `final-${Date.now()}`;
  k.texture(key, 8 * 34 + 12, 8 * 34 + 12, (c) => {
    c.fillStyle = '#140c2a'; c.beginPath(); c.roundRect(0, 0, 8 * 34 + 12, 8 * 34 + 12, 16); c.fill();
    for (let y = 0; y < g.N; y++) for (let x = 0; x < g.N; x++) { const cl = g.grid[y][x]; c.fillStyle = cl ? k.css(CONTENT.skins[cl.skin].color) : '#24184a'; c.beginPath(); c.roundRect(8 + x * 34, 8 + y * 34, 30, 30, 6); c.fill(); }
  });
  const score = k.score, day = k.daily ? ` (${k.daily.label})` : '';
  k.after(500, () => k.over({
    title: k.pick(CONTENT.copy.over),
    reason: `${g.lines} lines · best combo ×${1 + Math.max(0, g.bestCombo - 1) * CONTENT.scoring.comboStep}`,
    picture: key,
    share: `I scored ${score} in ${CONTENT.copy.title}${day}. Dogs and cats, one board. Beat me!`,
  }));
}

// ───────────── generated block art ─────────────
function makeArt(s, k) {
  const c0 = s.g.cell;
  CONTENT.skins.forEach((sk, i) => k.texture(`blk-${i}`, c0, c0, (c, w) => {
    const col = sk.color, r = w * 0.2, p = 3;
    c.fillStyle = k.css(k.shade(col, -0.45)); c.beginPath(); c.roundRect(p, p + 3, w - p * 2, w - p * 2, r); c.fill(); // bottom edge
    const gr = c.createLinearGradient(0, 0, 0, w); gr.addColorStop(0, k.css(k.shade(col, 0.35))); gr.addColorStop(0.55, k.css(col)); gr.addColorStop(1, k.css(k.shade(col, -0.2)));
    c.fillStyle = gr; c.beginPath(); c.roundRect(p, p, w - p * 2, w - p * 2 - 3, r); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.38)'; c.beginPath(); c.roundRect(p + w * 0.12, p + w * 0.08, w * 0.62, w * 0.16, w * 0.08); c.fill(); // shine
    const coin = k.coins[sk.coin]; // the coin's logo, small and soft in the middle
    if (coin && s.textures.exists(coin.key)) { c.save(); c.globalAlpha = 0.9; c.beginPath(); c.arc(w / 2, w / 2 + 2, w * 0.24, 0, Math.PI * 2); c.clip(); c.drawImage(s.textures.get(coin.key).getSourceImage(), w / 2 - w * 0.24, w / 2 + 2 - w * 0.24, w * 0.48, w * 0.48); c.restore(); }
  }));
}
