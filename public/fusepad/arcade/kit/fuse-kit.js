/* FUSE kit v0 (spike). A small layer on Phaser 4 that every FUSE game runs on.
 * It gives every game, for free: a portrait 720×1280 stage that fits any phone, a title card with the coins, "tap to
 * play" (unlocks audio), score + lives HUD, game over + best + play again, juice (shake, hitstop, flash, bursts, pop
 * text, rings, squash, trails, slow motion), synth sound + music, unified input (touch, mouse, keys), seeded random,
 * generated art (round coin logos, blob characters, shapes, backgrounds), coin chain data, and a postMessage bridge.
 * The stage is 720 wide; its height (k.H) follows the screen, 1100–1700. Never hardcode the height.
 * A game is one call: FUSE.game({ title, tagline, hint, controls, font, background, create(s, k), update(s, k, dt) }).
 * API reference for the AI: kit/API.md. Classic script (the frame is sandboxed with an opaque origin). */
(function () {
  'use strict';
  var W = 720, H = 1280;
  var DATA = window.FUSE_DATA || { coins: [], seed: 1 };
  // test mode for FUSE's playtest robot: ?auto=1 lets the game's autopilot steer, ?god=1 makes the hero immortal
  var TEST = (function () { try { var q = new URLSearchParams(location.search); return { auto: q.get('auto') === '1', god: q.get('god') === '1' }; } catch (e) { return { auto: false, god: false }; } })();
  var FONTS = { bungee: 'fuse-bungee', lilita: 'fuse-lilita', pixel: 'fuse-pixel', luckiest: 'fuse-luckiest', chakra: 'fuse-chakra' };
  var dbg = (window.__fuse = { state: 'boot', score: 0, frames: 0, events: 0, inputs: 0, keyUse: 0, ownKeys: false, controls: null, keys: null, hint: null, verbs: null, player: null, errors: [], overs: 0, timeline: [], samples: [], runs: 0, marks: {} });
  // a desktop with a mouse: the intro and the upgrade cards also show the keys
  var FINE = (function () { try { return matchMedia('(hover: hover) and (pointer: fine)').matches; } catch (e) { return false; } })();
  var IN_GAME = false; // true while the game's own create() runs: its keyboard calls mark dbg.ownKeys
  function mark(type, detail) { dbg.marks[type] = (dbg.marks[type] || 0) + 1; if (dbg.timeline.length < 400) dbg.timeline.push({ run: dbg.runs, t: Math.round((window.__fuseT || 0) * 10) / 10, type: type, detail: detail == null ? undefined : String(detail).slice(0, 80) }); }

  function post(msg) { try { if (window.parent !== window) window.parent.postMessage(Object.assign({ source: 'fuse' }, msg), '*'); } catch (e) { /* ignore */ } }
  function fail(m) { dbg.errors.push(String(m)); post({ type: 'error', message: String(m) }); }
  window.addEventListener('error', function (e) { fail(e.message || e); });
  window.addEventListener('unhandledrejection', function (e) { fail((e.reason && e.reason.message) || e.reason); });

  var store = {
    get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* sandboxed: no storage */ } },
  };

  /* ---------- seeded random (mulberry32) ---------- */
  function rng(seed) {
    var a = seed >>> 0;
    return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  /* ---------- sound: tiny WebAudio synth ---------- */
  var Audio = (function () {
    var ctx = null, master = null, musicGain = null, muted = store.get('fuse-muted') === '1', noiseBuf = null;
    function ensure() {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = muted ? 0 : 0.55; master.connect(ctx.destination);
        musicGain = ctx.createGain(); musicGain.gain.value = 0.32; musicGain.connect(master);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    function voice(o) {
      if (!ctx || muted) return;
      var t = ctx.currentTime + (o.delay || 0), dur = o.dur || 0.12, g = ctx.createGain(), src;
      if (o.noise) { src = ctx.createBufferSource(); src.buffer = noiseBuf; var f = ctx.createBiquadFilter(); f.type = o.filter || 'lowpass'; f.frequency.setValueAtTime(o.f0 || 2000, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, o.f1 || 200), t + dur); src.connect(f); f.connect(g); }
      else { src = ctx.createOscillator(); src.type = o.type || 'square'; src.frequency.setValueAtTime(o.f0, t); src.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1 || o.f0), t + dur); src.connect(g); }
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || 0.25, t + (o.attack || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      g.connect(o.bus || master); src.start(t); src.stop(t + dur + 0.02);
    }
    var P = {
      hit: function (p) { voice({ noise: true, f0: 3200 * p, f1: 300, dur: 0.09, vol: 0.35 }); voice({ type: 'square', f0: 220 * p, f1: 90, dur: 0.08, vol: 0.18 }); },
      pop: function (p) { voice({ type: 'sine', f0: 520 * p, f1: 1300 * p, dur: 0.08, vol: 0.3 }); },
      jump: function (p) { voice({ type: 'square', f0: 280 * p, f1: 640 * p, dur: 0.14, vol: 0.16 }); },
      coin: function (p) { voice({ type: 'square', f0: 988 * p, dur: 0.06, vol: 0.14 }); voice({ type: 'square', f0: 1319 * p, dur: 0.16, vol: 0.14, delay: 0.06 }); },
      power: function (p) { [0, 1, 2, 3].forEach(function (i) { voice({ type: 'triangle', f0: 392 * p * Math.pow(1.26, i), dur: 0.1, vol: 0.2, delay: i * 0.06 }); }); },
      boom: function (p) { voice({ noise: true, f0: 1200 * p, f1: 60, dur: 0.5, vol: 0.5 }); voice({ type: 'sine', f0: 120 * p, f1: 30, dur: 0.45, vol: 0.4 }); },
      laser: function (p) { voice({ type: 'sawtooth', f0: 1400 * p, f1: 240 * p, dur: 0.1, vol: 0.09 }); },
      shoot: function (p) { voice({ type: 'square', f0: 900 * p, f1: 300 * p, dur: 0.05, vol: 0.06 }); },
      lose: function (p) { [0, 1, 2].forEach(function (i) { voice({ type: 'square', f0: 330 * p / Math.pow(1.19, i), f1: 300 * p / Math.pow(1.19, i + 1), dur: 0.2, vol: 0.18, delay: i * 0.18 }); }); },
      win: function (p) { [0, 1, 2, 3].forEach(function (i) { voice({ type: 'square', f0: 523 * p * [1, 1.26, 1.5, 2][i], dur: 0.16, vol: 0.15, delay: i * 0.09 }); }); },
      tick: function (p) { voice({ type: 'square', f0: 1800 * p, dur: 0.025, vol: 0.06 }); },
      whoosh: function (p) { voice({ noise: true, filter: 'bandpass', f0: 600 * p, f1: 3000 * p, dur: 0.22, vol: 0.2 }); },
      thud: function (p) { voice({ type: 'sine', f0: 160 * p, f1: 50, dur: 0.16, vol: 0.4 }); voice({ noise: true, f0: 900, f1: 100, dur: 0.06, vol: 0.15 }); },
      blip: function (p) { voice({ type: 'triangle', f0: 660 * p, dur: 0.05, vol: 0.18 }); },
      levelup: function (p) { [0, 1, 2, 3, 4].forEach(function (i) { voice({ type: 'square', f0: 392 * p * Math.pow(1.122, i * 2), dur: 0.09, vol: 0.13, delay: i * 0.05 }); }); voice({ type: 'triangle', f0: 1568 * p, dur: 0.4, vol: 0.12, delay: 0.25 }); },
      select: function (p) { voice({ type: 'triangle', f0: 880 * p, f1: 1320 * p, dur: 0.08, vol: 0.2 }); },
      dash: function (p) { voice({ noise: true, filter: 'bandpass', f0: 2500 * p, f1: 500, dur: 0.15, vol: 0.25 }); voice({ type: 'sawtooth', f0: 200 * p, f1: 90, dur: 0.12, vol: 0.08 }); },
      warning: function (p) { [0, 1].forEach(function (i) { voice({ type: 'square', f0: 880 * p, dur: 0.12, vol: 0.12, delay: i * 0.22 }); voice({ type: 'square', f0: 660 * p, dur: 0.1, vol: 0.12, delay: i * 0.22 + 0.11 }); }); },
      explode: function (p) { voice({ noise: true, f0: 4000 * p, f1: 80, dur: 0.7, vol: 0.55 }); voice({ type: 'sine', f0: 90 * p, f1: 25, dur: 0.6, vol: 0.5 }); },
      charge: function (p) { voice({ type: 'sawtooth', f0: 120 * p, f1: 900 * p, dur: 0.5, vol: 0.08 }); },
      splash: function (p) { voice({ noise: true, filter: 'lowpass', f0: 1800 * p, f1: 200, dur: 0.3, vol: 0.3 }); },
    };
    /* music: a 16-step loop, bass + kick + hat + a seeded pentatonic lead. Styles change tempo and feel. */
    var seqTimer = null;
    function music(style, seed) {
      stopMusic(); if (!ensure()) return;
      var S = { chill: [92, 0.35, 0.0], drive: [128, 0.8, 0.3], tense: [140, 1, 0.55], bounce: [116, 0.6, 0.15], chip: [150, 0.7, 0.4] }[style] || [120, 0.7, 0.3];
      var bpm = S[0], energy = S[1], r = rng(seed || 7), scale = [0, 3, 5, 7, 10, 12, 15], root = 110 * Math.pow(2, Math.floor(r() * 5) / 12);
      var lead = [], bass = [];
      for (var i = 0; i < 16; i++) { lead.push(r() < 0.45 + energy * 0.2 ? scale[Math.floor(r() * scale.length)] : null); bass.push(i % 4 === 0 || (r() < energy * 0.3 && i % 2 === 0) ? [0, 0, 7, 5][Math.floor(i / 4)] : null); }
      var step = 0, stepDur = 60 / bpm / 4, next = ctx.currentTime + 0.05;
      seqTimer = setInterval(function () {
        while (next < ctx.currentTime + 0.12) {
          var d = next - ctx.currentTime, s = step % 16, bar = Math.floor(step / 16) % 4;
          if (s % 4 === 0) voice({ type: 'sine', f0: 150, f1: 45, dur: 0.14, vol: 0.5, delay: d, bus: musicGain });
          if (s % 2 === 1 && energy > 0.3) voice({ noise: true, filter: 'highpass', f0: 7000, f1: 6000, dur: 0.03, vol: 0.12, delay: d, bus: musicGain });
          if (s % 8 === 4 && energy > 0.5) voice({ noise: true, f0: 2500, f1: 400, dur: 0.12, vol: 0.18, delay: d, bus: musicGain });
          if (bass[s] !== null) voice({ type: 'triangle', f0: root * Math.pow(2, (bass[s] + [0, 0, 5, 3][bar]) / 12), dur: stepDur * 1.8, vol: 0.28, delay: d, bus: musicGain });
          if (lead[s] !== null && (bar % 2 === 1 || s < 8)) voice({ type: style === 'chip' ? 'square' : 'triangle', f0: root * 4 * Math.pow(2, lead[s] / 12), dur: stepDur * 0.9, vol: 0.09, delay: d, bus: musicGain });
          next += stepDur; step++;
        }
      }, 25);
    }
    function stopMusic() { if (seqTimer) clearInterval(seqTimer); seqTimer = null; }
    return {
      unlock: ensure,
      play: function (name, opt) { if (!ctx || muted || !P[name]) return; P[name]((opt && opt.pitch) || 1); },
      music: music, stopMusic: stopMusic,
      toggle: function () { muted = !muted; store.set('fuse-muted', muted ? '1' : '0'); if (master) master.gain.value = muted ? 0 : 0.55; return muted; },
      get muted() { return muted; },
    };
  })();
  /* one mute switch for the HUD speaker, the M key and the host page: the host sends {source:'fuse-host', type:'mute', muted}
     and hears {source:'fuse', type:'mute', muted} on every change (so its own sound button can show the state) */
  var MUTE = { scene: null };
  function setMuted(mu) {
    if (Audio.muted !== mu) Audio.toggle();
    var st = MUTE.scene && MUTE.scene.fuse;
    if (st && st.hud && st.hud.mute && st.hud.mute.active) st.hud.mute.setText(mu ? '🔇' : '🔊');
    if (mu) Audio.stopMusic(); else if (st && st.musicStyle) Audio.music(st.musicStyle, DATA.seed);
    post({ type: 'mute', muted: mu });
  }
  /* coin vs coin (kit v3, round coin-vs-coin, 26 Oct 2026): a two-coin game's weekly bar. The host page sends {type:'war',
     sides:[{symbol, points}], side, split, endsAt} at load and after each push (the player picks the side on the page),
     and {type:'pushed', points, side, sides} after a run's push. The game reads it as k.team; it sends nothing. */
  var HOST = { war: null, pushed: null };
  window.addEventListener('message', function (e) {
    var d = e.data; if (!d || d.source !== 'fuse-host') return;
    if (d.type === 'war' && d.sides && d.sides.length === 2) { HOST.war = d; dbg.team = { live: true, side: d.side, split: d.split }; return; }
    if (d.type === 'pushed' && typeof d.points === 'number') { HOST.pushed = d; return; }
    if (d.type === 'mute') setMuted(!!d.muted);
    // game keys the host page caught while it had the focus (arrows, WASD, Space…): replayed here as real key events
    if (d.type === 'key' && typeof d.keyCode === 'number') {
      var ev = new KeyboardEvent(d.down ? 'keydown' : 'keyup', { key: String(d.key || ''), code: String(d.code || ''), bubbles: true, cancelable: true });
      try { Object.defineProperty(ev, 'keyCode', { get: function () { return d.keyCode; } }); Object.defineProperty(ev, 'which', { get: function () { return d.keyCode; } }); } catch (x) { /* read-only in an old browser */ }
      window.dispatchEvent(ev);
      return;
    }
    var sc = MUTE.scene, st = sc && sc.fuse; if (!st) return;
    if (d.type === 'restart' && st.state !== 'intro' && st.state !== 'error') { mark('restart'); restart(sc); }
    if (d.type === 'pause' && (st.state === 'play' || st.state === 'paused') && (st.state === 'paused') !== !!d.paused) togglePause(sc);
  });

  /* ---------- generated art (Canvas 2D → Phaser CanvasTexture) ---------- */
  function hexToInt(c) { return typeof c === 'number' ? c : parseInt(String(c).replace('#', ''), 16); }
  function intToCss(n) { return '#' + ('000000' + (n >>> 0).toString(16)).slice(-6); }
  function shade(n, f) { var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; var t = f < 0 ? 0 : 255, p = Math.abs(f); return (Math.round((t - r) * p + r) << 16) | (Math.round((t - g) * p + g) << 8) | Math.round((t - b) * p + b); }
  function canvasTex(scene, key, w, h, draw) {
    if (scene.textures.exists(key)) return key;
    var t = scene.textures.createCanvas(key, w, h); draw(t.getContext(), w, h); t.refresh(); return key;
  }
  function blobTex(scene, color, size, mood) {
    var key = 'blob-' + color + '-' + size + '-' + (mood || 'happy');
    return canvasTex(scene, key, size, size, function (c, w) {
      var r = w * 0.42, cx = w / 2, cy = w * 0.54, base = hexToInt(color);
      var g = c.createRadialGradient(cx - r * 0.35, cy - r * 0.45, r * 0.1, cx, cy, r * 1.05);
      g.addColorStop(0, intToCss(shade(base, 0.45))); g.addColorStop(0.6, intToCss(base)); g.addColorStop(1, intToCss(shade(base, -0.35)));
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(cx, w * 0.93, r * 0.8, r * 0.14, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = g; c.beginPath(); c.moveTo(cx - r, cy + r * 0.55);
      c.bezierCurveTo(cx - r * 1.15, cy - r * 0.9, cx - r * 0.3, cy - r * 1.2, cx, cy - r * 1.05);
      c.bezierCurveTo(cx + r * 0.3, cy - r * 1.2, cx + r * 1.15, cy - r * 0.9, cx + r, cy + r * 0.55);
      c.quadraticCurveTo(cx, cy + r * 0.95, cx - r, cy + r * 0.55); c.fill();
      c.lineWidth = Math.max(2, w * 0.035); c.strokeStyle = intToCss(shade(base, -0.55)); c.stroke();
      var ey = cy - r * 0.15, ex = r * 0.36, er = r * 0.2;
      [-1, 1].forEach(function (s) {
        c.fillStyle = '#fff'; c.beginPath(); c.ellipse(cx + s * ex, ey, er, er * 1.15, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#111'; c.beginPath(); c.arc(cx + s * ex + er * 0.2, ey + er * 0.15, er * 0.55, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(cx + s * ex + er * 0.35, ey - er * 0.1, er * 0.18, 0, Math.PI * 2); c.fill();
        if (mood === 'angry') { c.strokeStyle = '#111'; c.lineWidth = w * 0.04; c.beginPath(); c.moveTo(cx + s * (ex + er), ey - er * 1.5); c.lineTo(cx + s * (ex - er * 0.6), ey - er * 0.9); c.stroke(); }
      });
      c.strokeStyle = '#111'; c.lineWidth = w * 0.03; c.beginPath();
      if (mood === 'angry') { c.moveTo(cx - r * 0.25, cy + r * 0.38); c.quadraticCurveTo(cx, cy + r * 0.22, cx + r * 0.25, cy + r * 0.38); }
      else if (mood === 'scared') { c.ellipse(cx, cy + r * 0.35, r * 0.12, r * 0.16, 0, 0, Math.PI * 2); }
      else { c.moveTo(cx - r * 0.22, cy + r * 0.25); c.quadraticCurveTo(cx, cy + r * 0.45, cx + r * 0.22, cy + r * 0.25); }
      c.stroke();
    });
  }
  function shapeTex(scene, kind, size, color) {
    var key = 'shape-' + kind + '-' + size + '-' + color;
    return canvasTex(scene, key, size, size, function (c, w) {
      var s = w / 2, base = hexToInt(color), col = intToCss(base), dark = intToCss(shade(base, -0.45)), lw = Math.max(2, w * 0.07);
      c.fillStyle = col; c.strokeStyle = dark; c.lineWidth = lw; c.lineJoin = 'round';
      c.beginPath();
      var r = s - lw;
      if (kind === 'circle' || kind === 'dot') c.arc(s, s, r, 0, Math.PI * 2);
      else if (kind === 'square') { c.roundRect ? c.roundRect(lw, lw, w - lw * 2, w - lw * 2, w * 0.18) : c.rect(lw, lw, w - lw * 2, w - lw * 2); }
      else if (kind === 'triangle') { c.moveTo(s, lw); c.lineTo(w - lw, w - lw); c.lineTo(lw, w - lw); c.closePath(); }
      else if (kind === 'diamond') { c.moveTo(s, lw); c.lineTo(w - lw, s); c.lineTo(s, w - lw); c.lineTo(lw, s); c.closePath(); }
      else if (kind === 'star' || kind === 'spike') {
        var n = kind === 'star' ? 5 : 8, inner = kind === 'star' ? 0.45 : 0.55;
        for (var i = 0; i < n * 2; i++) { var a = -Math.PI / 2 + (i * Math.PI) / n, rr = i % 2 ? r * inner : r; c.lineTo(s + Math.cos(a) * rr, s + Math.sin(a) * rr); }
        c.closePath();
      } else if (kind === 'heart') {
        c.moveTo(s, w * 0.86); c.bezierCurveTo(-w * 0.1, w * 0.45, w * 0.2, -w * 0.05, s, w * 0.28); c.bezierCurveTo(w * 0.8, -w * 0.05, w * 1.1, w * 0.45, s, w * 0.86);
      } else if (kind === 'bolt') { c.moveTo(w * 0.6, lw); c.lineTo(w * 0.22, w * 0.56); c.lineTo(w * 0.48, w * 0.56); c.lineTo(w * 0.38, w - lw); c.lineTo(w * 0.8, w * 0.42); c.lineTo(w * 0.52, w * 0.42); c.closePath(); }
      else if (kind === 'bullet') { c.ellipse(s, s, r * 0.45, r, 0, 0, Math.PI * 2); }
      else c.arc(s, s, r, 0, Math.PI * 2);
      if (kind !== 'dot') c.stroke();
      c.fill();
      if (kind !== 'dot') { c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(s - r * 0.3, s - r * 0.35, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2); c.fill(); }
    });
  }
  function dominantColor(img) {
    try {
      var c = document.createElement('canvas'); c.width = c.height = 32; var x = c.getContext('2d'); x.drawImage(img, 0, 0, 32, 32);
      var d = x.getImageData(0, 0, 32, 32).data, buckets = {}, best = null;
      for (var i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 200) continue;
        var r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        if (mx - mn < 40 || mx < 60) continue; // skip greys and near-black: we want the brand color
        var k = (r >> 5) + ',' + (g >> 5) + ',' + (b >> 5);
        buckets[k] = buckets[k] || [0, 0, 0, 0]; buckets[k][0] += r; buckets[k][1] += g; buckets[k][2] += b; buckets[k][3]++;
        if (!best || buckets[k][3] > buckets[best][3]) best = k;
      }
      if (!best) return 0xffcc33;
      var B = buckets[best]; return (Math.round(B[0] / B[3]) << 16) | (Math.round(B[1] / B[3]) << 8) | Math.round(B[2] / B[3]);
    } catch (e) { return 0xffcc33; }
  }

  /* ---------- coins + chain data ---------- */
  function fmt(n) {
    if (n == null || isNaN(n)) return '?';
    var a = Math.abs(n), u = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
    for (var i = 0; i < u.length; i++) if (a >= u[i][0]) return (n / u[i][0]).toFixed(a / u[i][0] >= 100 ? 0 : 1).replace(/\.0$/, '') + u[i][1];
    return String(Math.round(n));
  }
  function chainOf(c) {
    var cs = c.candles || [], lo = Infinity, hi = -Infinity;
    cs.forEach(function (x) { lo = Math.min(lo, x.l); hi = Math.max(hi, x.h); });
    var span = hi - lo || 1;
    return {
      marketCap: c.marketCapUsd == null ? null : c.marketCapUsd, change24h: c.change24h == null ? null : c.change24h, live: false,
      candles: cs.map(function (x) { return { o: (x.o - lo) / span, h: (x.h - lo) / span, l: (x.l - lo) / span, c: (x.c - lo) / span, up: x.c >= x.o }; }),
    };
  }

  /* ---------- the game ---------- */
  var def = null;
  /* save bridge: the sandboxed frame has no storage, so the player page keeps one small JSON save per game */
  var SAVE = {};
  function loadSave() {
    return new Promise(function (resolve) {
      if (window.parent === window) return resolve();
      var done = false, on = function (e) { if (e.data && e.data.source === 'fuse-host' && e.data.type === 'loaded') { done = true; window.removeEventListener('message', on); try { SAVE = e.data.data || {}; } catch (x) { SAVE = {}; } resolve(); } };
      window.addEventListener('message', on);
      post({ type: 'load' });
      setTimeout(function () { if (!done) { window.removeEventListener('message', on); resolve(); } }, 400);
    });
  }
  // Quick taps on press (round ship §13, Yannik 20 Oct 2026): a game whose declared controls neither drag, swipe nor
  // hold gets its onTap(fn, { quick: true }) the moment the finger lands (a touch jump came ~100 ms late on release).
  // A game that drags, swipes or holds keeps release-taps, so a drag never starts with a jump; so does a game made before
  // verbs (it declares nothing), and a game whose data.js opts out (kit: { releaseTaps: true }).
  var PRESS_TAPS = false;
  // the kit generation a game was built for (data.js kit.v): 2 = round ship's (k.over ends no run while the hero can't die)
  var KIT_V = 1;
  /** k.team (kit v3 only; older games get undefined, so they stay as they were): the week's bar of a game fused from
   *  two coins, read-only. null when the game doesn't have two existing coins. Without a host (the playtest robot, the
   *  spike) it is an even, neutral bar on side 0 (`live: false`). Sides follow data.js's existing coins in order (the
   *  page's order); the host's tickers confirm it. */
  function teamOf(coins) {
    if (KIT_V < 3) return undefined;
    var ex = coins.filter(function (c) { return !c.isNew; });
    if (ex.length !== 2) return null;
    var w = HOST.war, pts = [0, 0], side = 0;
    if (w) {
      var flip = w.sides[0].symbol === ex[1].symbol && w.sides[1].symbol === ex[0].symbol; // the host's order, by ticker
      pts = [Number(w.sides[flip ? 1 : 0].points) || 0, Number(w.sides[flip ? 0 : 1].points) || 0];
      side = w.side === 0 || w.side === 1 ? (flip ? 1 - w.side : w.side) : 0;
    }
    var tot = pts[0] + pts[1], pct0 = tot ? Math.round((pts[0] / tot) * 100) : 50;
    var sides = [0, 1].map(function (i) { return Object.freeze({ coin: ex[i].index, symbol: ex[i].symbol, points: pts[i], pct: i ? 100 - pct0 : pct0 }); });
    return Object.freeze({ live: !!w, side: side, sides: Object.freeze(sides), mine: ex[side], rival: ex[1 - side], split: tot ? pts[0] / tot : 0.5, endsAt: w && w.endsAt ? w.endsAt : null });
  }
  function pressTapsFor(d, data) {
    var verbs = Array.isArray(d.verbs) ? d.verbs : [];
    if (!verbs.length || (data && data.kit && data.kit.releaseTaps)) return false;
    if (/^(hold|drag|stick|swipe)$/.test(d.controls || '')) return false;
    return !verbs.some(function (v) { return v && /drag|hold|release|swipe/.test(String(v.touch || '')); });
  }
  function game(d) {
    if (def) return fail('FUSE.game called twice');
    def = d || {}; dbg.controls = def.controls || null; dbg.keys = def.keys || null; dbg.hint = def.hint || null;
    // the declared controls (input → effect): the robot plays each one and checks the effect (worker/robot.ts robotVerbs)
    dbg.verbs = Array.isArray(def.verbs) ? JSON.parse(JSON.stringify(def.verbs.slice(0, 4))) : null;
    DATA = window.FUSE_DATA || DATA; // data.js loads before game.js, after the kit
    dbg.pressTaps = PRESS_TAPS = pressTapsFor(def, DATA);
    KIT_V = (DATA && DATA.kit && DATA.kit.v) || 1;
    dbg.kitV = KIT_V;
    var font = FONTS[def.font] || FONTS.lilita;
    var ready = document.fonts && document.fonts.load ? Promise.all(Object.keys(FONTS).map(function (k) { return document.fonts.load('40px "' + FONTS[k] + '"'); })).catch(function () {}) : Promise.resolve();
    Promise.all([ready, loadSave()]).then(function () { boot(font); });
  }

  function boot(font) {
    // Width is fixed (720). Height follows the screen, so a tall phone has no black bars: 1100 (wide) … 1700 (tall).
    H = Math.round(Math.min(1700, Math.max(1100, (W * window.innerHeight) / Math.max(1, window.innerWidth))));
    window.FUSE.H = H;
    var Boot = new Phaser.Class({
      Extends: Phaser.Scene,
      initialize: function () { Phaser.Scene.call(this, { key: 'boot' }); },
      preload: function () {
        (DATA.coins || []).forEach(function (c, i) { if (c.logo) this.load.image('coin' + i + '-src', c.logo); }, this);
        Object.keys(DATA.art || {}).forEach(function (n) { this.load.image('art-' + n, DATA.art[n]); }, this); // generated sprites
      },
      create: function () {
        var s = this;
        (DATA.coins || []).forEach(function (c, i) {
          var src = s.textures.exists('coin' + i + '-src') ? s.textures.get('coin' + i + '-src').getSourceImage() : null;
          c.color = src ? dominantColor(src) : hexToInt(c.color || [0x7cf27c, 0xff5ca8, 0x5cc8ff][i % 3]);
          canvasTex(s, 'coin' + i, 256, 256, function (x, w) {
            x.save(); x.beginPath(); x.arc(w / 2, w / 2, w / 2 - 10, 0, Math.PI * 2); x.closePath(); x.clip();
            if (src) x.drawImage(src, 0, 0, w, w);
            else { var b = s.textures.get(blobTex(s, c.color, 256, 'happy')).getSourceImage(); x.fillStyle = intToCss(shade(c.color, 0.7)); x.fillRect(0, 0, w, w); x.drawImage(b, 0, 10, w, w); }
            x.restore();
            x.lineWidth = 12; x.strokeStyle = '#fff'; x.beginPath(); x.arc(w / 2, w / 2, w / 2 - 8, 0, Math.PI * 2); x.stroke();
            x.lineWidth = 4; x.strokeStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.arc(w / 2, w / 2, w / 2 - 2, 0, Math.PI * 2); x.stroke();
          });
        });
        canvasTex(s, 'fx-dot', 32, 32, function (x) { var g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); });
        canvasTex(s, 'fx-square', 16, 16, function (x) { x.fillStyle = '#fff'; x.fillRect(0, 0, 16, 16); });
        s.scene.start('play');
      },
    });
    var Play = new Phaser.Class({
      Extends: Phaser.Scene,
      // both physics systems in the play scene: Arcade (s.physics) and Matter (s.matter)
      initialize: function () { Phaser.Scene.call(this, { key: 'play', physics: { arcade: { gravity: { x: 0, y: 0 } }, matter: { gravity: { x: 0, y: 1 } } } }); },
      create: function () { startPlay(this, font); },
      update: function (time, delta) { stepPlay(this, delta); },
    });
    var bg = hexToInt(def.background == null ? 0x14121f : def.background);
    var cfg = {
      type: Phaser.AUTO, parent: 'game', width: W, height: H, backgroundColor: bg,
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 }, debug: false }, matter: { gravity: { x: 0, y: 1 }, debug: false } },
      input: { activePointers: 3 }, scene: [Boot, Play], banner: false,
    };
    if (window.__rec) cfg.render = { preserveDrawingBuffer: true }; // the clip recorder (kit/rec.js) copies each frame
    try { new Phaser.Game(cfg); } catch (e) { fail(e.message); }
  }

  var firstRun = true;
  function startPlay(s, font) {
    var st = (s.fuse = { state: 'intro', score: 0, lives: null, maxLives: 0, t: 0, frozen: 0, invuln: 0, best: Number(store.get('fuse-best-' + (def.title || '')) || 0), hud: {}, stats: {}, earned: 0, missionsDone: 0, stickOrigin: null, stick: { x: 0, y: 0 }, tapFns: [], quickFns: [], swipeFns: [], player: null, drag: { x: 0, y: 0 }, last: null, down: false, downAt: 0, trailFns: [] });
    dbg.state = 'intro'; dbg.score = 0; dbg.player = null; dbg.scene = s; // for FUSE's playtest tools (the frame is sandboxed)
    var k = (s.k = makeKit(s, font));
    setupInput(s, k);
    var kb = s.input.keyboard;
    if (kb && !kb.fuseWrapped) { // does the game read keys itself (like the cup's ◀ ▶ JUMP KICK)? The robot's key test needs to know.
      kb.fuseWrapped = true;
      ['on', 'once', 'addKey', 'addKeys', 'createCursorKeys'].forEach(function (m) { var o = kb[m]; if (typeof o === 'function') kb[m] = function () { if (IN_GAME) dbg.ownKeys = true; return o.apply(kb, arguments); }; });
    }
    IN_GAME = true;
    try { if (def.create) def.create(s, k); } catch (e) { IN_GAME = false; fail('create: ' + e.message); errorCard(s, k, e); return; }
    IN_GAME = false;
    hud(s, k);
    intro(s, k);
  }

  function stepPlay(s, delta) {
    var st = s.fuse; if (!st) return;
    dbg.frames++;
    if (st.player && st.player.active !== false) dbg.player = { x: Math.round(st.player.x), y: Math.round(st.player.y) };
    var dt = Math.min(delta, 50) / 1000;
    var keys = s.fuseKeys;
    if (keys) {
      var kx = (keys.right.isDown || keys.d.isDown ? 1 : 0) - (keys.left.isDown || keys.a.isDown ? 1 : 0);
      var ky = (keys.down.isDown || keys.s.isDown ? 1 : 0) - (keys.up.isDown || keys.w.isDown ? 1 : 0);
      if (kx || ky) { var l = Math.hypot(kx, ky); st.stick.x = kx / l; st.stick.y = ky / l; st.keyStick = true; } else if (st.keyStick) { st.stick.x = st.stick.y = 0; st.keyStick = false; }
    }
    if (TEST.auto && def.autopilot && st.state === 'play') { try { var ap = def.autopilot(s, s.k) || { x: 0, y: 0 }; var al = Math.hypot(ap.x, ap.y); st.stick.x = al > 1 ? ap.x / al : ap.x; st.stick.y = al > 1 ? ap.y / al : ap.y; st.keyStick = true; } catch (e) { fail('autopilot: ' + e.message); } }
    if (st.state !== 'play') { st.drag.x = st.drag.y = 0; return; }
    if (st.frozen > 0) { st.frozen -= delta; if (st.frozen <= 0) { s.physics.world.resume(); if (s.matter && s.matter.world) s.matter.world.resume(); } st.drag.x = st.drag.y = 0; return; }
    st.t += dt * s.time.timeScale; window.__fuseT = st.t;
    if (st.invuln > 0) st.invuln -= delta;
    if (st.t >= (st.nextSample || 0)) { st.nextSample = (st.nextSample || 0) + 5; sample(s); }
    try { if (def.update) def.update(s, s.k, dt * s.time.timeScale); } catch (e) { fail('update: ' + e.message); st.state = 'error'; errorCard(s, s.k, e); }
    st.drag.x = st.drag.y = 0;
  }

  /** What is on screen right now: object count and distinct kinds (texture keys), for the playtest report. */
  function sample(s) {
    var kinds = {}, n = 0;
    s.children.list.forEach(function (o) {
      if (!o.visible || o.scrollFactorX === 0) return; // HUD is not gameplay
      n++;
      var key = (o.texture && o.texture.key && o.texture.key !== '__DEFAULT' && o.texture.key !== '__MISSING') ? o.texture.key : o.type;
      if (/^fx-|^bg-/.test(key)) return;
      kinds[key] = (kinds[key] || 0) + 1;
    });
    if (dbg.samples.length < 200) dbg.samples.push({ run: dbg.runs, t: Math.round(s.fuse.t), score: s.fuse.score, lives: s.fuse.lives, objects: n, kinds: kinds, stage: s.fuse.stage || 0 });
  }

  function setupInput(s, k) {
    var st = s.fuse, inp = s.input;
    inp.on('pointerdown', function (p) {
      dbg.inputs++; Audio.unlock();
      st.down = true; st.downAt = s.time.now; st.stickOrigin = { x: p.x, y: p.y }; st.last = { x: p.worldX, y: p.worldY }; st.swipeStart = { x: p.x, y: p.y, t: s.time.now }; st.swipeFired = false;
      if (st.state === 'play') st.tapFns.forEach(function (f) { try { f(p.worldX, p.worldY); } catch (e) { fail('onTap: ' + e.message); } });
      if (PRESS_TAPS && st.state === 'play') st.quickFns.forEach(function (f) { try { f(p.worldX, p.worldY, { key: false }); } catch (e) { fail('onTap: ' + e.message); } });
    });
    inp.on('pointermove', function (p) {
      if (!st.down) return;
      if (st.last) { st.drag.x += p.worldX - st.last.x; st.drag.y += p.worldY - st.last.y; }
      st.last = { x: p.worldX, y: p.worldY };
      if (st.stickOrigin) { var dx = p.x - st.stickOrigin.x, dy = p.y - st.stickOrigin.y, l = Math.hypot(dx, dy), m = Math.min(1, l / 90); st.stick.x = l ? (dx / l) * m : 0; st.stick.y = l ? (dy / l) * m : 0; }
      // swipe fires as soon as the finger has moved far enough (no waiting for the lift, no speed limit)
      var sw = st.swipeStart;
      if (sw && !st.swipeFired && st.state === 'play') { var sx = p.x - sw.x, sy = p.y - sw.y; if (Math.hypot(sx, sy) > 55) { st.swipeFired = true; fireSwipe(sx, sy); } }
    });
    function fireSwipe(dx, dy) {
      var dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      st.swipeFns.forEach(function (f) { try { f(dir); } catch (e) { fail('onSwipe: ' + e.message); } });
    }
    var up = function (p) {
      if (!st.down) return;
      // a quick tap (short, hardly moved) for games that also drag: onTap(fn, { quick: true }) fires here, on release
      var q = st.swipeStart;
      if (!PRESS_TAPS && q && st.quickFns.length && st.state === 'play' && s.time.now - q.t < 280 && Math.hypot(p.x - q.x, p.y - q.y) < 14) st.quickFns.forEach(function (f) { try { f(p.worldX, p.worldY, { key: false }); } catch (e) { fail('onTap: ' + e.message); } });
      st.down = false; st.stickOrigin = null; if (!st.keyStick) { st.stick.x = st.stick.y = 0; }
      var sw = st.swipeStart;
      if (sw && !st.swipeFired && st.state === 'play') { var dx = p.x - sw.x, dy = p.y - sw.y; if (Math.hypot(dx, dy) > 35) fireSwipe(dx, dy); }
    };
    inp.on('pointerup', up); inp.on('pointerupoutside', up);
    if (inp.keyboard) {
      s.fuseKeys = inp.keyboard.addKeys('up,down,left,right,w,a,s,d,space');
      // Phaser 4 emits keydown-<KEY> twice for one key press (seen 10 Oct 2026: same event, same timeStamp), so every
      // kit key handler runs once per DOM event: otherwise Esc pauses and resumes at once, M mutes and unmutes.
      var seen = {};
      var onKey = function (name, fn) { inp.keyboard.on('keydown-' + name, function (e) { var t = e && e.timeStamp; if (t != null && seen[name] === t) return; seen[name] = t; fn(e); }); };
      // Space / Enter = a tap (the main action). From a key, a tap lands where the pointer was last, else mid-screen;
      // the game's tap handler gets a third argument { key: true } (e.g. drop at the keyboard aim, not the mouse spot).
      var keyTap = function (sx) {
        dbg.inputs++; Audio.unlock();
        if (st.state !== 'play' || !(st.tapFns.length || st.quickFns.length)) return;
        var cam = s.cameras.main, p = cam.getWorldPoint(sx == null ? W / 2 : sx, H / 2), x = p.x, y = p.y;
        if (sx == null && st.last) { x = st.last.x; y = st.last.y; } else if (st.last) y = st.last.y;
        dbg.keyUse++;
        st.tapFns.concat(st.quickFns).forEach(function (f) { try { f(x, y, { key: true }); } catch (e) { fail('onTap: ' + e.message); } });
      };
      // arrows and WASD: held, they are the stick (read every frame in stepPlay: smooth movement, also in the air);
      // pressed, a swipe in swipe games; ↑ / W is the main action (jump, flap, drop) except in stick and swipe games,
      // where ↑ / W move. Upgrade cards and "second chance" take them too (st.modal).
      var dirKey = function (d) {
        if (st.modal) { st.modal(d); return; }
        if (st.state !== 'play') return;
        if (st.swipeFns.length) { dbg.keyUse++; st.swipeFns.forEach(function (f) { try { f(d); } catch (e) { fail('onSwipe: ' + e.message); } }); return; }
        if (d === 'up' && def.controls !== 'stick' && def.controls !== 'swipe') keyTap(null);
      };
      var mainKey = function () { if (st.modal) st.modal('pick'); else keyTap(null); };
      onKey('SPACE', mainKey); onKey('ENTER', mainKey);
      onKey('M', function () { setMuted(!Audio.muted); });
      // R restart, F full screen (the host page does it: a sandboxed frame can't), Esc pause (or "no" on a card). Same keys on every game.
      onKey('R', function () { if (st.state !== 'intro' && st.state !== 'error') { mark('restart'); restart(s); } });
      onKey('F', function () { post({ type: 'fullscreen' }); });
      onKey('ESC', function () { if (st.modal) st.modal('no'); else togglePause(s); });
      [['LEFT', 'left'], ['A', 'left'], ['RIGHT', 'right'], ['D', 'right'], ['UP', 'up'], ['W', 'up'], ['DOWN', 'down'], ['S', 'down']].forEach(function (p) { onKey(p[0], function () { dirKey(p[1]); }); });
    }
  }

  function txt(s, x, y, str, o) {
    o = o || {};
    var size = o.size || 48, t = s.add.text(x, y, String(str), {
      fontFamily: '"' + (FONTS[o.font] || s.k.fontFamily) + '", "Arial Black", sans-serif', fontSize: size + 'px', color: o.color || '#ffffff',
      stroke: o.stroke === null ? undefined : o.stroke || '#000000', strokeThickness: o.stroke === null ? 0 : o.strokeThickness == null ? Math.max(3, Math.round(size * 0.16)) : o.strokeThickness,
      align: o.align || 'center', wordWrap: o.wrap ? { width: o.wrap, useAdvancedWrap: true } : undefined,
    });
    t.setOrigin(o.originX == null ? 0.5 : o.originX, o.originY == null ? 0.5 : o.originY);
    if (o.shadow !== false) t.setShadow(0, Math.max(2, size * 0.08), 'rgba(0,0,0,0.45)', 0, true, true);
    return t;
  }

  function makeKit(s, fontFamily) {
    var st = s.fuse, r = rng((DATA.seed || 1) + (st.runs = (st.runs || 0) + 1) * 7919);
    var coins = (DATA.coins || []).map(function (c, i) {
      return { index: i, key: 'coin' + i, symbol: c.symbol || '???', name: c.name || c.symbol || 'Coin', description: c.description || '', color: c.color, colorCss: intToCss(c.color || 0xffcc33), fanMade: !!c.fanMade, isNew: !!c.isNew, chain: chainOf(c) };
    });
    var k = {
      W: W, H: H, cx: W / 2, cy: H / 2, coins: coins, fontFamily: fontFamily,
      get team() { var t = teamOf(coins); if (t) dbg.team = { live: t.live, side: t.side, split: t.split }; return t; }, // coin vs coin (kit v3): the week's bar of a two-coin game, read-only
      get time() { return st.t; }, get score() { return st.score; }, get lives() { return st.lives; }, get best() { return st.best; },
      get state() { return st.state; }, get invulnerable() { return st.invuln > 0; },
      /* random */
      rand: function (a, b) { var x = r(); return a == null ? x : b == null ? x * a : a + x * (b - a); },
      randInt: function (a, b) { return Math.floor(a + r() * (b - a + 1)); },
      pick: function (arr) { return arr[Math.floor(r() * arr.length)]; },
      chance: function (p) { return r() < p; },
      /* math */
      clamp: Phaser.Math.Clamp, lerp: function (a, b, t) { return a + (b - a) * t; },
      dist: function (a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }, angle: function (a, b) { return Math.atan2(b.y - a.y, b.x - a.x); },
      fmt: fmt, color: hexToInt, css: intToCss, shade: shade,
      /* art */
      coinSprite: function (i, x, y, size) { var img = s.add.image(x, y, 'coin' + (i || 0)); img.setDisplaySize(size || 120, size || 120); return img; },
      blob: function (color, size, mood) { return blobTex(s, color, size || 96, mood); },
      art: function (name) { return s.textures.exists('art-' + name) ? 'art-' + name : null; }, // generated sprite, or null
      shape: function (kind, size, color) { return shapeTex(s, kind, size || 32, color == null ? 0xffffff : color); },
      texture: function (key, w, h, draw) { return canvasTex(s, key, w, h, draw); },
      text: function (x, y, str, o) { return txt(s, x, y, str, o); },
      bar: function (x, y, w, h, o) {
        o = o || {};
        var g = s.add.graphics().setDepth(o.depth == null ? 900 : o.depth).setScrollFactor(0), v = 1;
        function draw() { g.clear(); g.fillStyle(0x000000, 0.55); g.fillRoundedRect(x - 4, y - 4, w + 8, h + 8, (h + 8) / 2); g.fillStyle(hexToInt(o.bg == null ? 0x333344 : o.bg), 1); g.fillRoundedRect(x, y, w, h, h / 2); if (v > 0) { g.fillStyle(hexToInt(o.color == null ? 0xff4466 : o.color), 1); g.fillRoundedRect(x, y, Math.max(h, w * v), h, h / 2); g.fillStyle(0xffffff, 0.25); g.fillRoundedRect(x + 4, y + 3, Math.max(0, w * v - 8), h * 0.3, h * 0.15); } }
        draw(); return { graphics: g, set: function (n) { v = Phaser.Math.Clamp(n, 0, 1); draw(); return this; }, destroy: function () { g.destroy(); } };
      },
      bg: function (style, o) { return background(s, k, style, o || {}); },
      /* juice */
      shake: function (i, ms) { s.cameras.main.shake(ms || 140, i == null ? 0.008 : i); dbg.events++; },
      flash: function (color, ms, a) { var c = hexToInt(color == null ? 0xffffff : color); s.cameras.main.flash(ms || 90, (c >> 16) & 255, (c >> 8) & 255, c & 255); dbg.events++; },
      hitstop: function (ms) { st.frozen = Math.max(st.frozen, ms || 60); s.physics.world.pause(); if (s.matter && s.matter.world) s.matter.world.pause(); dbg.events++; },
      slowmo: function (scale, ms) { scale = scale || 0.35; s.time.timeScale = scale; s.tweens.timeScale = scale; s.physics.world.timeScale = 1 / scale; setTimeout(function () { if (!s.sys || !s.sys.isActive()) return; s.time.timeScale = 1; s.tweens.timeScale = 1; s.physics.world.timeScale = 1; }, ms || 500); dbg.events++; },
      burst: function (x, y, o) {
        o = o || {}; dbg.events++;
        var e = s.add.particles(x, y, o.shape === 'square' ? 'fx-square' : 'fx-dot', {
          speed: { min: (o.speed || 380) * 0.35, max: o.speed || 380 }, angle: { min: o.angleMin == null ? 0 : o.angleMin, max: o.angleMax == null ? 360 : o.angleMax },
          scale: { start: (o.size || 12) / 16, end: 0 }, lifespan: { min: (o.life || 520) * 0.6, max: o.life || 520 }, gravityY: o.gravity || 0,
          tint: [].concat(o.color == null ? [0xffffff] : o.color).map(hexToInt), blendMode: o.add === false ? 'NORMAL' : 'ADD', rotate: o.shape === 'square' ? { min: 0, max: 360 } : 0, emitting: false,
        });
        e.setDepth(o.depth == null ? 800 : o.depth); e.explode(o.count || 16);
        s.time.delayedCall((o.life || 520) + 100, function () { e.destroy(); });
        return e;
      },
      popText: function (x, y, str, o) {
        o = o || {}; dbg.events++;
        var t = txt(s, x, y, str, { size: o.size || 40, color: o.color || '#fff', font: o.font }).setDepth(950).setScale(0.4);
        var view = s.cameras.main.worldView, half = t.width / 2 + 12; // keep it on screen: a pop at the edge was cut off
        if (view.width > 2 * half) t.x = Math.min(Math.max(x, view.x + half), view.x + view.width - half);
        s.tweens.add({ targets: t, scale: 1, duration: 140, ease: 'Back.easeOut' });
        s.tweens.add({ targets: t, y: y - (o.rise || 90), alpha: 0, delay: o.hold || 260, duration: 520, ease: 'Cubic.easeIn', onComplete: function () { t.destroy(); } });
        return t;
      },
      ring: function (x, y, color, radius, ms) {
        dbg.events++;
        var g = s.add.circle(x, y, 10).setStrokeStyle(8, hexToInt(color == null ? 0xffffff : color), 1).setDepth(790);
        s.tweens.add({ targets: g, radius: radius || 140, alpha: 0, duration: ms || 380, ease: 'Cubic.easeOut', onUpdate: function () { g.setStrokeStyle(Math.max(1, 8 * g.alpha), hexToInt(color == null ? 0xffffff : color), g.alpha); }, onComplete: function () { g.destroy(); } });
        return g;
      },
      squash: function (obj, o) { // overlapping squashes restore the true size, never a half-squashed one (no drift)
        o = o || {}; dbg.events++;
        if (obj._sq) { obj._sq.stop(); obj.setScale(obj._sqx, obj._sqy); } else { obj._sqx = obj.scaleX; obj._sqy = obj.scaleY; }
        var sx = obj._sqx, sy = obj._sqy;
        obj._sq = s.tweens.add({ targets: obj, scaleX: sx * (o.x || 1.3), scaleY: sy * (o.y || 0.75), duration: o.ms || 70, yoyo: true, ease: 'Quad.easeOut', onComplete: function () { obj.setScale(sx, sy); obj._sq = null; } });
      },
      trail: function (obj, o) {
        o = o || {};
        var ev = s.time.addEvent({ delay: o.every || 35, loop: true, callback: function () {
          if (!obj.active) { ev.remove(); return; }
          var d = s.add.image(obj.x, obj.y, o.texture || 'fx-dot').setTint(hexToInt(o.color == null ? 0xffffff : o.color)).setAlpha(o.alpha || 0.6).setDepth((obj.depth || 0) - 1).setBlendMode(o.add === false ? 'NORMAL' : 'ADD');
          d.setDisplaySize(o.size || 24, o.size || 24);
          s.tweens.add({ targets: d, alpha: 0, scale: 0, duration: o.life || 260, onComplete: function () { d.destroy(); } });
        } });
        return { stop: function () { ev.remove(); } };
      },
      tween: function (cfg) { return s.tweens.add(cfg); },
      after: function (ms, fn) { // waits while upgrade cards are open; dropped after game over
        var run = function () { if (st.state === 'play' || st.state === 'intro') fn(); else if (st.state === 'choose' || st.state === 'revive') s.time.delayedCall(120, run); };
        return s.time.delayedCall(ms, run);
      },
      every: function (ms, fn) { return s.time.addEvent({ delay: ms, loop: true, callback: function () { if (st.state === 'play') fn(); } }); },
      /* sound */
      sfx: function (name, o) { Audio.play(name, o); dbg.events++; },
      music: function (style) { if (!Audio.muted) Audio.music(style, DATA.seed); st.musicStyle = style; },
      /* input */
      input: {
        get pointer() { var p = s.input.activePointer; return { x: p.worldX, y: p.worldY, down: st.down }; },
        get stick() { if (st.keyStick) dbg.keyUse++; return { x: st.stick.x, y: st.stick.y }; },
        get stickOrigin() { return st.stickOrigin ? { x: st.stickOrigin.x, y: st.stickOrigin.y } : null; },
        get drag() { return { x: st.drag.x, y: st.drag.y }; },
        get held() { var kh = !!(s.fuseKeys && (s.fuseKeys.space.isDown || s.fuseKeys.up.isDown || s.fuseKeys.w.isDown)); if (kh && !st.down) dbg.keyUse++; return st.down || kh; },
        get heldFor() { return st.down ? (s.time.now - st.downAt) / 1000 : 0; },
        onTap: function (fn, o) { (o && o.quick ? st.quickFns : st.tapFns).push(fn); }, onSwipe: function (fn) { st.swipeFns.push(fn); },
      },
      /* score, lives, end */
      addScore: function (n, x, y, o) {
        st.score = Math.max(0, st.score + (n || 1)); dbg.score = st.score; dbg.events++;
        var h = st.hud.score; if (h) { h.setText(fmt(st.score)); s.tweens.killTweensOf(h); h.setScale(1.25); s.tweens.add({ targets: h, scale: 1, duration: 160, ease: 'Back.easeOut' }); }
        if (x != null) k.popText(x, y, (n > 0 ? '+' : '') + fmt(n), o);
        post({ type: 'score', score: st.score });
      },
      setScore: function (n) { st.score = n; dbg.score = n; if (st.hud.score) st.hud.score.setText(fmt(n)); },
      setLives: function (n) { st.lives = n; st.maxLives = Math.max(st.maxLives, n); drawLives(s); },
      hurt: function (o) {
        o = o || {};
        if (st.invuln > 0 || st.state !== 'play') return false;
        mark('hurt', o.reason);
        k.shake(0.018, 220); k.flash(0xff2244, 140); Audio.play('hit', { pitch: 0.6 });
        if (st.lives == null) { k.over({ reason: o.reason }); return true; }
        st.lives--; drawLives(s); st.invuln = o.invuln == null ? 1000 : o.invuln;
        if (st.lives <= 0 && !TEST.god) k.over({ reason: o.reason });
        return true;
      },
      // the playtest's hero can't die (k.test.god): a game that ends its own run (a timer, a fall it checks itself) can't
      // end it either, so the playtest sees the whole design (round ship §13); noted once per run
      // only games built for it (data.js kit.v ≥ 2, written by the build since round ship): an older game that ends its
      // own run keeps its own dead state (a frozen hero) after the call, so it keeps the old way (Clip Cat Orbit, PUMP SURF)
      over: function (o) {
        if (TEST.god && st.state === 'play' && KIT_V >= 2) { if (!st.overSkipped) { st.overSkipped = true; mark('over-skipped', (o && o.reason) || ''); } return; }
        endGame(s, k, o || {});
      },
      win: function (o) { endGame(s, k, Object.assign({ won: true }, o || {})); },
      setHint: function (str) { if (st.hud.hint) st.hud.hint.setText(str); },
      /** The object the player moves (hero, ship, aimer): the robot checks that A/D and ←/→ really move it. */
      player: function (o) { st.player = o || null; return o; },
      /** A platformer hero that feels right (round ship §13; Celeste's forgiveness): smooth run and air control from
       *  the stick (drag, A D, ← →), a jump from a quick tap, Space, ↑ or W with coyote time (0.1 s after leaving a
       *  ledge), a jump buffer (0.1 s before landing) and variable height (let go early = a shorter jump). It also makes
       *  `obj` the k.player. Call j.update(dt, onGround) every frame; it moves obj (or sets its Arcade body's velocity). */
      jumper: function (obj, o) { return jumper(s, k, obj, o || {}); },
      /* structure: stages, banners, upgrade cards, events for the playtest */
      get stage() { return st.stage || 0; },
      setStage: function (n, title, sub) { st.stage = n; mark('stage', n + ' ' + (title || '')); if (title) k.announce(title, sub); },
      announce: function (title, sub, o) { return announce(s, k, title, sub, o || {}); },
      mark: function (type, detail) { mark(type, detail); },
      choose: function (options, cb, o) { return choose(s, k, options, cb, o); },
      /* big worlds: camera, bounds, mini-map */
      world: function (w, h, o) { o = o || {}; st.world = { w: w, h: h }; s.cameras.main.setBounds(0, 0, w, h); s.physics.world.setBounds(0, 0, w, h); if (s.matter && s.matter.world && o.matterWalls) s.matter.world.setBounds(0, 0, w, h); return st.world; },
      follow: function (obj, lerp) { s.cameras.main.startFollow(obj, true, lerp == null ? 0.12 : lerp, lerp == null ? 0.12 : lerp); },
      minimap: function (o) { return minimap(s, k, o || {}); },
      hud: function (obj, depth) { obj.setScrollFactor(0); obj.setDepth(depth == null ? 1000 : depth); return obj; },
      /* meta (def.meta): permanent upgrades, missions, currency */
      level: function (id) { return ms().up[id] || 0; },
      earn: function (n) { st.earned += n == null ? 1 : n; return st.earned; },
      get earned() { return st.earned; }, get wallet() { return ms().wallet; },
      get multiplier() { return multiplier(); }, // 1 + mission tiers done (meta.multiplier), max 10
      get firstRun() { return ms().plays === 0; }, // true until the player's first game over ever
      get daily() { return st.daily || null; }, // { date, label } when this is the daily board (meta.daily), else null
      _reseed: function (seed) { r = rng(seed); },
      coach: function (id, text, o) { return coach(s, k, id, text, o || {}); },
      stat: function (name, n) { n = n == null ? 1 : n; st.stats[name] = (st.stats[name] || 0) + n; var mm = ms(); mm.tot[name] = (mm.tot[name] || 0) + n; if (st.state === 'play') checkMissions(s, k, name); return st.stats[name]; },
      get saved() { return SAVE; },
      save: function (obj) { SAVE = Object.assign({}, SAVE, obj); post({ type: 'save', data: SAVE }); return SAVE; },
      test: TEST, // { auto, god }: set by FUSE's playtest robot; a game's own damage code should respect test.god
      raw: { Phaser: Phaser, scene: s },
    };
    return k;
  }

  function background(s, k, style, o) {
    var c1 = hexToInt(o.color == null ? (s.sys.game.config.backgroundColor ? s.sys.game.config.backgroundColor.color : 0x14121f) : o.color), c2 = hexToInt(o.color2 == null ? shade(c1, -0.5) : o.color2), depth = o.depth == null ? -100 : o.depth;
    var key = 'bg-' + style + '-' + c1 + '-' + c2;
    if (style === 'gradient' || style === 'stars' || style === 'grid' || style === 'dots' || style === 'chart' || style === 'sunburst') {
      canvasTex(s, key, W, H, function (x) {
        var g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, intToCss(c1)); g.addColorStop(1, intToCss(c2)); x.fillStyle = g; x.fillRect(0, 0, W, H);
        if (style === 'grid') { x.strokeStyle = 'rgba(255,255,255,0.07)'; x.lineWidth = 2; for (var i = 0; i <= W; i += 60) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke(); } for (var j = 0; j <= H; j += 60) { x.beginPath(); x.moveTo(0, j); x.lineTo(W, j); x.stroke(); } }
        if (style === 'dots') { x.fillStyle = 'rgba(255,255,255,0.08)'; for (var a = 0; a < W; a += 40) for (var b = 0; b < H; b += 40) { x.beginPath(); x.arc(a + ((b / 40) % 2) * 20, b, 4, 0, Math.PI * 2); x.fill(); } }
        if (style === 'sunburst') { x.save(); x.translate(W / 2, H * 0.4); x.fillStyle = 'rgba(255,255,255,0.06)'; for (var n = 0; n < 24; n += 2) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 1600, (n * Math.PI) / 12, ((n + 1) * Math.PI) / 12); x.closePath(); x.fill(); } x.restore(); }
        if (style === 'chart') {
          var cs = (k.coins[o.coin || 0] || {}).chain; cs = cs ? cs.candles : [];
          var cw = W / Math.max(1, cs.length);
          cs.forEach(function (cd, i) { x.fillStyle = cd.up ? 'rgba(80,255,160,0.10)' : 'rgba(255,80,110,0.10)'; var top = H * 0.85 - cd.h * H * 0.6, bot = H * 0.85 - cd.l * H * 0.6; x.fillRect(i * cw + cw * 0.45, top, cw * 0.1, bot - top); var bt = H * 0.85 - Math.max(cd.o, cd.c) * H * 0.6, bb = H * 0.85 - Math.min(cd.o, cd.c) * H * 0.6; x.fillRect(i * cw + cw * 0.15, bt, cw * 0.7, Math.max(4, bb - bt)); });
        }
      });
      var img = s.add.image(W / 2, H / 2, key).setDepth(depth).setScrollFactor(0);
      if (style === 'stars') {
        var stars = [];
        for (var i2 = 0; i2 < 70; i2++) { var sz = k.rand(1.5, 5); stars.push(s.add.circle(k.rand(W), k.rand(H), sz, 0xffffff, k.rand(0.2, 0.8)).setDepth(depth + 1).setScrollFactor(0)); stars[i2].sp = sz * 14; }
        var drift = function (t, d) { stars.forEach(function (st2) { st2.y += (st2.sp * (o.speed || 1) * d) / 1000; if (st2.y > H + 6) { st2.y = -6; st2.x = Math.random() * W; } }); };
        s.events.on('update', drift); s.events.once('shutdown', function () { s.events.off('update', drift); }); // scene events outlive a restart
      }
      return img;
    }
    return null;
  }

  function hud(s, k) {
    var st = s.fuse;
    st.hud.score = txt(s, W / 2, 86, '0', { size: 76 }).setDepth(1000).setScrollFactor(0);
    var m = (st.hud.mute = txt(s, W - 56, 60, Audio.muted ? '🔇' : '🔊', { size: 40, stroke: null, shadow: false }).setDepth(1001).setScrollFactor(0).setInteractive({ useHandCursor: true }));
    MUTE.scene = s; post({ type: 'mute', muted: Audio.muted });
    m.on('pointerdown', function (p, lx, ly, ev) { setMuted(!Audio.muted); ev && ev.stopPropagation && ev.stopPropagation(); });
    drawLives(s);
  }
  function drawLives(s) {
    var st = s.fuse; if (!st.hud) return;
    (st.hud.hearts || []).forEach(function (h) { h.destroy(); }); st.hud.hearts = [];
    if (st.lives == null) return;
    var key = shapeTex(s, 'heart', 44, 0xff3355), off = shapeTex(s, 'heart', 44, 0x3a3346);
    if (st.maxLives > 5) { // a row of 6+ hearts runs under the score: one heart and the count (nine lives: ♥ ×9)
      st.hud.hearts.push(s.add.image(48, 62, st.lives > 0 ? key : off).setDepth(1000).setScrollFactor(0));
      st.hud.hearts.push(txt(s, 78, 64, '×' + Math.max(0, st.lives), { size: 36, originX: 0 }).setDepth(1000).setScrollFactor(0));
      return;
    }
    for (var i = 0; i < st.maxLives; i++) st.hud.hearts.push(s.add.image(48 + i * 52, 62, i < st.lives ? key : off).setDepth(1000).setScrollFactor(0));
  }

  /* ---------- meta: what brings a player back. Each game picks its own in def.meta (or none) ----------
   * def.meta = {
   *   currency: { name: 'HATS', icon: 'coin' },             // earned in runs with k.earn(n), spent on upgrades
   *   upgrades: [{ id, title, desc, icon, cost: [40, 100, 180] }], // permanent; the game reads k.level(id) in start()
   *   missions: [{ id, text: 'Jump {n} times', stat: 'jump', goals: [10, 30, 80], reward: [40, 80, 150], total: false }],
   *   medals: [20, 50, 100],                                 // bronze / silver / gold (/ platinum) score thresholds
   *   line: function (saved) { return 'BEST: ROOM 4/10'; }, // one progress line on the home screen
   * } */
  var MEDALS = [['BRONZE', 0xd98a4a], ['SILVER', 0xdfe6f0], ['GOLD', 0xffd23f], ['PLATINUM', 0x9ff3ff]];
  var autoStart = false; // PLAY AGAIN skips the home screen: retries must be instant
  var dailyMode = false; // meta.daily: the DAILY button plays a board seeded by today's date (same for everyone)
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dailyLabel() { var d = new Date(); return 'DAILY ' + d.getDate() + ' ' + ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][d.getMonth()]; }
  function hashStr(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function META() { return def.meta || {}; }
  function ms() { var m = SAVE._meta || (SAVE._meta = {}); m.wallet = m.wallet || 0; m.up = m.up || {}; m.mis = m.mis || {}; m.tot = m.tot || {}; m.medal = m.medal == null ? -1 : m.medal; m.coached = m.coached || {}; m.plays = m.plays || 0; return m; }
  function multiplier() { if (!META().multiplier) return 1; var n = 0, mis = ms().mis; Object.keys(mis).forEach(function (id) { n += mis[id]; }); return Math.min(10, 1 + n); }
  function saveAll() { post({ type: 'save', data: SAVE }); }
  function hasWallet() { var M = META(); return !!(M.currency || M.upgrades || M.missions); }
  function medalOf(score) { var r = -1; (META().medals || []).forEach(function (v, i) { if (score >= v) r = i; }); return Math.min(r, MEDALS.length - 1); }
  function misTier(m) { return ms().mis[m.id] || 0; }
  function misGoal(m) { var t = misTier(m); return t < m.goals.length ? m.goals[t] : null; }
  function misReward(m) { var r = [].concat(m.reward == null ? 50 : m.reward); return r[Math.min(misTier(m), r.length - 1)]; }
  function misText(m, n) { return String(m.text).replace('{n}', fmt(n == null ? (misGoal(m) == null ? m.goals[m.goals.length - 1] : misGoal(m)) : n)); }
  function checkMissions(s, k, name) {
    (META().missions || []).forEach(function (m) {
      if (m.stat !== name) return;
      var goal = misGoal(m); if (goal == null) return;
      if ((m.total ? ms().tot[name] : s.fuse.stats[name]) < goal) return;
      var r = misReward(m), mm = ms(); mm.mis[m.id] = misTier(m) + 1; mm.wallet += r; s.fuse.missionsDone++;
      saveAll(); mark('mission', m.id + ' ' + goal);
      toast(s, k, '✓ ' + misText(m, goal) + (META().multiplier ? '  ·  ×' + multiplier() : ''), r);
    });
  }
  function toast(s, k, str, reward) { // small banner that drops in under the HUD, never blocks play
    var st = s.fuse, i = (st.toasts = (st.toasts || 0) + 1) - 1, y = 262 + (i % 3) * 78;
    var C = s.add.container(W / 2, y - 140).setDepth(2600).setScrollFactor(0), w = W - 120;
    var g = s.add.graphics(); g.fillStyle(0x0d2a1a, 0.94); g.fillRoundedRect(-w / 2, -32, w, 64, 32); g.lineStyle(4, 0x4cff8a, 1); g.strokeRoundedRect(-w / 2, -32, w, 64, 32); C.add(g);
    C.add(txt(s, reward ? -40 : 0, 0, str, { size: 23, color: '#bfffd2', stroke: null, wrap: w - (reward ? 170 : 40) }));
    if (reward) { C.add(currencyIcon(s, k, w / 2 - 110, 0, 34)); C.add(txt(s, w / 2 - 56, 0, '+' + fmt(reward), { size: 26, color: '#ffe14d', stroke: null })); }
    Audio.play('levelup', { pitch: 1.3 });
    s.tweens.add({ targets: C, y: y, duration: 260, ease: 'Back.easeOut' });
    s.tweens.add({ targets: C, alpha: 0, y: y - 30, delay: 2200, duration: 300, onComplete: function () { C.destroy(); st.toasts--; } });
  }
  function currencyIcon(s, k, x, y, size) {
    var c = META().currency || {}, key = (c.icon && (k.art(c.icon) || (s.textures.exists(c.icon) ? c.icon : null))) || shapeTex(s, 'circle', 64, 0xffd23f);
    var img = s.add.image(x, y, key); img.setScale(size / Math.max(img.width, img.height)); return img;
  }
  function medalTex(s, i) {
    return canvasTex(s, 'fx-medal-' + i, 128, 128, function (x, w) {
      var col = MEDALS[i][1], gr = x.createRadialGradient(w * 0.38, w * 0.34, 4, w / 2, w / 2, w / 2);
      gr.addColorStop(0, intToCss(shade(col, 0.6))); gr.addColorStop(0.6, intToCss(col)); gr.addColorStop(1, intToCss(shade(col, -0.45)));
      x.fillStyle = gr; x.beginPath(); x.arc(w / 2, w / 2, w / 2 - 6, 0, Math.PI * 2); x.fill();
      x.lineWidth = 6; x.strokeStyle = intToCss(shade(col, -0.55)); x.stroke();
      x.fillStyle = intToCss(shade(col, -0.35)); x.beginPath();
      for (var p = 0; p < 10; p++) { var a = -Math.PI / 2 + (p * Math.PI) / 5, r = p % 2 ? w * 0.15 : w * 0.32; x.lineTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); }
      x.closePath(); x.fill();
    });
  }
  /** A chunky pill button with a 3D edge. Returns the hit area (screen-fixed); tap → fn. */
  function button(s, parent, x, y, w, h, label, o, fn) {
    o = o || {};
    var col = hexToInt(o.color == null ? 0x38e07b : o.color), C = s.add.container(x, y), g = s.add.graphics();
    g.fillStyle(0x000000, 0.35); g.fillRoundedRect(-w / 2, -h / 2 + 12, w, h, h / 2);
    g.fillStyle(shade(col, -0.45), 1); g.fillRoundedRect(-w / 2, -h / 2 + 7, w, h, h / 2);
    g.fillStyle(col, 1); g.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    g.fillStyle(0xffffff, 0.28); g.fillRoundedRect(-w / 2 + h * 0.3, -h / 2 + 6, w - h * 0.6, h * 0.3, h * 0.15);
    C.add(g);
    if (o.icon) { C.add(o.icon); o.icon.x = label ? -w / 2 + h * 0.55 : 0; o.icon.y = 0; }
    if (label) { C.label = txt(s, o.icon ? h * 0.25 : 0, -1, label, { size: o.size || Math.round(h * 0.42), color: o.textColor || '#10301c', stroke: null, shadow: false }); C.add(C.label); }
    parent.add(C);
    var hit = s.add.rectangle(x, y, w, h + 12, 0xffffff, 0.001).setScrollFactor(0).setInteractive({ useHandCursor: true }); parent.add(hit);
    hit.fuseButton = true; hit.box = C;
    hit.on('pointerdown', function () { s.tweens.add({ targets: C, scale: 0.93, duration: 60, yoyo: true }); Audio.play('select'); fn && fn(); });
    return hit;
  }

  /** Home screen: the fuse moment (both coins slam together), title, cover art, best + medal, PLAY, the game's meta. */
  function intro(s, k) {
    var st = s.fuse, M = META(), quick = !firstRun, coins = k.coins, n = coins.length;
    if (st.hud.score) st.hud.score.setVisible(false);
    // the game's own HUD waits until PLAY (the mute button stays)
    st.homeHidden = s.children.list.filter(function (o) { return o.scrollFactorX === 0 && o.depth >= 900 && o.depth < 2000 && o.visible && o !== st.hud.mute; });
    st.homeHidden.forEach(function (o) { o.setVisible(false); });
    if (autoStart) { autoStart = false; post({ type: 'ready' }); begin(s, null); return; }
    dailyMode = false;
    var layer = s.add.container(0, 0).setDepth(2000).setScrollFactor(0), panel = null, started = false, armedAt = s.time.now + (quick ? 150 : 650);
    var shadeKey = canvasTex(s, 'fx-home-shade', 8, 256, function (x, w, h) { var g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(6,4,14,0.94)'); g.addColorStop(0.3, 'rgba(6,4,14,0.7)'); g.addColorStop(0.55, 'rgba(6,4,14,0.6)'); g.addColorStop(0.78, 'rgba(6,4,14,0.9)'); g.addColorStop(1, 'rgba(6,4,14,0.97)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
    layer.add(s.add.image(W / 2, H / 2, shadeKey).setDisplaySize(W, H));
    var c0 = coins[0] ? coins[0].color : 0xffe14d, c1 = coins[1] ? coins[1].color : shade(c0, 0.4);

    // top: coins → title → tagline
    var compact = H < 1350; // wide screens (desktop) get a shorter stage: smaller logos and type
    var size = compact ? (n > 1 ? 120 : 130) : n > 1 ? 160 : 190, y0 = (compact ? 112 : Math.max(150, H * 0.085)) + size / 2;
    function impact() { k.shake(0.014, 200); Audio.play('thud'); var r = k.ring(W / 2, y0, 0xffffff, 190, 420); r.setScrollFactor(0).setDepth(2001); var b = k.burst(W / 2, y0, { color: [c0, c1, 0xffffff], count: 34, speed: 520, size: 14, depth: 2001 }); b.setScrollFactor(0); }
    coins.forEach(function (c, i) {
      var tx = n === 1 ? W / 2 : W / 2 + (i ? 1 : -1) * 104, img = s.add.image(n === 1 ? W / 2 : i ? W + 220 : -220, n === 1 ? -200 : y0, c.key).setDisplaySize(size, size);
      layer.add(img);
      var idle = function () { s.tweens.add({ targets: img, y: y0 - 8, yoyo: true, repeat: -1, duration: 1300 + i * 170, ease: 'Sine.easeInOut' }); };
      if (quick) { img.x = tx; img.y = y0; idle(); }
      else s.tweens.add({ targets: img, x: tx, y: y0, duration: 380, delay: 120, ease: 'Cubic.easeIn', onComplete: function () { if (i === n - 1) impact(); idle(); } });
    });
    if (n > 1) {
      var badge = s.add.container(W / 2, y0), bg = s.add.graphics(); bg.fillStyle(0x000000, 0.4); bg.fillCircle(0, 5, 40); bg.fillStyle(0xffe14d, 1); bg.fillCircle(0, 0, 38); bg.lineStyle(5, 0x1b1407, 1); bg.strokeCircle(0, 0, 38);
      badge.add(bg); badge.add(txt(s, 0, -3, '×', { size: 62, color: '#1b1407', stroke: null, shadow: false })); layer.add(badge);
      badge.setScale(quick ? 1 : 0); s.tweens.add({ targets: badge, scale: 1, delay: quick ? 0 : 520, duration: 300, ease: 'Back.easeOut' });
    }
    var y = n ? y0 + size / 2 + 36 : Math.max(180, H * 0.12), tl = (def.title || 'FUSE').length;
    var tsize = (tl <= 12 ? 92 : tl <= 20 ? 74 : 62) - (compact ? 12 : 0);
    var titleStr = String(def.title || 'FUSE'); if (tl > 14) titleStr = titleStr.replace(/:\s+/, ':\n'); // break long titles at the colon
    var title = txt(s, W / 2, 0, titleStr, { size: tsize, wrap: W - 70, strokeThickness: Math.round(tsize * 0.2) });
    try { var gr = title.context.createLinearGradient(0, 0, 0, title.height); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#fff3c4'); gr.addColorStop(1, '#ffd23f'); title.setFill(gr); } catch (e) { /* plain white */ }
    title.y = y + title.height / 2; y += title.height + 10; layer.add(title);
    title.setScale(quick ? 1 : 1.8).setAlpha(quick ? 1 : 0); s.tweens.add({ targets: title, scale: 1, alpha: 1, delay: quick ? 0 : 600, duration: 260, ease: 'Back.easeOut' });
    if (def.tagline) { var tg = txt(s, W / 2, 0, def.tagline, { size: compact ? 25 : 30, color: intToCss(shade(c0, 0.55)), wrap: W - 110 }); tg.y = y + tg.height / 2; y += tg.height; tg.setAlpha(quick ? 1 : 0); layer.add(tg); s.tweens.add({ targets: tg, alpha: 1, delay: quick ? 0 : 850, duration: 300 }); }

    // bottom, from the bottom up: footer → meta row → hint → PLAY
    // status ≠ disclaimer: "fan-made" only without a coin of its own; "not affiliated with X" whenever an outside coin is in
    var yb = H - 34, ext = coins.filter(function (c) { return c.fanMade; }).map(function (c) { return c.symbol; }), own = coins.some(function (c) { return !c.fanMade; });
    var foot = (ext.length ? (own ? '' : 'fan-made · ') + 'not affiliated with ' + ext.join(' & ') + ' · ' : '') + 'made with Fusepad';
    layer.add(txt(s, W / 2, yb, foot, { size: 18, color: '#8c88a8', stroke: null, shadow: false }));
    var metaY = yb - 78, row = [];
    if (hasWallet()) {
      var wc = s.add.container(0, metaY), wg = s.add.graphics(); wg.fillStyle(0x000000, 0.45); wg.fillRoundedRect(-95, -34, 190, 68, 34); wg.lineStyle(3, 0xffd23f, 0.7); wg.strokeRoundedRect(-95, -34, 190, 68, 34);
      wc.add(wg); wc.add(currencyIcon(s, k, -56, 0, 44)); var wt = txt(s, 18, 0, fmt(ms().wallet), { size: 32, color: '#ffe14d', stroke: null }); wc.add(wt); layer.add(wc);
      row.push({ w: 190, obj: wc });
    }
    if (M.upgrades && M.upgrades.length) row.push({ w: 230, btn: ['UPGRADES', 0x6aa8ff, function () { openShop(); }] });
    if (M.missions && M.missions.length) row.push({ w: 220, btn: ['MISSIONS', 0xc58bff, function () { openMissions(); }] });
    if (M.daily) row.push({ w: 230, btn: ['DAILY ★', 0x4fe0c8, function () { dailyMode = true; start(); }] });
    var rowW = row.reduce(function (a, r) { return a + r.w; }, 0) + (row.length - 1) * 22, rx = W / 2 - rowW / 2;
    row.forEach(function (r) { var cx = rx + r.w / 2; rx += r.w + 22; if (r.obj) r.obj.x = cx; else button(s, layer, cx, metaY, r.w, 68, r.btn[0], { color: r.btn[1], size: 28, textColor: '#0e1430' }, r.btn[2]); });
    var hintY = row.length ? metaY - 92 : yb - 70;
    var hint = txt(s, W / 2, hintY, (def.hint || 'Tap to play') + (FINE && def.keys ? '\n' + def.keys : ''), { size: 25, color: '#e6e2ff', wrap: W - 120, stroke: null }); layer.add(hint); st.hud.hint = hint;
    var playY = hintY - hint.height / 2 - 92;
    var play = button(s, layer, W / 2, playY, 420, 126, quick ? 'PLAY ▶' : 'PLAY', { size: 64 }, function () { start(); });
    s.tweens.add({ targets: play.box, scale: 1.06, yoyo: true, repeat: -1, duration: 520, ease: 'Sine.easeInOut', delay: quick ? 0 : 1000 });
    [play.box, hint].forEach(function (o) { o.setAlpha(quick ? 1 : 0); }); s.tweens.add({ targets: [play.box, hint], alpha: 1, delay: quick ? 0 : 950, duration: 250 });

    // middle: cover art with rotating rays, best score + medal, the game's progress line
    var gapTop = y + 24, chipY = playY - 63 - 64, line = M.line ? (function () { try { return M.line(SAVE); } catch (e) { return ''; } })() : '';
    var bestTxt = [st.best > 0 ? 'BEST ' + fmt(st.best) : '', M.multiplier ? '×' + multiplier() + ' MULTIPLIER' : ''].filter(Boolean).join('  ·  ');
    if (bestTxt || line) {
      var cc = s.add.container(W / 2, chipY), parts = [];
      if (ms().medal >= 0 && META().medals) { var md = s.add.image(0, 0, medalTex(s, ms().medal)).setDisplaySize(52, 52); cc.add(md); parts.push(md); }
      var bt = txt(s, 0, 0, [bestTxt, line].filter(Boolean).join('  ·  '), { size: 28, color: '#ffffff', stroke: null }); cc.add(bt); parts.push(bt);
      var cw = parts.reduce(function (a, p) { return a + p.displayWidth; }, 0) + (parts.length - 1) * 14 + 56, px = -cw / 2 + 28;
      parts.forEach(function (p) { p.x = px + p.displayWidth / 2; px += p.displayWidth + 14; });
      var cg = s.add.graphics(); cg.fillStyle(0x000000, 0.5); cg.fillRoundedRect(-cw / 2, -30, cw, 60, 30); cc.addAt(cg, 0); layer.add(cc);
    } else chipY = playY - 63;
    var coverKey = (def.cover !== false) && (k.art(def.cover || 'hero') || (def.cover && s.textures.exists(def.cover) ? def.cover : null));
    var gapBot = chipY - 46, gapH = gapBot - gapTop;
    if (coverKey && gapH > 100) {
      var cy = gapTop + gapH / 2, rays = s.add.image(W / 2, cy, canvasTex(s, 'fx-rays', 512, 512, function (x, w) { x.translate(w / 2, w / 2); var g = x.createRadialGradient(0, 0, 10, 0, 0, w / 2); g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; for (var i = 0; i < 16; i++) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, w / 2, (i * Math.PI) / 8, (i * Math.PI) / 8 + Math.PI / 16); x.closePath(); x.fill(); } }));
      rays.setTint(c0).setBlendMode('ADD').setDisplaySize(Math.min(640, gapH * 1.5), Math.min(640, gapH * 1.5)).setAlpha(0.55); layer.add(rays);
      s.tweens.add({ targets: rays, angle: 360, duration: 24000, repeat: -1 });
      var cover = s.add.image(W / 2, cy, coverKey); cover.setScale(Math.min(400, gapH * 0.92) / Math.max(cover.width, cover.height)); layer.add(cover);
      var cs = cover.scale; cover.setScale(quick ? cs : 0);
      s.tweens.add({ targets: cover, scale: cs, delay: quick ? 0 : 760, duration: 380, ease: 'Back.easeOut', onComplete: function () { s.tweens.add({ targets: cover, y: cy - 12, scaleY: cs * 1.03, yoyo: true, repeat: -1, duration: 900, ease: 'Sine.easeInOut' }); } });
    }

    function panelBase(titleStr, rows) {
      var P = s.add.container(0, 0).setDepth(2200).setScrollFactor(0);
      var back = s.add.rectangle(W / 2, H / 2, W, H, 0x07060f, 0.96).setScrollFactor(0).setInteractive(); back.fuseButton = true; P.add(back);
      P.add(txt(s, W / 2, 200, titleStr, { size: 64, color: '#ffe14d' }));
      if (hasWallet()) { P.add(currencyIcon(s, k, W / 2 - 34, 272, 40)); P.wallet = txt(s, W / 2 - 6, 272, fmt(ms().wallet), { size: 34, color: '#ffe14d', stroke: null, originX: 0 }); P.add(P.wallet); }
      button(s, P, W / 2, Math.min(H - 110, 380 + rows * 130 + 30), 300, 96, 'DONE', { size: 44 }, function () { s.time.delayedCall(80, close); });
      P.setAlpha(0); s.tweens.add({ targets: P, alpha: 1, duration: 160 });
      panel = P; return P;
    }
    function close() { if (!panel) return; panel.destroy(); panel = null; if (wt) wt.setText(fmt(ms().wallet)); armedAt = s.time.now + 200; }
    function rowCard(P, y, h, edge) { var g = s.add.graphics(); g.fillStyle(0x18152c, 1); g.fillRoundedRect(46, y - h / 2, W - 92, h, 22); g.lineStyle(3, edge, 0.8); g.strokeRoundedRect(46, y - h / 2, W - 92, h, 22); P.add(g); }
    function openShop() {
      var P = panelBase('UPGRADES', Math.min(6, M.upgrades.length)); redraw = [];
      M.upgrades.slice(0, 6).forEach(function (u, i) {
        var yy = 380 + i * 130, max = (u.cost || []).length; rowCard(P, yy, 112, 0x6aa8ff);
        var ik = (u.icon && (k.art(u.icon) || (s.textures.exists(u.icon) ? u.icon : null))) || shapeTex(s, 'star', 64, 0x6aa8ff), ic = s.add.image(100, yy, ik); ic.setScale(72 / Math.max(ic.width, ic.height)); P.add(ic);
        P.add(txt(s, 152, yy - 28, u.title, { size: 27, color: '#ffffff', originX: 0, stroke: null }));
        P.add(txt(s, 152, yy + 4, u.desc || '', { size: 19, color: '#b9b4dc', originX: 0, stroke: null, wrap: 330 }));
        var pips = s.add.graphics(); P.add(pips);
        var price = null, b = null;
        var draw = function () {
          var lv = ms().up[u.id] || 0; pips.clear();
          for (var p = 0; p < max; p++) { pips.fillStyle(p < lv ? 0x6aa8ff : 0x34305a, 1); pips.fillRoundedRect(152 + p * 26, yy + 26, 20, 12, 4); }
          if (b) { b.box.label.setText(lv >= max ? 'MAX' : fmt(u.cost[lv])); b.box.setAlpha(lv >= max || ms().wallet < u.cost[lv] ? 0.45 : 1); }
        };
        b = button(s, P, W - 136, yy, 150, 70, '0', { color: 0xffd23f, size: 28, textColor: '#2a1d00', icon: currencyIcon(s, k, 0, 0, 30) }, function () {
          var lv = ms().up[u.id] || 0;
          if (lv >= max || ms().wallet < u.cost[lv]) { Audio.play('thud'); return; }
          ms().wallet -= u.cost[lv]; ms().up[u.id] = lv + 1; saveAll(); mark('upgrade', u.id + ' ' + (lv + 1));
          Audio.play('levelup'); k.ring(b.x, b.y, 0xffd23f, 90, 300).setScrollFactor(0).setDepth(2300); if (P.wallet) P.wallet.setText(fmt(ms().wallet));
          redraw.forEach(function (f) { f(); });
        });
        redraw.push(draw); draw();
      });
    }
    var redraw = [];
    function openMissions() {
      var P = panelBase('MISSIONS', Math.min(6, M.missions.length));
      M.missions.slice(0, 6).forEach(function (m, i) {
        var yy = 380 + i * 130, t = misTier(m), all = t >= m.goals.length; rowCard(P, yy, 112, all ? 0x4cff8a : 0xc58bff);
        P.add(txt(s, 80, yy - 16, all ? misText(m, m.goals[m.goals.length - 1]) : misText(m), { size: 25, color: all ? '#8dffb0' : '#ffffff', originX: 0, stroke: null, wrap: 420 }));
        P.add(txt(s, 80, yy + 28, '★'.repeat(t) + '☆'.repeat(Math.max(0, m.goals.length - t)) + (m.total ? '   in total' : '   in one run'), { size: 20, color: '#c58bff', originX: 0, stroke: null }));
        if (all) P.add(txt(s, W - 120, yy, 'DONE ✓', { size: 26, color: '#4cff8a', stroke: null }));
        else if (hasWallet()) { P.add(currencyIcon(s, k, W - 160, yy, 34)); P.add(txt(s, W - 136, yy, '+' + fmt(misReward(m)), { size: 28, color: '#ffe14d', stroke: null, originX: 0 })); }
      });
    }

    function start() {
      if (started || panel || s.time.now < armedAt) return; started = true;
      s.tweens.add({ targets: layer, alpha: 0, duration: 200, onComplete: function () { layer.destroy(); } });
      begin(s, layer);
    }
    s.input.on('pointerdown', function (p, over) { if (st.state !== 'intro' || (over && over.some(function (o) { return o.fuseButton; }))) return; start(); });
    if (s.input.keyboard) s.input.keyboard.on('keydown', function () { if (st.state === 'intro') start(); });
    post({ type: 'ready' }); dbg.state = 'intro';
  }

  function begin(s) {
    var st = s.fuse; firstRun = false;
    if (dailyMode) { s.k._reseed(hashStr(today() + ':' + (DATA.seed || 1))); st.daily = { date: today(), label: dailyLabel() }; mark('daily', today()); }
    Audio.unlock(); Audio.play('whoosh');
    if (st.hud.score) st.hud.score.setVisible(true);
    (st.homeHidden || []).forEach(function (o) { if (o.active) o.setVisible(true); }); st.homeHidden = null;
    st.state = 'play'; dbg.state = 'play'; dbg.runs++; window.__fuseT = 0; mark('start'); post({ type: 'start' });
    if (def.music !== false) { st.musicStyle = def.music || 'drive'; if (!Audio.muted) Audio.music(st.musicStyle, DATA.seed); }
    if (def.start) { try { def.start(s, s.k); } catch (e) { fail('start: ' + e.message); } }
  }

  /** Big centered banner: STAGE 3 / THE DUMP. Does not pause the game. One at a time: a new banner replaces the one
   *  on screen, and a long title shrinks to one line (two banners at once, or a wrapped title, overlapped the sub). */
  function announce(s, k, title, sub, o) {
    var st = s.fuse, old = st && st.banner;
    if (old && old.active) { s.tweens.killTweensOf([old].concat(old.list)); old.destroy(); }
    var L = s.add.container(0, 0).setDepth(2500).setScrollFactor(0);
    if (st) st.banner = L;
    var band = s.add.rectangle(W / 2, H * 0.36, W, sub ? 210 : 150, 0x000000, 0.55); L.add(band);
    var t = txt(s, W / 2, H * 0.36 - (sub ? 26 : 0), title, { size: o.size || 80, color: o.color || '#ffe14d' }); L.add(t);
    var fit = Math.min(1, (W - 60) / Math.max(1, t.width));
    if (sub) L.add(txt(s, W / 2, H * 0.36 + 58, sub, { size: 32, color: '#ffffff', wrap: W - 80 }));
    band.scaleY = 0; t.setScale(2.2 * fit).setAlpha(0);
    s.tweens.add({ targets: band, scaleY: 1, duration: 180, ease: 'Cubic.easeOut' });
    s.tweens.add({ targets: t, scale: fit, alpha: 1, duration: 260, ease: 'Back.easeOut' });
    Audio.play(o.sound || 'levelup'); dbg.events++;
    s.tweens.add({ targets: L, alpha: 0, delay: o.hold || 1300, duration: 350, onComplete: function () { L.destroy(); } });
    return L;
  }

  /** Pick 1 of 2–3 cards, Archero style: compact cards side by side, rarity colours, a quick flip-in. Pauses the
   *  game until a card is tapped. options: [{ title, desc, icon (texture key), rarity ('common'|'rare'|'epic'|'legendary'), color }] */
  var RARITY = { common: [0x8ee28e, 'COMMON'], rare: [0x5cb8ff, 'RARE'], epic: [0xc07cff, 'EPIC'], legendary: [0xffb43c, 'LEGENDARY'] };
  function choose(s, k, options, cb, o2) {
    var st = s.fuse; if (st.state !== 'play' || !options || !options.length) return;
    o2 = o2 || {};
    st.state = 'choose'; dbg.state = 'choose'; mark('choose', options.map(function (o) { return o.title; }).join(' | '));
    s.physics.world.pause(); if (s.matter && s.matter.world) s.matter.world.pause(); // tweens keep running: the cards animate with them
    var L = s.add.container(0, 0).setDepth(4000).setScrollFactor(0), done = false;
    L.add(s.add.rectangle(W / 2, H / 2, W, H, 0x05040a, 0.6));
    var head = txt(s, W / 2, H * 0.36, o2.title || 'LEVEL UP!', { size: 54, color: '#ffe14d' }); L.add(head);
    head.setScale(0.3); s.tweens.add({ targets: head, scale: 1, duration: 220, ease: 'Back.easeOut' });
    if (o2.sub) L.add(txt(s, W / 2, H * 0.36 + 46, o2.sub, { size: 22, color: '#cccccc', stroke: null }));
    var opts = options.slice(0, 3), n = opts.length, cw = 206, ch = 286, gap = 18, x0 = W / 2 - ((n - 1) * (cw + gap)) / 2, y = H * 0.52;
    var cards = [], picks = [];
    opts.forEach(function (o, i) {
      var r = RARITY[o.rarity] || [hexToInt(o.color == null ? 0x6cf2ff : o.color), ''], col = o.color != null ? hexToInt(o.color) : r[0];
      var C = s.add.container(x0 + i * (cw + gap), y); L.add(C);
      var g = s.add.graphics();
      g.fillStyle(0x000000, 0.35); g.fillRoundedRect(-cw / 2 + 4, -ch / 2 + 8, cw, ch, 22);
      g.fillStyle(0x1b1830, 1); g.fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 22);
      g.fillStyle(col, 1); g.fillRoundedRect(-cw / 2, -ch / 2, cw, 34, { tl: 22, tr: 22, bl: 0, br: 0 });
      g.lineStyle(5, col, 1); g.strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, 22);
      C.add(g);
      if (r[1]) C.add(txt(s, 0, -ch / 2 + 17, r[1], { size: 18, color: '#1b1830', stroke: null, shadow: false }));
      var glow = s.add.circle(0, -38, 58, col, 0.18); C.add(glow);
      if (o.icon) { var ic = s.add.image(0, -38, o.icon); ic.setDisplaySize(96, 96); C.add(ic); }
      C.add(txt(s, 0, 44, o.title, { size: 27, color: intToCss(col), wrap: cw - 20 }));
      if (o.desc) C.add(txt(s, 0, 100, o.desc, { size: 19, color: '#dddddd', wrap: cw - 26, stroke: null }));
      var hit = s.add.rectangle(x0 + i * (cw + gap), y, cw, ch, 0xffffff, 0.001).setScrollFactor(0).setInteractive({ useHandCursor: true }); L.add(hit); // input ignores the container's scroll factor
      C.scaleX = 0; s.tweens.add({ targets: C, scaleX: 1, delay: 90 + i * 90, duration: 200, ease: 'Back.easeOut', onStart: function () { Audio.play('blip', { pitch: 1 + i * 0.2 }); } });
      if (o.rarity === 'legendary' || o.rarity === 'epic') s.tweens.add({ targets: glow, alpha: 0.05, scale: 1.25, yoyo: true, repeat: -1, duration: 600 });
      cards.push(C);
      picks.push(function () {
        if (done) return; done = true; st.modal = null; Audio.play('select');
        cards.forEach(function (c, j) { if (j !== i) s.tweens.add({ targets: c, alpha: 0.15, scale: 0.9, duration: 140 }); });
        s.tweens.add({ targets: C, scale: 1.12, duration: 120, yoyo: true });
        s.time.delayedCall(260, function () {
          L.destroy(); st.state = 'play'; dbg.state = 'play'; s.physics.world.resume(); if (s.matter && s.matter.world) s.matter.world.resume();
          mark('chose', o.title);
          try { cb && cb(i, o); } catch (e) { fail('choose: ' + e.message); }
        });
      });
      hit.on('pointerdown', picks[i]);
    });
    // keys: ← → (A D) choose a card, Space / Enter takes it (a first press without a choice marks the first card)
    var focus = -1;
    var mark2 = function (f) { focus = (f + n) % n; cards.forEach(function (c, j) { s.tweens.killTweensOf(c); c.setScale(j === focus ? 1.08 : 0.94).setAlpha(j === focus ? 1 : 0.6); }); Audio.play('blip', { pitch: 1 + focus * 0.2 }); };
    st.modal = function (a) { if (done) return; if (a === 'left') mark2(focus < 0 ? 0 : focus - 1); else if (a === 'right') mark2(focus < 0 ? 0 : focus + 1); else if (a === 'pick') { if (focus < 0) mark2(0); else picks[focus](); } };
    if (FINE) L.add(txt(s, W / 2, y + ch / 2 + 46, '← → choose · Space take', { size: 22, color: '#bdb8d8', stroke: null }));
    Audio.play('power');
  }

  /** Mini-map for big worlds: track(obj, color, size) adds a dot; the box shows the camera view. */
  function minimap(s, k, o) {
    var st = s.fuse, size = o.size || 170, x = o.x == null ? W - size - 24 : o.x, y = o.y == null ? 150 : o.y;
    var g = s.add.graphics().setScrollFactor(0).setDepth(990), tracked = [];
    function draw() {
      var w = st.world || { w: W, h: H }, sc = size / Math.max(w.w, w.h), mw = w.w * sc, mh = w.h * sc, cam = s.cameras.main;
      g.clear(); g.fillStyle(0x000000, 0.45); g.fillRoundedRect(x - 6, y - 6, mw + 12, mh + 12, 10); g.lineStyle(2, 0xffffff, 0.35); g.strokeRect(x, y, mw, mh);
      g.lineStyle(2, 0xffffff, 0.7); g.strokeRect(x + cam.scrollX * sc, y + cam.scrollY * sc, cam.width * sc, cam.height * sc);
      tracked = tracked.filter(function (t) { return t.obj.active; });
      tracked.forEach(function (t) { g.fillStyle(t.color, 1); g.fillCircle(x + t.obj.x * sc, y + t.obj.y * sc, t.size); });
    }
    var ev = function () { if (st.state !== 'over') draw(); };
    s.events.on('postupdate', ev); s.events.once('shutdown', function () { s.events.off('postupdate', ev); });
    return { track: function (obj, color, sz) { tracked.push({ obj: obj, color: hexToInt(color == null ? 0xffffff : color), size: sz || 3 }); return obj; }, graphics: g };
  }

  /** Second chance before game over: k.over({ ..., revive: { text, then: fn } }). Free, once per run, never ads. */
  function reviveCard(s, k, o) {
    var st = s.fuse; st.state = 'revive'; dbg.state = 'revive'; st.revived = true; mark('revive?');
    s.physics.world.pause(); if (s.matter && s.matter.world) s.matter.world.pause();
    var L = s.add.container(0, 0).setDepth(3200).setScrollFactor(0), done = false, t0 = s.time.now, secs = 4;
    L.add(s.add.rectangle(W / 2, H / 2, W, H, 0x05040a, 0.7));
    L.add(txt(s, W / 2, H * 0.34, 'SECOND CHANCE?', { size: 66, color: '#ffe14d' }));
    L.add(txt(s, W / 2, H * 0.34 + 62, o.revive.text || 'Free · once per run', { size: 28, color: '#ffffff', stroke: null, wrap: W - 120 }));
    var ring = s.add.graphics(); L.add(ring);
    var yes = button(s, L, W / 2, H * 0.56, 400, 120, 'CONTINUE ▶', { size: 48 }, function () { finish(true); });
    s.tweens.add({ targets: yes.box, scale: 1.06, yoyo: true, repeat: -1, duration: 380 });
    var no = txt(s, W / 2, H * 0.56 + 120, 'no thanks', { size: 28, color: '#9a96b5', stroke: null }).setInteractive({ useHandCursor: true }); no.fuseButton = true; L.add(no);
    no.on('pointerdown', function () { finish(false); });
    var tick = function () {
      if (done) return; var left = 1 - (s.time.now - t0) / (secs * 1000);
      ring.clear(); ring.lineStyle(12, 0xffe14d, 1); ring.beginPath(); ring.arc(W / 2, H * 0.45, 56, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, left)); ring.strokePath();
      if (left <= 0) finish(false);
    };
    s.events.on('update', tick);
    st.modal = function (a) { if (a === 'pick') finish(true); else if (a === 'no') finish(false); }; // Space / Enter = continue, Esc = no
    if (FINE) L.add(txt(s, W / 2, H * 0.56 + 176, 'Space continue · Esc no', { size: 22, color: '#bdb8d8', stroke: null }));
    Audio.play('warning');
    function finish(ok) {
      if (done) return; done = true; st.modal = null; s.events.off('update', tick); L.destroy();
      s.physics.world.resume(); if (s.matter && s.matter.world) s.matter.world.resume();
      st.state = 'play'; dbg.state = 'play';
      if (ok) { mark('revive'); Audio.play('power'); st.invuln = 1500; try { o.revive.then(); } catch (e) { fail('revive: ' + e.message); } }
      else { o.revive = null; endGame(s, k, o); }
    }
  }

  /** First-run hint: a pill with text and a bouncing arrow (o.arrow 'up'|'down'|'left'|'right'|'tap', o.x, o.y). Shown
   *  once per player per id; returns a handle { done() } or null when the player has already seen it. */
  function coach(s, k, id, text, o) {
    var mm = ms(); if (mm.coached[id]) return null; mm.coached[id] = 1; saveAll(); mark('coach', id);
    var L = s.add.container(0, 0).setDepth(2700).setScrollFactor(0), x = o.x == null ? W / 2 : o.x, y = o.y == null ? H * 0.5 : o.y;
    var glyph = { up: '↑', down: '↓', left: '←', right: '→', tap: '●' }[o.arrow] || '';
    if (glyph) {
      var ar = txt(s, x, y, glyph, { size: 130, color: '#ffffff', strokeThickness: 14 }); L.add(ar);
      var dx = o.arrow === 'left' ? -40 : o.arrow === 'right' ? 40 : 0, dy = o.arrow === 'up' ? -40 : o.arrow === 'down' ? 40 : 0;
      s.tweens.add({ targets: ar, x: x + dx, y: y + dy, yoyo: true, repeat: -1, duration: 360, ease: 'Sine.easeInOut' });
      if (o.arrow === 'tap') s.tweens.add({ targets: ar, scale: 0.7, yoyo: true, repeat: -1, duration: 300 });
    }
    var pill = txt(s, W / 2, (o.textY == null ? y + 130 : o.textY), text, { size: 34, color: '#ffffff', wrap: W - 100 }); L.add(pill);
    var bg = s.add.graphics(); bg.fillStyle(0x000000, 0.6); bg.fillRoundedRect(W / 2 - pill.width / 2 - 28, pill.y - pill.height / 2 - 14, pill.width + 56, pill.height + 28, 30); L.addAt(bg, 0);
    L.setAlpha(0); s.tweens.add({ targets: L, alpha: 1, duration: 150 });
    var gone = false, h = { done: function () { if (gone) return; gone = true; s.tweens.add({ targets: L, alpha: 0, duration: 150, onComplete: function () { L.destroy(); } }); } };
    s.time.delayedCall(o.ms || 2600, h.done);
    return h;
  }

  /** k.jumper (round ship §13): run, jump and fall with forgiveness. Game px and seconds. Options: speed (420), jump
   *  (1000, the take-off speed), gravity (2800), maxFall (1800), coyote (0.1), buffer (0.1), cut (0.45: what is left of
   *  the rise when the jump is let go early), air (0.75: steering in the air vs on the ground), input (true: a quick tap,
   *  Space, ↑ or W jump; false: call j.jump() yourself), onJump (your juice: sound, squash). */
  function jumper(s, k, obj, o) {
    var cfg = { speed: o.speed || 420, jump: o.jump || 1000, gravity: o.gravity || 2800, maxFall: o.maxFall || 1800, coyote: o.coyote == null ? 0.1 : o.coyote, buffer: o.buffer == null ? 0.1 : o.buffer, cut: o.cut == null ? 0.45 : o.cut, air: o.air == null ? 0.75 : o.air };
    var j = { vx: 0, vy: 0, grounded: false, jumping: false, jumps: 0 };
    var sinceGround = 99, sinceAsk = 99, heldAtJump = false, wasHeld = false;
    k.player(obj);
    j.jump = function () { sinceAsk = 0; };
    if (o.input !== false) k.input.onTap(function () { j.jump(); }, { quick: true });
    j.update = function (dt, onGround) {
      var body = obj.body;
      var g = onGround != null ? !!onGround : !!(body && (body.blocked.down || body.touching.down));
      if (g) { sinceGround = 0; if (j.vy > 0) j.vy = 0; j.jumping = false; } else sinceGround += dt;
      j.grounded = g;
      sinceAsk += dt;
      // run: the speed reaches its target in about 0.1 s and turns at once (rules "Controls"); a bit softer in the air
      var target = k.input.stick.x * cfg.speed;
      j.vx += (target - j.vx) * Math.min(1, dt * 12 * (g ? 1 : cfg.air));
      // a jump asked for up to `buffer` s before landing, or up to `coyote` s after leaving a ledge, still happens
      var held = k.input.held;
      if (sinceAsk <= cfg.buffer && sinceGround <= cfg.coyote && !j.jumping) {
        j.vy = -cfg.jump; j.jumping = true; j.jumps++; sinceAsk = 99; sinceGround = 99; heldAtJump = held;
        if (o.onJump) { try { o.onJump(); } catch (e) { fail('jumper onJump: ' + e.message); } }
      }
      // variable height: let go while rising and the rise is cut (a jump from a tap that already lifted keeps it all)
      if (j.jumping && heldAtJump && wasHeld && !held && j.vy < 0) { j.vy *= cfg.cut; heldAtJump = false; }
      wasHeld = held;
      if (!g) j.vy = Math.min(cfg.maxFall, j.vy + cfg.gravity * dt);
      if (body) { body.velocity.x = j.vx; body.velocity.y = j.vy; } else { obj.x += j.vx * dt; obj.y += j.vy * dt; }
      return j;
    };
    return j;
  }

  function endGame(s, k, o) {
    var st = s.fuse; if (st.state !== 'play') return;
    if (o.revive && !st.revived && !o.won) return reviveCard(s, k, o);
    st.state = 'over'; dbg.state = 'over'; dbg.overs++; sample(s); mark(o.won ? 'win' : 'over', (o.reason || '') + ' · score ' + st.score + ' · t ' + Math.round(st.t));
    Audio.stopMusic(); Audio.play(o.won ? 'win' : 'lose');
    k.slowmo(0.25, 700);
    var isBest = st.score > st.best; if (isBest) { st.best = st.score; store.set('fuse-best-' + (def.title || ''), String(st.score)); }
    var mm = ms(), medal = medalOf(st.score), M = META(), newMedal = medal > mm.medal;
    if (st.daily) { var db = mm.daily && mm.daily.date === st.daily.date ? mm.daily.best : -1; st.daily.newBest = st.score > db; if (st.daily.newBest) mm.daily = { date: st.daily.date, best: st.score }; st.daily.best = Math.max(db, st.score); } mm.wallet += st.earned; mm.plays++; if (newMedal) mm.medal = medal; saveAll();
    var tm = KIT_V >= 3 ? k.team : null; HOST.pushed = null; // coin vs coin: the host's reply to this run's push
    post({ type: 'over', score: st.score, best: st.best, won: !!o.won, side: tm ? tm.side : undefined });
    whenPushed(s, !!(tm && tm.live), function () {
      var compact = H < 1350, top = H * (compact ? 0.08 : 0.13), bot = H * (compact ? 0.95 : 0.9);
      var L = s.add.container(0, 0).setDepth(3000).setScrollFactor(0).setAlpha(0);
      L.add(s.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.72));
      var panel = s.add.graphics(); L.add(panel);
      var y = top + 66;
      if (st.daily) { L.add(txt(s, W / 2, y - 18, st.daily.label + ' · best today ' + fmt(st.daily.best), { size: 24, color: '#4fe0c8', stroke: null })); y += 42; }
      L.add(txt(s, W / 2, y, o.title || (o.won ? 'YOU WIN!' : 'GAME OVER'), { size: compact ? 60 : 72, color: o.won ? '#7dff9a' : '#ff5c7a' })); y += 56;
      if (o.reason) { var rs = txt(s, W / 2, 0, o.reason, { size: 26, color: '#ddd', wrap: W - 200, stroke: null }); rs.y = y + rs.height / 2 - 14; y += rs.height + 4; L.add(rs); }
      y += compact ? 62 : 76; var sc = txt(s, W / 2, y, fmt(st.score), { size: compact ? 100 : 124, color: '#ffe14d' }); L.add(sc); sc.setScale(0.4); s.tweens.add({ targets: sc, scale: 1, duration: 300, ease: 'Back.easeOut', delay: 200 });
      y += compact ? 70 : 84; L.add(txt(s, W / 2, y, isBest && st.score > 0 ? 'NEW BEST!' : 'BEST ' + fmt(st.best), { size: 34, color: isBest ? '#7dff9a' : '#aaa' }));
      var row = function (parts, h) { if (!parts.length) return; y += h; var pw = parts.reduce(function (a, p) { return a + p.displayWidth; }, 0) + (parts.length - 1) * 16, px = W / 2 - pw / 2; parts.forEach(function (p) { p.x = px + p.displayWidth / 2; p.y = y; px += p.displayWidth + 16; L.add(p); }); };
      // coin vs coin (kit v3): "YOU PUSHED [logo] $BONK +340" and the bar, when the host answered this run's push
      if (tm && HOST.pushed && HOST.pushed.points > 0) pushRows(s, L, row, function (h) { y += h; return y; }, tm, HOST.pushed);
      // medal, with "NEW" and how far the next one is
      if (M.medals) {
        var mp = [];
        if (medal >= 0) { var mi = s.add.image(0, 0, medalTex(s, medal)).setDisplaySize(76, 76); mp.push(mi); mp.push(txt(s, 0, 0, MEDALS[medal][0] + (newMedal ? '  NEW!' : ''), { size: 26, color: intToCss(MEDALS[medal][1]), stroke: null })); s.tweens.add({ targets: mi, angle: 360, duration: 700, delay: 400, ease: 'Cubic.easeOut' }); }
        var next = M.medals[medal + 1];
        if (next != null && medal + 1 < MEDALS.length) mp.push(txt(s, 0, 0, (medal >= 0 ? '· ' : '') + fmt(next - st.score) + ' more for ' + MEDALS[medal + 1][0], { size: 22, color: '#9a96b5', stroke: null }));
        row(mp, 76);
      }
      // rewards: earned currency, missions, multiplier
      var rp = [];
      if (hasWallet() && st.earned > 0) { rp.push(currencyIcon(s, k, 0, 0, 40)); rp.push(txt(s, 0, 0, '+' + fmt(st.earned), { size: 30, color: '#ffe14d', stroke: null })); }
      if (st.missionsDone) rp.push(txt(s, 0, 0, '✓ ' + st.missionsDone + (st.missionsDone > 1 ? ' missions' : ' mission'), { size: 24, color: '#8dffb0', stroke: null }));
      if (M.multiplier) rp.push(txt(s, 0, 0, '×' + multiplier(), { size: 28, color: '#7dff9a', stroke: null }));
      row(rp, 64);
      // the game's own summary: icons (build, opponents beaten …) and a picture (final board …)
      if (o.icons && o.icons.length) {
        y += 70; var ic = o.icons.slice(0, 8), iw = 66, ix = W / 2 - ((ic.length - 1) * (iw + 8)) / 2;
        ic.forEach(function (it, i) { if (!it || !it.key || !s.textures.exists(it.key)) return; var im = s.add.image(ix + i * (iw + 8), y, it.key); im.setScale(iw / Math.max(im.width, im.height)); L.add(im); if (it.n > 1) L.add(txt(s, im.x + 22, y + 22, '×' + it.n, { size: 18, color: '#ffffff' })); });
      }
      var btnY0 = y + 100, room = bot - 150 - btnY0;
      if (o.picture && s.textures.exists(o.picture) && room > 140) {
        var pic = s.add.image(W / 2, 0, o.picture), ps = Math.min(1, Math.min(room - 30, 300) / pic.height, 380 / pic.width); pic.setScale(ps); pic.y = y + 30 + pic.displayHeight / 2; L.add(pic); y = pic.y + pic.displayHeight / 2 - 40;
      }
      var nBefore = L.list.length;
      var again = button(s, L, W / 2, y + 130, 400, 112, o.again || 'PLAY AGAIN', { size: 48 }, function () { go(true); });
      s.tweens.add({ targets: again.box, scale: 1.05, yoyo: true, repeat: -1, duration: 520, ease: 'Sine.easeInOut' });
      var sy = again.y + 112, hasHome = !!(M.upgrades || M.missions);
      button(s, L, hasHome ? W / 2 - 120 : W / 2, sy, 220, 70, 'SHARE ↗', { color: 0x6aa8ff, size: 28, textColor: '#0e1430' }, function () { share(s, k, o, medal); });
      if (hasHome) button(s, L, W / 2 + 120, sy, 220, 70, '⌂ HOME', { color: 0x4a4566, size: 28, textColor: '#ffffff' }, function () { go(false); });
      var btns = L.list.slice(nBefore); // hidden in the share picture
      var logos = k.coins.map(function (c, i) { return s.add.image(W / 2 + (i - (k.coins.length - 1) / 2) * 110, again.y + 40, c.key).setDisplaySize(96, 96).setVisible(false); });
      logos.forEach(function (l) { L.add(l); });
      L.shareSwap = function (on) { btns.forEach(function (b) { b.setVisible(!on); }); logos.forEach(function (l) { l.setVisible(on); }); };
      var pb = sy + 96;
      panel.fillStyle(0x000000, 0.4); panel.fillRoundedRect(48, top + 12, W - 96, pb - top, 40);
      panel.fillStyle(0x1b1830, 0.97); panel.fillRoundedRect(48, top, W - 96, pb - top, 40); panel.lineStyle(6, k.coins[0] ? k.coins[0].color || 0xffffff : 0xffffff, 1); panel.strokeRoundedRect(48, top, W - 96, pb - top, 40);
      L.add(txt(s, W / 2, pb - 26, 'made with Fusepad', { size: 20, color: '#77738f', stroke: null, shadow: false }));
      var dy = Math.max(0, (H - (pb - top)) / 2 - top - 20); // center the card
      L.list.forEach(function (c, i) { if (i > 0) c.y += dy; });
      st.overCard = L;
      s.tweens.add({ targets: L, alpha: 1, duration: 260 });
      var gone = false;
      function go(instant) { if (gone) return; gone = true; autoStart = instant; restart(s); }
      s.time.delayedCall(700, function () {
        s.input.on('pointerdown', function (p, over) { if (over && over.some(function (x) { return x.fuseButton; })) return; go(true); });
        if (s.input.keyboard) s.input.keyboard.once('keydown', function () { go(true); });
      });
    });
  }
  /** The game-over card comes 260 ms after the run ends; with a live bar (kit v3, a host that sent `war`) it waits up to
   *  1.5 s for the host's `pushed` reply, so the card shows the push. No reply in time: the card without it (never a
   *  made-up number). */
  function whenPushed(s, live, cb) {
    if (!live) return s.time.delayedCall(260, cb);
    var st = s.fuse, t0 = Date.now();
    var iv = setInterval(function () {
      var dt = Date.now() - t0;
      if (dt < 260 || (!HOST.pushed && dt < 1500)) return;
      clearInterval(iv);
      if (st.state !== 'over' || !s.sys || !s.sys.isActive()) return; // restarted meanwhile
      cb();
    }, 40);
  }
  // the bar's two sides in Fusepad's two brand colours (plasma violet, fusion pink), never the coins' own (as on the page)
  var WAR_A = 0x8b62ff, WAR_B = 0xff5bd0, WAR_A_TEXT = '#b9a3ff', WAR_B_TEXT = '#ff5bd0';
  /** The end card's push: "YOU PUSHED [logo] $BONK +340", then the bar (each end: logo, $TICKER, %), whose split slides
   *  from the bar before the run to the bar after it. `adv(h)` moves the card's line down by h and returns it. */
  function pushRows(s, L, row, adv, tm, P) {
    var flip = !!(P.sides && P.sides.length === 2 && P.sides[0].symbol === tm.sides[1].symbol && P.sides[1].symbol === tm.sides[0].symbol);
    var mi = P.side === 0 || P.side === 1 ? (flip ? 1 - P.side : P.side) : tm.side;
    var after = P.sides && P.sides.length === 2 ? [Number(P.sides[flip ? 1 : 0].points) || 0, Number(P.sides[flip ? 0 : 1].points) || 0] : [tm.sides[0].points + (mi ? 0 : P.points), tm.sides[1].points + (mi ? P.points : 0)];
    var tot = after[0] + after[1], to = tot ? after[0] / tot : 0.5, p0 = tot ? Math.round(to * 100) : 50, pct = [p0, 100 - p0];
    var logo = function (i, size) { return s.add.image(0, 0, 'coin' + tm.sides[i].coin).setDisplaySize(size, size); };
    var you = txt(s, 0, 0, 'YOU PUSHED', { size: 32, color: '#e6dcff' }), plus = txt(s, 0, 0, '$' + tm.sides[mi].symbol + ' +' + fmt(P.points), { size: 32, color: mi ? WAR_B_TEXT : WAR_A_TEXT });
    var parts = [you, logo(mi, 52), plus];
    row(parts, 76);
    parts.forEach(function (p, i) { var sx = p.scaleX, sy = p.scaleY; p.setScale(sx * 0.4, sy * 0.4); s.tweens.add({ targets: p, scaleX: sx, scaleY: sy, duration: 300, delay: 320 + i * 60, ease: 'Back.easeOut' }); });
    var bw = 500, bx = W / 2 - bw / 2, ey = adv(64), labels = [];
    [0, 1].forEach(function (i) {
      var lg = logo(i, 44); lg.x = i ? bx + bw - 22 : bx + 22; lg.y = ey; L.add(lg);
      var t = txt(s, i ? bx + bw - 54 : bx + 54, ey, '$' + tm.sides[i].symbol + '  ' + tm.sides[i].pct + '%', { size: 24, color: i === mi ? (i ? WAR_B_TEXT : WAR_A_TEXT) : '#ffffff', stroke: null, originX: i ? 1 : 0 });
      L.add(t); labels.push(t);
    });
    var by = adv(44), g = s.add.graphics(); L.add(g);
    var draw = function (v) {
      g.clear();
      g.fillStyle(0x000000, 0.45); g.fillRoundedRect(bx - 4, by - 15, bw + 8, 30, 15);
      g.fillStyle(WAR_B, 1); g.fillRoundedRect(bx, by - 11, bw, 22, 11);
      if (v > 0) { g.fillStyle(WAR_A, 1); g.fillRoundedRect(bx, by - 11, Math.max(22, bw * v), 22, 11); }
      g.fillStyle(0x151029, 1); g.fillRect(bx + bw * v - 2, by - 11, 4, 22);
    };
    draw(tm.split);
    var o = { v: tm.split };
    s.tweens.add({ targets: o, v: to, duration: 700, delay: 520, ease: 'Cubic.easeOut', onUpdate: function () { draw(o.v); }, onComplete: function () { labels.forEach(function (t, i) { t.setText('$' + tm.sides[i].symbol + '  ' + pct[i] + '%'); }); } });
    mark('pushed', tm.sides[mi].symbol + ' +' + P.points);
    dbg.pushed = { symbol: tm.sides[mi].symbol, points: P.points, split: to };
  }
  /** SHARE: snapshot the result card and hand it to the FUSE page, which shows "post on X / share / save". */
  function share(s, k, o, medal) {
    var st = s.fuse, text = o.share || ('I scored ' + fmt(st.score) + ' in ' + (def.title || 'a FUSE game') + (medal >= 0 ? ' (' + MEDALS[medal][0] + ')' : '') + '. Can you beat me?');
    mark('share');
    var card = st.overCard; if (card && card.shareSwap) card.shareSwap(true); // the picture shows the coins, not the buttons
    var done = function (img) { if (card && card.shareSwap) card.shareSwap(false); post({ type: 'share', text: text, score: st.score, image: img && img.src ? img.src : null }); };
    try { s.time.delayedCall(30, function () { s.game.renderer.snapshot(done, 'image/jpeg', 0.86); }); } catch (e) { done(null); }
  }
  /** Esc (or the host's pause button): freeze everything, show a small card; Esc or a tap goes on. */
  function togglePause(s) {
    var st = s.fuse; if (!st) return;
    if (st.state === 'play') {
      st.state = 'paused'; dbg.state = 'paused'; mark('pause');
      s.physics.world.pause(); if (s.matter && s.matter.world) s.matter.world.pause();
      s.tweens.pauseAll(); s.time.paused = true; Audio.stopMusic();
      var L = s.add.container(0, 0).setDepth(6000).setScrollFactor(0);
      var bg = s.add.rectangle(W / 2, H / 2, W, H, 0x05060c, 0.62).setInteractive();
      bg.on('pointerdown', function () { togglePause(s); });
      L.add(bg);
      L.add(txt(s, W / 2, H * 0.44, 'PAUSED', { size: 84 }));
      L.add(txt(s, W / 2, H * 0.52, 'Esc or tap to play', { size: 30, color: '#d8d2ff', stroke: null }));
      st.pauseCard = L; post({ type: 'pause', paused: true });
    } else if (st.state === 'paused') {
      if (st.pauseCard) { st.pauseCard.destroy(); st.pauseCard = null; }
      st.state = 'play'; dbg.state = 'play'; mark('resume');
      if (!(st.frozen > 0)) { s.physics.world.resume(); if (s.matter && s.matter.world) s.matter.world.resume(); }
      s.tweens.resumeAll(); s.time.paused = false;
      if (!Audio.muted && st.musicStyle) Audio.music(st.musicStyle, DATA.seed);
      post({ type: 'pause', paused: false });
    }
  }
  function restart(s) {
    s.time.paused = false; s.tweens.resumeAll();
    s.time.timeScale = 1; s.tweens.timeScale = 1; s.physics.world.timeScale = 1; s.physics.world.resume(); if (s.matter && s.matter.world) s.matter.world.resume();
    s.scene.restart();
  }
  function errorCard(s, k, e) {
    var L = s.add.container(0, 0).setDepth(5000).setScrollFactor(0);
    L.add(s.add.rectangle(W / 2, H / 2, W, H, 0x220010, 0.92));
    L.add(txt(s, W / 2, H * 0.42, 'This game crashed', { size: 56, color: '#ff5c7a' }));
    L.add(txt(s, W / 2, H * 0.52, String(e && e.message || e).slice(0, 140), { size: 26, color: '#ddd', wrap: W - 120, stroke: null }));
    Audio.stopMusic();
  }

  window.FUSE = { game: game, W: W, H: H, version: '0.1-spike' };
})();
