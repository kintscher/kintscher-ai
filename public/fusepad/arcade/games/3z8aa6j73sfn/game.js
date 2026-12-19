FUSE.game({
  title: 'LAUNCHPAD SUMO',
  tagline: 'Ram the rival off the chart.',
  hint: 'Drag to move. Let go to RAM the rival off the chart.',
  controls: 'stick',
  keys: 'WASD / arrows move · hold Space to charge, release to ram',
  verbs: [
    { does: 'move', touch: 'drag', key: 'ArrowLeft ArrowRight' },
    { does: 'mark', mark: 'charge-ram', touch: 'release', key: 'Space' },
  ],
  font: 'lilita',
  background: 0x8fd0ff,
  music: 'drive',
  cover: 'cover',
  meta: { medals: [1500, 4000, 8000, 14000] },

  create(s, k) {
    const cy = 230 + (k.H - 230) / 2 + 20, R = Math.min(320, (k.H - 330) / 2);
    const nC = Math.max(1, k.coins.length);
    let me = 0, riv = nC > 1 ? 1 : 0;
    if (k.team) { me = k.team.side === 0 ? k.team.sides[0].coin : k.team.sides[1].coin; riv = me === 0 ? 1 : 0; }
    s.g = { cx: k.cx, cy, R, T: 64, tiles: [], map: {}, cands: [], drops: [], me, riv, wins: [0, 0], round: 0,
      phase: 'wait', candT: 1.5, dropT: 0.8, prevHeld: false, aim: { x: 1, y: 0 }, heldT: 0, cd: 0, marks: {}, heroGrow: 0, endT: 0 };
    const g = s.g;
    if (k.art('bg')) { const b = s.add.image(k.cx, k.cy, k.art('bg')).setDepth(-20); b.setScale(Math.max(k.W / b.width, k.H / b.height)); }
    else k.bg('gradient', { color: 0x9fdcff, color2: 0x4a8fe0 });
    // the finale's green candle: a glossy body and a wick (the art has only a red one)
    k.texture('candleG', 48, 110, (c) => { c.fillStyle = '#11502c'; c.fillRect(21, 0, 6, 110); const gr = c.createLinearGradient(6, 0, 42, 0); gr.addColorStop(0, '#6ff0a0'); gr.addColorStop(1, '#1f9a4e'); c.fillStyle = gr; c.beginPath(); c.roundRect(6, 22, 36, 66, 8); c.fill(); c.strokeStyle = '#0e5a30'; c.lineWidth = 4; c.stroke(); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(12, 28, 7, 50); });
    k.texture('tileF', 64, 64,(c, w) => { const gr = c.createLinearGradient(0, 0, 0, w); gr.addColorStop(0, '#6ff0a0'); gr.addColorStop(1, '#22a85a'); c.fillStyle = gr; c.beginPath(); c.roundRect(3, 3, w - 6, w - 6, 10); c.fill(); c.strokeStyle = '#11502c'; c.lineWidth = 4; c.stroke(); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(12, 10, 30, 6); });
    g.under = s.add.graphics().setDepth(0);
    g.fx = s.add.graphics().setDepth(30);
    const mk = (ci, x, isHero) => {
      const c = k.coins[ci] || k.coins[0];
      const nm = (c && /pump/i.test(c.symbol)) ? 'pump' : 'stonk';
      const key = k.art(nm) || (c ? c.key : k.shape('circle', 100, 0x9ad4e6));
      const img = s.add.image(x, cy, key).setDepth(20);
      const mc = c && c.chain ? c.chain.marketCap : null;
      const mass = 1 + (mc ? k.clamp(Math.log10(mc / 1e6) / 4, 0, 1) * 0.3 : 0.1);
      const ch = c && c.chain && c.chain.change24h != null ? k.clamp(c.chain.change24h / 100, -0.1, 0.15) : 0;
      return { img, key, nm, x, y: cy, vx: 0, vy: 0, kx: 0, ky: 0, mass, base: 1 + ch, size: 1 + ch, ramT: 0, fall: false, hero: isHero, sym: c ? c.symbol : 'COIN', mc, state: 'idle', t: 2, ring: null };
    };
    g.hero = mk(me, k.cx - 140, true); g.foe = mk(riv, k.cx + 140, false);
    g.hero.pw = g.hero.nm === 'pump' ? 'burn' : 'shield'; g.foe.pw = g.hero.pw === 'burn' ? 'shield' : 'burn';
    [g.hero, g.foe].forEach((o) => { o.meter = 0; o.ready = false; o.shUsed = false; o.burnT = 0; o.face = { x: o.hero ? 1 : -1, y: 0 }; });
    k.player(g.hero.img);
    k.setLives(3); g.card = [];
    g.pips = k.hud(k.text(k.cx, 160, '', { size: 36, color: '#ffffff' }));
    g.info = k.hud(k.text(k.cx, 204, '', { size: 20, color: '#13315c', stroke: null }));
    buildArena(s, k);
    g.crowd = [];
    for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, ci = i % 2 ? riv : me, c = k.coins[ci] || k.coins[0], x = k.cx + Math.cos(a) * (R + 30), y = cy + Math.sin(a) * (R + 30);
      const im = s.add.image(x, y, c ? c.key : k.shape('circle', 40, 0xffd84d)).setDepth(3); im.setScale(30 / Math.max(im.width, im.height)); g.crowd.push({ im, x, y }); }
    const tk = (o, x, ox) => { const c = k.coins[o === g.hero ? me : riv]; const ch = c && c.chain ? c.chain.change24h : null; const t = k.hud(k.text(x, 124, '$' + o.sym + ' ' + (o.mc ? k.fmt(o.mc) : '--') + (ch != null ? (ch >= 0 ? ' ▲' : ' ▼') + Math.abs(ch).toFixed(1) + '%' : ''), { size: 20, color: ch != null && ch < 0 ? '#ff4d5e' : '#3fd67a', originX: ox })); k.tween({ targets: t, alpha: 0.6, yoyo: true, repeat: -1, duration: 700 }); return t; };
    g.tick = [tk(g.hero, 20, 0), tk(g.foe, k.W - 20, 1)];
    hud(s, k);
    k.input.onTap((x, y, info) => {
      if (g.phase === 'card') { endCard(s, k); if (!info || !info.key) return; g.cd = 0; g.prevHeld = false; } // Space skips the card and rams
      if (!info || !info.key || g.phase === 'rocket' || g.hero.fall) return;
      if (g.prevHeld || g.cd > 0) return;
      const f = g.foe, h = g.hero, d = Math.hypot(f.x - h.x, f.y - h.y) || 1;
      const m = Math.hypot(k.input.stick.x, k.input.stick.y);
      ram(s, k, h, m > 0.2 ? { x: k.input.stick.x / m, y: k.input.stick.y / m } : { x: (f.x - h.x) / d, y: (f.y - h.y) / d }, 0.4);
    });
  },

  start(s, k) {
    const g = s.g;
    if (k.team) k.announce('FOR $' + g.hero.sym, (k.team.sides[k.team.side].pct) + '% OF THE WAR THIS WEEK');
    showCard(s, k);
    const tip = k.hud(k.text(k.cx, g.cy + g.R * 0.75, 'DASH = drag + let go\nPOWER = grab 2 launches', { size: 30, color: '#ffffff', align: 'center' }), 102);
    k.after(2000, () => tip.destroy());
    g.coach = k.coach('sumo', 'DRAG TO MOVE · LET GO TO RAM', { arrow: 'tap', y: g.cy + g.R * 0.5, ms: 4000 });
  },

  update(s, k, dt) {
    const g = s.g, h = g.hero, f = g.foe;
    if (g.phase === 'rocket') { rocketUpdate(s, k, dt); return; }
    drawUnder(s, k);
    if (g.phase === 'card') { g.cardT -= dt; const sc = k.input.stick; if (Math.abs(sc.x) > 0.2 || Math.abs(sc.y) > 0.2) endCard(s, k); place(h); place(f); if (g.cardT <= 0) endCard(s, k); return; }
    if (g.phase === 'wait') g.phase = 'fight';
    if (g.phase !== 'fight') { const hd = k.input.held; if (!hd && g.prevHeld && !h.fall) ram(s, k, h, g.aim, Math.min(1, g.heldT / 0.7)); if (hd) g.heldT += dt; else g.heldT = 0; g.prevHeld = hd; const m0 = Math.hypot(k.input.stick.x, k.input.stick.y); if (m0 > 0.2) g.aim = { x: k.input.stick.x / m0, y: k.input.stick.y / m0 }; }
    if (g.phase !== 'fight') { const st0 = k.input.stick; if (!h.fall) { h.x += st0.x * 330 * dt; h.y += st0.y * 330 * dt; } place(h); place(f); return; }
    g.cd -= dt;
    // input
    const st = k.input.stick, mag = Math.hypot(st.x, st.y), held = k.input.held;
    if (mag > 0.2) g.aim = { x: st.x / mag, y: st.y / mag };
    if (held) g.heldT += dt;
    if (!held && g.prevHeld && !h.fall && g.cd <= 0) {
      let a = g.aim;
      if (mag <= 0.2 && g.heldT < 0.05) { const d = Math.hypot(f.x - h.x, f.y - h.y) || 1; a = { x: (f.x - h.x) / d, y: (f.y - h.y) / d }; }
      ram(s, k, h, a, Math.min(1, g.heldT / 0.7));
      if (g.coach) { g.coach.done(); g.coach = null; }
    }
    if (!held) g.heldT = 0;
    g.prevHeld = held;
    const spd = 330 * (held ? 0.6 : 1);
    if (!h.fall) { h.vx += (st.x * spd - h.vx) * Math.min(1, dt * 12); h.vy += (st.y * spd - h.vy) * Math.min(1, dt * 12); }
    ai(s, k, f, dt);
    if (!f.fall && f.selfRam) { if (f.ramT <= 0) f.selfRam = false; else { const nx = f.x + f.kx * 0.2, ny = f.y + f.ky * 0.2; if (!safeAt(g, nx, ny) || Math.hypot(nx - g.cx, ny - g.cy) > g.R * 0.6) { f.kx *= 0.2; f.ky *= 0.2; f.selfRam = false; } } }
    [h, f].forEach((o) => { if (o.fall) return; o.x += (o.vx + o.kx) * dt; o.y += (o.vy + o.ky) * dt; const fr = Math.exp(-3 * dt); o.kx *= fr; o.ky *= fr; o.ramT -= dt; });
    collide(s, k, h, f);
    // charge visual
    g.fx.clear();
    if (!g.tm) { g.tm = k.hud(s.add.graphics(), 60); g.tmT = k.hud(k.text(k.cx, 268, '', { size: 22, color: '#ffffff' }), 61); }
    g.tm.clear(); g.tmT.setText('');
    if (g.round === 3) { const ro = g.ro || 0, rr = g.rr || 0, side = ro > rr ? 1 : rr > ro ? -1 : 0, steep = side ? 1 : 0.35;
      const dh = Math.hypot(h.x - g.cx, h.y - g.cy), df = Math.hypot(f.x - g.cx, f.y - g.cy), L = side === 1 ? f : side === -1 ? h : (dh > df ? h : f);
      const lx = L.x - g.cx, ly = L.y - g.cy, ll = Math.hypot(lx, ly) || 1; let tx = lx / ll, ty = ly / ll; // downhill toward the leader: the coin behind gets the comeback
      if (side === 1) { const ex = f.x - h.x, ey = f.y - h.y, el = Math.hypot(ex, ey) || 1; tx = ex / el; ty = ey / el; } else if (side === -1) { const ex = h.x - f.x, ey = h.y - f.y, el = Math.hypot(ex, ey) || 1; tx = ex / el; ty = ey / el; }
      g.tdx = (g.tdx ?? tx) + (tx - (g.tdx ?? tx)) * Math.min(1, dt * 4); g.tdy = (g.tdy ?? ty) + (ty - (g.tdy ?? ty)) * Math.min(1, dt * 4); g.tst = (g.tst ?? steep) + (steep - (g.tst ?? steep)) * Math.min(1, dt * 4);
      const dl = Math.hypot(g.tdx, g.tdy) || 1, ux = g.tdx / dl, uy = g.tdy / dl, sp = g.tst;
      if (g.tiltSide !== undefined && side !== 0 && side !== g.tiltSide) { k.announce('THE FLIP!', 'Chart now leans for $' + (side === 1 ? g.hero.sym : g.foe.sym), { color: '#ffd84d', hold: 700 }); k.shake(0.02, 300); k.sfx('warning'); k.mark('tilt-flip'); }
      if (side !== 0) g.tiltSide = side;
      [h, f].forEach((o) => { if (!o.fall && !(o.hero && k.test.god)) { o.x += ux * 150 * sp * dt; o.y += uy * 150 * sp * dt; } });
      g.tiles.forEach((t) => { if (t.st === 'gone') return; const p = ((t.x - g.cx) * ux + (t.y - g.cy) * uy) / g.R; t.img.y = t.y + p * 22 * sp; if (t.st === 'ok') t.img.setTint(Phaser.Display.Color.GetColor(255 - Math.max(0, p) * 90 * sp, 255 - Math.max(0, p) * 60 * sp, 255)); });
      g.fx.lineStyle(12, 0xff4d5e, 0.5); g.fx.lineBetween(g.cx, g.cy, g.cx + ux * 160 * sp, g.cy + uy * 160 * sp); g.fx.fillStyle(0xff4d5e, 0.5); g.fx.fillCircle(g.cx + ux * 160 * sp, g.cy + uy * 160 * sp, 16);
      const mx = k.cx, my = 240, ang = Math.atan2(uy, ux); g.tm.fillStyle(0x0b1f3a, 0.7); g.tm.fillRoundedRect(mx - 200, my - 18, 400, 36, 18); g.tm.lineStyle(8, side ? 0xffd84d : 0xffffff, 1); g.tm.lineBetween(mx - 170 * Math.cos(0) , my + Math.sin(ang) * 0, mx - 170, my); g.tm.clear(); g.tm.fillStyle(0x0b1f3a, 0.7); g.tm.fillRoundedRect(mx - 200, my - 18, 400, 36, 18);
      const lean = ux * sp; g.tm.fillStyle(lean < 0 ? 0xff4d5e : 0x3fd67a, 0.95); g.tm.fillRect(lean < 0 ? mx + lean * 190 : mx, my - 12, Math.abs(lean) * 190, 24); g.tm.fillStyle(0xffffff, 1); g.tm.fillRect(mx - 2, my - 18, 4, 36);
      g.tmT.setText((side === 1 ? 'TILT HELPS $' + g.hero.sym : side === -1 ? 'TILT HELPS $' + g.foe.sym : 'TILT: EVEN') + ' · ' + Math.round(sp * 30) + '°'); }
    if (g.round === 4 && g.bossG) { const hp = g.bossHP, ph = hp > 66 ? 1 : hp > 33 ? 2 : 3;
      g.bossG.clear(); g.bossG.fillStyle(0x0b1f3a, 0.8); g.bossG.fillRoundedRect(k.cx - 210, 240, 420, 30, 12); g.bossG.fillStyle(hp > 0 ? 0xff4d5e : 0xffd84d, 1); g.bossG.fillRoundedRect(k.cx - 204, 245, 408 * Math.max(0, hp) / 100, 20, 8);
      g.bossL.setText(hp > 0 ? '$' + f.sym + ' · MCAP ' + (f.mc ? '$' + k.fmt(f.mc) : '--') + ' · PHASE ' + ph : 'WOBBLING! RING IT OUT');
      if (f.state === 'aim' && f.aim && !f.fall) { g.fx.lineStyle(10, 0xff4d5e, 0.85); g.fx.lineBetween(f.x, f.y, f.x + f.aim.x * 700, f.y + f.aim.y * 700); }
      if (ph >= 2 && hp > 0 && !f.fall) { g.stompT -= dt; if (g.stompT <= 0) { g.stompT = 3.2; g.waves.push({ x: f.x, y: f.y, r: rad(f), hit: false }); k.shake(0.015, 200); k.sfx('boom'); k.squash(f.img, { x: 1.4, y: 0.6 }); k.mark('boss-stomp'); } }
      g.waves = g.waves.filter((w) => { w.r += 420 * dt; g.fx.lineStyle(12, 0xff4d5e, 0.8); g.fx.strokeCircle(w.x, w.y, w.r); const d = Math.hypot(h.x - w.x, h.y - w.y);
        if (!w.hit && !h.fall && Math.abs(d - w.r) < rad(h) * 0.6) { w.hit = true; if (h.ramT > 0) { k.popText(h.x, h.y - 100, 'DASHED THROUGH!', { size: 30, color: '#3fd67a' }); addPts(s, k, 100, h.x, h.y - 60); } else if (!k.test.god) { const dd = d || 1; h.kx += (h.x - w.x) / dd * 800; h.ky += (h.y - w.y) / dd * 800; k.popText(h.x, h.y - 100, 'SHOCKWAVE!', { size: 30, color: '#ff4d5e' }); k.sfx('hit'); } }
        return w.r < g.R * 1.4; });
      if (ph === 3) { if (!g.shR) { g.shR = g.R; if (!g.shrAnn) { g.shrAnn = true; k.announce('ARENA SHRINKS', 'Finish it fast', { color: '#ff4d5e', hold: 700 }); } } g.shR = Math.max(g.R * 0.45, g.shR - 14 * dt);
        g.tiles.forEach((t) => { if (t.st === 'ok' && Math.hypot(t.x - g.cx, t.y - g.cy) > g.shR) { t.st = 'crack'; t.t = 0.8; t.img.setTint(0xff6a6a); } }); }
      if (hp <= 0 && !f.fall) f.img.setAngle(Math.sin(k.time * 20) * 15); }
    h.face = g.aim;
    [h, f].forEach((o) => { if (o.fall) return; const r = rad(o);
      for (let i = 0; i < 2; i++) { g.fx.fillStyle(o.ready || o.meter > i ? 0xffd84d : 0x13315c, 0.9); g.fx.fillCircle(o.x - 14 + i * 28, o.y + r + 18, 9); }
      if (o.pw === 'shield' && o.ready && !o.shUsed) { const a = Math.atan2(o.face.y, o.face.x); g.fx.lineStyle(10, 0x4dc8ff, 0.95); g.fx.beginPath(); g.fx.arc(o.x, o.y, r + 12, a - 1.05, a + 1.05); g.fx.strokePath(); }
      if (o.pw === 'burn' && o.ready) { g.fx.lineStyle(5, 0xff8a2b, 0.6 + Math.sin(k.time * 12) * 0.3); g.fx.strokeCircle(o.x, o.y, r + 6); }
      if (o.burnT > 0) { o.burnT -= dt; const kl = Math.hypot(o.kx, o.ky) || 1, bx = o.x - o.kx / kl * (r + 30), by = o.y - o.ky / kl * (r + 30), t = g.map[tileKey(g, bx, by)];
        if (t && t.st === 'ok') { t.st = 'crack'; t.t = 0.5; t.img.setTint(0xff8a2b); k.burst(bx, by, { color: [0xff8a2b, 0xffd84d], count: 6, speed: 200 }); } } });
    if (held && !h.fall) { const c = Math.min(1, g.heldT / 0.7), r = rad(h); g.fx.lineStyle(6, c >= 1 ? 0xffd84d : 0xffffff, 0.9); g.fx.strokeCircle(h.x, h.y, r + 10 + c * 20); g.fx.lineStyle(10, 0xffd84d, 0.8); g.fx.lineBetween(h.x + g.aim.x * r, h.y + g.aim.y * r, h.x + g.aim.x * (r + 40 + c * 90), h.y + g.aim.y * (r + 40 + c * 90)); }
    // candles
    g.candT -= dt;
    if (g.candT <= 0) { g.candT = Math.max(0.8, 2.3 - g.round * 0.25) * (g.round === 1 ? 0.55 : 1); dropCandle(s, k); if (g.round >= 2 && k.chance(0.5)) dropCandle(s, k); }
    g.dropT -= dt;
    if (g.dropT <= 0) { g.dropT = k.rand(2.2, 3.4); dropLaunch(s, k); }
    // tiles
    g.tiles.forEach((t) => { if (t.st === 'crack') { t.t -= dt; t.img.x = t.x + k.rand(-3, 3); if (g.round === 1) t.img.setTint(Math.floor(t.t * 8) % 2 ? 0xff3030 : 0xffffff); if (t.t <= 0) breakTile(s, k, t); } });
    // pickups
    g.drops = g.drops.filter((d) => {
      if (!d.landed) return true;
      d.life -= dt; d.img.y = d.y + Math.sin(k.time * 6) * 5;
      for (const o of [h, f]) if (!o.fall && Math.hypot(o.x - d.x, o.y - d.y) < rad(o) + 26) { grow(s, k, o); d.img.destroy(); return false; }
      if (d.life <= 0 || !onFloor(g, d.x, d.y)) { d.img.destroy(); return false; }
      return true;
    });
    place(h); place(f);
    [h, f].forEach((o) => { if (!o.fall && !onFloor(g, o.x, o.y)) { if (o.hero && k.test.god) { const t = g.map[tileKey(g, o.x, o.y)]; if (t) { t.st = 'ok'; t.img.setAlpha(1).setPosition(t.x, t.y).clearTint(); } else { const dx = o.x - g.cx, dy = o.y - g.cy, d = Math.hypot(dx, dy) || 1, r = g.R * 0.8; o.x = g.cx + dx / d * Math.min(d, r); o.y = g.cy + dy / d * Math.min(d, r); } o.kx = o.ky = 0; } else fallOff(s, k, o); } });
  },
});

function rad(o) { return 50 * o.size; }
function addPts(s, k, n, x, y) { k.addScore(n, x, y, { color: '#ffd84d' }); k.popText(x, y - 40, '+' + n + ' pts for $' + s.g.hero.sym, { size: 22, color: '#ffffff' }); }
function place(o) {
  const sc = (100 * o.size) / Math.max(o.img.width, o.img.height);
  if (!o.fall) o.img.setPosition(o.x, o.y).setScale(sc * (o.ramT > 0 ? 1.1 : 1), sc * (o.ramT > 0 ? 0.9 : 1));
  o.img.setDepth(20 + o.y / 1000);
}
function tileKey(g, x, y) { return Math.round((x - g.cx) / g.T) + ',' + Math.round((y - g.cy) / g.T); }
function onFloor(g, x, y) { const t = g.map[tileKey(g, x, y)]; return !!t && t.st !== 'gone'; }
function needOf(g) { return [2, 2, 2, 2, 3][Math.min(4, g.round)]; } // ring-outs a round needs
function safeAt(g, x, y) { const t = g.map[tileKey(g, x, y)]; return !!t && t.st === 'ok'; }

function buildArena(s, k) {
  const g = s.g;
  g.tiles.forEach((t) => t.img.destroy()); g.tiles = []; g.map = {};
  const R = g.R * (1 - Math.min(0.25, g.round * 0.05)), n = Math.ceil(R / g.T);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const x = g.cx + i * g.T, y = g.cy + j * g.T;
    if (Math.hypot(x - g.cx, y - g.cy) > R) continue;
    const img = s.add.image(x, y, k.art('tile') || 'tileF').setDepth(2);
    img.setDisplaySize(g.T + 2, g.T + 2);
    const t = { x, y, img, st: 'ok', t: 0 };
    g.tiles.push(t); g.map[i + ',' + j] = t;
  }
}
function drawUnder(s, k) {
  const g = s.g, G = g.under; G.clear();
  g.tiles.forEach((t) => { if (t.st !== 'gone') { G.fillStyle(0x0e5a30, 1); G.fillRect(t.x - g.T / 2, t.y - g.T / 2 + 8, g.T, g.T + 40); G.fillStyle(0x1f8a48, 1); G.fillRect(t.x - 4, t.y + g.T / 2, 8, 60); } });
}

function ram(s, k, o, a, c) {
  const g = s.g, p = 650 + c * 650;
  o.kx = a.x * p; o.ky = a.y * p; o.ramT = 0.35 + c * 0.2; o.selfRam = !o.hero; if (o.hero) { g.spam = c < 0.3 && k.time - (g.lastRam ?? -9) < 0.9 ? (g.spam || 0) + 1 : 0; g.lastRam = k.time; g.cd = 0.45 + Math.min(1, g.spam * 0.25); if (g.spam > 1) { o.kx *= 0.6; o.ky *= 0.6; } }
  if (o.pw === 'burn' && o.ready && !o.fall && (c >= 1 || !o.hero)) { o.ready = false; o.meter = 0; o.burnT = 0.5; k.popText(o.x, o.y - 120, 'BUYBACK!', { size: 40, color: '#ff8a2b' }); k.sfx('explode'); k.flash(0xff8a2b, 150); k.mark('buyback'); }
  if (k.art(o.nm + '-ram')) o.img.setTexture(k.art(o.nm + '-ram'));
  k.after(450, () => { if (o.img.active) o.img.setTexture(o.key); });
  k.sfx('dash', { pitch: 1.4 - c * 0.5 }); k.burst(o.x, o.y, { color: [0xffffff, 0xffd84d], count: 8 + c * 14, speed: 300 });
  k.trail(o.img, { color: 0xffd84d, size: 40, every: 30, life: 250 }).stop && k.after(400, () => {});
  if (o.hero) { k.mark('charge-ram');
    if (g.round === 2 && !g.foe.fall) k.after(550, () => { const f = g.foe; if (g.phase === 'fight' && !f.fall) { k.popText(f.x, f.y - 100, 'COPY PASTED!', { size: 40, color: '#ff4d5e' }); k.shake(0.01, 120); ram(s, k, f, { x: -a.x, y: -a.y }, c); } }); }
  if (o.fall) { o.kx = o.ky = 0; }
}

function collide(s, k, a, b) {
  if (a.fall || b.fall) return;
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, min = rad(a) + rad(b);
  if (d >= min) return;
  const nx = dx / d, ny = dy / d, ma = a.mass * a.size * a.size, mb = b.mass * b.size * b.size, ov = min - d;
  const fa = a.hero && k.test.god ? 0 : mb / (ma + mb), fb = b.hero && k.test.god ? 0 : ma / (ma + mb), sf = fa + fb || 1;
  a.x -= nx * ov * fa / sf; a.y -= ny * ov * fa / sf; b.x += nx * ov * fb / sf; b.y += ny * ov * fb / sf;
  const rv = (a.vx + a.kx - b.vx - b.kx) * nx + (a.vy + a.ky - b.vy - b.ky) * ny;
  if (rv <= 0) return;
  for (const [at, df, sg] of [[a, b, 1], [b, a, -1]]) {
    if (at.ramT > 0 && df.pw === 'shield' && df.ready && !df.shUsed && (-nx * sg * df.face.x - ny * sg * df.face.y) > 0.5) {
      df.shUsed = true; at.kx = -nx * sg * 900; at.ky = -ny * sg * 900; at.ramT = 0; df.kx = df.ky = 0;
      k.popText(df.x, df.y - 120, 'SHIELD!', { size: 40, color: '#4dc8ff' }); k.sfx('thud', { pitch: 1.5 }); k.ring(df.x, df.y, 0x4dc8ff, 120, 250); k.shake(0.012, 140); k.mark('shield');
      return;
    }
  }
  let j = 1.9 * rv / (1 / ma + 1 / mb);
  if (a.ramT > 0 || b.ramT > 0) j *= 1.5;
  const ga = a.hero && k.test.god, gb = b.hero && k.test.god;
  const rs = 1 - 0.08 * s.g.round, ba = (a.brace ? 0.5 : 1) * (a.hero ? 1 : rs), bb = (b.brace ? 0.5 : 1) * (b.hero ? 1 : rs); // the rival gets steadier each round a.selfRam = b.selfRam = false;
  if (!ga) { a.kx -= j / ma * nx * ba; a.ky -= j / ma * ny * ba; }
  if (!gb) { b.kx += j / mb * nx * bb; b.ky += j / mb * ny * bb; }
  if (rv > 350) {
    const rm = a.ramT > 0 || b.ramT > 0; k.hitstop(rm ? Math.min(150, 50 + rv / 12) : Math.min(90, rv / 15)); k.shake(rm ? Math.min(0.05, 0.015 + rv / 25000) : Math.min(0.03, rv / 40000), rm ? 260 : 180); if (rm) k.flash(0xffffff, 80); k.sfx('hit', { pitch: 0.7 + Math.random() * 0.4 });
    k.burst((a.x + b.x) / 2, (a.y + b.y) / 2, { color: [0xffffff, 0xffd84d, 0x3fd67a], count: 20, speed: 500 });
    k.ring((a.x + b.x) / 2, (a.y + b.y) / 2, 0xffffff, 90, 220);
    if (a.ramT > 0 && a.hero) { const pts = Math.round(rv / 10); addPts(s, k, pts, b.x, b.y - 70); if (s.g.foe === b) k.popText(b.x, b.y - 120, k.pick(['BONK!', 'RAMMED!', 'WHAM!']), { size: 38, color: '#ffd84d' });
      if (s.g.round === 4 && s.g.foe === b && s.g.bossHP > 0) { s.g.bossHP = Math.max(0, s.g.bossHP - (6 + rv / 150)); k.popText(b.x, b.y - 160, '-HP', { size: 30, color: '#ff4d5e' }); if (s.g.bossHP <= 0) { k.announce('IT WOBBLES!', 'Next ring-out wins', { color: '#ffd84d', hold: 800 }); k.mark('boss-zero'); } } }
  }
}

function ai(s, k, f, dt) {
  const g = s.g, h = g.hero; if (f.fall) return;
  const dx = h.x - f.x, dy = h.y - f.y, d = Math.hypot(dx, dy) || 1;
  { const fx = f.face.x + (dx / d - f.face.x) * Math.min(1, dt * 1.5), fy = f.face.y + (dy / d - f.face.y) * Math.min(1, dt * 1.5), fl = Math.hypot(fx, fy) || 1; f.face = { x: fx / fl, y: fy / fl }; }
  const L = g.round, spd = 190 + L * 30;
  const px = -dy / d, py = dx / d, sideS = ((f.x + px * 50 - g.cx) ** 2 + (f.y + py * 50 - g.cy) ** 2) < ((f.x - px * 50 - g.cx) ** 2 + (f.y - py * 50 - g.cy) ** 2) ? 1 : -1;
  // dodge an incoming ram (rolled once per hero dash)
  if (h.ramT <= 0) f.rolled = false;
  const inc = h.ramT > 0 ? -(h.kx * dx + h.ky * dy) / d : 0;
  if (inc > 250 && d < 320 && !f.rolled && f.state !== 'counter') { f.rolled = true;
    if (k.chance(0.45 + L * 0.12)) { const p = 650 + L * 90; f.kx += px * sideS * p; f.ky += py * sideS * p; f.ring?.destroy(); f.ring = null; f.state = 'counter'; f.t = Math.max(0.2, 0.4 - L * 0.04); k.popText(f.x, f.y - 100, 'DODGED!', { size: 30, color: '#ff4d5e' }); k.sfx('whoosh', { pitch: 1.5 }); k.mark('ai-dodge'); return; } }
  if (f.state === 'counter') { f.vx *= 0.85; f.vy *= 0.85; f.t -= dt; if (f.t <= 0) { f.state = 'idle'; f.t = k.rand(1.2, 2) - L * 0.15; ram(s, k, f, { x: dx / d, y: dy / d }, f.ready ? 1 : 0.6 + L * 0.1); k.popText(f.x, f.y - 100, 'COUNTER!', { size: 30, color: '#ff4d5e' }); } return; }
  // keep distance, stand between you and the edge (bait), never just walk in
  const ux = -dx / d, uy = -dy / d; let gx = h.x + ux * 230, gy = h.y + uy * 230; const gd = Math.hypot(gx - g.cx, gy - g.cy), lim = g.R * 0.3;
  if (gd > lim) { gx = g.cx + (gx - g.cx) / gd * lim; gy = g.cy + (gy - g.cy) / gd * lim; }
  const charging = k.input.held && g.heldT > 0.15 && (g.aim.x * ux + g.aim.y * uy) > 0.8;
  f.brace = k.input.held && g.heldT > 0.15;
  if (f.brace) { f.vx *= 0.9; f.vy *= 0.9; }
  if (charging && L >= 1) { gx = f.x + px * sideS * 120; gy = f.y + py * sideS * 120; }
  let tx = gx - f.x, ty = gy - f.y; const tl = Math.hypot(tx, ty); tx = tl > 20 ? tx / tl : 0; ty = tl > 20 ? ty / tl : 0;
  const ax = f.x + tx * 70, ay = f.y + ty * 70;
  const cd = Math.hypot(f.x - g.cx, f.y - g.cy);
  if (!safeAt(g, ax, ay) || cd > g.R * 0.45) { let bs = -1, bx = (g.cx - f.x) / (cd || 1), by = (g.cy - f.y) / (cd || 1);
    for (let i = 0; i < 12; i++) { const an = i / 12 * Math.PI * 2, cx2 = Math.cos(an), cy2 = Math.sin(an), qx = f.x + cx2 * 70, qy = f.y + cy2 * 70; if (!safeAt(g, qx, qy)) continue; const sc = -Math.hypot(qx - g.cx, qy - g.cy) + (safeAt(g, f.x + cx2 * 130, f.y + cy2 * 130) ? 60 : 0); if (bs === -1 || sc > bs) { bs = sc; bx = cx2; by = cy2; } }
    tx = bx; ty = by; }
  if (f.state === 'idle') {
    f.vx += (tx * spd - f.vx) * Math.min(1, dt * 6); f.vy += (ty * spd - f.vy) * Math.min(1, dt * 6);
    f.t -= dt;
    const hEdge = Math.hypot(h.x - g.cx, h.y - g.cy) > g.R * 0.45;
    if (f.t <= 0 && d < 380 && (hEdge || f.t < -1.5)) { f.state = 'aim'; f.t = g.round === 4 ? 0.8 : Math.max(0.35, 0.8 - g.round * 0.1); f.aim = { x: dx / d, y: dy / d }; f.ring = s.add.circle(f.x, f.y, rad(f) + 20).setStrokeStyle(8, 0xff4d5e, 0.9).setDepth(19); k.sfx('charge', { pitch: 1.4 }); }
  } else if (f.state === 'aim') {
    f.vx *= 0.85; f.vy *= 0.85; f.t -= dt;
    if (f.ring) f.ring.setPosition(f.x, f.y).setScale(1 + Math.sin(k.time * 30) * 0.08);
    if (f.t <= 0) { f.ring?.destroy(); f.ring = null; f.state = 'idle'; f.t = k.rand(1.2, 2.2) - g.round * 0.15; ram(s, k, f, f.aim, f.ready && f.pw === 'burn' ? 1 : 0.55 + g.round * 0.1); }
  }
}

function dropCandle(s, k) {
  const g = s.g, ok = g.tiles.filter((t) => t.st === 'ok'); if (ok.length < 6) return;
  let t = k.pick(ok);
  if (k.chance(0.5)) { const o = k.pick([g.hero, g.foe]); const n = ok.filter((q) => Math.hypot(q.x - o.x, q.y - o.y) < 160); if (n.length) t = k.pick(n); }
  t.st = 'warn';
  const r2 = g.round === 1;
  const w = r2 ? s.add.ellipse(t.x, t.y + 6, 50, 26, 0x000000, 0.35).setDepth(5) : s.add.circle(t.x, t.y, 34, 0xff4d5e, 0.3).setStrokeStyle(4, 0xff4d5e).setDepth(5);
  if (r2) k.tween({ targets: w, scaleX: 1.8, scaleY: 1.8, alpha: 0.6, duration: 900 });
  else k.tween({ targets: w, alpha: 0.9, yoyo: true, repeat: 3, duration: 110 });
  k.after(900, () => {
    w.destroy(); if (!t.img.active) return;
    const c = s.add.image(t.x, t.y - 600, k.art('candle-red') || k.shape('square', 50, 0xff4d5e)).setDepth(40);
    c.setScale(110 / Math.max(c.width, c.height));
    k.tween({ targets: c, y: t.y - 30, duration: 220, ease: 'Quad.easeIn', onComplete: () => {
      c.destroy(); if (!t.img.active) return;
      t.st = 'crack'; t.t = g.round === 1 ? 1 : 0.6; t.img.setTint(0xff6a6a); k.shake(0.01, 120); k.sfx('thud');
      if (g.round === 1) { for (const o of [g.hero, g.foe]) { if (o.fall || (o.hero && k.test.god)) continue; const dx = o.x - t.x, dy = o.y - t.y, dd = Math.hypot(dx, dy) || 1; if (dd < rad(o) + 45) { o.kx += dx / dd * 750; o.ky += dy / dd * 750; k.popText(o.x, o.y - 100, 'CANDLE HIT!', { size: 30, color: '#ff4d5e' }); k.sfx('hit'); k.squash(o.img, { x: 1.3, y: 0.7 }); } } }
      k.burst(t.x, t.y, { color: [0xff4d5e, 0xffffff], count: 12 }); k.mark('floor-crumble');
      // crack a neighbour too
      const nb = g.tiles.find((q) => q.st === 'ok' && Math.hypot(q.x - t.x, q.y - t.y) < g.T * 1.1);
      if (nb && g.round >= 1) { nb.st = 'crack'; nb.t = 0.9; nb.img.setTint(0xff9a9a); }
    } });
  });
}
function breakTile(s, k, t) {
  t.st = 'gone'; t.img.x = t.x;
  k.tween({ targets: t.img, y: t.y + 400, alpha: 0, angle: k.rand(-40, 40), duration: 600, ease: 'Quad.easeIn' });
}

function dropLaunch(s, k) {
  const g = s.g, ok = g.tiles.filter((t) => t.st === 'ok'); if (!ok.length) return;
  const t = k.pick(ok);
  const img = s.add.image(t.x, t.y - 700, k.art('launch') || k.shape('star', 56, 0xffd84d)).setDepth(35);
  img.setScale(64 / Math.max(img.width, img.height));
  const d = { x: t.x, y: t.y, img, landed: false, life: 6 };
  g.drops.push(d);
  k.tween({ targets: img, y: t.y, duration: 700, ease: 'Bounce.easeOut', onComplete: () => { d.landed = true; k.sfx('pop', { pitch: 1.5 }); } });
}
function grow(s, k, o) {
  const g = s.g;
  o.size = Math.min(o.base + 0.9, o.size + 0.09);
  k.mark('grow-pickup'); k.sfx('power', { pitch: 1 + o.size * 0.2 });
  if (!o.ready) { o.meter++; if (o.meter >= 2) { o.ready = true; o.shUsed = false; k.popText(o.x, o.y + 90, o.pw === 'burn' ? 'BURN READY' : 'SHIELD UP', { size: 24, color: o.pw === 'burn' ? '#ff8a2b' : '#4dc8ff' }); } } k.squash(o.img, { x: 1.3, y: 1.3 });
  k.burst(o.x, o.y, { color: [0xffd84d, 0xffffff], count: 16 });
  if (o.hero) { addPts(s, k, 50, o.x, o.y - 80); k.popText(o.x, o.y - 130, 'FRESH LAUNCH! BIGGER', { size: 28, color: '#3fd67a' }); }
  else k.popText(o.x, o.y - 110, '$' + o.sym + ' GREW!', { size: 26, color: '#ff4d5e' });
}

function fallOff(s, k, o) {
  const g = s.g;
  if (g.round === 4 && !o.hero && (g.bossHP ?? 0) > 0) { o.x = g.cx; o.y = g.cy; o.kx = o.ky = o.vx = o.vy = 0; const t = g.map['0,0']; if (t) { t.st = 'ok'; t.img.setAlpha(1).setPosition(t.x, t.y).setAngle(0).clearTint(); } k.popText(g.cx, g.cy - 110, 'HP LEFT! KEEP RAMMING', { size: 30, color: '#ff4d5e' }); k.sfx('thud'); return; } o.fall = true; g.phase = 'roundEnd'; g.fx.clear();
  if (g.foe.ring) { g.foe.ring.destroy(); g.foe.ring = null; }
  k.sfx('whoosh', { pitch: 0.6 });
  k.tween({ targets: o.img, scale: 0.05, angle: 540, y: o.y + 260, alpha: 0, duration: 800, ease: 'Quad.easeIn' });
  const heroWon = !o.hero;
  g.wins[heroWon ? 0 : 1]++;
  const need = needOf(g);
  if (heroWon && g.round === 4 && g.bossHP <= 0) g.ro = need - 1;
  if (heroWon) g.ro = (g.ro || 0) + 1; else g.rr = (g.rr || 0) + 1;
  const decided = heroWon ? g.ro >= need : g.rr >= need;
  let dead = false;
  if (!heroWon && decided) { if (k.lives > 1) k.hurt({ reason: 'pushed off' }); else { k.setLives(0); dead = true; } }
  if (decided) { k.slowmo(0.3, 700); const cam = s.cameras.main; cam.zoomTo(1.5, 250); cam.pan(o.x, o.y, 250); k.after(900, () => { cam.zoomTo(1, 250); cam.pan(k.cx, k.cy, 250); }); }
  else k.slowmo(0.35, 600);
  hud(s, k);
  g.crowd.forEach((c, i) => { k.tween({ targets: c.im, y: c.y - 30, duration: 140, yoyo: true, repeat: 3, delay: i * 25, ease: 'Quad.easeOut' }); });
  for (let i = 0; i < 4; i++) { const c = k.pick(g.crowd); k.popText(c.x, c.y - 30, k.pick(heroWon ? ['LFG!', 'WAGMI!', 'GG!', 'RING OUT!'] : ['OOF!', 'SO CLOSE!', 'NEXT ONE!', 'GG!']), { size: 22, color: '#ffffff' }); }
  k.burst(g.cx, g.cy, { color: [0xffd84d, 0x3fd67a, 0xffffff], count: 30, speed: 600 });
  if (heroWon) {
    addPts(s, k, 1000 + g.round * 250, g.cx, g.cy - 60); k.sfx('win');
    k.announce('RING OUT!', '$' + g.hero.sym + ' PUMPS BIGGER', { color: '#3fd67a', hold: 900 });
    g.hero.base += 0.14; g.heroGrow++;
    if (!g.marks.twist) { g.marks.twist = true; k.mark('twist'); }
    if (!decided) k.popText(g.cx, g.cy + 60, 'RING-OUT ' + g.ro + '/' + need + ' · ONE MORE!', { size: 34, color: '#ffd84d' });
  } else { k.sfx('lose'); k.announce('PUSHED OUT!', decided ? '$' + g.foe.sym + ' takes the round' : '$' + g.foe.sym + ' ' + g.rr + '/' + need, { color: '#ff4d5e', hold: 900 }); }
  k.after(1500, () => {
    if (!decided) return nextRound(s, k, false, true);
    if (heroWon) { if (g.round >= 4) return rocket(s, k); return nextRound(s, k); }
    g.ro = 0; g.rr = 0;
    if (dead) {
      if (k.test.god) { k.setLives(3); return nextRound(s, k, false); }
      const rk = ['PAPER HANDS', 'BAG HOLDER', 'HODLER', 'WHALE', 'DIAMOND HANDS'][g.round];
      k.over({ title: 'RING OUT', reason: `Fell in round ${g.round + 1}/5 vs $${g.foe.sym} · rank: ${rk}`, share: `$${g.hero.sym} reached round ${g.round + 1}/5 vs $${g.foe.sym} in LAUNCHPAD SUMO. Rank: ${rk}. Your turn.`,
        revive: { text: 'One more life', then: () => { k.setLives(1); nextRound(s, k, false); } } });
      return;
    }
    nextRound(s, k, false);
  });
}

function nextRound(s, k, adv, noCard) {
  const g = s.g; if (adv !== false) { g.round++; g.ro = 0; g.rr = 0; }
  buildArena(s, k);
  g.drops.forEach((d) => d.img.destroy()); g.drops = [];
  [g.hero, g.foe].forEach((o, i) => {
    o.fall = false; o.x = g.cx + (i ? 130 : -130); o.y = g.cy; o.vx = o.vy = o.kx = o.ky = 0; o.state = 'idle'; o.t = 2; o.shUsed = false; o.burnT = 0;
    o.size = o.hero ? o.base : o.base + g.round * 0.06 + (g.round === 4 ? 0.5 : 0); o.img.setAlpha(1).setAngle(0).setTexture(o.key);
  });
  g.candT = 1.2; g.dropT = 0.6; g.cd = 0; g.shR = 0; g.waves = []; // a launch and a red candle early in every round g.prevHeld = k.input.held;
  hud(s, k);
  if (noCard) { g.phase = 'fight'; g.cd = 0.3; g.prevHeld = k.input.held; g.heldT = 0; g.fx.clear(); } else showCard(s, k);
}
function showCard(s, k) {
  const g = s.g, C = [['LAUNCH DAY', 'Two launchpads. One chart. Ring $' + g.foe.sym + ' out.'], ['RED CANDLES', 'Red candles crack the floor faster. Hold the chart.'], ['COPY PASTE', 'Stock pairs on both pads now. $' + g.foe.sym + ' copies your dash.'], ['THE FLIP', '6 Sep: StonkFun out-earned pump.fun for a day. The chart tilts to whoever is losing.'], ['MEGA RIVAL', '$' + g.foe.sym + ' at full market-cap mass. Grab launches, power up, ram hard.']][Math.min(4, g.round)].slice();
  const need = needOf(g); const W = ['NEW: falling red candles crack tiles', 'NEW: candles crack faster, two at a time', 'NEW: rival copies every dash', 'NEW: the floor tilts to the loser', 'NEW: giant rival, first to 3'][Math.min(4, g.round)];
  g.phase = 'card'; g.cardT = 1.5; g.fx.clear();
  if (g.round === 4) { g.bossHP = 100; g.waves = []; g.stompT = 2; g.shR = 0; g.shrAnn = false; if (!g.bossG) { g.bossG = k.hud(s.add.graphics(), 60); g.bossL = k.hud(k.text(k.cx, 292, '', { size: 22, color: '#ffffff' }), 61); } }
  g.card.forEach((o) => o.destroy());
  g.card = [k.hud(s.add.rectangle(k.cx, k.cy, k.W, k.H, 0x0b1f3a, 0.75), 100),
    k.hud(k.text(k.cx, k.cy - 110, 'ROUND ' + (g.round + 1) + '/5', { size: 40, color: '#ffd84d' }), 101),
    k.hud(k.text(k.cx, k.cy - 30, C[0], { size: 80, color: '#ffffff' }), 101),
    k.hud(k.text(k.cx, k.cy + 50, C[1], { size: 30, color: '#9fdcff', wrap: 600, align: 'center' }), 101),
    k.hud(k.text(k.cx, k.cy + 125, W + ' · first to ' + need + ' ring-outs', { size: 24, color: '#ffd84d', wrap: 620, align: 'center' }), 101),
    k.hud(k.text(k.cx, k.cy + 180, 'tap to skip', { size: 22, color: '#ffffff' }), 101)];
  k.mark('stage', g.round + 1); k.sfx('whoosh');
}
function endCard(s, k) {
  const g = s.g; if (g.phase !== 'card') return;
  g.card.forEach((o) => o.destroy()); g.card = [];
  g.phase = 'fight'; g.cd = 0.3; g.prevHeld = k.input.held; g.heldT = 0;
  if (g.round === 3) { k.announce('SEPT 6!', 'ANYTHING CAN FLIP', { color: '#ff4d5e', hold: 800 }); k.shake(0.02, 300); k.sfx('warning'); }
  if (g.round === 4) k.announce('MEGA RIVAL', 'Ring it out to go parabolic', { color: '#ff4d5e', hold: 700 });
}

function hud(s, k) {
  const g = s.g;
  g.pips.setText(`ROUND ${Math.min(5, g.round + 1)}/5 · $${g.hero.sym} vs $${g.foe.sym}`);
  const m = g.foe.mc ? `$${g.foe.sym} MCAP $${k.fmt(g.foe.mc)} = MASS ×${g.foe.mass.toFixed(2)}` : 'ONE RING-OUT WINS THE ROUND';
  g.info.setText(m);
}

function rocket(s, k) {
  const g = s.g; if (g.bossG) { g.bossG.destroy(); g.bossL.destroy(); g.bossG = null; } g.phase = 'rocket'; g.endT = 0; g.mult = 1; g.rc = []; g.spT = 1; g.cheerT = 1.5; g.hy = Math.min(k.H - 300, g.cy + 180); g.hero.vx = 0;
  g.multTxt = k.hud(k.text(k.cx, 300, 'x1', { size: 90, color: '#ffd84d' }), 50);
  g.mini = s.add.image(g.cx, g.hy + 260, k.art('rocket') || k.shape('triangle', 200, 0xff8a2b)).setDepth(18);
  g.mini.setScale(150 / Math.max(g.mini.width, g.mini.height)).setFlipY(!k.art('rocket'));
  g.miniC = s.add.image(g.cx, g.hy + 200, g.foe.key).setDepth(19); g.miniC.setScale(60 / Math.max(g.miniC.width, g.miniC.height));
  k.coach('rocket', 'STEER: GREEN UP · DODGE RED', { arrow: 'left', y: g.hy - 200, ms: 2500 });
  k.mark('rocket'); k.announce('RIDE THE ROCKET', 'Grab green candles · dodge red', { color: '#ffd84d', hold: 1200, sound: 'levelup' });
  g.flame = s.add.image(g.cx, g.cy + g.R + 60, k.art('rocket') || k.shape('triangle', 200, 0xff8a2b)).setDepth(1);
  g.flame.setScale(360 / Math.max(g.flame.width, g.flame.height)).setFlipY(!k.art('rocket'));
  g.hero.x = g.cx; g.hero.y = g.cy; g.hero.img.setPosition(g.cx, g.cy);
  g.foe.img.setVisible(false); g.crowd.forEach((c) => c.im.setVisible(false));
  g.tiles.forEach((t, i) => { if (t.st === 'gone') { t.st = 'ok'; t.img.setAlpha(1).setPosition(t.x, t.y).setAngle(0); } t.img.clearTint(); });
  k.flash(0xffffff, 300);
}
function rocketUpdate(s, k, dt) {
  const g = s.g, h = g.hero; g.endT += dt; g.under.clear();
  const st = k.input.stick; h.vx += (st.x * 480 - h.vx) * Math.min(1, dt * 12);
  h.x = k.clamp(h.x + h.vx * dt, 70, k.W - 70);
  const ty = g.endT < 0.8 ? g.cy : g.hy; h.y += (ty - h.y) * Math.min(1, dt * 4);
  h.img.setPosition(h.x, h.y + Math.sin(k.time * 20) * 3);
  g.flame.setPosition(h.x, h.y + 170); g.flame.setScale(g.flame.scale * (1 + Math.sin(k.time * 40) * 0.02));
  g.tiles.forEach((t) => { if (t.img.active) { t.img.y += 900 * dt; if (t.img.y > k.H + 100) t.img.destroy(); } });
  g.mini.x += (h.x - g.mini.x) * Math.min(1, dt * 2); g.mini.y = g.hy + 280 + Math.sin(k.time * 5) * 10;
  g.miniC.setPosition(g.mini.x, g.mini.y - 70 + Math.abs(Math.sin(k.time * 8)) * -14);
  g.cheerT -= dt; if (g.cheerT <= 0) { g.cheerT = k.rand(1.5, 2.5); k.popText(g.mini.x, g.mini.y - 130, k.pick(['GO GO!', 'WAGMI!', 'SEND IT!', 'LFG!']), { size: 24, color: '#ffffff' }); }
  k.shake(0.004, 60);
  if (Math.random() < 0.6) k.burst(g.flame.x + k.rand(-30, 30), g.flame.y + 120, { color: [0xffd84d, 0xff8a2b, 0xffffff], count: 4, speed: 250, gravity: 600 });
  g.spT -= dt;
  if (g.spT <= 0 && g.endT < 11.2) { g.spT = k.rand(0.3, 0.5); const gr = k.chance(0.55);
    const im = s.add.image(k.rand(70, k.W - 70), 200, gr ? 'candleG' : k.art('candle-red') || k.shape('square', 50, gr ? 0x3fd67a : 0xff4d5e)).setDepth(25);
    im.setScale(90 / Math.max(im.width, im.height)); g.rc.push({ im, gr, v: k.rand(520, 760) }); }
  g.rc = g.rc.filter((c) => { c.im.y += c.v * dt;
    if (Math.hypot(c.im.x - h.x, c.im.y - h.y) < 80) {
      if (c.gr) { g.mult++; k.sfx('coin', { pitch: 1 + g.mult * 0.1 }); k.burst(c.im.x, c.im.y, { color: [0x3fd67a, 0xffffff], count: 14 }); k.popText(h.x, h.y - 100, 'x' + g.mult, { size: 40, color: '#3fd67a' }); }
      else { g.mult = Math.max(1, g.mult - 1); k.sfx('hit'); k.shake(0.015, 150); k.burst(c.im.x, c.im.y, { color: [0xff4d5e, 0xffffff], count: 14 }); k.popText(h.x, h.y - 100, 'RED CANDLE! x' + g.mult, { size: 34, color: '#ff4d5e' }); }
      k.squash(g.multTxt, { x: 1.4, y: 1.4 }); g.multTxt.setText('x' + g.mult).setColor(c.gr ? '#3fd67a' : '#ff4d5e'); c.im.destroy(); return false; }
    if (c.im.y > k.H + 60) { c.im.destroy(); return false; } return true; });
  if (g.endT > 12 && !g.moon) { g.moon = true; const add = k.score * (g.mult - 1); if (add > 0) addPts(s, k, add, h.x, h.y - 150);
    k.flash(0xffffff, 400); k.sfx('levelup'); k.announce('PARABOLIC!', 'MOON REACHED · SCORE x' + g.mult, { color: '#ffd84d', hold: 1400 }); }
  if (g.endT > 13.8 && !g.done) { g.done = true;
    k.win({ title: 'DIAMOND HANDS', reason: `$${h.sym} cleared all 5 rounds vs $${g.foe.sym} and hit the moon at x${g.mult}`, share: `$${h.sym} cleared 5 rounds vs $${g.foe.sym} and went PARABOLIC x${g.mult} in LAUNCHPAD SUMO. Can you?` }); }
}
function rocketUpdateOld(s, k, dt) {
  const g = s.g; g.endT += dt;
  const up = g.endT < 0.8 ? 0 : (g.endT - 0.8) * (g.endT - 0.8) * 900 * dt;
  k.shake(0.012, 60);
  g.tiles.forEach((t) => { t.img.y -= up; }); g.hero.img.y -= up; g.flame.y -= up;
  g.flame.setScale(g.flame.scale * (1 + Math.sin(k.time * 40) * 0.02));
  drawUnder(s, k); g.under.clear();
  if (Math.random() < 0.6) k.burst(g.flame.x + k.rand(-60, 60), g.flame.y + 120, { color: [0xffd84d, 0xff8a2b, 0xffffff], count: 6, speed: 300, gravity: 600 });
  if (g.endT > 3 && !g.done) {
    g.done = true;
    k.win({ title: 'DIAMOND HANDS', reason: `$${g.hero.sym} beat $${g.foe.sym} ${g.wins[0]}–${g.wins[1]} and went parabolic`, share: `$${g.hero.sym} went PARABOLIC ${g.wins[0]}–${g.wins[1]} vs $${g.foe.sym} in LAUNCHPAD SUMO. Can you?` });
  }
}
