/* Loads one game into the frame: games/<id>/data.js (coins, seed), then games/<id>/game.js. The id comes from ?g=. */
(function () {
  var id = new URLSearchParams(location.search).get('g') || '';
  if (!/^[a-z0-9-]{1,60}$/.test(id)) { document.body.textContent = 'unknown game'; return; }
  function add(src, then) { var s = document.createElement('script'); s.src = 'games/' + id + '/' + src; s.onload = then; s.onerror = function () { window.__fuse.errors.push('missing ' + src); }; document.body.appendChild(s); }
  add('data.js', function () { add('game.js'); });
})();
