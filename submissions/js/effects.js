/* effects.js — dust, speed lines, poof clouds, miss markers, stars, Zzz,
   screen shake, flash, comic words and confetti. All driven from the main rAF loop. */
var FX = (function () {
  'use strict';
  var back, front, stage, canvas, cctx, flashEl, comicEl;
  var W = 0, H = 0, dpr = 1, reduced = false;
  var parts = [], pool = {};
  var confetti = [], rainUntil = 0, drawn = false;
  var shakeAmp = 0, shakeStart = 0, shakeDur = 0, shaking = false;
  var COLORS = ['#ff5a4e', '#ffd23f', '#3c6df0', '#2ec27e', '#ff7ad9', '#7b5cff', '#ff9f1c', '#ffffff'];

  function rand(a, b) { return a + Math.random() * (b - a); }

  function init() {
    back = document.getElementById('fx-back');
    front = document.getElementById('fx-front');
    stage = document.getElementById('stage');
    canvas = document.getElementById('confetti');
    cctx = canvas.getContext('2d');
    flashEl = document.getElementById('flash');
    comicEl = document.getElementById('comic');
  }

  function resize(w, h) {
    W = w; H = h;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    drawn = true;
  }

  /* ------------------------------------------------------------------ DOM particles */
  function make(type) {
    var list = pool[type];
    if (list && list.length) return list.pop();
    var el = document.createElement('div');
    el.className = 'p p-' + type;
    return el;
  }

  function spawn(type, layer, o) {
    var el = make(type);
    if (o.text != null) el.textContent = o.text;
    el.style.opacity = '0';
    (layer === 'front' ? front : back).appendChild(el);
    parts.push({
      el: el, type: type, x: o.x, y: o.y, vx: o.vx || 0, vy: o.vy || 0, g: o.g || 0, drag: o.drag || 0,
      life: o.life, max: o.life, delay: o.delay || 0,
      s0: o.s0 == null ? 1 : o.s0, s1: o.s1 == null ? 1 : o.s1, sx: o.sx || 1,
      r: o.r || 0, vr: o.vr || 0, o0: o.o0 == null ? 1 : o.o0, o1: o.o1 == null ? 0 : o.o1,
      late: !!o.late, back: !!o.backEase
    });
  }

  function updateParts(dt) {
    var s = dt / 1000;
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.life -= dt;
      if (p.life <= 0) {
        p.el.remove();
        (pool[p.type] || (pool[p.type] = [])).push(p.el);
        parts.splice(i, 1);
        continue;
      }
      if (p.drag) { var k = Math.exp(-p.drag * s); p.vx *= k; p.vy *= k; }
      p.vy += p.g * s;
      p.x += p.vx * s; p.y += p.vy * s; p.r += p.vr * s;
      var t = 1 - p.life / p.max;
      var e = p.back ? Ease.outBack(Math.min(1, t * 2.4)) : Ease.outCubic(t);
      var sc = p.s0 + (p.s1 - p.s0) * e;
      var ot = p.late ? Math.max(0, (t - 0.55) / 0.45) : t;
      p.el.style.transform = 'translate3d(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px,0) translate(-50%,-50%) rotate(' +
        p.r.toFixed(1) + 'deg) scale(' + (sc * p.sx).toFixed(3) + ',' + sc.toFixed(3) + ')';
      p.el.style.opacity = (p.o0 + (p.o1 - p.o0) * ot).toFixed(3);
    }
  }

  // Grey puffs at the feet. dir: -1 left, 1 right, 0 both sides.
  function dust(x, y, dir, n) {
    n = n || 5;
    for (var i = 0; i < n; i++) {
      var side = dir === 0 ? (i % 2 ? 1 : -1) : dir;
      spawn('dust', 'back', {
        x: x + rand(-20, 20), y: y + rand(-6, 6),
        vx: side * rand(50, 190), vy: rand(-70, -10), drag: 3,
        life: rand(420, 650), s0: rand(0.35, 0.6), s1: rand(1.0, 1.5), o0: 0.95, o1: 0, late: true
      });
    }
  }

  var lastLine = new WeakMap();
  function speedLines(ch) {
    var now = performance.now();
    if (now - (lastLine.get(ch) || 0) < 34) return;
    var sp = Math.hypot(ch.vx, ch.vy);
    if (sp < 250) return;
    lastLine.set(ch, now);
    var ux = ch.vx / sp, uy = ch.vy / sp;
    var off = rand(-0.45, 0.45) * ch.h * ch.size;
    var back = ch.w * ch.size * 0.5 + rand(8, 30);
    spawn('speed', 'back', {
      x: ch.x - ux * back - uy * off, y: (ch.y - ch.z) - uy * back + ux * off,
      vx: -ux * 120, vy: -uy * 120,
      r: Math.atan2(uy, ux) * 180 / Math.PI, life: 230, s0: 1, s1: 0.5, sx: rand(0.8, 1.6), o0: 0.6, o1: 0
    });
  }

  function poof(x, y, scale) {
    scale = Math.max(0.35, scale || 1);
    for (var i = 0; i < 9; i++) {
      var a = (i / 9) * Math.PI * 2 + rand(-0.2, 0.2);
      spawn('puff', 'front', {
        x: x + Math.cos(a) * 18 * scale, y: y + Math.sin(a) * 12 * scale,
        vx: Math.cos(a) * rand(90, 200) * scale, vy: Math.sin(a) * rand(60, 150) * scale - 20, drag: 4,
        life: rand(420, 600), s0: 0.4 * scale, s1: rand(1.1, 1.6) * scale, o0: 1, o1: 0, late: true
      });
    }
    spawn('poof', 'front', { x: x, y: y - 10, vy: -40, life: 620, s0: 0.4 * scale, s1: 1.15 * scale, r: rand(-12, 12), o0: 1, o1: 0, late: true, backEase: true, text: 'POOF!' });
  }

  function missMark(x, y, near) {
    spawn('miss', 'front', { x: x, y: y, life: 620, s0: 0.3, s1: 1, r: rand(-25, 25), o0: 1, o1: 0, late: true, backEase: true, text: near ? '✦' : '✕' });
  }

  function stars(x, y) {
    for (var i = 0; i < 6; i++) {
      var a = -Math.PI / 2 + (i - 2.5) * 0.45;
      spawn('star', 'front', { x: x, y: y, vx: Math.cos(a) * rand(140, 260), vy: Math.sin(a) * rand(140, 260), g: 500, drag: 1, life: 700, s0: 0.5, s1: 1, vr: rand(-360, 360), o0: 1, o1: 0, late: true, text: '★' });
    }
  }

  function z(x, y) {
    spawn('z', 'front', { x: x, y: y, vx: rand(10, 30), vy: -38, life: 2300, s0: 0.5, s1: 1.4, r: rand(-15, 10), vr: rand(-10, 10), o0: 1, o1: 0, late: true, text: 'Z' });
  }

  function sparkle(x, y) {
    spawn('spark', 'front', { x: x + rand(-30, 30), y: y + rand(-30, 30), vy: -30, life: 700, s0: 0.2, s1: 1.1, vr: 180, o0: 1, o1: 0, late: true, backEase: true, text: '✦' });
  }

  /* ------------------------------------------------------------------ screen-wide */
  function shake(amp, ms) {
    if (reduced) return;
    shakeAmp = amp; shakeStart = performance.now(); shakeDur = ms || 250; shaking = true;
  }
  function updateShake() {
    if (!shaking) return;
    var k = 1 - (performance.now() - shakeStart) / shakeDur;
    if (k <= 0) { stage.style.transform = ''; shaking = false; return; }
    var a = shakeAmp * k;
    stage.style.transform = 'translate3d(' + ((Math.random() * 2 - 1) * a).toFixed(1) + 'px,' + ((Math.random() * 2 - 1) * a).toFixed(1) + 'px,0)';
  }

  function flash() {
    flashEl.classList.remove('go');
    void flashEl.offsetWidth;
    flashEl.classList.add('go');
  }

  function comic(text) {
    comicEl.innerHTML = '';
    var w = document.createElement('div');
    w.className = 'word';
    w.textContent = text;
    comicEl.appendChild(w);
    setTimeout(function () { if (w.parentNode) w.remove(); }, 1600);
  }

  /* ------------------------------------------------------------------ confetti (canvas) */
  function piece(x, y, vx, vy) {
    return {
      x: x, y: y, vx: vx, vy: vy, w: rand(6, 12), h: rand(10, 18), r: rand(0, 6.28), vr: rand(-9, 9),
      f: rand(0, 6.28), vf: rand(6, 14), c: COLORS[(Math.random() * COLORS.length) | 0], life: rand(2600, 4200)
    };
  }
  function confettiBurst(x, y, n, power) {
    power = power || 1;
    for (var i = 0; i < n && confetti.length < 900; i++) {
      var a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5, sp = rand(300, 1000) * power;
      confetti.push(piece(x, y, Math.cos(a) * sp, Math.sin(a) * sp));
    }
  }
  function confettiRain(ms) { rainUntil = performance.now() + ms; }
  function clearConfetti() { confetti.length = 0; rainUntil = 0; }

  function updateConfetti(dt) {
    var s = dt / 1000;
    if (performance.now() < rainUntil) {
      for (var k = 0; k < 4 && confetti.length < 900; k++) confetti.push(piece(rand(0, W), -20, rand(-60, 60), rand(80, 260)));
    }
    if (!confetti.length) {
      if (drawn) { cctx.setTransform(1, 0, 0, 1, 0, 0); cctx.clearRect(0, 0, canvas.width, canvas.height); drawn = false; }
      return;
    }
    cctx.setTransform(1, 0, 0, 1, 0, 0);
    cctx.clearRect(0, 0, canvas.width, canvas.height);
    var dx = Math.exp(-1.6 * s), dy = Math.exp(-1.4 * s);
    for (var i = confetti.length - 1; i >= 0; i--) {
      var c = confetti[i];
      c.life -= dt;
      c.vx *= dx; c.vy = c.vy * dy + 900 * s;
      c.f += c.vf * s; c.r += c.vr * s;
      c.x += (c.vx + Math.sin(c.f) * 40) * s; c.y += c.vy * s;
      if (c.life <= 0 || c.y > H + 40) { confetti.splice(i, 1); continue; }
      var cos = Math.cos(c.r), sin = Math.sin(c.r), fl = Math.cos(c.f);
      cctx.setTransform(cos * dpr, sin * dpr, -sin * fl * dpr, cos * fl * dpr, c.x * dpr, c.y * dpr);
      cctx.globalAlpha = Math.min(1, c.life / 500);
      cctx.fillStyle = c.c;
      cctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    }
    cctx.globalAlpha = 1;
    drawn = true;
  }

  function update(t, dt) {
    updateParts(dt);
    updateShake();
    updateConfetti(dt);
  }

  function clearAll() {
    for (var i = parts.length - 1; i >= 0; i--) { parts[i].el.remove(); }
    parts.length = 0;
    clearConfetti();
    if (comicEl) comicEl.innerHTML = '';
    if (stage) stage.style.transform = '';
    shaking = false;
  }

  return {
    init: init, resize: resize, update: update, clearAll: clearAll,
    dust: dust, speedLines: speedLines, poof: poof, missMark: missMark, stars: stars, z: z, sparkle: sparkle,
    shake: shake, flash: flash, comic: comic,
    confettiBurst: confettiBurst, confettiRain: confettiRain, clearConfetti: clearConfetti,
    setReduced: function (v) { reduced = !!v; },
    get particleCount() { return parts.length; },
    get confettiCount() { return confetti.length; }
  };
})();
