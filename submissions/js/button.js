/* button.js — the button character (face, expressions, legs, squash & stretch),
   the tiny promise-based animation engine every move is choreographed with,
   and the speech bubble. */
var INK = '#1d1d1f';
var CANCEL = { cancelled: true, toString: function () { return 'CANCEL'; } };

var Ease = {
  linear: function (p) { return p; },
  inQuad: function (p) { return p * p; },
  outQuad: function (p) { return p * (2 - p); },
  inOutQuad: function (p) { return p < 0.5 ? 2 * p * p : -1 + (4 - 2 * p) * p; },
  outCubic: function (p) { return 1 - Math.pow(1 - p, 3); },
  inCubic: function (p) { return p * p * p; },
  outBack: function (p) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); },
  inBack: function (p) { return 2.70158 * p * p * p - 1.70158 * p * p; }
};

/* ------------------------------------------------------------------ Anim
   Tweens and waits are promises resolved from the single requestAnimationFrame loop.
   cancelAll() rejects every pending one with CANCEL, which unwinds whatever move is running. */
var Anim = (function () {
  'use strict';
  var tasks = [];
  var now = performance.now();

  function tween(dur, fn, ease) {
    return new Promise(function (resolve, reject) {
      tasks.push({ start: now, dur: Math.max(1, dur), fn: fn, ease: ease || Ease.linear, resolve: resolve, reject: reject });
    });
  }
  function wait(ms) { return tween(ms, null); }
  // Resolves true when pred() becomes true, false on timeout. onFrame(dt, elapsed) runs every frame.
  function until(pred, timeout, onFrame) {
    return new Promise(function (resolve, reject) {
      tasks.push({ start: now, dur: timeout == null ? Infinity : timeout, pred: pred, onFrame: onFrame, until: true, resolve: resolve, reject: reject });
    });
  }
  function update(t, dt) {
    now = t;
    var list = tasks;
    tasks = [];
    for (var i = 0; i < list.length; i++) {
      var k = list[i];
      try {
        var el = t - k.start;
        if (k.until) {
          if (k.onFrame) k.onFrame(dt, el);
          if (k.pred && k.pred()) { k.resolve(true); continue; }
          if (el >= k.dur) { k.resolve(false); continue; }
          tasks.push(k);
          continue;
        }
        var p = Math.min(1, Math.max(0, el / k.dur));
        if (k.fn) k.fn(k.ease(p), p);
        if (p >= 1) k.resolve(); else tasks.push(k);
      } catch (e) {
        k.reject(e);
      }
    }
  }
  function cancelAll() {
    var list = tasks;
    tasks = [];
    for (var i = 0; i < list.length; i++) list[i].reject(CANCEL);
  }
  return {
    tween: tween, wait: wait, until: until, update: update, cancelAll: cancelAll,
    get now() { return now; },
    get pending() { return tasks.length; }
  };
})();

/* ------------------------------------------------------------------ Face
   Face SVG viewBox is 80x64: eyes at (24,24) and (56,24), mouth around y=48. */
var Face = (function () {
  'use strict';
  var EL = 24, ER = 56, EY = 24;
  var SKIN = 'style="fill:var(--btn)"';

  function white(cx, rx, ry) {
    return '<ellipse cx="' + cx + '" cy="' + EY + '" rx="' + rx + '" ry="' + ry + '" fill="#fff" stroke="' + INK + '" stroke-width="2.5"/>';
  }
  function whites(rx, ry) { return white(EL, rx || 11, ry || 13) + white(ER, rx || 11, ry || 13); }
  function pupil(cx, r, dy) {
    var cy = EY + (dy || 0);
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + INK + '"/>' +
      '<circle cx="' + (cx + r * 0.35) + '" cy="' + (cy - r * 0.38) + '" r="' + (r * 0.32).toFixed(2) + '" fill="#fff"/>';
  }
  function pupils(r, dy) { return pupil(EL, r, dy) + pupil(ER, r, dy); }
  // An eyelid in the button's own colour covering the top `cover` fraction of an eye.
  function lid(cx, cover, rx, ry) {
    rx = rx || 11; ry = ry || 13;
    var ly = EY - ry + 2 * ry * cover;
    var k = (ly - EY) / ry;
    var hw = rx * Math.sqrt(Math.max(0, 1 - k * k));
    var large = cover > 0.5 ? 1 : 0;
    return '<path d="M' + (cx - hw - 0.5).toFixed(2) + ' ' + ly.toFixed(2) + ' A' + (rx + 0.5) + ' ' + (ry + 0.5) + ' 0 ' + large + ' 1 ' +
      (cx + hw + 0.5).toFixed(2) + ' ' + ly.toFixed(2) + ' Z" ' + SKIN + ' stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>';
  }
  function lids(cover) { return lid(EL, cover) + lid(ER, cover); }
  function line(d, w) {
    return '<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="' + (w || 3) + '" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  function spiral(cx) {
    return '<g class="spiral" style="transform-origin:' + (cx + 1.3) + 'px ' + EY + 'px">' +
      line('M' + cx + ' ' + EY + ' a1.3 1.3 0 0 1 2.6 0 a2.6 2.6 0 0 1 -5.2 0 a3.9 3.9 0 0 1 7.8 0 a5.2 5.2 0 0 1 -10.4 0 a6.5 6.5 0 0 1 13 0', 2.2) + '</g>';
  }
  var TONGUE = '#ff7a93', MOUTH = '#5a1414', TEAR = '#8fd8ff';
  var M = {
    smile: line('M28 44 Q40 56 52 44'),
    smirk: line('M30 47 Q43 53 53 42'),
    flat: line('M31 48 L49 48'),
    wavy: line('M25 49 q3.75 -4 7.5 0 t7.5 0 t7.5 0 t7.5 0', 2.6),
    frown: line('M29 52 Q40 42 51 52'),
    cheeky: '<path d="M36 48.4 Q36 58 41 58 Q46 58 46 48.4" fill="' + TONGUE + '" stroke="' + INK + '" stroke-width="2.3"/>' + line('M27 43 Q40 55 53 43'),
    laugh: '<path d="M25 42 Q40 64 55 42 Z" fill="' + MOUTH + '" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M33 53 Q40 48 47 53 Q40 58.5 33 53 Z" fill="' + TONGUE + '"/>',
    pant: '<ellipse cx="40" cy="48" rx="7" ry="6" fill="' + MOUTH + '" stroke="' + INK + '" stroke-width="2.3"/>' +
      '<path d="M35.5 50 Q35.5 61 40 61 Q44.5 61 44.5 50 Z" fill="' + TONGUE + '" stroke="' + INK + '" stroke-width="2"/>',
    sob: '<path d="M28 53 Q40 40 52 53 Q40 48 28 53 Z" fill="' + MOUTH + '" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>',
    grin: '<path d="M23 42 Q40 62 57 42 Q40 48 23 42 Z" fill="#fff" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>',
    o: '<ellipse cx="40" cy="49" rx="3.5" ry="3" fill="' + MOUTH + '" stroke="' + INK + '" stroke-width="2"/>'
  };
  var X = {
    sweat: '<path class="sweat" d="M71 3 q5 8 0 11 q-5 -3 0 -11z" fill="' + TEAR + '" stroke="' + INK + '" stroke-width="1.5"/>',
    sweat2: '<path class="sweat s2" d="M7 6 q4 6.5 0 9 q-4 -2.5 0 -9z" fill="' + TEAR + '" stroke="' + INK + '" stroke-width="1.5"/>',
    tears: '<rect x="18" y="33" width="6" height="23" rx="3" fill="' + TEAR + '" stroke="' + INK + '" stroke-width="1.5"/>' +
      '<rect x="56" y="33" width="6" height="23" rx="3" fill="' + TEAR + '" stroke="' + INK + '" stroke-width="1.5"/>' +
      '<path class="drop" d="M21 56 q-3 5 0 7 q3 -2 0 -7z" fill="' + TEAR + '"/>' +
      '<path class="drop d2" d="M59 56 q-3 5 0 7 q3 -2 0 -7z" fill="' + TEAR + '"/>',
    joy: '<path d="M9 27 q-3 5 0 7 q3 -2 0 -7z" fill="' + TEAR + '" stroke="' + INK + '" stroke-width="1.2"/>' +
      '<path d="M71 27 q-3 5 0 7 q3 -2 0 -7z" fill="' + TEAR + '" stroke="' + INK + '" stroke-width="1.2"/>',
    blush: '<ellipse cx="13" cy="41" rx="6" ry="3.5" fill="#ffc2cc" opacity=".85"/><ellipse cx="67" cy="41" rx="6" ry="3.5" fill="#ffc2cc" opacity=".85"/>',
    sparkle: '<path class="twinkle" d="M74 -2 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z" fill="#fff" stroke="' + INK + '" stroke-width="1.2"/>'
  };
  var CLOSED_UP = line('M15 28 L24 18 L33 28', 3.4) + line('M47 28 L56 18 L65 28', 3.4);       // ^ ^
  var HAPPY = line('M15 27 Q24 15 33 27', 3.4) + line('M47 27 Q56 15 65 27', 3.4);
  var ASLEEP = line('M15 23 Q24 31 33 23', 3.2) + line('M47 23 Q56 31 65 23', 3.2);

  var EXPR = {
    happy: { base: whites(), pupil: 5.5, top: '', mouth: M.smile, extra: '' },
    smug: { base: whites(), pupil: 5, top: lids(0.44), mouth: M.smirk, extra: '' },
    cheeky: { base: whites(), pupil: 5.5, top: lid(EL, 0.5), mouth: M.cheeky, extra: '' },
    scared: { base: whites(13, 15), pupil: 3, max: 6, top: line('M12 5 Q24 -1 36 5', 2.6) + line('M44 5 Q56 -1 68 5', 2.6), mouth: M.wavy, extra: X.sweat },
    laughing: { base: '', pupil: 0, top: CLOSED_UP, mouth: M.laugh, extra: X.joy },
    tired: { base: whites(), pupil: 4.5, dy: 3, top: lids(0.58), mouth: M.pant, extra: X.sweat + X.sweat2 },
    crying: { base: whites(), pupil: 5, dy: 1, top: line('M14 9 Q24 7 33 1', 2.6) + line('M47 1 Q56 7 66 9', 2.6), mouth: M.sob, extra: X.tears },
    dizzy: { base: whites(), pupil: 0, top: spiral(EL) + spiral(ER), mouth: M.wavy, extra: '' },
    proud: { base: '', pupil: 0, top: HAPPY, mouth: M.grin, extra: X.blush + X.sparkle },
    sleep: { base: '', pupil: 0, top: ASLEEP, mouth: M.o, extra: '' },
    defeated: { base: '', pupil: 0, top: ASLEEP, mouth: M.frown, extra: X.sweat },
    bored: { base: whites(), pupil: 5, dy: 2, top: lids(0.5), mouth: M.flat, extra: '' }
  };
  function get(name) { return EXPR[name] || EXPR.happy; }
  return { get: get, pupils: pupils, names: Object.keys(EXPR) };
})();

/* ------------------------------------------------------------------ Character */
var Character = (function () {
  'use strict';
  var all = [];
  var TEMPLATE =
    '<div class="shadow"></div>' +
    '<div class="stars"><div class="orbit"><span>★</span><span>✦</span><span>★</span></div></div>' +
    '<div class="char-stretch"><div class="char-body"><div class="char-squash">' +
      '<svg class="legs" viewBox="0 0 80 36" aria-hidden="true"><g class="legs-flip">' +
        '<g class="leg leg-l"><line x1="30" y1="0" x2="30" y2="24"/><ellipse cx="27" cy="28.5" rx="7.5" ry="4.5"/></g>' +
        '<g class="leg leg-r"><line x1="50" y1="0" x2="50" y2="24"/><ellipse cx="47" cy="28.5" rx="7.5" ry="4.5"/></g>' +
      '</g></svg>' +
      '<div class="btn" role="button" aria-label="Click me">' +
        '<svg class="face" viewBox="0 0 80 64" aria-hidden="true">' +
          '<g class="f-eyes"><g class="f-base"></g><g class="f-pupils"></g><g class="f-top"></g></g>' +
          '<g class="f-mouth"></g><g class="f-extra"></g>' +
        '</svg>' +
        '<span class="label">CLICK ME</span>' +
      '</div>' +
    '</div></div></div>';

  function Ch(opts) {
    opts = opts || {};
    this.isReal = !!opts.isReal;
    this.isDecoy = !!opts.isDecoy;
    var el = document.createElement('div');
    el.className = 'char' + (this.isDecoy ? ' decoy' : '');
    el.innerHTML = TEMPLATE;
    el.__char = this;
    this.el = el;
    this.stretchEl = el.querySelector('.char-stretch');
    this.bodyEl = el.querySelector('.char-body');
    this.squashEl = el.querySelector('.char-squash');
    this.shadowEl = el.querySelector('.shadow');
    this.btnEl = el.querySelector('.btn');
    this.labelEl = el.querySelector('.label');
    this.eyesG = el.querySelector('.f-eyes');
    this.baseG = el.querySelector('.f-base');
    this.pupilsG = el.querySelector('.f-pupils');
    this.topG = el.querySelector('.f-top');
    this.mouthG = el.querySelector('.f-mouth');
    this.extraG = el.querySelector('.f-extra');
    (opts.parent || document.getElementById('actors')).appendChild(el);

    this.x = opts.x || 0; this.y = opts.y || 0; this.z = 0;
    this.baseSize = opts.size || 1; this.size = this.baseSize;
    this.sx = 1; this.sy = 1; this.rot = 0; this.flip = 1; this.opacity = 1;
    this.offX = 0; this.offY = 0;
    this.pushX = 0; this.pushY = 0;   // keep-out push away from the cursor (see Game.evade)
    this.vx = 0; this.vy = 0; this._px = this.x; this._py = this.y; this._st = 0;
    this.stretchOn = false; this.allowOut = false;
    this.wobAmp = 0; this.wobT = 0;
    this.expr = null; this.hasPupils = false; this.pupilMax = 3.6;
    this._pupX = 0; this._pupY = 0; this._blinkAt = performance.now() + 2000; this._blinkEnd = 0;
    this._faceLeft = false; this._cache = {};
    this.ghosts = null; this.trailOn = false; this.trailAlpha = 0; this._hist = [];
    this.pose = null;

    this.measure();
    this.setLabel(opts.label || 'CLICK ME');
    this.setExpression(opts.expression || 'smug');
    all.push(this);
  }

  Ch.prototype.measure = function () {
    this.w = this.el.offsetWidth || 230;
    this.h = this.el.offsetHeight || 92;
  };

  Ch.prototype.setExpression = function (name) {
    if (name === this.expr) return;
    var f = Face.get(name);
    this.expr = name;
    this.baseG.innerHTML = f.base;
    this.pupilsG.innerHTML = f.pupil ? Face.pupils(f.pupil, f.dy) : '';
    this.topG.innerHTML = f.top;
    this.mouthG.innerHTML = f.mouth;
    this.extraG.innerHTML = f.extra;
    this.hasPupils = !!f.pupil;
    this.pupilMax = f.max || (11 - f.pupil) * 0.72;
    if (!this.hasPupils) { this.eyesG.style.transform = ''; this._blinkEnd = 0; }
  };

  Ch.prototype.setLabel = function (text) { this.label = text; this.labelEl.textContent = text; };

  Ch.prototype.setRunning = function (on, walk) {
    this.el.classList.toggle('running', !!on && !walk);
    this.el.classList.toggle('walking', !!on && !!walk);
  };

  Ch.prototype.setPose = function (p) {
    if (this.pose === p) return;
    if (this.pose) this.el.classList.remove(this.pose);
    this.pose = p || null;
    if (this.pose) this.el.classList.add(this.pose);
  };

  Ch.prototype.setStars = function (on) { this.el.classList.toggle('dizzy-stars', !!on); };
  Ch.prototype.setGold = function (on) { this.el.classList.toggle('gold', !!on); };
  Ch.prototype.wobble = function (amp) { this.wobAmp = amp; this.wobT = Anim.now; };
  Ch.prototype.resetVelocity = function () { this._resetVel = true; };

  // A quick hop away from a click that landed while the button was busy.
  Ch.prototype.flinch = function (fx, fy) {
    var dx = this.x - fx, dy = (this.y - this.z) - fy, d = Math.hypot(dx, dy) || 1;
    this.offX += dx / d * 46; this.offY += dy / d * 30;
    this.wobble(0.18);
  };

  Ch.prototype.footY = function () { return this.y - this.z + this.h * this.size * 0.5; };

  // Distance from a point to the button's (visual) rectangle; 0 when inside.
  Ch.prototype.distTo = function (px, py) {
    var hw = this.w * this.size / 2, hh = this.h * this.size / 2;
    var cx = this.x + this.offX + this.pushX, cy = this.y - this.z + this.offY + this.pushY;
    var dx = Math.max(Math.abs(px - cx) - hw, 0), dy = Math.max(Math.abs(py - cy) - hh, 0);
    return Math.hypot(dx, dy);
  };

  // Bake the keep-out push into the real position (done whenever no tween owns x/y).
  Ch.prototype.foldPush = function () {
    this.x += this.pushX; this.y += this.pushY; this.pushX = 0; this.pushY = 0;
    this._px = this.x; this._py = this.y - this.z;
  };

  Ch.prototype.normalize = function () {
    this.foldPush();
    this.size = this.baseSize; this.sx = 1; this.sy = 1; this.rot = 0; this.z = 0; this.flip = 1;
    this.opacity = 1; this.offX = 0; this.offY = 0; this.stretchOn = false; this.allowOut = false;
    this.setRunning(false); this.setPose(null); this.setStars(false); this.stopTrail();
  };

  /* ghost trail: three fading afterimages that replay where the button just was */
  Ch.prototype.startTrail = function () {
    var layer = document.getElementById('fx-back');
    if (!this.ghosts) {
      this.ghosts = [];
      for (var i = 0; i < 3; i++) {
        var g = document.createElement('div');
        g.className = 'char ghost';
        layer.appendChild(g);
        this.ghosts.push(g);
      }
    }
    for (var j = 0; j < 3; j++) {
      var gh = this.ghosts[j];
      gh.innerHTML = '';
      var clone = this.stretchEl.cloneNode(true);
      gh.appendChild(clone);
      gh._st = clone; gh._bd = clone.firstElementChild; gh._sq = gh._bd.firstElementChild;
      gh.className = 'char ghost running' + (this.el.classList.contains('gold') ? ' gold' : '') + (this._faceLeft ? ' face-left' : '');
      gh.style.opacity = 0;
      gh.style.display = '';
    }
    this._hist.length = 0;
    this.trailOn = true; this.trailAlpha = 1;
  };
  Ch.prototype.stopTrail = function () { this.trailOn = false; };

  Ch.prototype.updateTrail = function (dt, a, b, c, d) {
    if (!this.ghosts || (!this.trailOn && this.trailAlpha <= 0)) return;
    this._hist.push([a, b, c, d]);
    if (this._hist.length > 12) this._hist.shift();
    if (!this.trailOn) {
      this.trailAlpha -= dt / 180;
      if (this.trailAlpha <= 0) { for (var k = 0; k < 3; k++) this.ghosts[k].style.display = 'none'; return; }
    }
    var ops = [0.42, 0.26, 0.13];
    for (var i = 0; i < 3; i++) {
      var g = this.ghosts[i], h = this._hist[this._hist.length - 1 - (i + 1) * 3];
      if (!h) { g.style.opacity = 0; continue; }
      g.style.transform = h[0]; g._st.style.transform = h[1]; g._bd.style.transform = h[2]; g._sq.style.transform = h[3];
      g.style.opacity = (ops[i] * this.trailAlpha).toFixed(3);
    }
  };

  function setT(el, cache, key, val) { if (cache[key] !== val) { cache[key] = val; el.style.transform = val; } }

  Ch.prototype.render = function (t, dt, look) {
    var vyPos = this.y - this.z;
    var ivx = 0, ivy = 0;
    if (dt > 0) { ivx = (this.x - this._px) / dt * 1000; ivy = (vyPos - this._py) / dt * 1000; }
    this._px = this.x; this._py = vyPos;
    if (this._resetVel) { ivx = ivy = 0; this.vx = this.vy = 0; this._resetVel = false; }
    this.vx += (ivx - this.vx) * 0.35; this.vy += (ivy - this.vy) * 0.35;

    if (Math.abs(this.vx) > 60) {
      var left = this.vx < 0;
      if (left !== this._faceLeft) { this._faceLeft = left; this.el.classList.toggle('face-left', left); }
    }

    var kd = Math.exp(-dt / 140);
    this.offX *= kd; this.offY *= kd;

    var wob = 0;
    if (this.wobAmp > 0) {
      var e = t - this.wobT;
      if (e > 1400) this.wobAmp = 0;
      else wob = this.wobAmp * Math.sin(e * 0.032) * Math.exp(-e / 240);
    }
    var br = 0;
    if (this.expr === 'sleep' || this.expr === 'defeated') br = 0.035 * Math.sin(t * 0.0035);
    else if (this.expr === 'tired') br = 0.04 * Math.sin(t * 0.018);

    var st = 0, ang = this._ang || 0;
    if (this.stretchOn) {
      var sp = Math.hypot(this.vx, this.vy);
      st = Math.min(0.32, sp / 4200);
      if (sp > 40) ang = Math.atan2(this.vy, this.vx);
    }
    this._ang = ang;
    this._st += (st - this._st) * 0.4;
    if (this._st < 0.004) this._st = 0;

    var sxq = this.sx * (1 + wob - br * 0.5), syq = this.sy * (1 - wob + br);
    var tx = this.x - this.w / 2 + this.offX + this.pushX, ty = this.y - this.h / 2 - this.z + this.offY + this.pushY;
    var trMain = 'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,0)';
    var trSt = this._st > 0 ? 'rotate(' + ang.toFixed(3) + 'rad) scale(' + (1 + this._st).toFixed(3) + ',' + (1 - this._st * 0.45).toFixed(3) + ') rotate(' + (-ang).toFixed(3) + 'rad)' : 'none';
    var trBody = 'rotate(' + this.rot.toFixed(1) + 'deg) scale(' + (this.size * this.flip).toFixed(3) + ',' + this.size.toFixed(3) + ')';
    var trSq = 'scale(' + sxq.toFixed(3) + ',' + syq.toFixed(3) + ')';
    var c = this._cache;
    setT(this.el, c, 'm', trMain);
    setT(this.stretchEl, c, 's', trSt);
    setT(this.bodyEl, c, 'b', trBody);
    setT(this.squashEl, c, 'q', trSq);
    var op = String(Math.round(this.opacity * 100) / 100);
    if (c.o !== op) { c.o = op; this.el.style.opacity = op; }

    // ground shadow stays on the floor while the body jumps (z)
    var L = this.h * 0.79;
    var shY = this.z - L * (1 - this.size);
    var shS = this.size * Math.max(0.3, 1 - this.z / 420);
    setT(this.shadowEl, c, 'sh', 'translate3d(0,' + shY.toFixed(1) + 'px,0) scale(' + shS.toFixed(3) + ')');

    this.updateEyes(t, look);
    this.updateTrail(dt, trMain, trSt, trBody, trSq);
  };

  Ch.prototype.updateEyes = function (t, look) {
    if (!this.hasPupils) return;
    var tx = 0, ty = 0;
    if (look) {
      var dx = look.x - this.x, dy = look.y - (this.y - this.z);
      var a = -this.rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
      var lx = dx * ca - dy * sa, ly = dx * sa + dy * ca;   // into the face's own (rotated) frame
      if (this.flip < 0) lx = -lx;
      var len = Math.hypot(lx, ly) || 1, mag = Math.min(1, len / 160) * this.pupilMax;
      tx = lx / len * mag; ty = ly / len * mag * 0.85;
    }
    if (this.expr === 'scared') { tx += (Math.random() - 0.5) * 1.4; ty += (Math.random() - 0.5) * 1.4; }
    this._pupX += (tx - this._pupX) * 0.3; this._pupY += (ty - this._pupY) * 0.3;
    var v = 'translate(' + this._pupX.toFixed(2) + ' ' + this._pupY.toFixed(2) + ')';
    if (this._cache.p !== v) { this._cache.p = v; this.pupilsG.setAttribute('transform', v); }
    if (t > this._blinkAt) {
      this.eyesG.style.transform = 'scaleY(0.1)';
      this._blinkEnd = t + 110;
      this._blinkAt = t + 2200 + Math.random() * 3200;
    }
    if (this._blinkEnd && t > this._blinkEnd) { this.eyesG.style.transform = ''; this._blinkEnd = 0; }
  };

  Ch.prototype.destroy = function () {
    this.el.remove();
    if (this.ghosts) this.ghosts.forEach(function (g) { g.remove(); });
    var i = all.indexOf(this);
    if (i >= 0) all.splice(i, 1);
  };

  Ch.all = all;
  Ch.measureAll = function () { all.forEach(function (c) { c.measure(); }); };
  return Ch;
})();

/* ------------------------------------------------------------------ Bubble */
var Bubble = (function () {
  'use strict';
  var el, inner, textEl;
  var owner = null, until = 0, visible = false, bw = 0, bh = 0, below = null, lastTail = '';

  function init() {
    el = document.getElementById('bubble');
    inner = el.querySelector('.bubble-inner');
    textEl = document.getElementById('bubble-text');
  }
  function say(ch, text, ms) {
    if (!text) return;
    owner = ch;
    textEl.textContent = text;
    el.classList.add('on');
    bw = inner.offsetWidth; bh = inner.offsetHeight;
    inner.classList.remove('pop');
    void inner.offsetWidth;
    inner.classList.add('pop');
    until = Anim.now + (ms || CONFIG.BUBBLE_MS);
    visible = true;
    update(Anim.now, 0, window.innerWidth, window.innerHeight);
  }
  function hide() { visible = false; if (el) el.classList.remove('on'); }
  function update(t, hudBottom, W, H) {
    if (!visible || !owner) return;
    if (t > until) { hide(); return; }
    var ch = owner, s = ch.size;
    var cy = ch.y - ch.z + ch.offY + ch.pushY, cxv = ch.x + ch.offX + ch.pushX;
    var top = cy - ch.h * s / 2, bottom = cy + ch.h * s * 0.8;
    var gap = 14;
    var by = top - gap - bh, isBelow = false;
    if (by < 6) { by = bottom + gap; isBelow = true; }
    if (isBelow && by + bh > H - 6) { by = Math.max(6, top - gap - bh); isBelow = false; }
    var bx = Math.min(Math.max(cxv - bw / 2, 8), Math.max(8, W - bw - 8));
    var tail = Math.min(Math.max(cxv - bx, 22), bw - 22);
    if (isBelow !== below) { below = isBelow; el.classList.toggle('below', isBelow); }
    var tv = tail.toFixed(0) + 'px';
    if (tv !== lastTail) { lastTail = tv; el.style.setProperty('--tail-x', tv); }
    el.style.transform = 'translate3d(' + bx.toFixed(1) + 'px,' + by.toFixed(1) + 'px,0)';
  }
  return { init: init, say: say, hide: hide, update: update, get visible() { return visible; } };
})();
