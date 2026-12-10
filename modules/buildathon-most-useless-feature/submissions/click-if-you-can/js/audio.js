/* audio.js — original chase music (step sequencer with a lookahead scheduler)
   and every sound effect, all generated with the Web Audio API. No audio files needed. */
var GameAudio = (function () {
  'use strict';
  var C = CONFIG;
  var ctx = null, master = null, musicBus = null, sfxBus = null, fanBus = null, noiseBuf = null;
  var muted = false;
  var windTimer = null;

  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* ------------------------------------------------------------------ setup */
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ctx = new AC(); } catch (e) { ctx = null; return false; }

    var comp = ctx.createDynamicsCompressor();   // master compressor: no clipping
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 5;
    comp.attack.value = 0.004; comp.release.value = 0.18;
    master = ctx.createGain();
    master.gain.value = muted ? 0 : C.MASTER_VOLUME;
    master.connect(comp); comp.connect(ctx.destination);

    musicBus = gainNode(C.MUSIC_VOLUME, master);
    sfxBus = gainNode(C.SFX_VOLUME, master);
    fanBus = gainNode(C.SFX_VOLUME, master);     // fanfare: cut instantly by the record scratch

    var len = Math.floor(ctx.sampleRate * 2);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function gainNode(v, dest) { var g = ctx.createGain(); g.gain.value = v; if (dest) g.connect(dest); return g; }
  function osc(type, f, t) { var o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); return o; }
  function filt(type, f, q) { var b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; return b; }
  function env(t, a, peak, d, dest) {
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    if (dest) g.connect(dest);
    return g;
  }
  function noise(t, dur) {
    var s = ctx.createBufferSource();
    s.buffer = noiseBuf; s.loop = true;
    s.start(t, Math.random() * 1.5);
    s.stop(t + dur + 0.05);
    return s;
  }
  function play(o, t, end) { o.start(t); o.stop(end); }

  /* ------------------------------------------------------------------ music data
     An original 8-bar tune in C major (I - vi - IV - V shape), 16 steps per bar.
     Each note: [step, midi, lengthInSteps]. */
  var MELODY = [
    [[0, 76, 2], [2, 79, 2], [4, 84, 3], [7, 79, 1], [8, 81, 2], [10, 79, 2], [12, 76, 2], [14, 72, 2]],
    [[0, 74, 2], [2, 76, 2], [4, 72, 2], [6, 69, 2], [8, 71, 2], [10, 72, 1], [11, 74, 1], [12, 76, 4]],
    [[0, 77, 2], [2, 81, 2], [4, 84, 3], [7, 81, 1], [8, 79, 2], [10, 77, 2], [12, 81, 2], [14, 77, 2]],
    [[0, 79, 3], [3, 77, 1], [4, 76, 2], [6, 74, 2], [8, 71, 2], [10, 74, 2], [12, 79, 4]],
    [[0, 76, 2], [2, 79, 2], [4, 84, 3], [7, 79, 1], [8, 81, 2], [10, 79, 2], [12, 76, 2], [14, 72, 2]],
    [[0, 84, 2], [2, 83, 2], [4, 81, 2], [6, 76, 2], [8, 77, 2], [10, 76, 1], [11, 74, 1], [12, 72, 2], [14, 76, 2]],
    [[0, 77, 2], [2, 77, 1], [3, 79, 1], [4, 81, 4], [8, 79, 2], [10, 79, 1], [11, 81, 1], [12, 83, 4]],
    [[0, 84, 3], [3, 79, 1], [4, 76, 2], [6, 72, 2], [8, 67, 4], [12, 72, 2]]
  ];
  // Variations used on every second pass, so the loop doesn't feel stuck.
  var MELODY_B = {
    4: [[0, 88, 1], [1, 86, 1], [2, 84, 2], [4, 84, 3], [7, 79, 1], [8, 81, 2], [10, 79, 1], [11, 81, 1], [12, 79, 2], [14, 76, 2]],
    7: [[0, 84, 2], [2, 86, 2], [4, 88, 4], [8, 84, 2], [10, 79, 2], [12, 84, 2]]
  };
  // Bass roots for each half bar: C, Am, F, G, C, Am, F->G, C->G (turnaround)
  var ROOTS = [[48, 48], [45, 45], [41, 41], [43, 43], [48, 48], [45, 45], [41, 43], [48, 43]];
  var CHORDS = { 48: [60, 64, 67], 45: [57, 60, 64], 41: [53, 57, 60], 43: [55, 59, 62] };

  var seq = {
    running: false, timer: null, step: 0, loop: 0, nextTime: 0,
    bpm: 100, targetBpm: 100, pitch: 1, targetPitch: 1,
    tier: 1, pendingTier: 0, transpose: 0, dying: 0
  };

  /* ------------------------------------------------------------------ instruments */
  function lead(midi, t, dur) {
    var tier = seq.tier;
    var f = mtof(midi + seq.transpose) * seq.pitch;
    var o = osc('square', f, t);
    if (tier === 4) o.frequency.linearRampToValueAtTime(f * 0.985, t + dur);   // sagging record
    var lp = filt('lowpass', [1500, 2900, 4000, 1700][tier - 1], 1);
    var decay = Math.min(0.42, dur * 0.9) + 0.04;
    var g = env(t, 0.006, tier === 1 ? 0.13 : 0.16, decay, musicBus);
    o.connect(lp); lp.connect(g);
    play(o, t, t + decay + 0.06);
    if (tier === 3) {   // frantic: a detuned double for extra bite
      var o2 = osc('square', f * 1.008, t);
      var g2 = env(t, 0.006, 0.07, decay, musicBus);
      o2.connect(lp); lp.connect(g2);
      play(o2, t, t + decay + 0.06);
    }
  }

  function bass(midi, t, dur) {
    var f = mtof(midi + seq.transpose) * seq.pitch;
    var o = osc('triangle', f, t), o2 = osc('sine', f * 2, t);
    var d = Math.min(0.32, dur * 0.9);
    var g = env(t, 0.005, 0.55, d, musicBus);
    var g2 = gainNode(0.22);
    o.connect(g); o2.connect(g2); g2.connect(g);
    play(o, t, t + d + 0.05); play(o2, t, t + d + 0.05);
  }

  function stab(notes, t) {
    notes.forEach(function (m) {
      var o = osc('triangle', mtof(m + seq.transpose) * seq.pitch, t);
      var g = env(t, 0.004, 0.06, 0.08, musicBus);
      o.connect(g); play(o, t, t + 0.12);
    });
  }

  function kick(t, v, dest) {
    var p = seq.pitch;
    var o = osc('sine', 150 * p, t);
    o.frequency.exponentialRampToValueAtTime(42 * p, t + 0.12);
    var g = env(t, 0.002, 0.9 * (v || 1), 0.22, dest || musicBus);
    o.connect(g); play(o, t, t + 0.28);
  }

  function snare(t, v, dest) {
    v = v || 1;
    var n = noise(t, 0.16);
    var bp = filt('bandpass', 1900, 0.8);
    var g = env(t, 0.002, 0.5 * v, 0.13, dest || musicBus);
    n.connect(bp); bp.connect(g);
    var o = osc('triangle', 190 * seq.pitch, t);
    var g2 = env(t, 0.002, 0.25 * v, 0.07, dest || musicBus);
    o.connect(g2); play(o, t, t + 0.1);
  }

  function clap(t, v) {
    for (var i = 0; i < 3; i++) {
      var tt = t + i * 0.011;
      var n = noise(tt, 0.06);
      var bp = filt('bandpass', 1300, 1.4);
      var g = env(tt, 0.001, 0.32 * (v || 1), i === 2 ? 0.11 : 0.02, musicBus);
      n.connect(bp); bp.connect(g);
    }
  }

  function hat(t, open, v) {
    var d = open ? 0.17 : 0.035;
    var n = noise(t, d);
    var hp = filt('highpass', 7200, 0.7);
    var g = env(t, 0.001, 0.13 * (v || 1), d, musicBus);
    n.connect(hp); hp.connect(g);
  }

  function block(t, high) {   // woodblock "tok"
    var f = (high ? 1050 : 820) * seq.pitch;
    var o = osc('sine', f, t), o2 = osc('square', f * 1.52, t);
    var bp = filt('bandpass', f * 1.2, 3);
    var g = env(t, 0.001, 0.22, 0.06, musicBus);
    o.connect(g); o2.connect(bp); bp.connect(g);
    play(o, t, t + 0.09); play(o2, t, t + 0.09);
  }

  function tom(t, f) {
    var o = osc('sine', f * seq.pitch, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.6 * seq.pitch, t + 0.18);
    var g = env(t, 0.002, 0.5, 0.2, musicBus);
    o.connect(g); play(o, t, t + 0.25);
  }

  function crash(t, v, dest) {
    var n = noise(t, 1.2);
    var hp = filt('highpass', 4500, 0.5);
    var g = env(t, 0.003, 0.22 * (v || 1), 1.1, dest || musicBus);
    n.connect(hp); hp.connect(g);
  }

  /* ------------------------------------------------------------------ sequencer */
  function applyTier(t) {
    seq.tier = t;
    seq.transpose = t === 3 ? 2 : 0;   // tier 3: melody up a whole step
  }

  function scheduleStep(step, t) {
    var bar = step >> 4, s = step & 15;
    if (seq.pendingTier && s % 8 === 0) { applyTier(seq.pendingTier); seq.pendingTier = 0; }
    var tier = seq.tier;
    var sd = 60 / seq.bpm / 4;
    var tt = t + ((tier === 1 && s % 4 === 2) ? sd * 0.28 : 0);   // lounge swing in tier 1

    // lead
    var notes = (seq.loop % 2 === 1 && MELODY_B[bar]) ? MELODY_B[bar] : MELODY[bar];
    for (var i = 0; i < notes.length; i++) {
      if (notes[i][0] === s) lead(notes[i][1] + (tier === 1 ? -12 : 0), tt, notes[i][2] * sd);
    }

    // bass: bouncy oom-pah, root - fifth
    var root = ROOTS[bar][s < 8 ? 0 : 1];
    if (tier === 1) {
      if (s === 0 || s === 8) bass(root, tt, sd * 3);
      else if (s === 4 || s === 12) bass(root - 5, tt, sd * 3);
    } else if (tier === 4) {
      if (s === 0 || s === 8) bass(root, tt, sd * 4);
      else if (s === 12 && seq.dying < 0.6) bass(root - 5, tt, sd * 3);
    } else {
      if (s === 0 || s === 8) bass(root, tt, sd * 2);
      else if (s === 4 || s === 12) bass(root - 5, tt, sd * 2);
      else if (s === 6 || s === 14) bass(root + 12, tt, sd);
      if (s % 4 === 2) stab(CHORDS[root], tt);   // the "pah"
    }

    // drums
    if (tier === 1) {
      if (s === 0 || s === 8) kick(tt, 0.7);
      if (s === 4 || s === 12) snare(tt, 0.3);
    } else if (tier === 2) {
      if (s === 0 || s === 8 || s === 10) kick(tt, 1);
      if (s === 4 || s === 12) snare(tt, 0.8);
      if (s % 2 === 0) hat(tt, s === 14, 0.8);
      if (bar === 0 && s === 0 && seq.loop > 0) crash(tt, 0.7);
    } else if (tier === 3) {
      if (s === 0 || s === 3 || s === 8 || s === 10) kick(tt, 1);
      if (s === 4 || s === 12) { snare(tt, 1); clap(tt, 0.8); }
      if (s === 15) snare(tt, 0.3);
      hat(tt, s % 4 === 2, s % 2 === 0 ? 0.9 : 0.45);
      if (s === 2 || s === 7 || s === 11 || s === 14) block(tt, s === 7 || s === 14);
      if (bar === 7 && s >= 12) tom(tt, [220, 185, 150, 120][s - 12]);
      if (bar === 0 && s === 0) crash(tt, 0.8);
    } else {
      var keep = 1 - seq.dying;
      if (s === 0 && Math.random() < keep + 0.25) kick(tt, 0.8);
      if (s === 8 && Math.random() < keep) kick(tt, 0.6);
      if (s === 12 && Math.random() < keep) snare(tt, 0.45);
    }
  }

  function advance() {
    // Glide tempo and pitch a little every step: changes are smooth across bars, never abrupt.
    if (seq.tier === 4) {   // dying record player: keeps sliding down
      seq.targetBpm = Math.max(42, seq.targetBpm - 0.04);
      seq.targetPitch = Math.max(0.6, seq.targetPitch - 0.0005);
    }
    seq.bpm += (seq.targetBpm - seq.bpm) * 0.05;
    seq.pitch += (seq.targetPitch - seq.pitch) * 0.05;
    seq.nextTime += 60 / seq.bpm / 4;
    seq.step = (seq.step + 1) % 128;
    if (seq.step === 0) seq.loop++;
  }

  function scheduler() {
    if (!seq.running || !ctx) return;
    // If the tab was throttled, skip ahead instead of firing a burst of stale notes.
    if (seq.nextTime < ctx.currentTime - 0.25) seq.nextTime = ctx.currentTime + 0.05;
    while (seq.nextTime < ctx.currentTime + 0.12) {
      try { scheduleStep(seq.step, seq.nextTime); } catch (e) { /* keep the beat going */ }
      advance();
    }
  }

  /* ------------------------------------------------------------------ custom track (optional) */
  var custom = { el: null, active: false, failed: false, timer: null };

  function startCustom(tier) {
    if (!custom.el) {
      custom.el = new window.Audio(C.CUSTOM_MUSIC_SRC);
      custom.el.loop = true;
      custom.el.preload = 'auto';
      custom.el.addEventListener('error', function () {
        custom.failed = true;
        if (custom.active) { custom.active = false; startGenerated(seq.tier || 1); }
      });
    }
    clearInterval(custom.timer);
    var el = custom.el;
    el.muted = muted;
    el.volume = clamp(C.MUSIC_VOLUME * 2, 0, 1);
    try { el.preservesPitch = false; el.mozPreservesPitch = false; } catch (e) { /* older browsers */ }
    el.playbackRate = C.CUSTOM_MUSIC_RATES[Math.min(tier, 3) - 1];
    el.currentTime = 0;
    custom.active = true;
    var p = el.play();
    if (p && p.catch) p.catch(function () { custom.failed = true; custom.active = false; startGenerated(tier); });
  }

  function customFade(toRate, toVol, ms, stopAfter) {
    var el = custom.el; if (!el) return;
    clearInterval(custom.timer);
    var r0 = el.playbackRate, v0 = el.volume, t0 = Date.now();
    custom.timer = setInterval(function () {
      var k = Math.min(1, (Date.now() - t0) / ms);
      el.playbackRate = lerp(r0, toRate, k);
      el.volume = clamp(lerp(v0, toVol, k), 0, 1);
      if (k >= 1) { clearInterval(custom.timer); if (stopAfter) el.pause(); }
    }, 50);
  }

  /* ------------------------------------------------------------------ music control */
  function startGenerated(tier) {
    seq.running = false;
    clearInterval(seq.timer);
    var now = ctx.currentTime;
    musicBus.gain.cancelScheduledValues(now);
    musicBus.gain.setValueAtTime(C.MUSIC_VOLUME, now);
    seq.step = 0; seq.loop = 0;
    seq.bpm = seq.targetBpm = C.BPM[tier - 1];
    seq.pitch = seq.targetPitch = 1;
    seq.dying = 0; seq.pendingTier = 0;
    applyTier(tier);
    seq.nextTime = now + 0.06;
    seq.running = true;
    seq.timer = setInterval(scheduler, 25);
    scheduler();
  }

  function startMusic(tier) {
    if (!ctx) return;
    clearTimeout(windTimer);
    tier = tier || 1;
    if (C.USE_CUSTOM_MUSIC && !custom.failed) startCustom(tier);
    else startGenerated(tier);
  }

  function stopMusic(hard) {
    clearTimeout(windTimer);
    seq.running = false;
    clearInterval(seq.timer);
    if (custom.el && custom.active) { clearInterval(custom.timer); custom.el.pause(); }
    if (!ctx) return;
    var now = ctx.currentTime;
    musicBus.gain.cancelScheduledValues(now);
    if (hard) musicBus.gain.setValueAtTime(0, now);
    else musicBus.gain.setTargetAtTime(0, now, 0.05);
  }

  function setTier(t) {
    if (!ctx) return;
    if (custom.active) {
      seq.tier = t;
      if (custom.el.paused) startCustom(t);
      customFade(t < 4 ? C.CUSTOM_MUSIC_RATES[t - 1] : 0.95, clamp(C.MUSIC_VOLUME * 2, 0, 1), 600);
      return;
    }
    if (!seq.running) { startGenerated(t); return; }
    clearTimeout(windTimer);
    var now = ctx.currentTime;
    musicBus.gain.cancelScheduledValues(now);
    musicBus.gain.setTargetAtTime(C.MUSIC_VOLUME, now, 0.05);
    seq.pendingTier = t;
    seq.targetBpm = C.BPM[t - 1];
    if (t < 4) { seq.targetPitch = 1; seq.dying = 0; }
    else seq.targetPitch = 0.97;
  }

  // k: 0..1, how exhausted the button is in tier 4
  function setExhaust(k) {
    k = clamp(k, 0, 1);
    if ((seq.pendingTier || seq.tier) !== 4) { seq.dying = 0; return; }   // only tier 4 runs out of breath
    if (custom.active) { customFade(lerp(0.95, 0.6, k), clamp(C.MUSIC_VOLUME * 2, 0, 1), 800); return; }
    seq.dying = k;
    seq.targetBpm = lerp(C.BPM[3], 58, k);
    seq.targetPitch = lerp(0.97, 0.72, k);
  }

  // The button gives up: the music runs out of breath and stops.
  function windDown() {
    if (!ctx) return;
    if (custom.active) { customFade(0.5, 0, 3500, true); return; }
    if (!seq.running) return;
    seq.targetBpm = 36; seq.targetPitch = 0.5;
    var now = ctx.currentTime;
    musicBus.gain.cancelScheduledValues(now);
    musicBus.gain.setValueAtTime(musicBus.gain.value, now);
    musicBus.gain.linearRampToValueAtTime(0.0001, now + 3.8);
    clearTimeout(windTimer);
    windTimer = setTimeout(function () { seq.running = false; clearInterval(seq.timer); }, 4000);
  }

  /* ------------------------------------------------------------------ fanfare + scratch */
  function brass(m, t, d, v) {
    var f = mtof(m);
    var a = osc('sawtooth', f, t), b = osc('square', f * 1.004, t);
    var lp = filt('lowpass', 900, 1.5);
    lp.frequency.setValueAtTime(700, t);
    lp.frequency.exponentialRampToValueAtTime(3400, t + 0.05);
    lp.frequency.exponentialRampToValueAtTime(1500, t + d);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.025);
    g.gain.linearRampToValueAtTime(v * 0.7, t + Math.max(0.04, d));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.2);
    var bg = gainNode(0.45);
    a.connect(lp); b.connect(bg); bg.connect(lp); lp.connect(g); g.connect(fanBus);
    play(a, t, t + d + 0.25); play(b, t, t + d + 0.25);
  }

  function fanfare() {
    if (!ctx) return;
    stopMusic(true);
    var t0 = ctx.currentTime + 0.05;
    fanBus.gain.cancelScheduledValues(t0);
    fanBus.gain.setValueAtTime(C.SFX_VOLUME, t0);
    // original triumphant phrase: quick pickups up to a long top note
    var N = [[67, 0, 0.13], [72, 0.15, 0.13], [76, 0.3, 0.13], [79, 0.45, 0.34], [76, 0.83, 0.13], [84, 1.0, 1.5]];
    N.forEach(function (n) { brass(n[0], t0 + n[1], n[2], 0.3); });
    [72, 76, 79].forEach(function (m) { brass(m, t0 + 1.0, 1.5, 0.12); });
    var bo = osc('triangle', mtof(36), t0 + 1.0);
    var bg = env(t0 + 1.0, 0.01, 0.5, 1.4, fanBus);
    bo.connect(bg); play(bo, t0 + 1.0, t0 + 2.5);
    for (var i = 0; i < 12; i++) snare(t0 + 0.45 + i * 0.045, 0.15 + i * 0.04, fanBus);   // drum roll
    kick(t0 + 1.0, 1, fanBus); crash(t0 + 1.0, 1.2, fanBus);
    kick(t0 + 0, 0.7, fanBus);
  }

  // "You lost": a bouncy, mocking descent that ends in a low deflating bwomp.
  function loseJingle() {
    if (!ctx) return;
    var t0 = ctx.currentTime + 0.05;
    fanBus.gain.cancelScheduledValues(t0);
    fanBus.gain.setValueAtTime(C.SFX_VOLUME, t0);
    var N = [[84, 0, 0.1], [79, 0.13, 0.1], [76, 0.26, 0.1], [72, 0.39, 0.1], [74, 0.62, 0.1], [72, 0.75, 0.28]];
    N.forEach(function (n) { brass(n[0], t0 + n[1], n[2], 0.22); });
    var tb = t0 + 1.15;
    var o = osc('sawtooth', mtof(43), tb);
    o.frequency.exponentialRampToValueAtTime(mtof(28), tb + 0.75);
    var lfo = osc('sine', 7, tb), lg = gainNode(6);
    lfo.connect(lg); lg.connect(o.frequency);
    var lp = filt('lowpass', 700, 2);
    var g = env(tb, 0.02, 0.45, 0.8, fanBus);
    o.connect(lp); lp.connect(g);
    play(o, tb, tb + 0.9); play(lfo, tb, tb + 0.9);
    kick(tb, 0.9, fanBus);
    snare(t0, 0.6, fanBus); snare(t0 + 0.39, 0.6, fanBus);
  }

  function scratchStop() {
    if (!ctx) return;
    var t = ctx.currentTime;
    fanBus.gain.cancelScheduledValues(t);
    fanBus.gain.setValueAtTime(0, t);
    stopMusic(true);
    sfx('scratch');
  }

  /* ------------------------------------------------------------------ sound effects */
  var SOUNDS = {
    whoosh: function (t, o) {
      var d = clamp(o.dur || 0.3, 0.16, 0.6), v = o.vol || 1;
      var n = noise(t, d), bp = filt('bandpass', 400, 1.2);
      bp.frequency.setValueAtTime(320, t);
      bp.frequency.exponentialRampToValueAtTime(2800, t + d * 0.45);
      bp.frequency.exponentialRampToValueAtTime(600, t + d);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.55 * v, t + d * 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      n.connect(bp); bp.connect(g); g.connect(sfxBus);
    },
    boing: function (t, o) {
      var p = o.pitch || 1, v = o.vol || 1;
      var s = osc('sine', 150 * p, t);
      s.frequency.exponentialRampToValueAtTime(520 * p, t + 0.07);
      s.frequency.exponentialRampToValueAtTime(230 * p, t + 0.4);
      var lfo = osc('sine', 17, t), lg = gainNode(22 * p);
      lfo.connect(lg); lg.connect(s.frequency);
      var g = env(t, 0.006, 0.42 * v, 0.4, sfxBus);
      s.connect(g); play(s, t, t + 0.46); play(lfo, t, t + 0.46);
    },
    poof: function (t, o) {
      var v = o.vol || 1, p = o.pitch || 1;
      var n = noise(t, 0.35), lp = filt('lowpass', 1800 * p, 0.7);
      lp.frequency.setValueAtTime(1800 * p, t);
      lp.frequency.exponentialRampToValueAtTime(180, t + 0.32);
      var g = env(t, 0.008, 0.75 * v, 0.32, sfxBus);
      n.connect(lp); lp.connect(g);
      var s = osc('sine', 110 * p, t);
      s.frequency.exponentialRampToValueAtTime(50, t + 0.18);
      var g2 = env(t, 0.005, 0.5 * v, 0.2, sfxBus);
      s.connect(g2); play(s, t, t + 0.26);
    },
    giggle: function (t, o) {
      var v = o.vol || 1, base = (o.pitch || 1) * 640;
      for (var i = 0; i < 4; i++) {
        var tt = t + i * 0.085, f = base * (1 + i * 0.16);
        var s = osc('triangle', f, tt);
        s.frequency.exponentialRampToValueAtTime(f * 1.5, tt + 0.05);
        s.frequency.exponentialRampToValueAtTime(f * 1.2, tt + 0.075);
        var g = env(tt, 0.004, 0.32 * v, 0.07, sfxBus);
        s.connect(g); play(s, tt, tt + 0.1);
      }
    },
    raspberry: function (t, o) {
      var v = o.vol || 1, d = 0.6;
      var s = osc('sawtooth', 88, t);
      s.frequency.linearRampToValueAtTime(70, t + d);
      var lfo = osc('sine', 27, t), lg = gainNode(16);
      lfo.connect(lg); lg.connect(s.frequency);
      var am = osc('square', 31, t), ag = gainNode(0.35);
      var trem = gainNode(0.65);
      am.connect(ag); ag.connect(trem.gain);
      var lp = filt('lowpass', 1100, 2);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.55 * v, t + 0.03);
      g.gain.setValueAtTime(0.55 * v, t + d - 0.15);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      s.connect(lp); lp.connect(trem); trem.connect(g); g.connect(sfxBus);
      play(s, t, t + d + 0.05); play(lfo, t, t + d + 0.05); play(am, t, t + d + 0.05);
    },
    miss: function (t, o) {
      var v = o.vol || 1;
      var s = osc('sine', 150, t);
      s.frequency.exponentialRampToValueAtTime(52, t + 0.11);
      var g = env(t, 0.003, 0.55 * v, 0.15, sfxBus);
      s.connect(g); play(s, t, t + 0.2);
      var n = noise(t, 0.04), lp = filt('lowpass', 900);
      var g2 = env(t, 0.002, 0.22 * v, 0.04, sfxBus);
      n.connect(lp); lp.connect(g2);
    },
    sad: function (t, o) {
      var notes = [69, 65, 62, 57], step = 0.36, v = o.vol || 1;   // slow, descending, minor
      notes.forEach(function (m, i) {
        var tt = t + i * step, last = i === notes.length - 1, d = last ? 0.9 : step * 0.95, f = mtof(m);
        var s = osc('triangle', f, tt);
        if (last) {
          s.frequency.setValueAtTime(f, tt + 0.25);
          s.frequency.exponentialRampToValueAtTime(f * 0.94, tt + d);
          var lfo = osc('sine', 6, tt), lg = gainNode(f * 0.02);
          lfo.connect(lg); lg.connect(s.frequency); play(lfo, tt, tt + d + 0.05);
        }
        var s2 = osc('square', f, tt), lp = filt('lowpass', 900), g2 = gainNode(0.08);
        s2.connect(lp); lp.connect(g2);
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, tt);
        g.gain.exponentialRampToValueAtTime(0.35 * v, tt + 0.04);
        g.gain.linearRampToValueAtTime(0.28 * v, tt + d * 0.6);
        g.gain.exponentialRampToValueAtTime(0.0001, tt + d);
        s.connect(g); g2.connect(g); g.connect(sfxBus);
        play(s, tt, tt + d + 0.05); play(s2, tt, tt + d + 0.05);
      });
    },
    scratch: function (t, o) {
      var v = o.vol || 1, d = 0.42;
      var n = noise(t, d);
      n.playbackRate.setValueAtTime(0.5, t);
      n.playbackRate.linearRampToValueAtTime(2.2, t + 0.13);
      n.playbackRate.linearRampToValueAtTime(0.35, t + 0.3);
      n.playbackRate.linearRampToValueAtTime(1.6, t + d);
      var bp = filt('bandpass', 1200, 3.5);
      bp.frequency.setValueAtTime(900, t);
      bp.frequency.exponentialRampToValueAtTime(3800, t + 0.13);
      bp.frequency.exponentialRampToValueAtTime(450, t + 0.3);
      bp.frequency.exponentialRampToValueAtTime(2400, t + d);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(1.0 * v, t + 0.015);
      g.gain.setValueAtTime(0.9 * v, t + 0.28);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      n.connect(bp); bp.connect(g); g.connect(sfxBus);
      var s = osc('sawtooth', 260, t);
      s.frequency.exponentialRampToValueAtTime(900, t + 0.13);
      s.frequency.exponentialRampToValueAtTime(140, t + 0.3);
      s.frequency.exponentialRampToValueAtTime(600, t + d);
      var bp2 = filt('bandpass', 800, 2), g2 = env(t, 0.01, 0.18 * v, d, sfxBus);
      s.connect(bp2); bp2.connect(g2); play(s, t, t + d + 0.05);
    },
    squeak: function (t, o) {
      var v = o.vol || 1, p = o.pitch || 1;
      var s = osc('sine', 900 * p, t);
      s.frequency.exponentialRampToValueAtTime(1900 * p, t + 0.06);
      s.frequency.exponentialRampToValueAtTime(1300 * p, t + 0.14);
      var g = env(t, 0.004, 0.3 * v, 0.14, sfxBus);
      s.connect(g); play(s, t, t + 0.2);
    },
    squish: function (t, o) {
      var v = o.vol || 1;
      var s = osc('sine', 320, t);
      s.frequency.exponentialRampToValueAtTime(80, t + 0.15);
      var g = env(t, 0.004, 0.45 * v, 0.16, sfxBus);
      s.connect(g); play(s, t, t + 0.22);
      var n = noise(t, 0.08), lp = filt('lowpass', 600);
      var g2 = env(t, 0.002, 0.25 * v, 0.07, sfxBus);
      n.connect(lp); lp.connect(g2);
    },
    thud: function (t, o) {
      var v = o.vol || 1;
      var s = osc('sine', 95, t);
      s.frequency.exponentialRampToValueAtTime(38, t + 0.18);
      var g = env(t, 0.003, 0.7 * v, 0.25, sfxBus);
      s.connect(g); play(s, t, t + 0.3);
      var n = noise(t, 0.1), lp = filt('lowpass', 420);
      var g2 = env(t, 0.002, 0.4 * v, 0.1, sfxBus);
      n.connect(lp); lp.connect(g2);
    },
    fall: function (t, o) {   // slide-whistle-ish drop
      var v = o.vol || 1;
      var s = osc('sine', 1500, t);
      s.frequency.exponentialRampToValueAtTime(260, t + 0.5);
      var lfo = osc('sine', 9, t), lg = gainNode(25);
      lfo.connect(lg); lg.connect(s.frequency);
      var g = env(t, 0.02, 0.28 * v, 0.5, sfxBus);
      s.connect(g); play(s, t, t + 0.56); play(lfo, t, t + 0.56);
    },
    tierUp: function (t, o) {
      var v = o.vol || 1;
      var s = osc('triangle', 260, t);
      s.frequency.exponentialRampToValueAtTime(1300, t + 0.28);
      var g = env(t, 0.01, 0.35 * v, 0.3, sfxBus);
      s.connect(g); play(s, t, t + 0.35);
      crash(t + 0.05, 0.9 * v, sfxBus);
    },
    pop: function (t, o) {
      var v = o.vol || 1;
      var s = osc('sine', 700, t);
      s.frequency.exponentialRampToValueAtTime(140, t + 0.07);
      var g = env(t, 0.002, 0.45 * v, 0.08, sfxBus);
      s.connect(g); play(s, t, t + 0.12);
    },
    shrink: function (t, o) {
      var s = osc('square', 1200, t);
      s.frequency.exponentialRampToValueAtTime(260, t + 0.22);
      var lp = filt('lowpass', 2200), g = env(t, 0.005, 0.16 * (o.vol || 1), 0.22, sfxBus);
      s.connect(lp); lp.connect(g); play(s, t, t + 0.28);
    },
    grow: function (t, o) {
      var s = osc('square', 260, t);
      s.frequency.exponentialRampToValueAtTime(1100, t + 0.22);
      var lp = filt('lowpass', 2200), g = env(t, 0.005, 0.16 * (o.vol || 1), 0.22, sfxBus);
      s.connect(lp); lp.connect(g); play(s, t, t + 0.28);
    },
    spin: function (t, o) {
      SOUNDS.whoosh(t, { dur: 0.6, vol: 0.8 });
      var s = osc('triangle', 520, t);
      var lfo = osc('sine', 14, t), lg = gainNode(160);
      lfo.connect(lg); lg.connect(s.frequency);
      s.frequency.exponentialRampToValueAtTime(300, t + 0.6);
      var g = env(t, 0.02, 0.15 * (o.vol || 1), 0.6, sfxBus);
      s.connect(g); play(s, t, t + 0.66); play(lfo, t, t + 0.66);
    },
    tick: function (t, o) {
      var s = osc('sine', (o.pitch || 1) * 1300, t);
      var g = env(t, 0.001, 0.2 * (o.vol || 1), 0.05, sfxBus);
      s.connect(g); play(s, t, t + 0.07);
    }
  };

  function sfx(name, o) {
    if (!ctx || !SOUNDS[name]) return;
    try { SOUNDS[name](ctx.currentTime + 0.005, o || {}); } catch (e) { /* never let a sound break the game */ }
  }

  /* ------------------------------------------------------------------ mute */
  function setMuted(m) {
    muted = !!m;
    if (ctx && master) master.gain.setTargetAtTime(muted ? 0 : C.MASTER_VOLUME, ctx.currentTime, 0.02);
    if (custom.el) custom.el.muted = muted;
    return muted;
  }

  return {
    init: init,
    startMusic: startMusic,
    stopMusic: stopMusic,
    setTier: setTier,
    setExhaust: setExhaust,
    windDown: windDown,
    fanfare: fanfare,
    loseJingle: loseJingle,
    scratchStop: scratchStop,
    sfx: sfx,
    setMuted: setMuted,
    toggleMute: function () { return setMuted(!muted); },
    isMuted: function () { return muted; },
    isReady: function () { return !!ctx; },
    debug: function () { return { bpm: seq.bpm, pitch: seq.pitch, tier: seq.tier, running: seq.running, state: ctx && ctx.state }; }
  };
})();
