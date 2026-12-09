/* escapes.js — every escape move as its own async function, choreographed with Anim.
   Moves are picked randomly, weighted by tier, and never the same move twice in a row. */
var Escapes = (function () {
  'use strict';
  var last = null;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function B() { return Game.btn; }
  function spd() { return Game.speed(); }

  /* ------------------------------------------------------------------ building blocks */
  function squashTo(ch, sx, sy, ms, ease) {
    var x0 = ch.sx, y0 = ch.sy;
    return Anim.tween(ms, function (e) { ch.sx = lerp(x0, sx, e); ch.sy = lerp(y0, sy, e); }, ease || Ease.outQuad);
  }

  async function land(ch, k) {
    k = k == null ? 1 : k;
    GameAudio.sfx('boing', { pitch: rand(0.9, 1.2) / Math.max(0.6, ch.size), vol: 0.5 * k + 0.1 });
    FX.dust(ch.x, ch.footY(), 0, Math.max(2, Math.round(3 * k)));
    await squashTo(ch, 1 + 0.28 * k, 1 - 0.32 * k, 80);
    await squashTo(ch, 1, 1, 170, Ease.outBack);
    ch.wobble(0.13 * k);
  }

  // Run to (tx,ty) with legs, dust, whoosh, speed lines, ghost trail and stretch.
  async function runTo(ch, tx, ty, o) {
    o = o || {};
    var sx = ch.x, sy = ch.y, dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy);
    if (d < 4) { ch.x = tx; ch.y = ty; return; }
    var v = (o.speed || 1300) * (o.mult == null ? spd() : o.mult);
    var dur = clamp(d / v * 1000, o.minDur || 220, o.maxDur || 1200);
    var hops = Math.max(1, Math.round(dur / 130));
    ch.setRunning(true, o.walk);
    ch.stretchOn = o.stretch !== false;
    if (o.trail !== false) ch.startTrail();
    if (o.dust !== false) FX.dust(ch.x, ch.footY(), -(Math.sign(dx) || 1), 5);
    if (o.sound !== false) GameAudio.sfx('whoosh', { dur: dur / 1000 + 0.05, vol: o.vol || 1 });
    try {
      await Anim.tween(dur, function (e, p) {
        ch.x = sx + dx * e; ch.y = sy + dy * e;
        if (o.bounce !== false) ch.z = Math.abs(Math.sin(p * Math.PI * hops)) * (o.walk ? 4 : 9) * ch.size;
        if (o.speedLines !== false) FX.speedLines(ch);
        if (o.onFrame) o.onFrame(e, p);
      }, o.ease || Ease.inOutQuad);
    } finally {
      ch.setRunning(false); ch.stretchOn = false; ch.stopTrail(); ch.z = 0;
    }
    if (o.land !== false) await land(ch, o.landK == null ? 1 : o.landK);
  }

  function walkTo(ch, tx, ty, pxPerSec, maxMs) {
    var d = Math.hypot(tx - ch.x, ty - ch.y);
    var dur = Math.min(maxMs || 99999, d / (pxPerSec || 110) * 1000);
    return runTo(ch, tx, ty, {
      walk: true, mult: 1, speed: d / Math.max(dur, 1) * 1000, minDur: 1, maxDur: 99999,
      trail: false, dust: false, sound: false, speedLines: false, stretch: false, land: false, ease: Ease.linear
    });
  }

  function afterLand(ch) {
    var ex = Game.mood('land');
    ch.setExpression(ex);
    if (ex === 'laughing' && Math.random() < 0.6) GameAudio.sfx('giggle');
    Game.sayTier();
  }

  /* ------------------------------------------------------------------ 1. Dash */
  async function dash() {
    var ch = B();
    ch.setExpression(Game.mood('run'));
    var spot = Game.pickSpot({ minDist: 200, maxDist: 560 * Math.max(0.8, spd()) });
    await runTo(ch, spot.x, spot.y);
    afterLand(ch);
  }

  /* ------------------------------------------------------------------ 2. Teleport */
  async function teleport() {
    var ch = B();
    ch.setExpression('cheeky');
    await squashTo(ch, 1.3, 0.7, 110);
    FX.poof(ch.x, ch.y - ch.z, ch.size);
    GameAudio.sfx('poof');
    ch.opacity = 0; ch.sx = 1; ch.sy = 1;
    await Anim.wait(300 / spd());
    var spot = Game.pickSpot({ minDist: 260 });
    ch.x = spot.x; ch.y = spot.y; ch.resetVelocity();
    FX.poof(ch.x, ch.y, ch.size);
    GameAudio.sfx('poof', { pitch: 1.35 });
    ch.setExpression('smug');
    ch.opacity = 1;
    var base = ch.baseSize;
    await Anim.tween(280, function (e) { ch.size = Math.max(0.01, base * e); }, Ease.outBack);
    ch.size = base;
    ch.wobble(0.15);
    if (Math.random() < 0.5) Game.say('teleport'); else Game.sayTier();
  }

  /* ------------------------------------------------------------------ 3. Duck */
  async function duck() {
    var ch = B(), cur = Game.cursor;
    ch.setExpression('scared');
    GameAudio.sfx('squish');
    await squashTo(ch, 1.32, 0.12, 110);
    var sx0 = cur.x, sy0 = cur.y, pk = Game.pokeCount;
    await Anim.until(function () {
      return Game.pokeCount !== pk || !cur.active || Math.hypot(cur.x - sx0, cur.y - sy0) > 140;
    }, 800 / Math.max(0.6, spd()));
    // spring up behind the cursor (on the side it came from)
    var v = Game.cursorDir(), c;
    if (v && cur.active) c = Game.clampPos(cur.x - v.x * 250, cur.y - v.y * 250);
    if (!c || dist(c, cur) < 170 || dist(c, ch) < 120) c = Game.pickSpot({ minDist: 220 });
    ch.setExpression('cheeky');
    GameAudio.sfx('boing', { pitch: 1.25 });
    var x0 = ch.x, y0 = ch.y;
    await Anim.tween(420 / Math.max(0.6, spd()), function (e, p) {
      ch.x = lerp(x0, c.x, e); ch.y = lerp(y0, c.y, e);
      ch.z = Math.sin(p * Math.PI) * 110;
      var q = Math.min(1, p * 3);
      ch.sy = lerp(0.12, 1.1, q); ch.sx = lerp(1.32, 0.95, q);
    }, Ease.inOutQuad);
    ch.z = 0;
    await land(ch);
    afterLand(ch);
  }

  /* ------------------------------------------------------------------ 4. Jump over */
  async function jumpOver() {
    var ch = B(), cur = Game.cursor;
    var ox = cur.active ? cur.x : ch.x, oy = cur.active ? cur.y : ch.y;
    var dx = cur.active ? cur.x - ch.x : rand(-1, 1), dy = cur.active ? cur.y - ch.y : 0;
    var len = Math.hypot(dx, dy) || 1;
    var c = Game.clampPos(ox + dx / len * 230, oy + dy / len * 140);
    if (dist(c, ch) < 160 || (cur.active && dist(c, cur) < 120)) c = Game.pickSpot({ minDist: 220 });
    ch.setExpression('cheeky');
    await squashTo(ch, 1.2, 0.7, 120);
    GameAudio.sfx('boing', { pitch: 1.4 });
    GameAudio.sfx('whoosh', { dur: 0.5 });
    var x0 = ch.x, y0 = ch.y;
    var midY = (y0 + c.y) / 2;
    var Hh = clamp(midY - ch.h * ch.size / 2 - 10, 60, 230);
    var flipSpin = Math.random() < 0.5 ? 360 * (Math.sign(c.x - x0) || 1) : 0;
    ch.stretchOn = true;
    ch.startTrail();
    try {
      await Anim.tween(640 / Math.max(0.7, spd()), function (e, p) {
        ch.x = lerp(x0, c.x, p); ch.y = lerp(y0, c.y, p);
        ch.z = 4 * Hh * p * (1 - p);
        ch.rot = flipSpin * Ease.inOutQuad(p);
        var q = Math.min(1, p * 4);
        ch.sy = lerp(0.7, 1.12, q); ch.sx = lerp(1.2, 0.92, q);
        if (p > 0.6) ch.setExpression('laughing');
      });
    } finally { ch.stretchOn = false; ch.stopTrail(); ch.z = 0; ch.rot = 0; }
    await land(ch, 1.3);
    afterLand(ch);
  }

  /* ------------------------------------------------------------------ 5. Decoys */
  function glide(c, to, ms) {
    var x0 = c.x, y0 = c.y;
    c.setRunning(true); c.stretchOn = true;
    return Anim.tween(ms, function (e, p) {
      c.x = lerp(x0, to.x, e); c.y = lerp(y0, to.y, e);
      c.z = Math.abs(Math.sin(p * Math.PI * 2)) * 7 * c.size;
    }, Ease.inOutQuad).then(function () { c.setRunning(false); c.stretchOn = false; c.z = 0; });
  }
  function shuffled(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  async function decoys() {
    var ch = B();
    var n = Game.tier >= 3 ? (Math.random() < 0.5 ? 4 : 5) : 3;
    var plan = Game.spreadSpots(n);
    var size = plan.size, spots = plan.spots;
    var fakes = [], all = [ch];
    var pk = Game.pokeCount, poked = false;
    try {
      ch.setExpression('smug');
      await squashTo(ch, 1.25, 0.8, 120);
      GameAudio.sfx('poof', { pitch: 1.2 });
      FX.poof(ch.x, ch.y, ch.size);
      ch.sx = 1; ch.sy = 1;
      for (var i = 1; i < n; i++) {
        var d = new Character({ isDecoy: true, x: ch.x, y: ch.y, size: size, label: ch.label, expression: 'smug' });
        d.size = ch.size;
        d.setGold(false);
        fakes.push(d); all.push(d);
      }
      // spread out (size settles to fit every copy on screen)
      var s0 = ch.size;
      var order = shuffled(all);
      await Promise.all(order.map(function (c, k) { return glide(c, spots[k], 380); })
        .concat([Anim.tween(380, function (e) { all.forEach(function (c) { c.size = lerp(s0, size, e); }); })]));
      // shuffle like cups
      for (var r = 0; r < 3; r++) {
        GameAudio.sfx('tick', { pitch: 1 + r * 0.15 });
        var mix = shuffled(spots);
        await Promise.all(all.map(function (c, k) { return glide(c, mix[k], 330 / Math.max(0.8, spd())); }));
      }
      all.forEach(function (c) { c.setExpression('smug'); });
      // wait for the player to pick one
      Game.setDecoyHandler(function (dc) {
        var idx = fakes.indexOf(dc);
        if (idx < 0) return;
        fakes.splice(idx, 1);
        FX.confettiBurst(dc.x, dc.y, 45, 0.55);
        FX.poof(dc.x, dc.y, dc.size);
        GameAudio.sfx('raspberry'); GameAudio.sfx('pop');
        dc.destroy();
        ch.setExpression('laughing');
        GameAudio.sfx('giggle', { pitch: 1.1 });
        Game.say('decoy', { force: true });
        ch.wobble(0.25);
      });
      poked = await Anim.until(function () { return fakes.length === 0 || Game.pokeCount !== pk; }, 3800) && Game.pokeCount !== pk;
    } finally {
      Game.setDecoyHandler(null);
      fakes.forEach(function (f) { FX.poof(f.x, f.y, f.size); f.destroy(); });
      if (fakes.length) GameAudio.sfx('poof', { vol: 0.6 });
    }
    var sNow = ch.size;
    if (poked) {
      ch.setExpression('scared');
      var spot = Game.pickSpot({ minDist: 220 });
      await runTo(ch, spot.x, spot.y, { onFrame: function (e) { ch.size = lerp(sNow, ch.baseSize, e); } });
      afterLand(ch);
    } else {
      await Anim.tween(220, function (e) { ch.size = lerp(sNow, ch.baseSize, e); }, Ease.outBack);
      ch.size = ch.baseSize;
      ch.wobble(0.2);
      ch.setExpression(Game.mood('land'));
    }
  }

  /* ------------------------------------------------------------------ 6. Shrink */
  async function shrink() {
    var ch = B();
    ch.setExpression('scared');
    GameAudio.sfx('shrink');
    var base = ch.baseSize, small = base * 0.3;
    await Anim.tween(180, function (e) { ch.size = lerp(base, small, e); }, Ease.inQuad);
    var target = Game.pickSpot({ minDist: 260, size: base });
    // scurry in a zig-zag
    var x0 = ch.x, y0 = ch.y, dx = target.x - x0, dy = target.y - y0, len = Math.hypot(dx, dy) || 1;
    var nx = -dy / len, ny = dx / len;
    var pts = [0.33, 0.66, 1].map(function (f, i) {
      var off = i === 2 ? 0 : (i % 2 ? -1 : 1) * rand(40, 80);
      return Game.clampPos(x0 + dx * f + nx * off, y0 + dy * f + ny * off, small);
    });
    for (var i = 0; i < pts.length; i++) {
      await runTo(ch, pts[i].x, pts[i].y, { speed: 1000, land: false, trail: false, dust: i === 0, sound: i === 0, speedLines: false, ease: Ease.linear, minDur: 120 });
      GameAudio.sfx('tick', { pitch: 1.6 + i * 0.2, vol: 0.6 });
    }
    GameAudio.sfx('grow');
    await Anim.tween(280, function (e) { ch.size = lerp(small, base, e); }, Ease.outBack);
    ch.size = base;
    ch.wobble(0.22);
    ch.setExpression('smug');
    Game.sayTier();
  }

  /* ------------------------------------------------------------------ 7. Wall exit (wrap-around) */
  async function wallExit() {
    var ch = B(), cur = Game.cursor, W = Game.W;
    var exitLeft = cur.active ? cur.x > ch.x : ch.x < W / 2;
    var vw = ch.w * ch.size, hw = vw / 2;
    ch.allowOut = true;
    try {
      ch.setExpression('laughing');
      await runTo(ch, exitLeft ? -hw - 40 : W + hw + 40, ch.y, { land: false, minDur: 320 });
      ch.opacity = 0;
      await Anim.wait(380);
      var ny = Game.pickSpot({}).y;
      var enterLeft = !exitLeft;
      // The face is on the left of the button; entering from the left it is mirrored so the face leads.
      ch.flip = enterLeft ? -1 : 1;
      ch.x = enterLeft ? -hw - 20 : W + hw + 20; ch.y = ny; ch.resetVelocity();
      ch.opacity = 1;
      ch.setExpression('smug');
      var peekX = enterLeft ? -hw + vw * 0.42 : W + hw - vw * 0.42;
      var xs = ch.x;
      await Anim.tween(320, function (e) { ch.x = lerp(xs, peekX, e); }, Ease.outQuad);
      ch.wobble(0.15);
      var pk = Game.pokeCount;
      await Anim.until(function () { return Game.pokeCount !== pk; }, 650);   // look around
      if (ch.flip < 0) { await squashTo(ch, 0.05, 1, 70); ch.flip = 1; await squashTo(ch, 1, 1, 90); }
      ch.setExpression('cheeky');
      var spot = Game.pickSpot({ minDist: 150 });
      await runTo(ch, spot.x, spot.y);
    } finally { ch.allowOut = false; ch.flip = 1; ch.opacity = 1; }
    afterLand(ch);
  }

  /* ------------------------------------------------------------------ 8. Fake faint */
  async function fakeFaint() {
    var ch = B(), cur = Game.cursor;
    var dodged = false;
    try {
      ch.setExpression('dizzy');
      ch.setStars(true);
      GameAudio.sfx('fall');
      await Anim.tween(420, function (e, p) { ch.rot = Math.sin(p * Math.PI * 3) * 14; });
      await Anim.tween(360, function (e) { ch.rot = lerp(0, 168, e); }, Ease.inQuad);
      ch.setPose('faint');
      GameAudio.sfx('thud');
      FX.dust(ch.x, ch.footY(), 0, 5);
      ch.wobble(0.2);
      var pk = Game.pokeCount;
      dodged = await Anim.until(function () {
        return Game.pokeCount !== pk || (cur.active && ch.distTo(cur.x, cur.y) < CONFIG.KEEP_OUT + 30);
      }, 4500);
    } finally { ch.setStars(false); ch.setPose(null); }
    if (dodged) {
      ch.setExpression('laughing');
      GameAudio.sfx('giggle');
      Game.say('fakeFaint', { force: true });
      var spot = Game.pickSpot({ minDist: 250 });
      var x0 = ch.x, y0 = ch.y;
      GameAudio.sfx('boing', { pitch: 1.3 });
      ch.startTrail();
      try {
        await Anim.tween(560 / Math.max(0.8, spd()), function (e, p) {
          ch.x = lerp(x0, spot.x, e); ch.y = lerp(y0, spot.y, e);
          ch.z = Math.sin(p * Math.PI) * 140;
          ch.rot = lerp(168, 360, e);
        });
      } finally { ch.stopTrail(); ch.z = 0; ch.rot = 0; }
      await land(ch, 1.2);
      ch.setExpression('cheeky');
    } else {
      await Anim.tween(420, function (e) { ch.rot = lerp(168, 0, e); }, Ease.outBack);
      ch.rot = 0;
      ch.setExpression('smug');
      ch.wobble(0.2);
      Game.sayTier();
    }
  }

  /* ------------------------------------------------------------------ 9. Hide behind the HUD */
  async function hideHud() {
    var ch = B(), cur = Game.cursor;
    var card = Game.dignityRect();
    if (!card) return dash();
    var base = ch.baseSize;
    var s = clamp(Math.min(card.height * 1.05 / ch.h, card.width * 0.95 / ch.w), 0.3, base);
    var vw = ch.w * s, vh = ch.h * s;
    var peekLeft = card.left > vw * 0.45 + 12;
    var behind = { x: card.left + card.width / 2, y: card.top + card.height / 2 };
    // peek left: the face side sticks out. Otherwise hang upside down below the card.
    var peek = peekLeft
      ? { x: card.left + vw * 0.1, y: card.top + card.height / 2, rot: 0 }
      : { x: card.left + card.width / 2, y: card.bottom - vh * 0.08, rot: 180 };
    var found = false;
    ch.allowOut = true;
    try {
      ch.setExpression('scared');
      var sz0 = ch.size;
      await runTo(ch, behind.x, behind.y, { land: false, onFrame: function (e) { ch.size = lerp(sz0, s, e); } });
      ch.size = s;
      Game.say('hide', { force: true });
      await Anim.wait(250);
      var x0 = ch.x, y0 = ch.y;
      await Anim.tween(380, function (e) { ch.x = lerp(x0, peek.x, e); ch.y = lerp(y0, peek.y, e); ch.rot = peek.rot * e; }, Ease.inOutQuad);
      ch.setExpression('smug');
      var pk = Game.pokeCount;
      found = await Anim.until(function () {
        return Game.pokeCount !== pk || (cur.active && ch.distTo(cur.x, cur.y) < 70);
      }, 4500);
      ch.setExpression(found ? 'scared' : 'cheeky');
      if (found) { Game.say('found', { force: true }); GameAudio.sfx('squeak'); }
      var spot = Game.pickSpot({ minDist: 200 });
      var r0 = ch.rot;
      await runTo(ch, spot.x, spot.y, {
        land: false,
        onFrame: function (e) { ch.size = lerp(s, base, e); ch.rot = lerp(r0, 0, Math.min(1, e * 2)); }
      });
    } finally { ch.allowOut = false; ch.rot = 0; ch.size = ch.baseSize; }
    await land(ch);
    afterLand(ch);
  }

  /* ------------------------------------------------------------------ 10. Spin dodge */
  async function spin() {
    var ch = B(), cur = Game.cursor;
    var best = null, bestD = -1;
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (dir) {
      var dd = rand(260, 380);
      var c = Game.clampPos(ch.x + dir[0] * dd, ch.y + dir[1] * dd * 0.75);
      var score = dist(c, ch) * 0.6 + (cur.active ? dist(c, cur) : 0) + rand(0, 60);
      if (score > bestD) { bestD = score; best = c; }
    });
    ch.setExpression('laughing');
    GameAudio.sfx('spin');
    var x0 = ch.x, y0 = ch.y, turns = Game.tier >= 3 ? 3 : 2;
    ch.startTrail();
    try {
      await Anim.tween(720 / Math.max(0.7, spd()), function (e, p) {
        ch.x = lerp(x0, best.x, e); ch.y = lerp(y0, best.y, e);
        ch.rot = 360 * turns * e;
        ch.sx = 1 - 0.18 * Math.sin(p * Math.PI);
        FX.speedLines(ch);
      }, Ease.outCubic);
    } finally { ch.stopTrail(); ch.rot = 0; ch.sx = 1; }
    ch.setExpression('dizzy');
    ch.wobble(0.28);
    GameAudio.sfx('boing', { pitch: 0.8 });
    await Anim.wait(420);
    afterLand(ch);
  }

  /* ------------------------------------------------------------------ 11. Cursor swap */
  async function cursorSwap() {
    var ch = B(), cur = Game.cursor;
    Game.markCursorSwap();
    var spot = Game.pickSpot({ minDist: 220, maxDist: 420 });
    ch.setExpression('cheeky');
    await runTo(ch, spot.x, spot.y, { land: false });
    ch.setExpression('laughing');
    GameAudio.sfx('giggle');
    Game.say('cursorSwap', { force: true });
    var fake = document.getElementById('fake-cursor');
    var ax = cur.x, ay = cur.y;
    var a = Math.random() * Math.PI * 2, drift = { x: Math.cos(a) * 90, y: Math.sin(a) * 90 };
    document.body.classList.add('no-cursor');
    fake.classList.add('on');
    try {
      await Anim.tween(CONFIG.CURSOR_SWAP_MS, function (e, p) {
        var fx = clamp(ax - (cur.x - ax) + drift.x * p, 4, Game.W - 20);
        var fy = clamp(ay - (cur.y - ay) + drift.y * p, 4, Game.H - 24);
        fake.style.transform = 'translate3d(' + fx.toFixed(1) + 'px,' + fy.toFixed(1) + 'px,0)';
        Game.setLookOverride({ x: fx, y: fy });
        if (p > 0.5 && p < 0.53) GameAudio.sfx('giggle', { pitch: 1.2, vol: 0.7 });
      });
    } finally {
      document.body.classList.remove('no-cursor');
      fake.classList.remove('on');
      Game.setLookOverride(null);
    }
    ch.wobble(0.2);
    ch.setExpression('cheeky');
  }

  /* ------------------------------------------------------------------ tier 4: tired dash / stumble */
  async function tired(forceTrip) {
    var ch = B(), k = Game.exhaustLevel();
    ch.setExpression('tired');
    var reach = lerp(360, 150, k);
    var spot = Game.pickSpot({ minDist: reach * 0.55, maxDist: reach });
    var trip = forceTrip || Math.random() < 0.15;
    var v = 900 * lerp(0.85, 0.4, k);
    if (!trip) {
      await runTo(ch, spot.x, spot.y, { speed: v, mult: 1, landK: 0.6, trail: false, vol: 0.6 });
    } else {
      var mid = { x: lerp(ch.x, spot.x, 0.55), y: lerp(ch.y, spot.y, 0.55) };
      await runTo(ch, mid.x, mid.y, { speed: v, mult: 1, land: false, trail: false, ease: Ease.inQuad, vol: 0.6 });
      var dir = Math.sign(spot.x - ch.x) || 1;
      ch.setExpression('crying');
      GameAudio.sfx('thud');
      FX.stars(ch.x + dir * ch.w * ch.size * 0.4, ch.y - ch.h * ch.size * 0.3);
      FX.dust(ch.x, ch.footY(), dir, 6);
      Game.say('trip', { force: true });
      var x0 = ch.x;
      await Anim.tween(260, function (e) { ch.rot = dir * 16 * e; ch.sy = lerp(1, 0.78, e); ch.sx = lerp(1, 1.12, e); ch.x = x0 + dir * 40 * e; }, Ease.outQuad);
      ch.setStars(true);
      await Anim.wait(900);
      ch.setStars(false);
      ch.setExpression('tired');
      await Anim.tween(380, function (e) { ch.rot = dir * 16 * (1 - e); ch.sy = lerp(0.78, 1, e); ch.sx = lerp(1.12, 1, e); }, Ease.outBack);
      ch.rot = 0;
      await walkTo(ch, spot.x, spot.y, 120 * lerp(1, 0.6, k), 1400);
    }
    ch.setExpression('tired');
    Game.sayTier();
  }
  /* ------------------------------------------------------------------ panic: a click landed on it mid-move */
  async function panic() {
    var ch = B();
    ch.setExpression('scared');
    var spot = Game.pickSpot({ minDist: 240 });
    if (Math.random() < 0.5) {
      FX.poof(ch.x, ch.y - ch.z, ch.size);
      GameAudio.sfx('poof', { pitch: 1.4 });
      ch.opacity = 0;
      await Anim.wait(140);
      ch.x = spot.x; ch.y = spot.y; ch.resetVelocity();
      FX.poof(ch.x, ch.y, ch.size);
      ch.opacity = 1;
      ch.wobble(0.25);
    } else {
      await runTo(ch, spot.x, spot.y, { mult: Math.max(1.6, spd() * 1.6), maxDur: 380 });
    }
    ch.setExpression(Game.tier >= 4 ? 'tired' : 'cheeky');
  }

  function tiredDash() { return tired(false); }
  function stumble() { return tired(true); }

  /* ------------------------------------------------------------------ picking */
  var MOVES = {
    dash: dash, teleport: teleport, duck: duck, jumpOver: jumpOver, decoys: decoys, shrink: shrink,
    wallExit: wallExit, fakeFaint: fakeFaint, hideHud: hideHud, spin: spin, cursorSwap: cursorSwap,
    tiredDash: tiredDash, stumble: stumble, panic: panic
  };
  var CATCHES_POKES = { duck: 1, decoys: 1, fakeFaint: 1, hideHud: 1, wallExit: 1 };

  function pick(tier) {
    var w = CONFIG.MOVE_WEIGHTS[tier] || CONFIG.MOVE_WEIGHTS[1];
    var opts = [], total = 0;
    Object.keys(w).forEach(function (k) {
      if (k === last || !MOVES[k]) return;
      if (k === 'cursorSwap' && !Game.canCursorSwap()) return;
      if (k === 'hideHud' && !Game.dignityRect()) return;
      opts.push([k, w[k]]); total += w[k];
    });
    if (!opts.length) return last === 'dash' ? 'teleport' : 'dash';
    var r = Math.random() * total;
    for (var i = 0; i < opts.length; i++) { r -= opts[i][1]; if (r <= 0) return opts[i][0]; }
    return opts[opts.length - 1][0];
  }

  function run(name) {
    if (!MOVES[name]) name = 'dash';
    if (name !== 'panic') last = name;
    return MOVES[name]();
  }

  return {
    pick: pick,
    run: run,
    catchesPokes: function (n) { return !!CATCHES_POKES[n]; },
    runTo: runTo,
    walkTo: walkTo,
    land: land,
    reset: function () { last = null; },
    get last() { return last; },
    names: Object.keys(MOVES)
  };
})();
