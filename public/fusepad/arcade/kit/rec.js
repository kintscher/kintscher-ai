// Clip recorder for Fusepad's card and showreel clips. Does nothing unless the frame is opened with ?rec=1.
// With ?rec=1 it runs before Phaser: the page gets a virtual clock (performance.now, Date.now, timers, rAF), so the
// game advances exactly 1/fps per frame however slow the browser renders (a cloud browser without a GPU makes ~10 fps
// in real time; the clip is still smooth). Each frame is drawn to a smaller canvas, encoded with WebCodecs (VP9, else
// VP8) and muxed into WebM (kit/mediabunny.min.js, Mediabunny's script build, loaded only here). A small robot plays: it taps through the intro, then
// taps, drags, holds and presses arrows with a seeded random, picks upgrade cards and restarts after a game over.
// Use: open frame.html?g=<id>&rec=1&god=1&auto=1 at 390 × 844, then `await window.__rec.record({ seconds: 8 })`
// → { b64, bytes, frames, codec, width, height, ms }. Used by worker/clip.ts (the build) and setup/clips.ts (by hand).
(function () {
  if (!/[?&]rec=1(&|$)/.test(location.search)) return;
  document.write('<script src="kit/mediabunny.min.js"><\/script>');

  // ---------- the virtual clock ----------
  var now = 0;
  var epoch = Date.now();
  var realNow = performance.now.bind(performance);
  var realTimeout = window.setTimeout.bind(window);
  var nextId = 1;
  var timers = []; // { id, at, ms, fn, args, every }
  var frames = []; // { id, fn }
  performance.now = function () { return now; };
  Date.now = function () { return epoch + Math.floor(now); };
  window.setTimeout = function (fn, ms) { var id = nextId++; timers.push({ id: id, at: now + Math.max(0, +ms || 0), fn: fn, args: [].slice.call(arguments, 2) }); return id; };
  window.setInterval = function (fn, ms) { var id = nextId++; ms = Math.max(1, +ms || 0); timers.push({ id: id, at: now + ms, ms: ms, every: true, fn: fn, args: [].slice.call(arguments, 2) }); return id; };
  window.clearTimeout = window.clearInterval = function (id) { timers = timers.filter(function (t) { return t.id !== id; }); };
  window.requestAnimationFrame = function (fn) { var id = nextId++; frames.push({ id: id, fn: fn }); return id; };
  window.cancelAnimationFrame = function (id) { frames = frames.filter(function (f) { return f.id !== id; }); };
  function call(fn, args) { try { typeof fn === 'function' ? fn.apply(window, args || []) : null; } catch (e) { (window.__fuse && window.__fuse.errors || []).push('rec: ' + e.message); } }
  /** Move the clock by ms: due timers run in order, then one animation frame (Phaser steps and renders in it). */
  function tick(ms) {
    var end = now + ms;
    for (;;) {
      var due = timers.filter(function (t) { return t.at <= end; }).sort(function (a, b) { return a.at - b.at; })[0];
      if (!due) break;
      now = Math.max(now, due.at);
      if (due.every) due.at += due.ms; else timers = timers.filter(function (t) { return t !== due; });
      call(due.fn, due.args);
    }
    now = end;
    var run = frames; frames = [];
    run.forEach(function (f) { call(f.fn, [now]); });
  }
  var wait = function (ms) { return new Promise(function (r) { realTimeout(r, ms); }); };

  // ---------- input, as a player would give it (Phaser listens to mouse events and keys) ----------
  function canvas() { return document.querySelector('#game canvas') || document.querySelector('canvas'); }
  function mouse(type, x, y, down) {
    var el = type === 'mouseup' ? window : canvas();
    el.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, button: 0, buttons: down ? 1 : 0, bubbles: true, cancelable: true, view: window }));
  }
  var CODES = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Space: 32 };
  function key(type, code) {
    var e = new KeyboardEvent(type, { key: code === 'Space' ? ' ' : code, code: code, bubbles: true, cancelable: true });
    Object.defineProperty(e, 'keyCode', { get: function () { return CODES[code]; } });
    Object.defineProperty(e, 'which', { get: function () { return CODES[code]; } });
    window.dispatchEvent(e);
  }
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

  /** A plan of inputs, one step per frame: the robot of spike/clip.mjs, on the virtual clock. */
  function robot(fps, seed) {
    var r = rng(seed), W = innerWidth, H = innerHeight, queue = [], idle = 0;
    var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
    var at = function (sec) { return Math.max(1, Math.round(sec * fps)); };
    function plan(state) {
      if (state === 'choose') { var x = [0.19, 0.34, 0.5, 0.66, 0.81][Math.floor(r() * 5)] * W; queue.push({ n: at(0.3) }, { down: [x, H * 0.52] }, { up: [x, H * 0.52] }); return; }
      if (state === 'over') { queue.push({ n: at(0.7) }, { down: [W / 2, H * 0.71] }, { up: [W / 2, H * 0.71] }, { n: at(0.3) }); return; }
      var p = r();
      if (p < 0.35) { // a drag
        var x0 = W / 2, y0 = H * 0.65; queue.push({ down: [x0, y0] });
        for (var i = 0; i < 10; i++) { x0 = clamp(x0 + (r() - 0.5) * 120, 30, W - 30); y0 = clamp(y0 + (r() - 0.5) * 100, H * 0.31, H - 60); queue.push({ move: [x0, y0] }, { n: 2 }); }
        queue.push({ up: [x0, y0] });
      } else if (p < 0.65) { var tx = 30 + r() * (W - 60), ty = H * 0.31 + r() * (H * 0.6); queue.push({ down: [tx, ty] }, { n: 2 }, { up: [tx, ty] }); }
      else if (p < 0.8) { queue.push({ down: [W / 2, H * 0.7] }, { n: at(0.15 + r() * 0.45) }, { up: [W / 2, H * 0.7] }); }
      else if (p < 0.9) { var k = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'][Math.floor(r() * 4)]; queue.push({ kd: k }, { n: at(0.26) }, { ku: k }); }
      else { var sx = W / 2 + (r() < 0.5 ? -120 : 120); queue.push({ down: [W / 2, H * 0.7] }, { move: [(W / 2 + sx) / 2, H * 0.7] }, { move: [sx, H * 0.7] }, { up: [sx, H * 0.7] }); }
      queue.push({ n: at(0.1 + r() * 0.3) });
    }
    var last = [W / 2, H / 2];
    return function step() {
      if (idle > 0) { idle--; return; }
      var f = window.__fuse || {};
      if (!queue.length) plan(f.state);
      var a = queue.shift();
      if (a.n) { idle = a.n - 1; return; }
      if (a.down) { last = a.down; mouse('mousemove', a.down[0], a.down[1], false); mouse('mousedown', a.down[0], a.down[1], true); }
      if (a.move) { last = a.move; mouse('mousemove', a.move[0], a.move[1], true); }
      if (a.up) { mouse('mouseup', a.up[0], a.up[1], false); }
      if (a.kd) key('keydown', a.kd);
      if (a.ku) key('keyup', a.ku);
      return last;
    };
  }

  // ---------- record ----------
  async function record(o) {
    o = o || {};
    var fps = o.fps || 60, seconds = o.seconds || 8, intro = o.intro == null ? 1.2 : o.intro, kbps = o.kbps || 1300;
    var t0 = realNow();
    var dt = 1000 / fps;
    // boot: real loads (images, fonts) need real time, the game needs clock time; give it both until the intro shows
    while ((window.__fuse || {}).state !== 'intro') {
      if ((window.__fuse || {}).errors && window.__fuse.errors.length) throw new Error('game error: ' + window.__fuse.errors[0]);
      if (realNow() - t0 > 30000) throw new Error('the game never reached its intro (state ' + (window.__fuse || {}).state + ')');
      tick(dt);
      await wait(4);
    }
    var src = canvas();
    if (!src) throw new Error('no canvas');
    var width = (o.width || 540) & ~1;
    var height = Math.round((width * src.height) / src.width) & ~1;
    var small = document.createElement('canvas');
    small.width = width; small.height = height;
    var g = small.getContext('2d', { alpha: false });
    var codec = null;
    var cands = [['vp09.00.10.08', 'vp9'], ['vp8', 'vp8']];
    for (var i = 0; i < cands.length && !codec; i++) {
      var cfg = { codec: cands[i][0], width: width, height: height, bitrate: kbps * 1000, framerate: fps, latencyMode: 'quality' };
      var sup = await VideoEncoder.isConfigSupported(cfg).catch(function () { return { supported: false }; });
      if (sup.supported) codec = { cfg: cfg, mux: cands[i][1] };
    }
    if (!codec) throw new Error('no VP9 or VP8 encoder in this browser');
    var MB = window.Mediabunny;
    var output = new MB.Output({ format: new MB.WebMOutputFormat(), target: new MB.BufferTarget() });
    var source = new MB.EncodedVideoPacketSource(codec.mux);
    output.addVideoTrack(source, { frameRate: fps });
    await output.start();
    var encErr = null;
    var muxed = Promise.resolve(); // packets go in one at a time, in decode order (the encoder's order)
    var first = true;
    var enc = new VideoEncoder({
      output: function (chunk, meta) {
        var packet = MB.EncodedPacket.fromEncodedChunk(chunk);
        // the first packet carries the decoder config (codec, coded size: required by Mediabunny)
        var m = first ? Object.assign({}, meta, { decoderConfig: Object.assign({ codec: codec.cfg.codec, codedWidth: width, codedHeight: height }, meta && meta.decoderConfig) }) : meta;
        first = false;
        muxed = muxed.then(function () { return source.add(packet, m); }).catch(function (e) { encErr = encErr || e; });
      },
      error: function (e) { encErr = e; },
    });
    enc.configure(codec.cfg);
    var n = 0;
    async function frame() {
      g.drawImage(src, 0, 0, width, height);
      var vf = new VideoFrame(small, { timestamp: Math.round(n * 1e6 / fps), duration: Math.round(1e6 / fps) });
      enc.encode(vf, { keyFrame: n % (fps * 2) === 0 });
      vf.close();
      n++;
      while (enc.encodeQueueSize > 6) await wait(2);
      if (encErr) throw encErr;
    }
    // the intro fades in, not recorded (the card shows the cover until the clip plays); then a tap starts the game
    var introFrames = Math.round(intro * fps);
    for (var a = 0; a < introFrames; a++) tick(dt);
    mouse('mousemove', innerWidth / 2, innerHeight * 0.6, false); mouse('mousedown', innerWidth / 2, innerHeight * 0.6, true);
    tick(dt);
    mouse('mouseup', innerWidth / 2, innerHeight * 0.6, false);
    tick(dt);
    var play = robot(fps, o.seed || 7);
    var playFrames = Math.round(seconds * fps);
    for (var b = 0; b < playFrames; b++) { play(); tick(dt); await frame(); }
    await enc.flush();
    enc.close();
    await muxed;
    if (encErr) throw encErr;
    await output.finalize();
    var buf = new Uint8Array(output.target.buffer);
    var s = '';
    for (var c = 0; c < buf.length; c += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(c, c + 0x8000));
    return { b64: btoa(s), bytes: buf.length, frames: n, codec: codec.cfg.codec, width: width, height: height, ms: Math.round(realNow() - t0), state: (window.__fuse || {}).state, errors: ((window.__fuse || {}).errors || []).slice(0, 3) };
  }

  window.__rec = { tick: tick, record: record };
})();
