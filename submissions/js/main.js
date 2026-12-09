/* main.js — game state, input, escape triggers, tiers, HUD, idle behaviour,
   the ending, presenter keys and the single requestAnimationFrame loop. */
var Game = (function () {
  'use strict';
  var C = CONFIG;

  var state = 'start';          // start | waking | chase | roast | won
  var tier = 1, attempts = 0, round = 1, elapsed = 0, chaseMs = 0, lastExhaustSync = 0;
  var busy = false, catchPokes = false, cooldownUntil = 0, dangerJitter = 1;
  var lastInput = 0, lastIdle = 0, lastCursorSwap = -1e9;
  var pendingEnd = false, suppressLineUntil = 0, pokeCount = 0, scriptKind = '';
  var catchRolled = false, catchable = false;   // the 2:00 roll: is it catchable in the last minute?
  var scriptId = 0, scriptPromise = Promise.resolve(), scriptStart = 0, scriptMax = Infinity;
  var cursor = { x: -999, y: -999, vx: 0, vy: 0, active: false, touching: false, type: 'mouse', lastMove: 0 };
  var lookOverride = null, decoyHandler = null;
  var btn = null, W = 0, H = 0, hudBottom = 0, reduced = false;
  var els = {}, lastT = 0, lastTimerPaint = 0, nextZ = 0;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function $(id) { return document.getElementById(id); }

  /* ------------------------------------------------------------------ layout & geometry */
  function layout() {
    W = window.innerWidth; H = window.innerHeight;
    var r = els.hud.getBoundingClientRect();
    hudBottom = r.bottom + 4;
    Character.measureAll();
    FX.resize(W, H);
    if (state === 'start') { btn.x = W / 2; btn.y = startY(); }
    else if (!busy && btn && !btn.allowOut) { var c = clampPos(btn.x, btn.y, btn.size); btn.x = c.x; btn.y = c.y; }
  }
  function startY() { return Math.max(H * 0.52, 150); }

  // Allowed range for the button's centre at a given size: inside the viewport, below the HUD.
  function bounds(size) {
    size = size == null ? btn.baseSize : size;
    var m = C.EDGE_MARGIN, hw = btn.w * size / 2, hh = btn.h * size / 2, legs = btn.h * size * 0.3;
    var b = { minX: m + hw, maxX: W - m - hw, minY: hudBottom + m + hh, maxY: H - m - hh - legs };
    if (b.minX > b.maxX) b.minX = b.maxX = W / 2;
    if (b.minY > b.maxY) b.minY = b.maxY = Math.max(hh + m, (hudBottom + H) / 2);
    return b;
  }
  function clampPos(x, y, size) {
    var b = bounds(size);
    return { x: clamp(x, b.minX, b.maxX), y: clamp(y, b.minY, b.maxY) };
  }

  // A random spot inside the bounds, far from the cursor and roughly the right distance away.
  function pickSpot(o) {
    o = o || {};
    var size = o.size || btn.baseSize, b = bounds(size), from = o.from || btn;
    var hasCur = cursor.x > -900;
    var best = null, bestScore = -Infinity;
    for (var i = 0; i < 30; i++) {
      var x = rand(b.minX, b.maxX), y = rand(b.minY, b.maxY);
      var dFrom = Math.hypot(x - from.x, y - from.y);
      var score = Math.random() * 60;
      if (hasCur) {
        var dc = Math.hypot(x - cursor.x, y - cursor.y);
        score += Math.min(dc, 520);
        if (dc < 170) score -= 400;
      }
      if (o.minDist && dFrom < o.minDist) score -= 300 + (o.minDist - dFrom);
      if (o.maxDist && dFrom > o.maxDist) score -= (dFrom - o.maxDist) * 1.2;
      if (score > bestScore) { bestScore = score; best = { x: x, y: y }; }
    }
    return best;
  }

  // n non-overlapping spots for the decoys; shrinks everyone a bit on small screens.
  function spreadSpots(n) {
    for (var s = btn.baseSize; s >= 0.4; s -= 0.12) {
      var b = bounds(s), w = btn.w * s * 1.06, h = btn.h * s * 1.4, spots = [];
      for (var tries = 0; tries < 500 && spots.length < n; tries++) {
        var p = { x: rand(b.minX, b.maxX), y: rand(b.minY, b.maxY) };
        var ok = spots.every(function (q) { return Math.abs(q.x - p.x) > w || Math.abs(q.y - p.y) > h; });
        if (ok) spots.push(p);
      }
      if (spots.length === n) return { size: s, spots: spots };
    }
    var bb = bounds(0.4), out = [];
    for (var i = 0; i < n; i++) out.push({ x: rand(bb.minX, bb.maxX), y: rand(bb.minY, bb.maxY) });
    return { size: 0.4, spots: out };
  }

  function dignityRect() {
    if (state !== 'chase') return null;
    var r = els.dignityCard.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? r : null;
  }

  function cursorDir() {
    var sp = Math.hypot(cursor.vx, cursor.vy);
    return sp > 150 ? { x: cursor.vx / sp, y: cursor.vy / sp } : null;
  }

  /* ------------------------------------------------------------------ tiers & attempts */
  // Everything runs on the chase clock (per round): tiers, tiredness and dignity.
  function tierFor() {
    var t = 1;
    for (var i = 0; i < C.TIER_MIN_MS.length; i++) if (chaseMs >= C.TIER_MIN_MS[i]) t = i + 1;
    return t;
  }
  function checkTier() {
    var t = tierFor();
    if (t > tier) setTier(t);
  }
  // How worn out it looks in tier 4 (0..1 across the last stretch of the chase).
  function exhaustLevel() {
    return clamp((chaseMs - C.TIER_MIN_MS[3]) / Math.max(1, C.CHASE_MS - C.TIER_MIN_MS[3]), 0, 1);
  }
  // The chase ends when the clock runs out, which is also when dignity hits 0%.
  function timeIsUp() { return chaseMs >= C.CHASE_MS; }
  function speed() {
    if (catchable) return C.CATCH_SPEED;
    if (tier < 4) return C.SPEED[tier - 1];
    return C.SPEED[3] * (1 - 0.5 * exhaustLevel());
  }
  function mood(phase) {
    var pick = function (a) { return a[(Math.random() * a.length) | 0]; };
    switch (tier) {
      case 1: return phase === 'run' ? 'smug' : pick(['smug', 'happy']);
      case 2: return phase === 'run' ? 'cheeky' : pick(['laughing', 'cheeky', 'smug']);
      case 3: return phase === 'run' ? 'scared' : pick(['scared', 'crying', 'laughing', 'cheeky']);
      default: return 'tired';
    }
  }

  function addAttempt() {
    attempts++;
    updateHUD(true);
  }

  function setTier(t, opts) {
    opts = opts || {};
    if (t === tier && !opts.force) return;
    tier = t;
    document.body.classList.remove('tier-1', 'tier-2', 'tier-3', 'tier-4');
    document.body.classList.add('tier-' + t);
    GameAudio.setTier(t);
    if (opts.silent) return;
    FX.flash();
    if (C.TIER_WORDS[t - 1]) FX.comic(C.TIER_WORDS[t - 1]);
    GameAudio.sfx('tierUp');
    btn.setExpression(t === 4 ? 'tired' : t === 3 ? 'scared' : t === 2 ? 'cheeky' : 'smug');
    btn.wobble(0.25);
  }

  /* ------------------------------------------------------------------ speech */
  function say(group, o) {
    o = o || {};
    if (!o.force) {
      if (Anim.now < suppressLineUntil) return;
      if (Math.random() > C.LINE_CHANCE) return;
    } else {
      suppressLineUntil = Anim.now + 1200;
    }
    Bubble.say(btn, Lines.next(group), o.ms);
  }
  function sayTier() { say('tier' + tier); }

  /* ------------------------------------------------------------------ HUD */
  function fmtTime(ms) {
    var s = Math.floor(ms / 1000), m = Math.floor(s / 60);
    s = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  // Dignity drains steadily over the chase: 100% at the start, 0% at 3:00.
  function dignity() {
    return clamp(100 * (1 - chaseMs / C.CHASE_MS), 0, 100);
  }
  function restartAnim(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  function updateHUD(pop, forceZero) {
    els.attempts.textContent = attempts;
    if (pop) restartAnim(els.attemptsCard, 'pop');
    var d = forceZero ? 0 : dignity();
    els.dignityFill.style.transform = 'scaleX(' + (d / 100).toFixed(3) + ')';
    els.dignityPct.textContent = Math.round(d) + '%';
    els.dignityLabel.textContent = d > 60 ? 'Dignity' : d > 25 ? 'Dignity?' : 'What dignity';
    els.dignityCard.setAttribute('data-level', d > 60 ? 'ok' : d > 25 ? 'meh' : 'gone');
  }
  function paintTimer() { els.time.textContent = fmtTime(elapsed); }

  /* ------------------------------------------------------------------ scripts
     One choreographed script runs at a time (an escape move, idle walk, ending...).
     Starting a new one cancels the old one's pending tweens and waits for it to unwind. */
  function runScript(fn, opts) {
    opts = opts || {};
    scriptKind = opts.kind || '';
    var id = ++scriptId;
    Anim.cancelAll();
    busy = opts.busy !== false;
    catchPokes = !!opts.catchPokes;
    var prev = scriptPromise;
    scriptPromise = (async function () {
      try { await prev; } catch (e) { /* already handled */ }
      if (id !== scriptId) return;
      scriptStart = Anim.now;
      btn.foldPush();
      scriptMax = opts.maxMs || C.MAX_MOVE_MS;
      if (!opts.keepPose) btn.normalize();
      try {
        await fn();
      } catch (e) {
        if (e !== CANCEL && id === scriptId) recoverToCenter();
      } finally {
        if (id === scriptId) {
          busy = false; catchPokes = false;
          if (opts.after) opts.after();
        }
      }
    })();
    return scriptPromise;
  }

  function afterMove() {
    cooldownUntil = Anim.now + rand(C.COOLDOWN_MS[0], C.COOLDOWN_MS[1]);
    dangerJitter = rand(C.DANGER_JITTER[0], C.DANGER_JITTER[1]);
  }

  function runMove(name) {
    return runScript(function () { return Escapes.run(name); },
      { kind: 'move', catchPokes: Escapes.catchesPokes(name), maxMs: C.MAX_MOVE_MS, after: afterMove });
  }

  function tryEscape() {
    if (state !== 'chase' || busy) return false;
    addAttempt();
    if (pendingEnd) { startTimeUp(); return true; }
    runMove(Escapes.pick(tier));
    return true;
  }

  // Safety net: on any error the button returns to the centre, in a normal pose.
  function recoverToCenter() {
    try {
      btn.normalize();
      var c = clampPos(W / 2, (hudBottom + H) / 2);
      btn.x = c.x; btn.y = c.y; btn.pushX = 0; btn.pushY = 0; btn.resetVelocity();
      document.body.classList.remove('no-cursor');
      els.fakeCursor.classList.remove('on');
      lookOverride = null; decoyHandler = null;
    } catch (e) { /* nothing else we can do */ }
  }
  function hardRecover() {
    scriptId++;
    Anim.cancelAll();
    busy = false; catchPokes = false;
    recoverToCenter();
    afterMove();
  }

  /* ------------------------------------------------------------------ start & wake */
  function wake(after) {
    if (state !== 'start') return;
    state = 'waking';
    GameAudio.init();
    GameAudio.startMusic(1);
    document.body.classList.remove('state-start');
    lastInput = performance.now();
    runScript(async function () {
      btn.setExpression('scared');
      GameAudio.sfx('squeak', { pitch: 1.2 });
      GameAudio.sfx('boing', { pitch: 1.3 });
      await Anim.tween(420, function (e, p) {
        btn.z = Math.sin(p * Math.PI) * 95;
        btn.sy = 1 + 0.2 * Math.sin(p * Math.PI); btn.sx = 1 - 0.12 * Math.sin(p * Math.PI);
      });
      btn.z = 0;
      await Escapes.land(btn);
      say('wake', { force: true });
      await Anim.wait(1000);
      btn.setExpression('smug');
      state = 'chase';
      lastInput = performance.now();
      if (after) after();
    }, { busy: true, maxMs: Infinity, after: afterMove });
  }

  /* ------------------------------------------------------------------ idle */
  function startIdle() {
    lastIdle = performance.now();
    var since = lastInput;
    runScript(async function () {
      btn.setExpression('bored');
      say('idle', { force: true, ms: 3000 });
      GameAudio.sfx('sad');
      var target = cursor.x > -900 ? { x: cursor.x, y: cursor.y } : { x: W / 2, y: (hudBottom + H) / 2 };
      var walking = false;
      var moved = await Anim.until(function () { return lastInput !== since; }, 20000, function (dt, el) {
        if (el < 1000) return;
        var d = btn.distTo(target.x, target.y);
        if (d > 160) {
          var dx = target.x - btn.x, dy = target.y - btn.y, len = Math.hypot(dx, dy) || 1, step = 75 * dt / 1000;
          var c = clampPos(btn.x + dx / len * step, btn.y + dy / len * step);
          btn.x = c.x; btn.y = c.y;
          if (!walking) { walking = true; btn.setRunning(true, true); }
        } else if (walking) { walking = false; btn.setRunning(false); }
      });
      btn.setRunning(false);
      if (moved && state === 'chase') {
        btn.setExpression('laughing');
        GameAudio.sfx('giggle');
        addAttempt();
        if (pendingEnd) return;
        await Escapes.run('dash');
      } else {
        btn.setExpression('bored');
      }
    }, { kind: 'idle', catchPokes: true, maxMs: Infinity, after: function () { afterMove(); lastIdle = performance.now(); } });
  }

  /* ------------------------------------------------------------------ the ending
     The button is never clickable. When the time is up it declares itself the winner,
     strips the player of the last of their dignity and roasts them. */
  function startTimeUp() {
    pendingEnd = false;
    state = 'roast';
    runScript(async function () {
      // the chase music stops dead
      GameAudio.scratchStop();
      FX.flash();
      FX.comic('DIGNITY: 0%');
      btn.setExpression('smug');
      say('timeUp', { force: true, ms: 1800 });
      var c = clampPos(W / 2, hudBottom + (H - hudBottom) * 0.68);
      if (Math.hypot(c.x - btn.x, c.y - btn.y) > 20) await Escapes.runTo(btn, c.x, c.y, { mult: 1, land: true });
      await Anim.wait(900);

      // the verdict
      GameAudio.loseJingle();
      btn.setGold(true);
      btn.setExpression('laughing');
      GameAudio.sfx('giggle');
      updateHUD(false, true);
      showVerdict(false, 0);
      chaseMs = Math.max(chaseMs, C.CHASE_MS);   // keep the meter at 0%
      FX.confettiBurst(btn.x, btn.y, 140, 1.15);   // the button throws itself a party
      FX.confettiRain(C.VERDICT_MS);

      // victory dance while it roasts the player
      var t0 = Anim.now, k = 0;
      while (Anim.now - t0 < C.VERDICT_MS) {
        if (k % 2 === 0) say('roast', { force: true, ms: 2300 });
        var dir = k % 2 ? -1 : 1, spin = k % 3 === 2 ? 360 : 0;
        btn.setExpression(k % 3 === 1 ? 'proud' : 'laughing');
        GameAudio.sfx(k % 2 ? 'giggle' : 'boing', { pitch: 1.2 });
        await Anim.tween(420, function (e, p) {
          btn.z = Math.sin(p * Math.PI) * 60;
          btn.rot = spin ? spin * e : dir * Math.sin(p * Math.PI) * 12;
        });
        btn.z = 0; btn.rot = 0;
        btn.wobble(0.2);
        FX.sparkle(btn.x, btn.y - btn.h * btn.size * 0.5);
        await Anim.wait(220);
        k++;
      }

      // ...and one last twist, in the quiet
      await quietTwist('Waise bhi... click karne se kuch nahi hona tha.', "(It wouldn't have done anything anyway.)");
    }, { busy: true, maxMs: Infinity });
  }

  // Fill the end-of-chase overlay. won: the player clicked it (with dig% dignity left).
  function showVerdict(won, dig) {
    els.verdictTitle.textContent = won ? 'YOU CLICKED IT!' : 'YOU LOST!';
    els.verdictPill.innerHTML = won
      ? '...but with only <b>' + dig + '%</b> dignity left'
      : 'You lost <b>ALL</b> your dignity: <b>0%</b>';
    els.verdictRoast.textContent = Lines.next(won ? 'winRoast' : 'verdict');
    els.verdictStats.textContent = fmtTime(chaseMs) + ' chasing a button  ·  ' + attempts + ' attempts  ·  ' + (won ? '1 click' : '0 clicks');
    document.body.classList.toggle('verdict-win', !!won);
    document.body.classList.add('verdict');
  }

  // Everything stops abruptly; one small line in the silence; then the tiny next button.
  async function quietTwist(main, sub) {
    GameAudio.scratchStop();
    FX.clearConfetti();
    Bubble.hide();
    document.body.classList.remove('verdict', 'verdict-win');
    document.body.classList.add('quiet');
    btn.opacity = 0;
    btn.setGold(false);
    btn.setPose(null);
    els.nothingMain.textContent = main;
    els.nothingSub.textContent = sub;
    await Anim.wait(450);
    els.nothing.classList.add('on');
    await Anim.wait(C.NOTHING_MS);
    els.nothing.classList.remove('on');
    document.body.classList.remove('quiet');
    await nextRound();
  }

  /* ------------------------------------------------------------------ the rare win
     Only possible in the last minute, and only in the 20% of rounds where the roll said so. */
  function win() {
    if (state !== 'chase') return;
    state = 'won';
    pendingEnd = false;
    var dig = Math.max(1, Math.round(dignity()));
    runScript(async function () {
      GameAudio.fanfare();
      FX.flash();
      FX.comic('GOTCHA!');
      btn.setExpression('crying');
      GameAudio.sfx('squeak', { pitch: 0.8 });
      FX.stars(btn.x, btn.y - btn.h * btn.size * 0.5);
      FX.confettiBurst(btn.x, btn.y, 180, 1.4);
      FX.confettiRain(C.CELEBRATION_MS);
      say('won', { force: true, ms: 2600 });
      showVerdict(true, dig);
      var shownAt = Anim.now;   // the result screen stays up for exactly CELEBRATION_MS from here
      updateHUD();
      var c = clampPos(W / 2, hudBottom + (H - hudBottom) * 0.68);
      if (Math.hypot(c.x - btn.x, c.y - btn.y) > 20) await Escapes.walkTo(btn, c.x, c.y, 260, 900);
      btn.setPose('sitting');
      GameAudio.sfx('thud', { vol: 0.6 });
      await Anim.tween(260, function (e) { btn.sy = 1 - 0.16 * e; btn.sx = 1 + 0.08 * e; }, Ease.outBack);
      btn.setExpression('defeated');
      await Anim.wait(1300);
      say('winRoast', { force: true, ms: 2800 });
      await Anim.wait(3200);
      say('winRoast', { force: true, ms: 2800 });   // a second jab, so 8 seconds never feels empty
      await Anim.wait(Math.max(0, C.CELEBRATION_MS - (Anim.now - shownAt)));
      await quietTwist('Kuch nahi hua. Bas itna hi tha.', '(Nothing happened. That was all.)');
    }, { busy: true, maxMs: Infinity });
  }

  async function nextRound() {
    round++;
    attempts = 0;
    chaseMs = 0;
    catchRolled = false; catchable = false;
    pendingEnd = false;
    Escapes.reset();
    setTier(1, { force: true, silent: true });
    updateHUD();
    btn.baseSize = C.NEXT_ROUND_SIZE;
    btn.normalize();
    btn.setLabel('click me ' + round);
    btn.setExpression('smug');
    var b = bounds(btn.baseSize);
    btn.x = b.minX; btn.y = b.maxY; btn.resetVelocity();
    GameAudio.startMusic(1);
    FX.poof(btn.x, btn.y, btn.size);
    GameAudio.sfx('poof', { pitch: 1.5 });
    await Anim.tween(260, function (e) { btn.size = Math.max(0.01, btn.baseSize * e); }, Ease.outBack);
    btn.size = btn.baseSize;
    state = 'chase';
    say('nextRound', { force: true });
    await Anim.wait(650);
    GameAudio.sfx('giggle', { pitch: 1.4 });
    await Escapes.run('dash');
    lastInput = performance.now();
    afterMove();
  }

  /* ------------------------------------------------------------------ presenter controls */
  function jumpTier(n) {
    if (state !== 'chase') return;
    pendingEnd = false;
    chaseMs = C.TIER_MIN_MS[n - 1];   // the chase clock jumps to the start of that tier
    catchRolled = false; catchable = false;   // tier 4 = 2:00: the catch roll happens again
    setTier(n, { force: true });
    updateHUD(true);
    if (n === 4) GameAudio.setExhaust(0);
    runScript(async function () {
      btn.setExpression(mood('land'));
      btn.wobble(0.25);
      await Anim.wait(300);
    }, { after: afterMove });
  }

  function jumpToEnding() {
    if (state !== 'chase') return;
    chaseMs = Math.max(chaseMs, C.CHASE_MS);   // presenter override: run the clock out
    startTimeUp();
  }

  // Presenter: skip to 2:00 and make this round's last minute catchable.
  function jumpToCatchable() {
    if (state !== 'chase') return;
    jumpTier(4);
    catchRolled = true; catchable = true;
  }

  function forceMove(name) {
    if (state !== 'chase') return;
    runMove(name);
  }

  function reset() {
    scriptId++;
    Anim.cancelAll();
    busy = false; catchPokes = false; pendingEnd = false;
    state = 'start';
    tier = 1; attempts = 0; round = 1; elapsed = 0; chaseMs = 0;
    catchRolled = false; catchable = false;
    lastCursorSwap = -1e9; lookOverride = null; decoyHandler = null;
    GameAudio.stopMusic();
    Escapes.reset();
    var body = document.body;
    body.classList.remove('tier-2', 'tier-3', 'tier-4', 'quiet', 'verdict', 'verdict-win', 'no-cursor');
    body.classList.add('tier-1', 'state-start');
    els.nothing.classList.remove('on');
    els.fakeCursor.classList.remove('on');
    FX.clearAll();
    Bubble.hide();
    Character.all.slice().forEach(function (c) { if (c !== btn) c.destroy(); });
    btn.baseSize = 1;
    btn.normalize();
    btn.setGold(false);
    btn.setLabel('CLICK ME');
    btn.setExpression('sleep');
    btn.x = W / 2; btn.y = startY(); btn.resetVelocity();
    updateHUD();
    paintTimer();
  }

  /* ------------------------------------------------------------------ input */
  function charFromEvent(e) {
    var el = e.target && e.target.closest ? e.target.closest('.char') : null;
    return el ? el.__char : null;
  }

  function nearMiss() {
    FX.shake(7, 260);
    GameAudio.sfx('squeak');
    say('nearMiss', { force: true });
  }

  function onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target && e.target.closest && e.target.closest('#mute')) return;
    var x = e.clientX, y = e.clientY, now = performance.now();
    cursor.x = x; cursor.y = y; cursor.type = e.pointerType || 'mouse'; cursor.lastMove = now;
    cursor.active = true;
    if (cursor.type === 'touch') { cursor.touching = true; cursor.vx = cursor.vy = 0; }
    lastInput = now;

    if (state === 'start') { wake(); return; }
    if (state === 'roast') {   // too late: it just laughs at you
      FX.missMark(x, y);
      if (charFromEvent(e) === btn || btn.distTo(x, y) < 30) { GameAudio.sfx('giggle', { pitch: 1.3 }); say('lateClick', { force: true, ms: 1600 }); }
      else GameAudio.sfx('miss', { vol: 0.5 });
      return;
    }
    if (state !== 'chase') return;

    var hit = charFromEvent(e);
    if (hit && hit.isDecoy) {
      addAttempt();
      FX.missMark(x, y);
      if (decoyHandler) decoyHandler(hit);
      return;
    }
    var d = btn.distTo(x, y), onBtn = hit === btn || d <= 0;
    if (catchable && onBtn) { win(); return; }   // the lucky last minute: it actually got clicked
    var r = cursor.type === 'touch' ? (catchable ? 20 : C.TOUCH_DODGE_RADIUS[tier - 1]) : C.CLICK_DODGE_RADIUS;
    var near = onBtn || d < C.NEAR_MISS_RADIUS;
    FX.missMark(x, y, near);
    if (onBtn || d < r) {
      if (busy) {
        pokeCount++;
        addAttempt();
        if (!catchPokes) {
          // A click that lands mid-move must never feel like it "got" the button: it bolts at once.
          GameAudio.sfx('squeak');
          if (scriptKind === 'move') runMove('panic'); else btn.flinch(x, y);
        }
      } else {
        tryEscape();
      }
      if (near) nearMiss();
    } else {
      addAttempt();
      GameAudio.sfx('miss');
    }
  }

  function onPointerMove(e) {
    var type = e.pointerType || 'mouse';
    if (type === 'touch' && !cursor.touching) return;
    var x = e.clientX, y = e.clientY, now = performance.now();
    var dx = x - cursor.x, dy = y - cursor.y, dtm = now - cursor.lastMove;
    if (cursor.x > -900 && dtm > 0 && dtm < 200) {
      cursor.vx += (dx / dtm * 1000 - cursor.vx) * 0.35;
      cursor.vy += (dy / dtm * 1000 - cursor.vy) * 0.35;
    }
    if (Math.abs(dx) + Math.abs(dy) > 3) lastInput = now;
    cursor.x = x; cursor.y = y; cursor.lastMove = now; cursor.active = true; cursor.type = type;
  }

  function onPointerUp(e) {
    if ((e.pointerType || 'mouse') === 'touch') { cursor.touching = false; cursor.active = false; }
  }

  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    var key = (e.key || '').toLowerCase();
    if (/^(shift|control|alt|meta|tab|capslock|os|contextmenu)$/.test(key) || /^f\d+$/.test(key)) return;
    lastInput = performance.now();
    if (key === 'm') { toggleMute(); return; }
    if (key === ' ' || key === 'enter') e.preventDefault();
    if (state === 'start') {
      if (key === 'r') return;
      var after = null;
      if (key >= '1' && key <= '4') after = function () { jumpTier(+key); };
      else if (key === 'e') after = jumpToEnding;
      else if (key === 'd') after = function () { forceMove('decoys'); };
      else if (key === 'f') after = function () { forceMove('fakeFaint'); };
      else if (key === 'c') after = jumpToCatchable;
      wake(after);
      return;
    }
    if (key === 'r') { reset(); return; }
    if (key >= '1' && key <= '4') jumpTier(+key);
    else if (key === 'e') jumpToEnding();
    else if (key === 'd') forceMove('decoys');
    else if (key === 'f') forceMove('fakeFaint');
    else if (key === 'c') jumpToCatchable();
  }

  function toggleMute() {
    var m = GameAudio.toggleMute();
    els.mute.classList.toggle('muted', m);
    els.mute.setAttribute('aria-label', m ? 'Unmute' : 'Mute');
  }

  /* ------------------------------------------------------------------ the loop */
  function lookTarget() {
    if (lookOverride) return lookOverride;
    if (cursor.x > -900 && (cursor.active || performance.now() - cursor.lastMove < 1500)) return cursor;
    return null;
  }

  function update(t, dt) {
    var now = performance.now();
    if (state !== 'start') {
      elapsed += dt;
      if (t - lastTimerPaint > 200) { lastTimerPaint = t; paintTimer(); if (state === 'chase') updateHUD(); }
    } else if (t > nextZ) {
      nextZ = t + 850;
      FX.z(btn.x + btn.w * 0.3, btn.y - btn.h * 0.55);
    }
    if (now - cursor.lastMove > 80) { cursor.vx *= 0.85; cursor.vy *= 0.85; }

    // chase clock (per round): tiers and giving up are gated on it as well as on attempts
    if (state === 'chase') {
      chaseMs += dt;
      if (!catchRolled && chaseMs >= C.CATCH_FROM_MS) {
        catchRolled = true;
        catchable = Math.random() < C.CATCH_CHANCE;
      }
      checkTier();
      if (tier === 4 && t - lastExhaustSync > 1000) { lastExhaustSync = t; GameAudio.setExhaust(exhaustLevel()); }
      if (timeIsUp()) pendingEnd = true;
      // time's up: finish the current escape first, but never wait on an idle stroll
      if (pendingEnd && (!busy || scriptKind === 'idle')) startTimeUp();
    }

    if (state === 'chase' && !busy) {
      if (cursor.active && (cursor.type !== 'touch' || cursor.touching) && t >= cooldownUntil &&
                 btn.distTo(cursor.x, cursor.y) < (catchable ? C.CATCH_DANGER_RADIUS : C.DANGER_RADIUS[tier - 1]) * dangerJitter) {
        tryEscape();
      } else if (now - lastInput > C.IDLE_MS && now - lastIdle > C.IDLE_MS) {
        startIdle();
      }
    }

    // watchdog: a move that runs too long is aborted and the button recentred
    if (busy && scriptMax !== Infinity && t - scriptStart > scriptMax) hardRecover();

    // safety: never off-screen, inside the HUD, invisible or stuck small while idle
    if (!busy && state === 'chase') {
      btn.foldPush();
      if (!btn.allowOut) {
        var c = clampPos(btn.x, btn.y, btn.size);
        if (Math.abs(c.x - btn.x) > 0.5 || Math.abs(c.y - btn.y) > 0.5) {
          btn.x += (c.x - btn.x) * 0.3; btn.y += (c.y - btn.y) * 0.3;
        }
      }
      if (state === 'chase') {
        if (btn.opacity < 1) btn.opacity = 1;
        if (btn.size !== btn.baseSize) btn.size += (btn.baseSize - btn.size) * 0.3;
        if (Math.abs(btn.size - btn.baseSize) < 0.005) btn.size = btn.baseSize;
        if (btn.rot) btn.rot *= 0.7;
        if (Math.abs(btn.rot) < 0.5) btn.rot = 0;
      }
    }

    evade();
  }

  /* ------------------------------------------------------------------ keep-out
     Runs every frame after the moves have placed the button and before it is drawn,
     whatever the button is doing: the cursor can never get within KEEP_OUT px of it.
     It shoves the button straight away from the cursor, and if a wall or corner
     stops it, the button poofs to a far spot. */
  function evade() {
    if (state !== 'chase' && state !== 'roast' && state !== 'waking') return;
    if (catchable && state === 'chase') return;   // the lucky last minute: you can get close
    if (!cursor.active || (cursor.type === 'touch' && !cursor.touching)) return;
    var K = C.KEEP_OUT;
    if (btn.distTo(cursor.x, cursor.y) >= K) return;
    for (var i = 0; i < 6; i++) {
      var d = btn.distTo(cursor.x, cursor.y);
      if (d >= K) break;
      var cx = btn.x + btn.offX + btn.pushX, cy = btn.y - btn.z + btn.offY + btn.pushY;
      var dx = cx - cursor.x, dy = cy - cursor.y, len = Math.hypot(dx, dy);
      if (len < 1) {
        var v = cursorDir() || { x: Math.random() - 0.5, y: Math.random() - 0.5 };
        dx = -v.x; dy = -v.y; len = Math.hypot(dx, dy) || 1;
      }
      var step = K - d + 24;
      btn.pushX += dx / len * step; btn.pushY += dy / len * step;
      if (!btn.allowOut) {   // stay inside the screen
        var b = bounds(btn.size);
        var vx = clamp(btn.x + btn.pushX, b.minX, b.maxX), vy = clamp(btn.y + btn.pushY, b.minY, b.maxY);
        btn.pushX = vx - btn.x; btn.pushY = vy - btn.y;
      }
    }
    if (btn.distTo(cursor.x, cursor.y) < K) {   // cornered: vanish to the far side
      FX.poof(btn.x + btn.pushX, btn.y + btn.pushY - btn.z, btn.size);
      GameAudio.sfx('poof', { pitch: 1.5, vol: 0.7 });
      var spot = pickSpot({ minDist: 300 });
      btn.pushX = spot.x - btn.x; btn.pushY = spot.y - btn.y;
      btn.offX = 0; btn.offY = 0;
      FX.poof(spot.x, spot.y, btn.size);
    }
    if (state === 'chase' && Math.random() < 0.04) GameAudio.sfx('squeak', { pitch: 1.2, vol: 0.5 });
  }

  function frame(t) {
    requestAnimationFrame(frame);
    var dt = Math.min(50, Math.max(0, t - lastT));
    lastT = t;
    try {
      Anim.update(t, dt);
      update(t, dt);
      var look = lookTarget();
      for (var i = 0; i < Character.all.length; i++) Character.all[i].render(t, dt, look);
      Bubble.update(t, hudBottom, W, H);
      FX.update(t, dt);
    } catch (err) {
      hardRecover();
    }
  }

  /* ------------------------------------------------------------------ init */
  function init() {
    els = {
      hud: $('hud'), attempts: $('attempts'), attemptsCard: $('hud-attempts'), time: $('time'),
      dignityCard: $('hud-dignity'), dignityFill: $('dignity-fill'), dignityLabel: $('dignity-label'), dignityPct: $('dignity-pct'),
      mute: $('mute'), nothing: $('nothing'), verdictStats: $('verdict-stats'), verdictRoast: $('verdict-roast'), verdictTitle: $('verdict-title'), verdictPill: $('verdict-pill'),
      nothingMain: $('nothing-main'), nothingSub: $('nothing-sub'), fakeCursor: $('fake-cursor')
    };
    var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    var applyReduced = function () { reduced = !!(mq && mq.matches); FX.setReduced(reduced); };
    FX.init();
    Bubble.init();
    applyReduced();
    if (mq) { if (mq.addEventListener) mq.addEventListener('change', applyReduced); else if (mq.addListener) mq.addListener(applyReduced); }

    btn = new Character({ isReal: true, expression: 'sleep' });
    W = window.innerWidth; H = window.innerHeight;
    layout();
    btn.x = W / 2; btn.y = startY(); btn.resetVelocity();
    updateHUD();
    paintTimer();

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    document.addEventListener('mouseout', function (e) { if (!e.relatedTarget) cursor.active = false; });
    window.addEventListener('blur', function () { if (cursor.type !== 'touch') cursor.active = false; });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', layout);
    window.addEventListener('orientationchange', function () { setTimeout(layout, 200); });
    document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    els.mute.addEventListener('click', function () { toggleMute(); els.mute.blur(); });

    lastT = performance.now();
    requestAnimationFrame(frame);
  }

  return {
    init: init,
    get btn() { return btn; },
    get cursor() { return cursor; },
    get tier() { return tier; },
    get state() { return state; },
    get attempts() { return attempts; },
    get chaseMs() { return chaseMs; },
    get catchable() { return catchable; },
    get pokeCount() { return pokeCount; },
    get busy() { return busy; },
    get W() { return W; },
    get H() { return H; },
    get hudBottom() { return hudBottom; },
    speed: speed, mood: mood, exhaustLevel: exhaustLevel,
    say: say, sayTier: sayTier,
    pickSpot: pickSpot, clampPos: clampPos, bounds: bounds, spreadSpots: spreadSpots,
    dignityRect: dignityRect, cursorDir: cursorDir,
    canCursorSwap: function () {
      return !reduced && tier >= 3 && cursor.active && cursor.type === 'mouse' &&
        performance.now() - lastCursorSwap >= C.CURSOR_SWAP_COOLDOWN_MS;
    },
    markCursorSwap: function () { lastCursorSwap = performance.now(); },
    setLookOverride: function (p) { lookOverride = p; },
    setDecoyHandler: function (fn) { decoyHandler = fn; },
    // used by presenter keys and by the automated checks
    jumpTier: jumpTier, jumpToEnding: jumpToEnding, jumpToCatchable: jumpToCatchable, forceMove: forceMove, reset: reset, wake: wake
  };
})();

Game.init();
