/* =========================================================
   Sarkari Light Switch: Department of Illumination
   Vanilla JS. No libraries. Runs offline from file://
   ========================================================= */
(function () {
  'use strict';

  /* ---------------------------------------------------------
     Small helpers
     --------------------------------------------------------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const rand = (a, b) => a + Math.random() * (b - a);
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const fmtNum = (n) => Number(n).toLocaleString('en-US');

  function formatTime(ms) {
    const total = Math.max(0, ms) / 1000;
    const m = Math.floor(total / 60);
    const s = Math.floor(total % 60);
    const d = Math.floor((total * 10) % 10);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + d;
  }

  function restartAnim(node, cls) {
    if (!node) return;
    node.classList.remove(cls);
    void node.offsetWidth; // force reflow so the animation plays again
    node.classList.add(cls);
  }

  /* ---------------------------------------------------------
     Sound: everything generated with the Web Audio API
     --------------------------------------------------------- */
  const Sound = (function () {
    let ctx = null;
    let master = null;
    let noiseBuf = null;
    let muted = false;
    const active = new Set();
    const VOLUME = 0.55;

    function ensure() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try { ctx = new AC(); } catch (e) { return null; }
        master = ctx.createGain();
        master.gain.value = muted ? 0 : VOLUME;
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') { ctx.resume().catch(function () {}); }
      return ctx;
    }

    function track(src) {
      active.add(src);
      src.onended = function () { active.delete(src); };
    }

    function tone(o) {
      const c = ensure();
      if (!c || muted) return;
      const freq = o.freq || 440;
      const dur = o.dur || 0.15;
      const vol = o.vol == null ? 0.3 : o.vol;
      const t = c.currentTime + (o.when || 0);
      const attack = o.attack || 0.005;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + dur + 0.03);
      track(osc);
    }

    function noise(o) {
      const c = ensure();
      if (!c || muted) return;
      if (!noiseBuf) {
        noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      const dur = o.dur || 0.2;
      const vol = o.vol == null ? 0.3 : o.vol;
      const t = c.currentTime + (o.when || 0);
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const f = c.createBiquadFilter();
      f.type = o.filter || 'lowpass';
      f.frequency.setValueAtTime(o.freq || 1000, t);
      if (o.freqTo) f.frequency.exponentialRampToValueAtTime(o.freqTo, t + dur);
      f.Q.value = o.q || 1;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + (o.attack || 0.005));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f);
      f.connect(g);
      g.connect(master);
      src.start(t, Math.random());
      src.stop(t + dur + 0.03);
      track(src);
    }

    const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

    return {
      unlock: ensure,
      isMuted: () => muted,
      setMuted(v) {
        muted = !!v;
        if (muted) this.stopAll();
        if (master && ctx) {
          master.gain.cancelScheduledValues(ctx.currentTime);
          master.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, 0.02);
        }
      },
      stopAll() {
        active.forEach(function (src) { try { src.stop(); } catch (e) { /* already stopped */ } });
        active.clear();
      },
      click() {
        tone({ freq: 1900, type: 'square', dur: 0.025, vol: 0.05 });
        noise({ dur: 0.03, vol: 0.08, filter: 'highpass', freq: 3000 });
      },
      key() {
        noise({ dur: 0.035, vol: 0.18, filter: 'bandpass', freq: rand(2200, 3200), q: 2 });
        tone({ freq: 140, type: 'square', dur: 0.02, vol: 0.04 });
      },
      buzz() {
        tone({ freq: 110, type: 'sawtooth', dur: 0.38, vol: 0.16 });
        tone({ freq: 117, type: 'sawtooth', dur: 0.38, vol: 0.16 });
      },
      thud() {
        noise({ dur: 0.18, vol: 0.7, filter: 'lowpass', freq: 500 });
        tone({ freq: 150, slideTo: 45, type: 'sine', dur: 0.28, vol: 0.7 });
      },
      bigThud() {
        noise({ dur: 0.35, vol: 0.9, filter: 'lowpass', freq: 380 });
        tone({ freq: 110, slideTo: 30, type: 'sine', dur: 0.55, vol: 0.95 });
        tone({ freq: 60, slideTo: 25, type: 'triangle', dur: 0.6, vol: 0.6 });
        noise({ dur: 0.08, vol: 0.35, filter: 'highpass', freq: 2500 });
      },
      ding() {
        tone({ freq: 1318, type: 'sine', dur: 0.7, vol: 0.22 });
        tone({ freq: 2637, type: 'sine', dur: 0.4, vol: 0.05 });
      },
      chime() {
        tone({ freq: 784, type: 'triangle', dur: 0.6, vol: 0.22 });
        tone({ freq: 622, type: 'triangle', dur: 0.9, vol: 0.22, when: 0.38 });
      },
      beep() { tone({ freq: 1000, type: 'square', dur: 0.1, vol: 0.06 }); },
      tick() { tone({ freq: 1500, type: 'square', dur: 0.03, vol: 0.05 }); },
      backTick() { tone({ freq: 600, slideTo: 300, type: 'square', dur: 0.18, vol: 0.07 }); },
      winBeep() {
        tone({ freq: 1200, type: 'square', dur: 0.1, vol: 0.07 });
        tone({ freq: 1600, type: 'square', dur: 0.16, vol: 0.07, when: 0.13 });
      },
      shutter() {
        noise({ dur: 0.05, vol: 0.4, filter: 'highpass', freq: 2000 });
        noise({ dur: 0.07, vol: 0.3, filter: 'bandpass', freq: 1200, when: 0.09 });
      },
      whir() {
        noise({ dur: 2.4, vol: 0.12, filter: 'bandpass', freq: 500, freqTo: 1400, q: 3, attack: 0.2 });
        tone({ freq: 62, type: 'square', dur: 2.4, vol: 0.03, attack: 0.2 });
      },
      shred() {
        tone({ freq: 55, type: 'sawtooth', dur: 1.9, vol: 0.06, attack: 0.05 });
        for (let i = 0; i < 15; i++) {
          noise({ dur: 0.11, vol: 0.28, filter: 'bandpass', freq: rand(300, 900), q: 4, when: i * 0.12 });
        }
      },
      whoosh() { noise({ dur: 0.22, vol: 0.25, filter: 'bandpass', freq: 600, freqTo: 3200, q: 1.5, attack: 0.04 }); },
      scribble() {
        for (let i = 0; i < 9; i++) {
          noise({ dur: 0.07, vol: 0.12, filter: 'bandpass', freq: rand(2500, 4500), q: 3, when: i * 0.1 + rand(0, 0.03) });
        }
      },
      switchClick() {
        tone({ freq: 3200, type: 'square', dur: 0.015, vol: 0.12 });
        noise({ dur: 0.04, vol: 0.3, filter: 'bandpass', freq: 1800, q: 2 });
      },
      powerDown() {
        tone({ freq: 420, slideTo: 35, type: 'sawtooth', dur: 0.9, vol: 0.14 });
        noise({ dur: 0.15, vol: 0.25, filter: 'lowpass', freq: 800 });
      },
      // Celebration music: scheduled to finish inside exactly 3 seconds.
      fanfare() {
        const b = 3 / 16; // 16 beats in 3 seconds
        const lead = [
          [0, 1, 72], [1, 1, 76], [2, 1, 79], [3, 1, 84],
          [4, 2, 88], [6, 1, 86], [7, 1, 84],
          [8, 1, 81], [9, 1, 84], [10, 1, 88], [11, 1, 91],
          [12, 3.6, 84], [12, 3.6, 88], [12, 3.6, 91]
        ];
        lead.forEach(function (n) {
          tone({ freq: midi(n[2]), type: 'square', dur: n[1] * b * 0.92, vol: 0.07, when: n[0] * b, attack: 0.01 });
        });
        const bass = [[0, 4, 48], [4, 4, 53], [8, 4, 55], [12, 3.6, 48]];
        bass.forEach(function (n) {
          tone({ freq: midi(n[2]), type: 'triangle', dur: n[1] * b * 0.95, vol: 0.22, when: n[0] * b, attack: 0.01 });
        });
        for (let i = 0; i < 16; i++) {
          noise({ dur: 0.04, vol: 0.08, filter: 'highpass', freq: 6000, when: i * b });
          if (i % 4 === 0) tone({ freq: 130, slideTo: 40, type: 'sine', dur: 0.16, vol: 0.5, when: i * b });
        }
      }
    };
  })();

  /* ---------------------------------------------------------
     DOM references
     --------------------------------------------------------- */
  const appEl = $('#app');
  const stage = $('#stage');
  const statTime = $('#stat-time');
  const statRejects = $('#stat-rejects');
  const statStep = $('#stat-step');
  const tickerEl = $('#ticker');
  const tickerText = $('#ticker-text');
  const muteBtn = $('#btn-mute');
  const muteLabel = $('#mute-label');
  const flashEl = $('#flash');

  /* ---------------------------------------------------------
     State
     --------------------------------------------------------- */
  const FIRST_TOKEN = 4872;
  const REPLAY_TOKEN = 9999;
  const MAX_DODGES = 5;
  const STEP_LABELS = [1, 2, 3, 4, 5, 5, 6, 7, 8, 9, 10];

  const S = {};
  function freshState(token, run) {
    S.step = 0;
    S.run = run;
    S.token = token;
    S.timerRunning = false;
    S.timerStart = 0;
    S.elapsed = 0;
    S.rejections = 0;
    S.name = '';
    S.father = '';
    S.reason = '';
    S.ink = null;
    S.blueWarned = false;
    S.photoTaken = false;
    S.photoRejected = false;
    S.dodges = 0;
    S.complaints = S.complaints || 0;
  }

  /* ---------------------------------------------------------
     Timer: "Time wasted"
     --------------------------------------------------------- */
  function elapsedNow() {
    return S.timerRunning ? S.elapsed + (performance.now() - S.timerStart) : S.elapsed;
  }
  function startTimer() {
    if (S.timerRunning) return;
    S.timerRunning = true;
    S.timerStart = performance.now();
  }
  function stopTimer() {
    if (!S.timerRunning) return;
    S.elapsed = elapsedNow();
    S.timerRunning = false;
    statTime.textContent = formatTime(S.elapsed);
  }
  (function timerLoop() {
    if (S.timerRunning) statTime.textContent = formatTime(elapsedNow());
    requestAnimationFrame(timerLoop);
  })();

  function updateRejectsHud() {
    statRejects.textContent = String(S.rejections);
  }
  function addRejection() {
    S.rejections += 1;
    updateRejectsHud();
    restartAnim(statRejects.parentElement, 'bump');
  }

  /* ---------------------------------------------------------
     Scene timers: cleared every time the step changes
     --------------------------------------------------------- */
  let sceneTimers = [];
  let sceneId = 0;
  function later(fn, ms) {
    const myScene = sceneId;
    const id = setTimeout(function () { if (myScene === sceneId) fn(); }, ms);
    sceneTimers.push(id);
    return id;
  }
  function every(fn, ms) {
    const myScene = sceneId;
    const id = setInterval(function () { if (myScene === sceneId) fn(); }, ms);
    sceneTimers.push(id);
    return id;
  }
  function clearScene() {
    sceneId += 1;
    sceneTimers.forEach(function (id) { clearTimeout(id); clearInterval(id); });
    sceneTimers = [];
    removeConfetti();
    appEl.classList.remove('big-shake');
  }

  /* ---------------------------------------------------------
     Shared effects
     --------------------------------------------------------- */
  function stampOn(container, text, opts) {
    opts = opts || {};
    const s = document.createElement('div');
    s.className = 'stamp slam' + (opts.color ? ' ' + opts.color : '') + (opts.extra ? ' ' + opts.extra : '');
    s.style.setProperty('--x', opts.x || '50%');
    s.style.setProperty('--y', opts.y || '45%');
    if (opts.rot != null) s.style.setProperty('--rot', opts.rot + 'deg');
    s.appendChild(document.createTextNode(text));
    if (opts.sub) {
      const sm = document.createElement('small');
      sm.textContent = opts.sub;
      s.appendChild(sm);
    }
    container.appendChild(s);
    if (opts.big) Sound.bigThud(); else Sound.thud();
    if (opts.fade) {
      later(function () { s.classList.add('fade-out'); }, opts.fade);
      later(function () { s.remove(); }, opts.fade + 520);
    }
    return s;
  }
  function clearStamps(container) {
    container.querySelectorAll('.stamp').forEach(function (n) { n.remove(); });
  }
  function shake(node) { restartAnim(node, 'shake'); }
  function setRemark(node, label, text, ok) {
    node.textContent = '';
    node.classList.toggle('ok', !!ok);
    const l = document.createElement('span');
    l.className = 'lbl';
    l.textContent = label;
    node.appendChild(l);
    node.appendChild(document.createTextNode(text));
  }
  function camFlash() { restartAnim(flashEl, 'on'); }

  let confettiEl = null;
  function confetti() {
    removeConfetti();
    confettiEl = document.createElement('div');
    confettiEl.className = 'confetti';
    const colours = ['#b3201b', '#1d3f9a', '#2c6e2f', '#ffffff', '#ff8c1a', '#7a3db8', '#ffd34d'];
    for (let i = 0; i < 90; i++) {
      const p = document.createElement('i');
      p.style.left = rand(0, 100) + 'vw';
      p.style.setProperty('--c', pick(colours));
      p.style.setProperty('--d', rand(1.8, 3.2).toFixed(2) + 's');
      p.style.setProperty('--delay', rand(0, 0.8).toFixed(2) + 's');
      p.style.setProperty('--dx', rand(-120, 120).toFixed(0) + 'px');
      p.style.setProperty('--r', rand(-720, 720).toFixed(0) + 'deg');
      if (Math.random() < 0.4) { p.style.width = '8px'; p.style.height = '8px'; p.style.borderRadius = '50%'; }
      confettiEl.appendChild(p);
    }
    document.body.appendChild(confettiEl);
  }
  function removeConfetti() {
    if (confettiEl) { confettiEl.remove(); confettiEl = null; }
  }

  /* ---------------------------------------------------------
     Loudspeaker announcements
     --------------------------------------------------------- */
  const ANNOUNCEMENTS = [
    'Lunch break has been extended.',
    'Lunch break has been extended until further lunch.',
    'Token number 3, please proceed to Counter 7. There is no Counter 7.',
    'Complaints must be submitted in triplicate. All three copies will be shredded.',
    'The officer in charge of light is in a meeting about light.',
    'Form 7-B is now available inside Form 7-A, which is out of stock.',
    'Please do not sit on the pending files. They are resting.',
    'The fan is at maximum speed. Requests for more speed will be rejected.',
    'Today\'s chai has been approved by the Chai Committee.',
    'Stamp pad refill request is pending approval. Approval requires a stamp.',
    'Kindly maintain the queue. The queue is also in a queue.',
    'Lost and found: one pen, chained to Counter 2. It is not lost. It is chained.',
    'The printer is on leave. The photocopier is covering for the printer.',
    'Applicants above token 4,000 are advised to come back yesterday.',
    'The Department regrets any inconvenience, as per policy.',
    'Visitors are reminded that waiting is free. Leaving requires Form 2-X.'
  ];
  let annTimer = null;
  let lastAnn = -1;
  function announce(text) {
    if (!document.body.classList.contains('scene-office')) return;
    let msg = text;
    if (!msg) {
      let idx;
      do { idx = randInt(0, ANNOUNCEMENTS.length - 1); } while (idx === lastAnn && ANNOUNCEMENTS.length > 1);
      lastAnn = idx;
      msg = ANNOUNCEMENTS[idx];
    }
    tickerText.textContent = msg;
    tickerText.title = msg;
    restartAnim(tickerEl, 'live');
    Sound.chime();
  }
  function scheduleAnnouncements(firstDelay) {
    clearTimeout(annTimer);
    annTimer = setTimeout(function loop() {
      announce();
      annTimer = setTimeout(loop, rand(9000, 14000));
    }, firstDelay);
  }

  /* ---------------------------------------------------------
     Step router
     --------------------------------------------------------- */
  const SCENES = [
    sceneDark, sceneToken, sceneForm, scenePhoto, sceneCounter1,
    sceneChai, scenePhotocopy, sceneSignature, sceneApproved, sceneLight, sceneExpired
  ];

  function setSceneKind(kind) {
    document.body.classList.remove('scene-dark', 'scene-office', 'scene-light');
    document.body.classList.add('scene-' + kind);
  }

  function goTo(step) {
    clearScene();
    S.step = Math.max(0, Math.min(step, SCENES.length - 1));
    statStep.textContent = STEP_LABELS[S.step] + ' of 10*';
    statStep.parentElement.title = '*Number of steps subject to change without notice.';
    if (S.step >= 1 && S.step <= 8) startTimer();
    if (S.step >= 9) stopTimer();
    stage.scrollTop = 0;
    stage.textContent = '';
    SCENES[S.step]();
  }

  function nextStep() {
    if (S.step >= SCENES.length - 1) { applyAgain(); return; }
    goTo(S.step + 1);
  }

  function applyAgain() {
    Sound.stopAll();
    closeComplaint();
    freshState(REPLAY_TOKEN, S.run + 1);
    statTime.textContent = formatTime(0);
    updateRejectsHud();
    goTo(1);
    scheduleAnnouncements(6000);
  }

  // Build scene markup from a static template (never contains user text).
  function mount(html) {
    stage.innerHTML = html;
    return stage.firstElementChild;
  }
  // Insert user-typed values strictly as plain text.
  function fillSlots(root, values) {
    root.querySelectorAll('[data-slot]').forEach(function (n) {
      const key = n.getAttribute('data-slot');
      if (Object.prototype.hasOwnProperty.call(values, key)) n.textContent = values[key];
    });
  }
  function displayValues() {
    return {
      name: S.name.trim() || 'Unnamed Citizen',
      father: S.father.trim() || 'Not provided',
      reason: S.reason.trim() || 'To see',
      token: fmtNum(S.token),
      time: formatTime(elapsedNow()),
      rejects: String(S.rejections),
      run: '#' + S.run,
      fileno: 'DOI/LGT/' + S.token + '/' + new Date().getFullYear()
    };
  }

  /* ---------------------------------------------------------
     STEP 1: Dark room
     --------------------------------------------------------- */
  function sceneDark() {
    setSceneKind('dark');
    const root = mount(
      '<div class="scene dark-room scene-enter">' +
        '<svg class="dark-bulb" viewBox="0 0 70 150" aria-hidden="true">' +
          '<line class="cord" x1="35" y1="0" x2="35" y2="70"/>' +
          '<rect class="base" x="26" y="70" width="18" height="16" rx="2"/>' +
          '<path class="glass" d="M35 84 c-18 0 -27 14 -27 28 c0 14 10 20 14 30 h26 c4 -10 14 -16 14 -30 c0 -14 -9 -28 -27 -28 z"/>' +
        '</svg>' +
        '<button type="button" class="glow-btn" id="btn-on">Turn On Light</button>' +
        '<p class="whisper" id="dark-whisper">It is very dark in here.</p>' +
        '<p class="whisper second" id="dark-whisper2">Surely this will be simple.</p>' +
      '</div>'
    );
    const btn = $('#btn-on', root);
    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      btn.disabled = true;
      Sound.switchClick();
      startTimer();
      btn.textContent = '*click*';
      $('#dark-whisper', root).textContent = 'Nothing happened.';
      $('#dark-whisper2', root).textContent = 'A notice slides under the door: "Light requires a Licence. Please take a token."';
      later(function () { goTo(1); }, 1500);
    });
  }

  /* ---------------------------------------------------------
     STEP 2: Token
     --------------------------------------------------------- */
  function sceneToken() {
    setSceneKind('office');
    const root = mount(
      '<div class="scene scene-enter">' +
        '<div class="token-wrap">' +
          '<div class="token-slip">' +
            '<div class="t-head">DEPT. OF ILLUMINATION<br>QUEUE MANAGEMENT SYSTEM</div>' +
            '<div class="t-label">Your token</div>' +
            '<div class="t-num" data-slot="token"></div>' +
            '<div class="t-foot">Keep this slip safe. Lost slips must be reported on Form 12-L (requires a token).</div>' +
          '</div>' +
          '<div class="serving">' +
            '<div class="s-label">Now serving</div>' +
            '<div class="led" id="led">3</div>' +
            '<div class="s-note" id="s-note">Estimated wait: 3 hours</div>' +
          '</div>' +
        '</div>' +
        '<div class="actions">' +
          '<button type="button" class="btn btn-primary btn-big" id="btn-token-next" disabled>Please wait for your number&hellip;</button>' +
        '</div>' +
        '<p class="next-hint" id="token-hint">Patience is mandatory. Impatience requires Form 3-P.</p>' +
      '</div>'
    );
    fillSlots(root, displayValues());
    const led = $('#led', root);
    const note = $('#s-note', root);
    const btn = $('#btn-token-next', root);

    function show(n, text, kind) {
      led.textContent = fmtNum(n);
      led.classList.remove('back', 'mine');
      if (kind) led.classList.add(kind);
      restartAnim(led, 'tick');
      if (text) note.textContent = text;
      if (kind === 'back') Sound.backTick();
      else if (kind === 'mine') Sound.winBeep();
      else Sound.tick();
    }

    const seq = [
      [900, 4, 'Estimated wait: 4 hours'],
      [1700, 5, 'Estimated wait: 5 hours'],
      [2500, 6, 'Estimated wait: 6 hours'],
      [3500, 5, 'Correction. Token 6 was not ready.', 'back'],
      [4500, 6, 'Estimated wait: recalculating…'],
      [5300, 7, 'Estimated wait: yes.']
    ];
    seq.forEach(function (s) { later(function () { show(s[1], s[2], s[3]); }, s[0]); });
    later(function () {
      show(S.token, 'Oh. It’s you. Please collect Form 7-B.', 'mine');
      btn.disabled = false;
      btn.innerHTML = 'Collect Form 7-B &rarr;';
      btn.classList.add('pulse');
      $('#token-hint', root).textContent = 'Your number has been called. Do not celebrate yet.';
    }, 6200);

    btn.addEventListener('click', function () { if (!btn.disabled) goTo(2); });
  }

  /* ---------------------------------------------------------
     STEP 3: Form 7-B
     --------------------------------------------------------- */
  const INKS = {
    black: { label: 'Black', colour: '#151515' },
    blue: { label: 'Blue', colour: '#1d3f9a' },
    red: { label: 'Red', colour: '#b3201b' },
    green: { label: 'Green', colour: '#2c6e2f' }
  };

  function sceneForm() {
    setSceneKind('office');
    let inkButtons = '';
    Object.keys(INKS).forEach(function (k) {
      inkButtons += '<button type="button" class="ink-btn" data-ink="' + k + '" aria-pressed="false">' +
        '<span class="ink-bottle" style="--c:' + INKS[k].colour + '"></span>' + INKS[k].label + '</button>';
    });
    const root = mount(
      '<div class="scene scene-enter">' +
        '<form class="paper coffee tilt-l" id="form7b" novalidate autocomplete="off">' +
          '<div class="form-no">FORM 7-B (REVISED 1987, REVISED AGAIN 1988)</div>' +
          '<h2 class="doc-title">Form 7-B</h2>' +
          '<p class="doc-sub">Application for Temporary Visual Access to Light (Domestic). Fields marked * are mandatory. Fields not marked * are also mandatory.</p>' +
          '<div class="form-grid">' +
            '<div class="field"><label for="f-name">Name of applicant *</label>' +
              '<input type="text" id="f-name" maxlength="32" placeholder="As per your birth"></div>' +
            '<div class="field"><label for="f-father">Father’s name</label>' +
              '<input type="text" id="f-father" maxlength="32" placeholder="Required for light"></div>' +
            '<div class="field full"><label for="f-reason">Reason for wanting to see *</label>' +
              '<input type="text" id="f-reason" maxlength="60" placeholder="e.g. To find the light switch">' +
              '<span class="help">Attach separate sheet if reason exceeds one line. Separate sheets are not accepted.</span></div>' +
            '<div class="field full"><span class="label" id="ink-label">Ink colour *</span>' +
              '<div class="ink-options" role="group" aria-labelledby="ink-label">' + inkButtons + '</div></div>' +
          '</div>' +
          '<div class="remark" id="form-remark"></div>' +
          '<div class="form-foot">' +
            '<span class="small">By submitting, you agree that the Department may lose this form.</span>' +
            '<button type="submit" class="btn btn-primary btn-big" id="btn-form-submit">Submit Form 7-B</button>' +
          '</div>' +
        '</form>' +
      '</div>'
    );
    const form = $('#form7b', root);
    const fName = $('#f-name', root);
    const fFather = $('#f-father', root);
    const fReason = $('#f-reason', root);
    const remark = $('#form-remark', root);
    const submitBtn = $('#btn-form-submit', root);
    const inkBtns = root.querySelectorAll('.ink-btn');
    let done = false;

    // Restore whatever is in state (empty on a fresh run).
    fName.value = S.name;
    fFather.value = S.father;
    fReason.value = S.reason;
    applyInk();

    let lastKey = 0;
    [[fName, 'name'], [fFather, 'father'], [fReason, 'reason']].forEach(function (pair) {
      pair[0].addEventListener('input', function () {
        S[pair[1]] = pair[0].value;
        pair[0].classList.remove('err');
        const now = performance.now();
        if (now - lastKey > 35) { Sound.key(); lastKey = now; }
      });
    });

    function applyInk() {
      inkBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-ink') === S.ink)); });
      const c = S.ink ? INKS[S.ink].colour : '';
      [fName, fFather, fReason].forEach(function (i) { i.style.color = c; });
    }
    inkBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        if (done) return;
        S.ink = b.getAttribute('data-ink');
        applyInk();
      });
    });

    function reject(stampSub, label, msg, focusEl) {
      addRejection();
      Sound.buzz();
      clearStamps(form);
      stampOn(form, 'Rejected', { sub: stampSub, x: '50%', y: '42%', rot: randInt(-16, -6), fade: 2000 });
      shake(form);
      setRemark(remark, label, msg);
      if (focusEl) { focusEl.classList.add('err'); }
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (done) return;
      S.name = fName.value;
      S.father = fFather.value;
      S.reason = fReason.value;
      if (!S.name.trim()) {
        reject('Incomplete', 'Remarks: Name missing.', ' Even darkness has a name. Please write yours.', fName);
      } else if (!S.father.trim()) {
        reject('Incomplete', 'Remarks: Father’s name missing.', ' The Department must know whose child is sitting in the dark.', fFather);
      } else if (!S.reason.trim()) {
        reject('Incomplete', 'Remarks: Reason missing.', ' "Wanting to see" is not a reason. Please write it anyway.', fReason);
      } else if (!S.ink) {
        reject('No ink', 'Remarks: Ink colour not selected.', ' Pens do not choose themselves. Select an ink colour.');
      } else if (S.ink === 'black') {
        reject('Black ink', 'Remarks: Black ink not accepted.', ' Black ink cannot be seen in the dark. Please choose another colour.');
      } else if (S.ink === 'red') {
        reject('Red ink', 'Remarks: Red ink is for officers only.', ' It is used for rejecting forms like this one. Try blue.');
      } else if (S.ink === 'green') {
        reject('Green ink', 'Remarks: Green ink is for senior officers.', ' You are not a senior officer. Try blue.');
      } else if (S.ink === 'blue' && !S.blueWarned) {
        S.blueWarned = true;
        reject('Wrong shade', 'Remarks: Wrong shade of blue.', ' Please select Blue again. Same blue, but more confidently.');
      } else {
        done = true;
        submitBtn.disabled = true;
        submitBtn.textContent = 'Accepted (provisionally)';
        clearStamps(form);
        stampOn(form, 'Received', { color: 'green', sub: 'Provisionally', x: '62%', y: '40%', rot: -9 });
        setRemark(remark, 'Remarks: Form 7-B accepted.', ' Next: attach a photograph of the darkness (Annexure-D).', true);
        later(function () { goTo(3); }, 1500);
      }
    });
  }

  /* ---------------------------------------------------------
     STEP 4: Photo of the darkness
     --------------------------------------------------------- */
  function scenePhoto() {
    setSceneKind('office');
    const root = mount(
      '<div class="scene scene-enter">' +
        '<div class="paper tilt-r" id="photo-paper">' +
          '<div class="form-no">ANNEXURE-D / FORM 7-B</div>' +
          '<h2 class="doc-title">Annexure-D</h2>' +
          '<p class="doc-sub">Attach one recent photograph of the darkness you wish to remove. Passport size. Darkness must be clearly visible.</p>' +
          '<div class="photo-row">' +
            '<div class="photo-frame" id="photo-frame"><div class="clip"></div>' +
              '<span id="photo-placeholder">PASTE<br>PHOTOGRAPH<br>OF DARKNESS<br>HERE<br><br>(35 &times; 45 mm)</span></div>' +
            '<div class="photo-side">' +
              '<p class="small">Instructions: Look straight at the darkness. Do not smile. The darkness should not smile either.</p>' +
              '<div class="actions" style="justify-content:flex-start;margin-top:10px">' +
                '<button type="button" class="btn pulse" id="btn-attach">' +
                  '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 12 V7 a4 4 0 0 1 8 0 v10 a6 6 0 0 1 -12 0 V9"/><path d="M12 8 v9 a2 2 0 0 1 -4 0 v-5"/></svg>' +
                  '<span id="attach-label">Attach Photo</span></button>' +
                '<button type="button" class="btn btn-primary" id="btn-photo-submit" disabled>Submit Annexure-D</button>' +
              '</div>' +
              '<div class="scan-bar" id="scan-bar" hidden><span></span></div>' +
              '<p class="next-hint" id="photo-hint" style="text-align:left">Next: attach your photograph.</p>' +
              '<div class="remark" id="photo-remark"></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
    const paper = $('#photo-paper', root);
    const frame = $('#photo-frame', root);
    const placeholder = $('#photo-placeholder', root);
    const attach = $('#btn-attach', root);
    const attachLabel = $('#attach-label', root);
    const submit = $('#btn-photo-submit', root);
    const scan = $('#scan-bar', root);
    const hint = $('#photo-hint', root);
    const remark = $('#photo-remark', root);
    let busy = false;
    let shots = 0;
    let done = false;

    attach.addEventListener('click', function () {
      if (busy || done || attach.disabled) return;
      busy = true;
      attach.disabled = true;
      attach.classList.remove('pulse');
      hint.textContent = S.photoRejected ? 'Capturing extra darkness…' : 'Capturing darkness…';
      scan.hidden = false;
      const bar = scan.firstElementChild;
      bar.style.transition = 'none';
      bar.style.width = '0';
      void bar.offsetWidth;
      bar.style.transition = '';
      bar.style.width = '100%';
      Sound.whoosh();
      later(function () {
        busy = false;
        scan.hidden = true;
        shots += 1;
        camFlash();
        Sound.shutter();
        placeholder.hidden = true;
        const old = frame.querySelector('.dark-photo');
        if (old) old.remove();
        const photo = document.createElement('div');
        photo.className = 'dark-photo' + (S.photoRejected ? ' darker' : '');
        const cap = document.createElement('div');
        cap.className = 'cap';
        cap.textContent = S.photoRejected ? 'IMG_DARK_0002_FINAL_final(2).jpg' : 'IMG_DARK_0001.jpg';
        photo.appendChild(cap);
        frame.appendChild(photo);
        S.photoTaken = true;
        attachLabel.textContent = 'Photo attached';
        submit.disabled = false;
        submit.classList.add('pulse');
        hint.textContent = 'Next: submit Annexure-D.';
      }, 1100);
    });

    submit.addEventListener('click', function () {
      if (submit.disabled || done) return;
      submit.disabled = true;
      submit.classList.remove('pulse');
      clearStamps(paper);
      if (!S.photoRejected) {
        S.photoRejected = true;
        addRejection();
        Sound.buzz();
        stampOn(paper, 'Rejected', { sub: 'Not dark enough', x: '50%', y: '50%', rot: -10, fade: 1500 });
        shake(paper);
        setRemark(remark, 'Remarks: Darkness not clearly visible.', ' We can see some grey in it. Please retake with darker darkness.');
        attach.disabled = false;
        attach.classList.add('pulse');
        attachLabel.textContent = 'Retake Photo (Extra Dark Mode)';
        hint.textContent = 'Next: retake the photograph.';
      } else {
        done = true;
        stampOn(paper, 'Verified', { color: 'green', sub: 'Very dark', x: '58%', y: '48%', rot: -8 });
        setRemark(remark, 'Remarks: Darkness verified.', ' Extremely dark. Excellent work. Please proceed to Counter 1.', true);
        hint.textContent = 'Walking you to Counter 1…';
        later(function () { goTo(4); }, 1600);
      }
    });
  }

  /* ---------------------------------------------------------
     Clerk drawing (shared by both counters)
     --------------------------------------------------------- */
  const CLERK_SVG =
    '<svg class="clerk" viewBox="0 0 170 160" aria-hidden="true">' +
      '<path class="shirt" d="M12 160 C18 112 48 102 85 102 C122 102 152 112 158 160 Z"/>' +
      '<path class="line" d="M85 104 v56" style="stroke:#a49d86;stroke-width:2"/>' +
      '<rect class="skin" x="74" y="86" width="22" height="20"/>' +
      '<circle class="skin" cx="85" cy="62" r="33"/>' +
      '<path class="hair" d="M52 60 C50 28 120 28 118 60 C110 42 60 42 52 60 Z"/>' +
      '<circle class="glass" cx="72" cy="62" r="10"/><circle class="glass" cx="98" cy="62" r="10"/>' +
      '<path class="line" d="M82 62 h6"/>' +
      '<path class="line" d="M71 79 q14 -7 28 0"/>' +
      '<path class="line" d="M78 88 h14"/>' +
    '</svg>';

  /* ---------------------------------------------------------
     STEP 5a: Counter 1
     --------------------------------------------------------- */
  function sceneCounter1() {
    setSceneKind('office');
    const root = mount(
      '<div class="scene scene-enter">' +
        '<div class="counter-booth">' +
          '<div class="counter-sign">COUNTER 1</div>' +
          '<div class="counter-window">' + CLERK_SVG + '<div class="grille"></div><div class="hole"></div></div>' +
          '<div class="speech" id="c1-speech">&hellip;</div>' +
          '<div class="actions"><button type="button" class="btn btn-primary btn-big pulse" id="btn-to-c3">Walk to Counter 3 &rarr;</button></div>' +
        '</div>' +
      '</div>'
    );
    const speech = $('#c1-speech', root);
    later(function () {
      speech.textContent = 'Light? Not here. Counter 3.';
      const sub = document.createElement('span');
      sub.className = 'sub';
      sub.textContent = 'Counter 1 only deals with Counter 1 matters.';
      speech.appendChild(sub);
      Sound.key();
    }, 600);
    $('#btn-to-c3', root).addEventListener('click', function () { goTo(5); });
  }

  /* ---------------------------------------------------------
     STEP 5b: Counter 3 on chai break
     --------------------------------------------------------- */
  function sceneChai() {
    setSceneKind('office');
    const root = mount(
      '<div class="scene scene-enter">' +
        '<div class="counter-booth">' +
          '<div class="counter-sign c3">COUNTER 3</div>' +
          '<div class="counter-window">' + CLERK_SVG + '<div class="grille"></div><div class="hole"></div>' +
            '<div class="shutter" id="shutter">' +
              '<div class="break-sign"><div class="bs-title">ON CHAI BREAK</div>' +
              '<div class="bs-time" id="chai-time">00:04</div>' +
              '<div class="bs-note" id="chai-note">Back in a moment</div></div>' +
            '</div>' +
            '<svg class="chai" viewBox="0 0 54 70" aria-hidden="true">' +
              '<path class="steam" d="M18 26 q-4 -6 0 -12 q4 -6 0 -12"/>' +
              '<path class="steam s2" d="M27 26 q-4 -6 0 -12 q4 -6 0 -12"/>' +
              '<path class="steam s3" d="M36 26 q-4 -6 0 -12 q4 -6 0 -12"/>' +
              '<path class="cup" d="M8 32 h36 l-4 34 h-28 z"/>' +
              '<ellipse class="tea" cx="26" cy="33" rx="17" ry="3"/>' +
              '<path class="cup" d="M43 38 q10 2 7 12 q-3 6 -9 5" style="fill:none"/>' +
            '</svg>' +
          '</div>' +
          '<div class="actions">' +
            '<button type="button" class="btn" id="btn-bell">Ring Bell</button>' +
            '<button type="button" class="btn btn-primary btn-big" id="btn-approach" disabled>Counter 3 reopens in 0:04</button>' +
          '</div>' +
          '<p class="next-hint" id="chai-hint">Please wait. Chai cannot be rushed.</p>' +
        '</div>' +
      '</div>'
    );
    const timeEl = $('#chai-time', root);
    const noteEl = $('#chai-note', root);
    const shutter = $('#shutter', root);
    const approach = $('#btn-approach', root);
    const hint = $('#chai-hint', root);
    const bell = $('#btn-bell', root);
    let t = 4;
    let restarted = false;
    let open = false;

    announce('Counter 3 staff are on a well-deserved chai break.');

    const iv = every(function () {
      t -= 1;
      if (t <= 0 && !restarted) {
        restarted = true;
        t = 4;
        noteEl.textContent = 'Second cup ordered.';
        hint.textContent = 'Timer restarted. A second cup has been ordered.';
        Sound.buzz();
        shake(timeEl.parentElement);
      } else if (t <= 0) {
        clearInterval(iv);
        t = 0;
        open = true;
        shutter.classList.add('open');
        Sound.ding();
        approach.disabled = false;
        approach.innerHTML = 'Approach Counter 3 &rarr;';
        approach.classList.add('pulse');
        hint.textContent = 'Counter 3 is now open. Probably.';
      } else {
        Sound.tick();
      }
      timeEl.textContent = '00:0' + t;
      if (!open) approach.textContent = 'Counter 3 reopens in 0:0' + t;
    }, 1000);

    const bellReplies = [
      'Bell rung. Chai remains unaffected.',
      'The bell is decorative.',
      'Shhh. Chai is being enjoyed.',
      'Bell complaints go to the Complaint Box.'
    ];
    let bi = 0;
    bell.addEventListener('click', function () {
      Sound.ding();
      if (!open) hint.textContent = bellReplies[bi++ % bellReplies.length];
      else hint.textContent = 'Counter 3 is open. You can stop ringing now.';
    });
    approach.addEventListener('click', function () { if (!approach.disabled) goTo(6); });
  }

  /* ---------------------------------------------------------
     STEP 6: Photocopy please. No photocopies.
     --------------------------------------------------------- */
  function scenePhotocopy() {
    setSceneKind('office');
    const root = mount(
      '<div class="scene scene-enter">' +
        '<div class="paper coffee" id="copy-paper">' +
          '<div class="form-no">COUNTER 3 / DOCUMENT VERIFICATION</div>' +
          '<h2 class="doc-title">Counter 3</h2>' +
          '<div class="speech" id="c3-speech" style="margin:22px auto 6px">Ah, Form 7-B. Kindly submit one photocopy of Form 7-B.<span class="sub">Must be attested. Attestation must also be photocopied.</span></div>' +
          '<div class="copier-area">' +
            '<div class="copier" id="copier">' +
              '<div class="copy-out" id="copy-out"><span>COPY</span></div>' +
              '<div class="lid"></div><div class="glass-light"></div>' +
              '<div class="body"><div class="panel"></div><div class="tray"></div><div class="brand-plate">DUPLICATOR-80</div></div>' +
            '</div>' +
            '<div class="actions" style="flex-direction:column;align-items:stretch">' +
              '<button type="button" class="btn pulse" id="btn-make-copy">Make Photocopy (Rs. 10)</button>' +
              '<button type="button" class="btn btn-primary" id="btn-submit-copy" disabled>Submit Photocopy</button>' +
              '<button type="button" class="btn btn-primary" id="btn-submit-original" hidden>Submit Original Form 7-B</button>' +
            '</div>' +
          '</div>' +
          '<p class="next-hint" id="copy-hint">Next: make a photocopy.</p>' +
          '<div class="remark" id="copy-remark"></div>' +
        '</div>' +
      '</div>'
    );
    const paper = $('#copy-paper', root);
    const copier = $('#copier', root);
    const out = $('#copy-out', root);
    const makeBtn = $('#btn-make-copy', root);
    const subCopy = $('#btn-submit-copy', root);
    const subOrig = $('#btn-submit-original', root);
    const hint = $('#copy-hint', root);
    const remark = $('#copy-remark', root);
    const speech = $('#c3-speech', root);
    let done = false;

    function say(main, sub) {
      speech.textContent = main;
      if (sub) {
        const s = document.createElement('span');
        s.className = 'sub';
        s.textContent = sub;
        speech.appendChild(s);
      }
    }

    makeBtn.addEventListener('click', function () {
      if (makeBtn.disabled) return;
      makeBtn.disabled = true;
      makeBtn.classList.remove('pulse');
      makeBtn.textContent = 'Photocopying…';
      hint.textContent = 'The machine is warming up. It has been warming up since 1994.';
      copier.classList.add('copying');
      Sound.whir();
      later(function () {
        copier.classList.remove('copying');
        restartAnim(out, 'out');
        makeBtn.textContent = 'Photocopy made';
        subCopy.disabled = false;
        subCopy.classList.add('pulse');
        hint.textContent = 'Next: submit the photocopy.';
      }, 2450);
    });

    subCopy.addEventListener('click', function () {
      if (subCopy.disabled) return;
      subCopy.disabled = true;
      subCopy.classList.remove('pulse');
      addRejection();
      Sound.buzz();
      clearStamps(paper);
      stampOn(paper, 'Rejected', { sub: 'Photocopy', x: '50%', y: '46%', rot: -11, fade: 1500 });
      shake(paper);
      say('A photocopy? Photocopies not accepted.', 'Why would anyone accept a photocopy? Original, please.');
      setRemark(remark, 'Remarks: Photocopies not accepted.', ' Original Form 7-B required.');
      subOrig.hidden = false;
      subOrig.classList.add('pulse');
      hint.textContent = 'Next: submit the original Form 7-B.';
    });

    subOrig.addEventListener('click', function () {
      if (done) return;
      done = true;
      subOrig.disabled = true;
      subOrig.classList.remove('pulse');
      clearStamps(paper);
      stampOn(paper, 'Received', { color: 'green', sub: 'Original', x: '60%', y: '46%', rot: -7 });
      say('Original received.', 'We will now photocopy it for our records.');
      setRemark(remark, 'Remarks: Original accepted.', ' File forwarded to the Senior Officer for signature.', true);
      hint.textContent = 'Forwarding file upstairs…';
      later(function () { goTo(7); }, 1700);
    });
  }

  /* ---------------------------------------------------------
     STEP 7: Senior officer signature (the button runs away)
     --------------------------------------------------------- */
  function sceneSignature() {
    setSceneKind('office');
    const root = mount(
      '<div class="scene scene-enter">' +
        '<div class="paper tilt-l" id="sig-paper">' +
          '<div class="form-no">FILE <span data-slot="fileno"></span></div>' +
          '<h2 class="doc-title">Senior Officer Signature Required</h2>' +
          '<p class="doc-sub">The Senior Officer is on seat. Please request a signature.</p>' +
          '<div class="arena" id="arena">' +
            '<button type="button" class="btn btn-primary btn-big dodge-btn" id="btn-sign">Request Signature</button>' +
            '<div class="officer-desk">SENIOR OFFICER (ON SEAT)</div>' +
          '</div>' +
          '<div class="dodge-status" id="dodge-status">Click the button to request a signature.</div>' +
          '<div class="sig-line"><span class="lbl">Signature of Senior Officer:</span>' +
            '<div class="sig-box" id="sig-box"><svg viewBox="0 0 220 52" aria-hidden="true">' +
              '<path d="M4 38 C14 6 22 6 24 30 C26 48 34 20 42 14 C50 8 44 44 56 36 C66 30 70 12 78 22 C84 30 80 42 92 34 C104 26 108 14 118 26 C124 34 130 40 140 30 C150 20 158 28 170 24 C182 20 196 30 214 18"/>' +
            '</svg></div></div>' +
        '</div>' +
      '</div>'
    );
    fillSlots(root, displayValues());
    const arena = $('#arena', root);
    const btn = $('#btn-sign', root);
    const status = $('#dodge-status', root);
    const sigBox = $('#sig-box', root);
    const excuses = [
      'The officer is busy.',
      'The officer has stepped out for a moment.',
      'The officer is on an important phone call.',
      'The officer is looking for his pen.',
      'The officer is reviewing whether to review it.'
    ];
    let lastDodgeAt = 0;
    let suppressClickUntil = 0;
    let signed = false;

    function placeAt(x, y) {
      btn.style.left = Math.round(x) + 'px';
      btn.style.top = Math.round(y) + 'px';
    }
    function bounds() {
      return {
        w: arena.clientWidth,
        h: arena.clientHeight - 36, // keep clear of the desk
        bw: btn.offsetWidth,
        bh: btn.offsetHeight
      };
    }
    function centre() {
      const b = bounds();
      placeAt((b.w - b.bw) / 2, Math.max(8, (b.h - b.bh) / 2));
    }
    centre();
    sigScene.clamp = function () {
      if (S.step !== 7) return;
      const b = bounds();
      const x = Math.min(Math.max(8, parseFloat(btn.style.left) || 0), Math.max(8, b.w - b.bw - 8));
      const y = Math.min(Math.max(8, parseFloat(btn.style.top) || 0), Math.max(8, b.h - b.bh));
      placeAt(x, y);
    };

    function dodge(clientX, clientY) {
      const now = performance.now();
      if (now - lastDodgeAt < 180) return;
      lastDodgeAt = now;
      S.dodges += 1;
      const r = arena.getBoundingClientRect();
      const b = bounds();
      const cur = { x: parseFloat(btn.style.left) || 0, y: parseFloat(btn.style.top) || 0 };
      const avoid = clientX == null
        ? { x: cur.x + b.bw / 2, y: cur.y + b.bh / 2 }
        : { x: clientX - r.left, y: clientY - r.top };
      const maxX = Math.max(8, b.w - b.bw - 8);
      const maxY = Math.max(8, b.h - b.bh);
      let best = null;
      let bestDist = -1;
      for (let i = 0; i < 24; i++) {
        const x = rand(8, maxX);
        const y = rand(8, maxY);
        const dist = Math.hypot(x + b.bw / 2 - avoid.x, y + b.bh / 2 - avoid.y);
        if (dist > bestDist) { best = { x: x, y: y }; bestDist = dist; }
        if (dist > 200) break;
      }
      placeAt(best.x, best.y);
      Sound.whoosh();
      status.textContent = excuses[Math.min(S.dodges, excuses.length) - 1] + ' (Attempt ' + S.dodges + ' of ' + MAX_DODGES + ')';
      if (S.dodges >= MAX_DODGES) {
        later(function () {
          btn.classList.add('tired');
          btn.textContent = 'Fine. Sign It.';
          status.textContent = 'The officer is too tired to run. Click to get your signature.';
          sigScene.clamp();
        }, 260);
      }
    }

    btn.addEventListener('pointerenter', function (e) {
      if (e.pointerType === 'mouse' && S.dodges < MAX_DODGES && !signed) dodge(e.clientX, e.clientY);
    });
    btn.addEventListener('pointerdown', function (e) {
      if (S.dodges < MAX_DODGES && !signed) {
        e.preventDefault();
        suppressClickUntil = performance.now() + 450;
        dodge(e.clientX, e.clientY);
      }
    });
    btn.addEventListener('click', function () {
      if (signed) return;
      if (performance.now() < suppressClickUntil) return;
      if (S.dodges < MAX_DODGES) { dodge(null, null); return; }
      signed = true;
      btn.disabled = true;
      btn.hidden = true;
      sigBox.classList.add('signed');
      Sound.scribble();
      status.textContent = 'Signed. Reluctantly. Sending file for approval…';
      later(function () { goTo(8); }, 1400);
    });
  }
  const sigScene = { clamp: function () {} };
  window.addEventListener('resize', function () { sigScene.clamp(); });

  /* ---------------------------------------------------------
     STEP 8: APPROVED
     --------------------------------------------------------- */
  function sceneApproved() {
    setSceneKind('office');
    const root = mount(
      '<div class="scene scene-enter">' +
        '<div class="file-cover" id="file-cover">' +
          '<div class="tag-strip"></div>' +
          '<div class="file-label">' +
            '<div><b>File No.</b> <span class="val" data-slot="fileno"></span></div>' +
            '<div><b>Applicant</b> <span class="val" data-slot="name"></span></div>' +
            '<div><b>Father’s name</b> <span class="val" data-slot="father"></span></div>' +
            '<div><b>Reason to see</b> <span class="val" data-slot="reason"></span></div>' +
            '<div><b>Ink</b> <span class="val">Blue (correct shade, eventually)</span></div>' +
            '<div><b>Darkness</b> <span class="val">Verified (very dark)</span></div>' +
            '<div><b>Signature</b> <span class="val">Obtained after ' + MAX_DODGES + ' escapes</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="actions"><button type="button" class="btn btn-apply btn-big" id="btn-switch" disabled>Awaiting final stamp&hellip;</button></div>' +
        '<p class="next-hint" id="approve-hint">The Under Secretary is lifting the stamp.</p>' +
      '</div>'
    );
    fillSlots(root, displayValues());
    const cover = $('#file-cover', root);
    const btn = $('#btn-switch', root);
    later(function () {
      stampOn(cover, 'Approved', { extra: 'approved', sub: 'Department of Illumination', x: '50%', y: '50%', rot: -14, big: true });
      restartAnim(appEl, 'big-shake');
      $('#approve-hint', root).textContent = 'Congratulations. You may now flip the switch.';
    }, 700);
    later(function () {
      btn.disabled = false;
      btn.innerHTML = 'Flip the Switch';
      btn.classList.add('pulse');
    }, 1500);
    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      btn.disabled = true;
      Sound.switchClick();
      goTo(9);
    });
  }

  /* ---------------------------------------------------------
     STEP 9: LIGHT (exactly 3 seconds)
     --------------------------------------------------------- */
  function sceneLight() {
    setSceneKind('light');
    mount(
      '<div class="scene light-scene scene-enter">' +
        '<div class="rays"></div>' +
        '<svg class="lit-bulb" viewBox="0 0 120 200" aria-hidden="true">' +
          '<line class="cord" x1="60" y1="0" x2="60" y2="80"/>' +
          '<rect class="base" x="46" y="80" width="28" height="24" rx="3"/>' +
          '<path class="glass" d="M60 102 c-30 0 -46 22 -46 46 c0 22 16 32 22 48 h48 c6 -16 22 -26 22 -48 c0 -24 -16 -46 -46 -46 z"/>' +
          '<path class="fil" d="M48 150 l6 -14 l6 14 l6 -14 l6 14"/>' +
        '</svg>' +
        '<h1 class="light-title">LIGHT!</h1>' +
        '<p class="light-sub">Licence valid for 3 seconds. Enjoy responsibly.</p>' +
        '<div class="licence-bar"><span></span></div>' +
      '</div>'
    );
    confetti();
    Sound.fanfare();
    later(function () { goTo(10); }, 3000);
  }

  /* ---------------------------------------------------------
     STEP 10: Licence expired + certificate
     --------------------------------------------------------- */
  function sceneExpired() {
    setSceneKind('dark');
    Sound.powerDown();
    const root = mount(
      '<div class="scene expired-scene scene-enter">' +
        '<div class="expired-head" id="expired-head"></div>' +
        '<p class="expired-msg">Your 3-second Light Licence has expired. The room is dark again. Renewal requires a fresh application.</p>' +
        '<div class="certificate" id="certificate">' +
          '<div class="c-dept">Department of Illumination &bull; Directorate of Switches</div>' +
          '<h2>Certified: You Saw Light for 3 Seconds</h2>' +
          '<div class="c-main">This is to certify that</div>' +
          '<div class="c-name" data-slot="name"></div>' +
          '<table>' +
            '<tr><td>Time wasted</td><td data-slot="time"></td></tr>' +
            '<tr><td>Forms rejected</td><td data-slot="rejects"></td></tr>' +
            '<tr><td>Token number</td><td data-slot="token"></td></tr>' +
            '<tr><td>Light enjoyed</td><td>3.0 seconds</td></tr>' +
            '<tr><td>Attempt</td><td data-slot="run"></td></tr>' +
          '</table>' +
          '<div class="c-foot">' +
            '<div class="c-sig">Under Secretary (Switches)</div>' +
            '<div class="c-seal">DEPT. OF<br>ILLUMI-<br>NATION</div>' +
            '<div class="c-sig">Valid until: just now</div>' +
          '</div>' +
        '</div>' +
        '<div class="actions">' +
          '<button type="button" class="btn btn-apply btn-big pulse" id="btn-apply">Apply Again</button>' +
          '<button type="button" class="btn btn-ghost" id="btn-print">Print Certificate</button>' +
        '</div>' +
      '</div>'
    );
    fillSlots(root, displayValues());
    later(function () {
      stampOn($('#expired-head', root), 'Licence Expired', { x: '50%', y: '50%', rot: -6 });
    }, 250);
    $('#btn-apply', root).addEventListener('click', applyAgain);
    $('#btn-print', root).addEventListener('click', function () { window.print(); });
  }

  /* ---------------------------------------------------------
     Complaint Box (paper shredder)
     --------------------------------------------------------- */
  const modal = $('#complaint-modal');
  const cWrite = $('#complaint-write');
  const cText = $('#complaint-text');
  const cScene = $('#shredder-scene');
  const cPaper = $('#complaint-paper');
  const cPaperText = $('#complaint-paper-text');
  const cShredder = cScene.querySelector('.shredder');
  const cStrips = $('#strips');
  const cDone = $('#shred-done');
  const cActions = $('#shred-actions');
  const cSubmit = $('#complaint-submit');
  let modalTimers = [];
  let lastFocus = null;

  function clearModalTimers() {
    modalTimers.forEach(clearTimeout);
    modalTimers = [];
  }
  function resetComplaintUI() {
    clearModalTimers();
    cWrite.hidden = false;
    cScene.hidden = true;
    cDone.hidden = true;
    cActions.hidden = true;
    cText.value = '';
    cSubmit.disabled = false;
    cPaper.classList.remove('feeding');
    cShredder.classList.remove('running');
    cStrips.textContent = '';
  }
  function openComplaint() {
    lastFocus = document.activeElement;
    resetComplaintUI();
    modal.hidden = false;
    setTimeout(function () { cText.focus(); }, 30);
  }
  function closeComplaint() {
    if (modal.hidden) return;
    resetComplaintUI();
    modal.hidden = true;
    if (lastFocus && document.contains(lastFocus) && typeof lastFocus.focus === 'function') {
      try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
  }
  function submitComplaint() {
    if (cSubmit.disabled) return;
    cSubmit.disabled = true;
    S.complaints += 1;
    const text = cText.value.trim() || 'I just want to turn on a light.';
    cPaperText.textContent = text;
    cWrite.hidden = true;
    cScene.hidden = false;
    cDone.hidden = true;
    cActions.hidden = true;
    cStrips.textContent = '';
    modalTimers.push(setTimeout(function () {
      restartAnim(cPaper, 'feeding');
      cShredder.classList.add('running');
      Sound.shred();
      for (let i = 0; i < 14; i++) {
        const s = document.createElement('i');
        s.style.left = (8 + i * 11) + 'px';
        s.style.setProperty('--delay', (0.35 + Math.random() * 1.1).toFixed(2) + 's');
        s.style.setProperty('--r', rand(-25, 25).toFixed(0) + 'deg');
        s.style.setProperty('--fall', rand(92, 125).toFixed(0) + 'px');
        cStrips.appendChild(s);
      }
    }, 250));
    modalTimers.push(setTimeout(function () {
      cShredder.classList.remove('running');
      cDone.firstChild.textContent = 'Complaint #' + S.complaints + ' processed. Thank you for your valuable feedback.';
      cDone.hidden = false;
      cActions.hidden = false;
      $('#complaint-close').focus();
    }, 2250));
  }

  $('#btn-complaint').addEventListener('click', openComplaint);
  $('#complaint-close').addEventListener('click', closeComplaint);
  $('#complaint-close-x').addEventListener('click', closeComplaint);
  $('#complaint-again').addEventListener('click', function () {
    resetComplaintUI();
    cText.focus();
  });
  cSubmit.addEventListener('click', submitComplaint);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeComplaint(); });
  let lastComplaintKey = 0;
  cText.addEventListener('input', function () {
    const now = performance.now();
    if (now - lastComplaintKey > 35) { Sound.key(); lastComplaintKey = now; }
  });

  /* ---------------------------------------------------------
     Mute
     --------------------------------------------------------- */
  muteBtn.addEventListener('click', function () {
    const m = !Sound.isMuted();
    Sound.setMuted(m);
    muteBtn.setAttribute('aria-pressed', String(m));
    muteLabel.textContent = m ? 'Muted' : 'Sound On';
  });

  /* ---------------------------------------------------------
     Global input: audio unlock, button clicks, presenter key
     --------------------------------------------------------- */
  function unlockAudio() { Sound.unlock(); }
  document.addEventListener('pointerdown', unlockAudio, { passive: true });
  document.addEventListener('keydown', unlockAudio);

  document.addEventListener('click', function (e) {
    const b = e.target.closest && e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.classList.contains('dodge-btn') || b.id === 'btn-on' || b.id === 'btn-switch' || b.id === 'btn-mute') return;
    Sound.click();
  }, true);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !modal.hidden) { closeComplaint(); return; }
    if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'N' || e.key === 'n')) {
      const t = e.target;
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      if (typing) return; // let people type capital N in their names
      e.preventDefault();
      if (!modal.hidden) closeComplaint();
      nextStep();
    }
  });

  /* ---------------------------------------------------------
     Boot
     --------------------------------------------------------- */
  freshState(FIRST_TOKEN, 1);
  statTime.textContent = formatTime(0);
  updateRejectsHud();
  goTo(0);
  scheduleAnnouncements(7000);
})();
