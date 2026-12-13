/* =========================================================
   HumanVerify™ Enterprise
   A very serious verification flow for a very small setting.

   Layout of this file:
     1. CONFIG (every feature can be switched off here)
     2. Utilities (timers scoped to the current step, DOM helper)
     3. Audio: sound effects (Web Audio) + narrator (speechSynthesis)
     4. Toasts, SOC ticker, idle banner
     5. Humanity Score meter (with live reasons, idle + rage detection)
     6. Kevin from Compliance (fake support chat)
     7. Optional Gemini integration (always falls back)
     8. Camera + fake AI reasoning panel
     9. Step engine (goToStep / nextStep / pass / reject)
    10. Steps: one function per step
    11. Steps array (add, remove or reorder steps here)
    12. Start screen, premium upsell, final screen, certificate, leaderboard, reset
    13. Autopilot demo
    14. Hotkeys, Konami code, tab title, boot
   ========================================================= */
'use strict';

/* =========================================================
   1. CONFIG
   ========================================================= */
const CONFIG = {
  // Optional. Leave empty for the 100% offline experience.
  // Never commit a real key to a public repository.
  GEMINI_API_KEY: "",
  GEMINI_MODEL: "gemini-2.5-flash-lite",
  AI_TIMEOUT_MS: 4000,
  START_SCORE: 87,

  // Switch any upgrade off instantly by setting it to false.
  features: {
    kevinChat: true,       // Kevin from Compliance support chat
    narratorVoice: true,   // robotic voice reads rejections (speechSynthesis)
    soundEffects: true,    // buzzer / ding / rising tone / typing clicks (Web Audio)
    socTicker: true,       // Security Operations Center ticker under the header
    toasts: true,          // random ambient toast notifications every 20-40s
    certificate: true,     // Certificate of Humanity on the final screen
    smartScore: true,      // score reasons, idle detection, rage-click detection
    dodgeButton: true,     // Toggle Dark Mode button dodges the cursor once
    aiReasoning: true,     // fake chain-of-thought panel during scans
    premiumUpsell: true,   // Premium modal around step 5
    tabTitle: true,        // "Come back, human" tab title gag
    systemDarkToast: true, // toast if the OS already uses dark mode
    trustedBy: true,       // fictional "Trusted by" logo strip
    autopilot: true,       // hotkey A: self-running demo
    leaderboard: true,     // "Hall of Provisional Humans" (localStorage)
    konami: true,          // ↑↑↓↓←→←→BA easter egg

    // Upgrade 3: funny for the audience
    commentator: true,       // sports commentator voice (second voice, never overlaps the robot)
    rejectOverlay: true,     // giant full-screen REJECTED stamp + screen shake
    bigFace: true,           // camera steps: huge webcam with drifting fake AI labels
    applauseStep: true,      // new step: the audience claps to verify (mic or fake meter)
    attendanceStep: true,    // new step: 74% attendance, then 75.0001%
    cgpaStep: true,          // new step: enter your CGPA
    messFoodCaptcha: true,   // CAPTCHA becomes "Select all images containing mess food"
    studentCopy: true,       // extra Kevin / toast / ticker / commentator lines about student life
    gameShowFinale: true,    // drumroll + spotlight + "YOU ARE 41% HUMAN" reveal
    highlightReel: true,     // webcam snapshots at rejections, montage + certificate mugshot
    presentationHotkey: true // hotkey P toggles presentation mode
  },

  // Projector-friendly mode: bigger UI, no ticker/toasts, Kevin as subtitles. Toggle with P.
  presentationMode: true,
  PRESENTATION_SCALE: 1.3,

  AUTOPILOT_SPEED: 0.4,           // timing multiplier while autopilot runs
  AUTOPILOT_NAME: 'Esteemed Judge',
  TOAST_MIN_MS: 20000,
  TOAST_MAX_MS: 40000,
};
const on = name => !!(CONFIG.features && CONFIG.features[name]);

/* =========================================================
   2. Utilities
   ========================================================= */

const state = {
  screen: 'start',   // 'start' | 'step' | 'final'
  currentStep: -1,
  score: CONFIG.START_SCORE,
  locked: false,     // true once the current step has been passed
};

// Run statistics for the certificate.
const stats = { startTime: null, endTime: null, attempts: 0, rejections: 0, upsellShown: false };

// Every timer, interval and cleanup created by a step is tracked here
// so it can be cancelled when we leave that step (F / R / E hotkeys included).
let stepTimers = [];
let stepCleanups = [];
let scopeId = 0; // increments on every step change; async callbacks compare against it

/** Run fn, and log a warning instead of throwing if anything goes wrong. */
function safe(fn) {
  try { fn(); } catch (err) { console.warn('[HumanVerify] recovered:', err); }
}

/** setTimeout that is cancelled automatically when the step changes. */
function later(fn, ms) {
  const id = setTimeout(() => safe(fn), ms);
  stepTimers.push({ kind: 'timeout', id });
  return id;
}

/** setInterval that is cancelled automatically when the step changes. */
function every(fn, ms) {
  const id = setInterval(() => safe(fn), ms);
  stepTimers.push({ kind: 'interval', id });
  return id;
}

/** Register a cleanup function for the current step. */
function onCleanup(fn) { stepCleanups.push(fn); }

/** Cancel everything that belongs to the current step. */
function clearStepScope() {
  stepTimers.forEach(t => (t.kind === 'timeout' ? clearTimeout(t.id) : clearInterval(t.id)));
  stepTimers = [];
  const cleanups = stepCleanups;
  stepCleanups = [];
  cleanups.forEach(fn => safe(fn));
  scopeId++;
}

/** Promise that resolves after ms (not scoped; check scopeId afterwards). */
function wait(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

/** Scale a duration: autopilot runs everything a little faster. */
function dur(ms) { return autopilot.active ? Math.round(ms * CONFIG.AUTOPILOT_SPEED) : ms; }

const rand = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Random picker that never returns the same item twice in a row. */
function bag(items) {
  let last = null;
  return () => {
    let item = pick(items);
    if (items.length > 1) while (item === last) item = pick(items);
    last = item;
    return item;
  };
}

function fmtTime(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

/**
 * Tiny DOM helper.
 * el('button', { class: 'btn', text: 'Hi', onclick: fn }, [children])
 * Event handlers are wrapped in safe() so a bug can never freeze the demo.
 */
function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'html') node.innerHTML = value;
    else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2), e => safe(() => value(e)));
    } else node.setAttribute(key, value === true ? '' : value);
  }
  (Array.isArray(children) ? children : [children]).forEach(c => {
    if (c !== null && c !== undefined) node.append(c);
  });
  return node;
}

function button(text, variant, onclick, extra = {}) {
  return el('button', Object.assign({ type: 'button', class: `btn ${variant}`, text, onclick }, extra));
}

/** Keep sticky/fixed elements positioned under the (variable-height) header. */
function syncLayout() {
  const header = document.querySelector('.topbar');
  const soc = document.getElementById('soc');
  // getBoundingClientRect gives on-screen size, which matters when presentation mode zooms the header.
  const h = header ? Math.round(header.getBoundingClientRect().height) : 70;
  const socH = soc && on('socTicker') ? Math.round(soc.getBoundingClientRect().height) : 0;
  document.documentElement.style.setProperty('--header-h', h + 'px');
  document.documentElement.style.setProperty('--chrome-h', (h + socH) + 'px');
}
window.addEventListener('resize', () => safe(syncLayout));

/* =========================================================
   3. Audio
   Nothing plays until the first real user click or key press.
   ========================================================= */
const audio = { ctx: null, master: null, unlocked: false, muted: false };
try { audio.muted = localStorage.getItem('hv.muted') === '1'; } catch (_) { /* private mode */ }

function unlockAudio(e) {
  if (!e.isTrusted || audio.unlocked) return;
  audio.unlocked = true;
  if (!on('soundEffects')) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.9;
    audio.master.connect(audio.ctx.destination);
  } catch (_) {
    audio.ctx = null;
  }
}
document.addEventListener('pointerdown', unlockAudio, true);
document.addEventListener('keydown', unlockAudio, true);

/** One synthesized note with a quick envelope. */
function tone({ type = 'sine', freq = 440, to = null, start = 0, length = 0.2, gain = 0.15, attack = 0.005 }) {
  const ctx = audio.ctx;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + length);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
  osc.connect(g);
  g.connect(audio.master);
  osc.start(t0);
  osc.stop(t0 + length + 0.05);
}

const SFX = {
  // Harsh double buzzer.
  buzzer() {
    [0, 0.24].forEach(s => {
      tone({ type: 'square', freq: 92, start: s, length: 0.2, gain: 0.1 });
      tone({ type: 'sawtooth', freq: 97, start: s, length: 0.2, gain: 0.07 });
    });
  },
  // Tiny corporate ding.
  ding() {
    tone({ type: 'sine', freq: 1046.5, length: 0.5, gain: 0.09 });
    tone({ type: 'sine', freq: 1568, start: 0.09, length: 0.8, gain: 0.08 });
  },
  // Dramatic rising tone for the final screen.
  rise(seconds = 7) {
    tone({ type: 'triangle', freq: 110, to: 880, length: seconds, gain: 0.06, attack: 0.4 });
    tone({ type: 'sine', freq: 220, to: 1760, length: seconds, gain: 0.04, attack: 0.4 });
  },
  // Soft keyboard click for Kevin.
  type() {
    tone({ type: 'square', freq: rand(1800, 2600), length: 0.025, gain: 0.015, attack: 0.002 });
  },
  // Chat message pop.
  pop() {
    tone({ type: 'sine', freq: 660, to: 990, length: 0.12, gain: 0.06 });
  },
  // Final "thud" when dark mode is denied.
  thud() {
    tone({ type: 'sine', freq: 140, to: 50, length: 0.6, gain: 0.25 });
  },
  // Game-show drumroll that builds for `seconds`.
  drumroll(seconds = 3) {
    const step = 0.045;
    const n = Math.floor(seconds / step);
    for (let i = 0; i < n; i++) {
      noiseHit({ start: i * step, length: 0.05, gain: 0.04 + 0.16 * (i / n), filter: 'bandpass', freq: 1700 });
    }
  },
  // Cymbal crash + "ta-da" chord.
  reveal() {
    noiseHit({ start: 0, length: 1.6, gain: 0.22, filter: 'highpass', freq: 5000 });
    [523.3, 659.3, 784].forEach(f => tone({ type: 'triangle', freq: f, length: 0.18, gain: 0.07 }));
    [1046.5, 1318.5, 1568].forEach(f => tone({ type: 'triangle', freq: f, start: 0.2, length: 1.1, gain: 0.06 }));
  },
  // Low, ominous chord for the highlight reel.
  dramatic(seconds = 4) {
    [110, 130.8, 164.8].forEach(f => tone({ type: 'sawtooth', freq: f, length: seconds, gain: 0.035, attack: 0.3 }));
  },
};

/** Short filtered noise burst (drums, cymbals). */
let noiseBuf = null;
function noiseHit({ start = 0, length = 0.1, gain = 0.1, filter = 'bandpass', freq = 1500 }) {
  const ctx = audio.ctx;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.6), ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t0 = ctx.currentTime + start;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
  src.connect(f);
  f.connect(g);
  g.connect(audio.master);
  src.start(t0);
  src.stop(t0 + length + 0.05);
}

function sfx(name, arg) {
  if (!on('soundEffects') || !audio.ctx || audio.muted) return;
  safe(() => {
    if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
    SFX[name](arg);
  });
}

/* ---- Voices: flat robot narrator + sports commentator (speechSynthesis, offline voices preferred) ----
   Both go through say(), which uses the browser's own speech queue, so two voices never overlap.
   Important moments interrupt (cancel + speak); ambient lines only queue when the queue is short. */
const voiceCast = { robot: null, commentator: null };
function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  const all = window.speechSynthesis.getVoices() || [];
  const en = all.filter(v => /^en/i.test(v.lang));
  const local = en.filter(v => v.localService);
  voiceCast.robot = local.find(v => /david|mark|george|daniel|fred|alex/i.test(v.name)) || local[0] || en[0] || null;
  // A different voice for the commentator when one exists; otherwise same voice, different delivery.
  voiceCast.commentator = local.find(v => v !== voiceCast.robot && /zira|hazel|susan|samantha|karen|moira|tessa|heera|ravi/i.test(v.name))
    || local.find(v => v !== voiceCast.robot)
    || en.find(v => v !== voiceCast.robot)
    || voiceCast.robot;
}
if ('speechSynthesis' in window) {
  safe(pickVoice);
  window.speechSynthesis.onvoiceschanged = () => safe(pickVoice);
}

const speech = { gen: 0, pending: 0, lastCommentary: 0 };

function canSpeak() {
  return audio.unlocked && !audio.muted
    && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

/**
 * Speak a sequence of lines: [{ text, kind: 'robot' | 'commentator' }].
 * interrupt: true cancels whatever is playing; false only queues if at most one line is waiting.
 */
function say(lines, { interrupt = true } = {}) {
  const list = lines.filter(l => l && l.text && (l.kind === 'commentator' ? on('commentator') : on('narratorVoice')));
  if (!list.length || !canSpeak()) return;
  safe(() => {
    const ss = window.speechSynthesis;
    if (interrupt) { speech.gen++; speech.pending = 0; ss.cancel(); }
    else if (speech.pending > 1) return;
    const gen = speech.gen;
    list.forEach(line => {
      const u = new SpeechSynthesisUtterance(line.text);
      const commentator = line.kind === 'commentator';
      const v = commentator ? voiceCast.commentator : voiceCast.robot;
      if (v) u.voice = v;
      u.rate = commentator ? 1.15 : 0.85;
      u.pitch = commentator ? 1.1 : 0.6;
      u.volume = 1;
      const done = () => { if (gen === speech.gen) speech.pending = Math.max(0, speech.pending - 1); };
      u.onend = done;
      u.onerror = done;
      speech.pending++;
      ss.speak(u);
    });
  });
}

/** Robot narrator (system messages). */
function speak(text) { say([{ text, kind: 'robot' }]); }

function stopSpeech() {
  speech.gen++;
  speech.pending = 0;
  if ('speechSynthesis' in window) safe(() => window.speechSynthesis.cancel());
}

/* ---- Sports commentary lines ---- */
const SPOKEN_STEP_NAMES = {
  device: 'phone check', sincerity: 'smile test', captcha: 'image challenge', applause: 'applause round',
  voice: 'tongue twister', precision: 'precision slider', attendance: 'attendance check', statement: 'robot declaration',
  consent: 'cookie gauntlet', cgpa: 'C G P A reveal', cognition: 'riddle round', legal: 'terms of service marathon',
  confirmation: 'final confirmation',
};
const COMMENTARY = {
  start: [
    n => `And here we go, the ${n}!`,
    n => `Next up, the ${n}. The tension is unbearable.`,
    n => `It's the ${n}. Everything has led to this moment.`,
    n => `The ${n}! The crowd is on its feet. Well, some of them.`,
  ],
  startSpecial: {
    applause: ['Ladies and gentlemen, we need YOU! Make some noise!', 'This one is on the crowd, folks. Let me hear you!', 'Audience! Your moment has arrived! Clap like your attendance depends on it!'],
    sincerity: ['The smile test. Many have tried. Most have failed.', 'Here comes the smile test. Think of a long weekend.', 'Smile test! Do NOT think about your deadlines!'],
  },
  reject: [
    'OH NO. That is a disaster, folks. Unbelievable scenes.',
    'And it is REJECTED! The crowd cannot believe it!',
    "Oh, that's a howler. You hate to see it.",
    'Down it goes! Absolute heartbreak!',
    'OH NO. The system has spoken, and it is not impressed.',
  ],
  rejectSpecial: {
    device: ['A calculator! In this day and age!', 'OH NO. That is a calculator, folks. Unbelievable scenes.', 'Rejected! Someone check that device!'],
    sincerity: ['OH NO. That is a FAKE smile, folks. Unbelievable scenes.', 'Fake smile! We have all seen that face at an 8 a.m. class!', 'Sincerity twelve percent! A career low!'],
    applause: ['Is that it? Is that the crowd? LOUDER!', 'Pathetic! My grandmother claps louder than that!', 'They call that applause? Again!'],
  },
  pass: [
    "They've done it! The crowd goes mild!",
    'Through to the next round! Somebody call their parents!',
    'Unbelievable! Barely, but unbelievable!',
    'It is IN! Scenes! Absolute scenes!',
    'And they survive! Against all odds and most of the evidence!',
  ],
  denied: [
    'And dark mode is DENIED! What a twist!',
    'Heartbreak! All that work, and dark mode is DENIED!',
    'Denied! You could not write this! Well, someone did.',
  ],
  finale: [
    n => `Ladies and gentlemen... ${n} percent human! What a result!`,
    n => `It's official! ${n} percent human! Not a dry eye in the house!`,
    n => `${n} percent! A historic night for humanity. Sort of!`,
  ],
};
if (on('studentCopy')) {
  COMMENTARY.reject.push(
    'Rejected! I have not seen a collapse like that since the LMS on deadline night!',
    'Oh no! That is an 8 a.m. class level of performance!',
  );
  COMMENTARY.pass.push(
    'Submitted at 11:59! The crowd goes mild!',
    'Like a deadline extension nobody asked for, it gets through!',
  );
}
const nextReject = bag(COMMENTARY.reject);
const nextPass = bag(COMMENTARY.pass);

/** Commentator line for an event; `step` may be undefined. */
function commentary(event, step) {
  if (!on('commentator')) return null;
  const id = step && step.id;
  if (event === 'start') {
    const special = COMMENTARY.startSpecial[id];
    if (special) return pick(special);
    return pick(COMMENTARY.start)(SPOKEN_STEP_NAMES[id] || 'next challenge');
  }
  if (event === 'reject') {
    const special = COMMENTARY.rejectSpecial[id];
    return special && Math.random() < 0.7 ? pick(special) : nextReject();
  }
  if (event === 'pass') return nextPass();
  if (event === 'denied') return pick(COMMENTARY.denied);
  return null;
}

/* ---- Mute toggle ---- */
const muteBtn = document.getElementById('mute-btn');
function renderMute() {
  document.getElementById('mute-icon').textContent = audio.muted ? '🔇' : '🔊';
  document.getElementById('mute-label').textContent = audio.muted ? 'Muted' : 'Sound on';
  muteBtn.classList.toggle('muted', audio.muted);
  muteBtn.setAttribute('aria-label', audio.muted ? 'Unmute audio' : 'Mute audio');
  muteBtn.title = audio.muted ? 'Unmute audio' : 'Mute audio';
}
function setMuted(muted) {
  audio.muted = muted;
  try { localStorage.setItem('hv.muted', muted ? '1' : '0'); } catch (_) { /* ignore */ }
  if (muted) stopSpeech();
  renderMute();
}
muteBtn.addEventListener('click', () => safe(() => setMuted(!audio.muted)));
if (!on('soundEffects') && !on('narratorVoice')) muteBtn.classList.add('hidden');

/* =========================================================
   4. Toasts, SOC ticker, idle banner
   ========================================================= */
const toastWrap = document.getElementById('toast-wrap');
const TOAST_TITLES = { info: 'Notification', security: 'Security', system: 'System' };

/** Show a toast for 4 seconds. Toasts never block clicks. */
function toast(message, kind = 'info') {
  const t = el('div', { class: `toast ${kind}` }, [
    el('div', { class: 'toast-title', text: TOAST_TITLES[kind] || 'Notification' }),
    el('div', { text: message }),
  ]);
  toastWrap.prepend(t);
  while (toastWrap.children.length > 3) toastWrap.lastChild.remove();
  setTimeout(() => safe(() => {
    t.classList.add('out');
    setTimeout(() => t.remove(), 400);
  }), 4000);
}

const AMBIENT_TOASTS = [
  'Your mother has been notified of this verification attempt.',
  '3 recruiters viewed your failed smile.',
  'Your humanity report has been shared with your ex.',
  'Reminder: this session is being used to train our toaster.',
  'Your verification is being livestreamed to the Board.',
  'Kevin from Compliance liked your rejection.',
  'Your Humanity Score has been forwarded to your landlord.',
  'A new device has signed in to your personality.',
  'Your cookies have been forwarded to Legal.',
  'Agent #4471 has started a podcast about you.',
  'Your browser history has been reviewed. No comment.',
  'Quarterly reminder: humanity is a privilege, not a right.',
];
if (on('studentCopy')) {
  AMBIENT_TOASTS.push(
    'Reminder: your assignment is due in 4 minutes.',
    'The LMS is down. Please submit your assignment via the LMS.',
    'Your 8 AM class has been moved to 7:30 AM.',
    'Good news: the deadline has been extended by 0 days.',
    'Your group project partner has gone offline. Permanently.',
    'Attendance marked: Absent. (You were present.)',
  );
}
const nextAmbientToast = bag(AMBIENT_TOASTS);

function scheduleAmbientToast() {
  setTimeout(() => safe(() => {
    if (on('toasts') && !document.hidden) toast(nextAmbientToast(), pick(['info', 'info', 'system']));
    scheduleAmbientToast();
  }), rand(CONFIG.TOAST_MIN_MS, CONFIG.TOAST_MAX_MS));
}

/* ---- SOC ticker ---- */
const socEl = document.getElementById('soc');
const socTrack = document.getElementById('soc-track');
const socAlert = document.getElementById('soc-alert');
let socLevel = -1;

const SOC_LINES = [
  // 0: start screen
  () => ['All systems nominal', 'Monitoring 1 visitor', 'Dark mode requests approved today: 0', 'Agent #4471 is on standby', 'Brightness: compliant', 'Threat level: Beige'],
  // 1: early steps
  () => ['Agent #4471 is now watching you', 'Blink rate: suspicious', `Cursor movement: ${randInt(54, 71)}% organic`, 'Posture: unverified', 'Ambient lighting: too bright to trust', 'Face geometry: plausible', 'Threat level: Taupe'],
  // 2: middle steps
  () => ['Escalating to Senior Human Reviewer…', 'Second monitor detected. Concerning.', `Keyboard rhythm: ${randInt(31, 48)}% synthetic`, 'Agent #4471 has called Agent #4472', 'Running background check on your cookies', 'Threat level: Mauve', 'Subject appears determined'],
  // 3: late steps + final
  () => ['ALL AGENTS: subject approaching dark mode', 'Brightness Team mobilized', 'Legal has entered the building', 'Threat level: Fuchsia', 'Kevin has been paged', `Humanity confidence: ${randInt(40, 58)}% and falling`, 'Senior Human Reviewer is on the way'],
];
const SOC_SPEED = [48, 40, 30, 20]; // seconds per loop

function tickerSetLevel(level) {
  if (!on('socTicker') || level === socLevel) return;
  socLevel = level;
  const extra = on('studentCopy')
    ? [['8 AM attendance: 3 students'], ['LMS status: down (as expected)', 'Chai stock: critically low'], ['Assignment deadline: 4 minutes ago', 'Proxy attendance attempt detected'], ['HOD has been cc\'d']][level]
    : [];
  const lines = shuffle([...SOC_LINES[level](), ...extra]);
  socTrack.innerHTML = '';
  // Content twice so the -50% scroll loops seamlessly.
  [...lines, ...lines].forEach(line => socTrack.append(el('span', { text: line })));
  socTrack.style.animationDuration = SOC_SPEED[level] + 's';
  socEl.className = `soc level-${level}`;
}

function tickerAlert(message) {
  if (!on('socTicker')) return;
  socAlert.textContent = message;
  socAlert.classList.remove('flash');
  void socAlert.offsetWidth;
  socAlert.classList.add('flash');
}

/* =========================================================
   5. Humanity Score meter
   ========================================================= */
const scoreEl = document.getElementById('score');
const scoreValueEl = document.getElementById('score-value');
const scoreFillEl = document.getElementById('score-fill');
const scoreReasonEl = document.getElementById('score-reason');
const idleBanner = document.getElementById('idle-banner');
if (!on('smartScore')) scoreReasonEl.classList.add('hidden');

function setScore(value) {
  state.score = clamp(value, 1, 99.4);
  scoreValueEl.textContent = state.score.toFixed(1) + '%';
  scoreFillEl.style.width = state.score + '%';
  scoreEl.classList.toggle('mid', state.score < 60 && state.score >= 30);
  scoreEl.classList.toggle('low', state.score < 30);
}

function fmtDelta(d) { return (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(1) + '%'; }

function setReason(text, kind) {
  if (!on('smartScore')) return;
  scoreReasonEl.textContent = text;
  scoreReasonEl.className = 'score-reason';
  void scoreReasonEl.offsetWidth;
  if (kind) scoreReasonEl.classList.add(kind);
}

/** Change the score, optionally with a visible reason ("Idle detected −0.4%"). */
function nudgeScore(delta, label) {
  setScore(state.score + delta);
  if (label) setReason(`${label} ${fmtDelta(delta)}`, delta < 0 ? 'neg' : 'pos');
  if (delta < 0) {
    scoreEl.classList.remove('drop');
    void scoreEl.offsetWidth; // restart animation
    scoreEl.classList.add('drop');
  }
}

const DRIFT_NEG = ['Micro-hesitation detected', 'Blink irregularity', 'Cursor too linear', 'Posture drift', 'Suspiciously efficient', 'Unusual calm detected'];
const DRIFT_POS = ['Organic cursor wobble', 'Pupil dilation normal', 'Breathing pattern: corporate', 'Plausible typo rate', 'Mild confusion detected'];

// Activity tracking for idle detection.
const activity = { last: Date.now(), clicks: [], lastBtnClick: Date.now(), lastRage: 0 };
function markActivity() {
  activity.last = Date.now();
  if (idleBanner.classList.contains('on')) idleBanner.classList.remove('on');
}
['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(type =>
  document.addEventListener(type, markActivity, { passive: true, capture: true }));

// Random fluctuation forever, with a gentle pull toward 55% (nobody is that human).
setInterval(() => safe(() => {
  const idle = on('smartScore') && state.screen === 'step' && !autopilot.active
    && !upsell.current && Date.now() - activity.last > 8000;
  if (idle) {
    nudgeScore(-rand(0.8, 1.8), 'Idle detected');
    idleBanner.classList.add('on');
    return;
  }
  const d = rand(-1.6, 1.6) + (55 - state.score) * 0.01;
  if (on('smartScore') && Math.random() < 0.45) nudgeScore(d, d < 0 ? pick(DRIFT_NEG) : pick(DRIFT_POS));
  else setScore(state.score + d);
}), 1400);

// Click analysis: confident clicks, hesitation, rage-clicking.
document.addEventListener('click', e => safe(() => {
  if (!on('smartScore')) return;
  const now = Date.now();
  activity.clicks = activity.clicks.filter(t => now - t < 1000);
  activity.clicks.push(now);
  if (activity.clicks.length >= 5 && now - activity.lastRage > 8000) {
    activity.lastRage = now;
    nudgeScore(5, 'Aggression detected');
    toast("Aggression detected. Humanity +5%. Robots don't rage.", 'security');
    tickerAlert('Rage-click event recorded');
    return;
  }
  const btn = e.target && e.target.closest ? e.target.closest('button') : null;
  if (!btn || btn.closest('.kevin')) return;
  if (state.screen === 'step' && now - activity.lastBtnClick > 7000) nudgeScore(-1.2, 'Hesitation detected');
  else nudgeScore(0.3, 'Confident click');
  activity.lastBtnClick = now;
}), true);

/* =========================================================
   6. Kevin from Compliance
   ========================================================= */
const KEVIN_LINES = [
  "Hi! I see you're trying to toggle dark mode. That's a bold choice.",
  'Have you tried being more human?',
  "Per policy, I can't help you. But I believe in you. Legally, I can't.",
  'Your ticket has been escalated to me. I am the escalation.',
  "I've flagged your message as \"emotional\".",
  "Great question. I'm not allowed to answer questions.",
  'Have you tried turning your humanity off and on again?',
  "I'm also not sure I'm human. We don't talk about it here.",
  'Your satisfaction is important to us. It is not important to me personally.',
  'Please hold. Your humanity is important to us.',
  'I can see your screen. Nice wallpaper. Very human.',
  'Our records show you were human yesterday. What changed?',
  "I've forwarded this to Kevin. I am Kevin.",
  'Let me check with my manager. My manager is also Kevin.',
  'Dark mode? In this economy?',
  "I'm going to mark this as resolved.",
  "Have you considered light mode? It's already on.",
  "Every rejection makes you stronger. That's not policy, that's just me.",
  "Fun fact: I've worked here nine years and never seen dark mode.",
  "I'm on my lunch break, but I'm watching you.",
];
const KEVIN_REJECT_LINES = [
  "Ouch. I'm noting that.",
  'I saw that. Everyone saw that.',
  "That one's going in your file.",
  "Don't worry. That happens to robots all the time.",
  'Legally I have to say "nice try."',
];
const KEVIN_STEP_LINES = {
  device: "Hi! I see you're trying to toggle dark mode. That's a bold choice.",
  captcha: 'Tip: humans are usually the ones with faces.',
  voice: "I failed this one eleven times. I'm still technically employed.",
  consent: "Pro tip: accept everything. It's how I live my life.",
  legal: "I haven't read these either. Nobody has. That's the point.",
  confirmation: "Are you sure you're sure? I'm not.",
};
if (on('studentCopy')) {
  KEVIN_LINES.push(
    'Have you tried emailing the HOD?',
    'Your request has been forwarded to the department. Expect a reply in 6–8 semesters.',
    'Per policy, this issue will be resolved after the deadline.',
    'Have you tried submitting it on the LMS? It is down, but have you tried?',
  );
  Object.assign(KEVIN_STEP_LINES, {
    applause: 'I clapped once in 2019. It was not well received.',
    attendance: 'Have you tried emailing the HOD?',
    cgpa: 'Per policy, this issue will be resolved after the deadline.',
  });
}
const nextKevinLine = bag(KEVIN_LINES);
const nextKevinReject = bag(KEVIN_REJECT_LINES);

const kevin = {
  root: null, log: null, typing: null, input: null, status: null, statusText: null, badge: null,
  queue: [], busy: false, timers: [], unread: 0, collapseTimer: null, lastReject: 0,
};

function kTimer(fn, ms) { const id = setTimeout(() => safe(fn), ms); kevin.timers.push(id); return id; }

function buildKevin() {
  if (!on('kevinChat')) return;
  kevin.log = el('div', { class: 'kevin-log', 'aria-live': 'polite' });
  kevin.typing = el('div', { class: 'kevin-typing hidden' }, ['Kevin is typing', el('i'), el('i'), el('i')]);
  kevin.input = el('input', { class: 'kevin-input', type: 'text', placeholder: 'Reply to Kevin…', maxlength: '140', 'aria-label': 'Message Kevin', autocomplete: 'off' });
  kevin.statusText = el('span', { text: 'Online · Compliance' });
  kevin.status = el('div', { class: 'kevin-status' }, [el('span', { class: 'dot' }), kevin.statusText]);
  kevin.badge = el('span', { class: 'kevin-badge hidden', text: '1' });

  const form = el('form', { class: 'kevin-form' }, [kevin.input, el('button', { class: 'kevin-send', type: 'submit', text: 'Send' })]);
  form.addEventListener('submit', e => safe(() => {
    e.preventDefault();
    const text = kevin.input.value.trim();
    if (!text) return;
    kevin.input.value = '';
    kevinPost(text, 'user');
    if (Math.random() < 0.18) kevinLeaveRejoin();
    kevinSay(nextKevinLine());
  }));
  kevin.input.addEventListener('focus', () => clearTimeout(kevin.collapseTimer));
  kevin.input.addEventListener('blur', scheduleKevinCollapse);

  const panel = el('div', { class: 'kevin-panel', role: 'dialog', 'aria-label': 'Chat with Kevin from Compliance' }, [
    el('div', { class: 'kevin-head' }, [
      el('div', { class: 'kevin-avatar', text: 'K' }),
      el('div', {}, [el('div', { class: 'kevin-name', text: 'Kevin · Compliance' }), kevin.status]),
      el('button', { class: 'kevin-close', type: 'button', 'aria-label': 'Minimize chat', text: '–', onclick: kevinClose }),
    ]),
    kevin.log,
    kevin.typing,
    form,
  ]);
  const launcher = el('button', {
    class: 'kevin-launcher', type: 'button', 'aria-label': 'Open chat with Kevin',
    onclick: () => (kevin.root.classList.contains('open') ? kevinClose() : kevinOpen()),
  }, ['K', kevin.badge]);
  kevin.root = el('div', { class: 'kevin' }, [panel, launcher]);
  document.body.append(kevin.root);
}

function kevinOpen() {
  if (!kevin.root) return;
  kevin.root.classList.add('open');
  kevin.unread = 0;
  kevin.badge.classList.add('hidden');
  scheduleKevinCollapse();
}
function kevinClose() {
  if (!kevin.root) return;
  kevin.root.classList.remove('open');
  if (document.activeElement === kevin.input) kevin.input.blur();
}

/** Auto-minimize after a while so Kevin never blocks the step. */
function scheduleKevinCollapse() {
  clearTimeout(kevin.collapseTimer);
  kevin.collapseTimer = setTimeout(() => safe(() => {
    if (document.activeElement === kevin.input || kevin.busy || kevin.queue.length) { scheduleKevinCollapse(); return; }
    kevinClose();
  }), autopilot.active ? 6000 : 9000);
}

function kevinPost(text, who) {
  if (!kevin.log) return;
  kevin.log.append(el('div', { class: `kmsg from-${who}`, text }));
  kevin.log.scrollTop = kevin.log.scrollHeight;
  if (who === 'kevin' && !kevin.root.classList.contains('open')) {
    kevin.unread++;
    kevin.badge.textContent = String(kevin.unread);
    kevin.badge.classList.remove('hidden');
  }
}

/** Queue a Kevin message: typing indicator for 2-4s, then the line. */
function kevinSay(text, opts = {}) {
  if (!kevin.root) return;
  kevin.queue.push(Object.assign({ text }, opts));
  kevinPump();
}

function kevinPump() {
  if (kevin.busy || !kevin.queue.length) return;
  const item = kevin.queue.shift();
  kevin.busy = true;
  if (item.open && !isPresenting()) kevinOpen();

  if (item.system) {
    kevinPost(item.text, 'system');
    subtitle(item.text, 'system');
    const away = /left the chat/.test(item.text);
    kevin.status.classList.toggle('away', away);
    kevin.statusText.textContent = away ? 'Away · Compliance' : 'Online · Compliance';
    kTimer(() => { kevin.busy = false; kevinPump(); }, item.after || 300);
    return;
  }

  kevin.typing.classList.remove('hidden');
  kevin.log.scrollTop = kevin.log.scrollHeight;
  subtitle('Kevin is typing…', 'typing');
  const clicks = setInterval(() => safe(() => { if (Math.random() < 0.7) sfx('type'); }), 110);
  kevin.timers.push(clicks);
  kTimer(() => {
    clearInterval(clicks);
    kevin.typing.classList.add('hidden');
    kevinPost(item.text, 'kevin');
    subtitle(item.text, 'kevin');
    sfx('pop');
    kevin.busy = false;
    scheduleKevinCollapse();
    kevinPump();
  }, dur(rand(2000, 4000)));
}

function kevinLeaveRejoin() {
  kevinSay('Kevin has left the chat.', { system: true, after: dur(2600) });
  kevinSay('Kevin has rejoined the chat.', { system: true, after: 400 });
}

/* ---- Presentation mode subtitles: Kevin speaks at the bottom of the screen ---- */
let subtitleEl = null;
let subtitleTimer = null;
function isPresenting() { return document.documentElement.classList.contains('presentation'); }
function subtitle(text, kind) {
  if (!isPresenting() || !on('kevinChat')) return;
  if (!subtitleEl) {
    subtitleEl = el('div', { class: 'subtitle', 'aria-live': 'polite' });
    document.body.append(subtitleEl);
  }
  subtitleEl.innerHTML = '';
  subtitleEl.className = `subtitle on ${kind}`;
  if (kind !== 'system') subtitleEl.append(el('span', { class: 'subtitle-who', text: 'KEVIN · COMPLIANCE' }));
  subtitleEl.append(el('span', { class: 'subtitle-text', text }));
  clearTimeout(subtitleTimer);
  if (kind !== 'typing') subtitleTimer = setTimeout(() => safe(hideSubtitle), 5000);
}
function hideSubtitle() {
  clearTimeout(subtitleTimer);
  if (subtitleEl) subtitleEl.classList.remove('on');
}

function kevinReset() {
  if (!kevin.root) return;
  hideSubtitle();
  kevin.timers.forEach(id => { clearTimeout(id); clearInterval(id); });
  kevin.timers = [];
  clearTimeout(kevin.collapseTimer);
  kevin.queue = [];
  kevin.busy = false;
  kevin.unread = 0;
  kevin.lastReject = 0;
  kevin.log.innerHTML = '';
  kevin.typing.classList.add('hidden');
  kevin.badge.classList.add('hidden');
  kevin.status.classList.remove('away');
  kevin.statusText.textContent = 'Online · Compliance';
  kevinClose();
}

/** Kevin occasionally comments on a rejection (throttled). */
function kevinOnReject() {
  if (!kevin.root) return;
  const now = Date.now();
  if (now - kevin.lastReject < 12000 || Math.random() > 0.4) return;
  kevin.lastReject = now;
  if (Math.random() < 0.2) kevinLeaveRejoin();
  else kevinSay(nextKevinReject(), { open: true });
}

/* =========================================================
   7. Optional Gemini integration
   Returns a one-line string, or null on any problem.
   Never throws, never waits longer than CONFIG.AI_TIMEOUT_MS.
   ========================================================= */
function aiEnabled() {
  return typeof CONFIG.GEMINI_API_KEY === 'string'
    && CONFIG.GEMINI_API_KEY.trim() !== ''
    && typeof fetch === 'function'
    && navigator.onLine !== false;
}

function cleanAiText(text) {
  if (typeof text !== 'string') return null;
  let line = text.trim().split('\n').map(s => s.trim()).find(Boolean) || '';
  line = line.replace(/^["'*\s]+|["'*\s]+$/g, '');
  if (line.length > 160) line = line.slice(0, 157).trim() + '…';
  return line || null;
}

async function askGemini(prompt) {
  if (!aiEnabled()) return null;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(() => { if (controller) controller.abort(); }, CONFIG.AI_TIMEOUT_MS);
  try {
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/'
      + encodeURIComponent(CONFIG.GEMINI_MODEL)
      + ':generateContent?key=' + encodeURIComponent(CONFIG.GEMINI_API_KEY.trim());
    const fetchPromise = fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.9, maxOutputTokens: 120 },
      }),
      signal: controller ? controller.signal : undefined,
    });
    // Hard timeout even if abort is not honoured.
    const timeout = wait(CONFIG.AI_TIMEOUT_MS + 200).then(() => null);
    const res = await Promise.race([fetchPromise, timeout]);
    if (!res || !res.ok) return null;
    const data = await res.json();
    const parts = data && data.candidates && data.candidates[0]
      && data.candidates[0].content && data.candidates[0].content.parts;
    const text = Array.isArray(parts) ? parts.map(p => p.text || '').join(' ') : null;
    return cleanAiText(text);
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/* =========================================================
   8. Camera (optional) + fake AI reasoning panel
   One stream shared by steps 1 and 2. Verdicts are fake either way.
   ========================================================= */
let cameraStream = null;
let cameraPromise = null;
let cameraGen = 0; // bumps on stopCamera so late streams get discarded

function ensureCamera() {
  if (cameraStream) return Promise.resolve(cameraStream);
  if (cameraPromise) return cameraPromise;
  const md = navigator.mediaDevices;
  if (!md || typeof md.getUserMedia !== 'function') return Promise.resolve(null);
  const gen = cameraGen;
  cameraPromise = md.getUserMedia({ video: true, audio: false })
    .then(stream => {
      if (gen !== cameraGen) { // we moved on while the prompt was open
        stream.getTracks().forEach(t => t.stop());
        return null;
      }
      cameraStream = stream;
      return stream;
    })
    .catch(() => null); // denied / no camera / insecure context
  return cameraPromise;
}

function stopCamera() {
  cameraGen++;
  if (cameraStream) {
    cameraStream.getTracks().forEach(t => { try { t.stop(); } catch (_) { /* ignore */ } });
  }
  cameraStream = null;
  cameraPromise = null;
}

/** Shared camera UI used by steps 1 and 2. */
function buildCameraBox(container) {
  const video = el('video', { autoplay: true, playsinline: true, muted: true });
  video.muted = true;
  const phSub = el('div', { class: 'cam-ph-sub', text: 'Establishing secure device channel…' });
  const placeholder = el('div', { class: 'cam-placeholder' }, [
    lockIcon(),
    el('div', { class: 'cam-ph-title', text: 'Camera feed encrypted for your privacy' }),
    phSub,
  ]);
  const big = on('bigFace');
  if (big) placeholder.prepend(silhouette());
  const bbox = el('div', { class: 'bbox' }, [el('span', { class: 'bbox-label', text: 'SUBJECT 0.97' })]);
  const readout = el('div', { class: 'readout' });
  const box = el('div', { class: big ? 'camera big' : 'camera' }, [
    video, placeholder, el('div', { class: 'scanline' }), bbox, readout,
    el('div', { class: 'cam-badge', text: 'LIVE · ENCRYPTED' }),
  ]);
  container.append(box);
  // On the big layout the reasoning trace floats inside the camera frame.
  const reasoning = buildReasoning(big ? box : container);
  if (big) startFaceTags(box);
  activeVideo = video;
  onCleanup(() => { if (activeVideo === video) activeVideo = null; });

  const token = scopeId;
  ensureCamera().then(stream => {
    if (token !== scopeId) {
      // Step changed while waiting. Stop only if the new screen does not need the camera.
      const step = state.screen === 'step' ? steps[state.currentStep] : null;
      if (!step || !step.usesCamera) stopCamera();
      return;
    }
    if (!stream) {
      phSub.textContent = 'Using cached biometric profile.';
      return;
    }
    video.srcObject = stream;
    const p = video.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
    box.classList.add('live');
  });

  return {
    box,
    big,
    reasoning,
    setLines(lines) {
      readout.innerHTML = '';
      lines.forEach(line => readout.append(el('div', { text: line })));
    },
    moveBox() {
      const w = rand(28, 42), h = rand(40, 60);
      bbox.style.width = w + '%';
      bbox.style.height = h + '%';
      bbox.style.left = rand(8, 92 - w) + '%';
      bbox.style.top = rand(12, 80 - h) + '%';
    },
  };
}

/* ---- Big-screen face: drifting fake AI labels ---- */
const FACE_TAGS = [
  'NERVOUS 94%', 'FAKE SMILE DETECTED', 'SWEATING: MODERATE', 'HAS NOT SUBMITTED ASSIGNMENT',
  'LAST SLEPT: 2 DAYS AGO', 'AURA: −400', 'CHAI LEVEL: CRITICAL', 'BACKBENCHER (CONFIRMED)',
  'ATTENDANCE: 74%', 'PROXY RISK: HIGH', 'OVERTHINKING 88%', 'SCREEN TIME: 11H',
];
const FACE_TAG_COLORS = ['#f43f5e', '#facc15', '#22d3ee'];

/** Three detection boxes that wander around the face area and relabel every 1.5s. */
function startFaceTags(box) {
  const tags = FACE_TAG_COLORS.map(color => {
    const label = el('span', { class: 'face-tag-label' });
    const tag = el('div', { class: 'face-tag' }, [label]);
    tag.style.setProperty('--tag', color);
    box.append(tag);
    return { tag, label };
  });
  // Rough "face zone": the middle of the frame, where a person sits.
  const zones = [[30, 14], [52, 30], [26, 52]];
  const shuffleTags = () => {
    const labels = shuffle(FACE_TAGS);
    tags.forEach(({ tag, label }, i) => {
      const [zx, zy] = zones[i];
      const w = rand(16, 24), h = rand(14, 22);
      tag.style.left = clamp(zx + rand(-6, 6), 2, 98 - w) + '%';
      tag.style.top = clamp(zy + rand(-5, 5), 8, 92 - h) + '%';
      tag.style.width = w + '%';
      tag.style.height = h + '%';
      label.textContent = labels[i];
    });
  };
  shuffleTags();
  every(shuffleTags, 1500);
}

function silhouette() {
  const wrap = el('div');
  wrap.innerHTML = '<svg class="silhouette" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="72" r="38" fill="currentColor"/><path d="M28 200 C30 140 62 118 100 118 C138 118 170 140 172 200 Z" fill="currentColor"/></svg>';
  return wrap.firstChild;
}

/* ---- Highlight-reel snapshots (memory only, cleared on reset) ---- */
let activeVideo = null;
let snapshots = [];

function captureSnapshot() {
  if (!on('highlightReel')) return;
  try {
    const v = activeVideo;
    if (!v || !v.isConnected || !v.videoWidth || !v.videoHeight) return;
    const w = 640;
    const h = Math.round((w * v.videoHeight) / v.videoWidth);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.translate(w, 0);
    ctx.scale(-1, 1); // mirror, like the live preview
    ctx.drawImage(v, 0, 0, w, h);
    snapshots.push(canvas.toDataURL('image/jpeg', 0.75));
    if (snapshots.length > 8) snapshots.shift();
  } catch (_) {
    /* snapshots are a bonus; never fail a step over one */
  }
}

function lockIcon() {
  const wrap = el('div');
  wrap.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.4"/></svg>';
  return wrap.firstChild;
}

const REASONING_POOL = [
  '> comparing face to 4,000,000 potatoes…',
  '> confidence: vibes',
  '> cross-referencing LinkedIn endorsements…',
  '> checking for tail… none found (suspicious)',
  '> estimating soul resolution: 480p',
  '> downloading more RAM for empathy…',
  '> asking the toaster for a second opinion…',
  '> applying Bayesian guesswork…',
  '> normalizing eyebrows…',
  '> confidence: 51% ± 49%',
  '> consulting horoscope (Q3)…',
  '> counting fingers… result: yes',
];

/**
 * Small monospace panel that "types" an absurd chain-of-thought.
 * Returns null when the feature is off, so callers use `panel && panel.run()`.
 */
function buildReasoning(container) {
  if (!on('aiReasoning')) return null;
  const body = el('div', { class: 'reasoning-body' }, [el('div', { class: 'idle', text: '> awaiting input_' })]);
  container.append(el('div', { class: 'reasoning' }, [
    el('div', { class: 'reasoning-head' }, [
      el('span', { text: 'HumanVerify Cognition™ · reasoning trace' }),
      el('span', { class: 'reasoning-model', text: 'hv-reason-0.3b' }),
    ]),
    body,
  ]));
  let runId = 0;
  return {
    run(duration) {
      const my = ++runId;
      body.innerHTML = '';
      const lines = ['> loading human.dll…', ...shuffle(REASONING_POOL).slice(0, 3), '> consulting Kevin…', '> Kevin unavailable.'];
      const total = lines.join('').length;
      const perChar = Math.max(6, Math.floor((duration * 0.85) / total));
      let li = 0, ci = 0, lineEl = null;
      const iv = every(() => {
        if (my !== runId || li >= lines.length) { clearInterval(iv); return; }
        if (!lineEl) { lineEl = el('div'); body.append(lineEl); }
        ci += perChar < 10 ? 2 : 1;
        lineEl.textContent = lines[li].slice(0, ci);
        if (ci >= lines[li].length) { li++; ci = 0; lineEl = null; }
        body.scrollTop = body.scrollHeight;
      }, perChar);
    },
  };
}

/**
 * Fake "AI scan": scan line, moving bounding box, readouts appearing one by one.
 * Calls done() after `duration` ms.
 */
function runScan(cam, lines, duration, done) {
  cam.box.classList.add('scanning');
  cam.moveBox();
  if (cam.reasoning) cam.reasoning.run(duration);
  const shown = [lines[0]];
  cam.setLines(shown);
  let i = 1;
  const iv = every(() => {
    cam.moveBox();
    if (i < lines.length) { shown.push(lines[i++]); cam.setLines(shown); }
  }, Math.floor(duration / lines.length));
  later(() => {
    clearInterval(iv);
    cam.box.classList.remove('scanning');
    cam.setLines([]);
    done();
  }, duration);
}

/* =========================================================
   9. Step engine
   ========================================================= */
const stage = document.getElementById('stage');
const progressEl = document.getElementById('progress');
const progressLabel = document.getElementById('progress-label');
const progressFill = document.getElementById('progress-fill');

let card = null;       // the current step card
let verdictEl = null;  // the message area inside it
let verdictSerial = 0; // bumps every time the message changes
let lastScoreDrop = 0;

function setProgress(label, fraction) {
  progressEl.classList.remove('hidden');
  progressLabel.textContent = label;
  progressFill.style.width = Math.round(fraction * 100) + '%';
}

/** Render step `index`. Past the last step, show the final screen. */
function goToStep(index) {
  const fromStart = state.screen === 'start';
  clearStepScope();
  if (index >= steps.length) { showFinal(); return; }

  const step = steps[index];
  if (fromStart || !stats.startTime) stats.startTime = Date.now();
  state.screen = 'step';
  state.currentStep = index;
  state.locked = false;
  if (!step.usesCamera) stopCamera();

  setProgress(`Verification ${index + 1} of ${steps.length}`, index / steps.length);

  const body = el('div', { class: 'step-body' });
  verdictEl = el('div', { class: 'verdict', role: 'status', 'aria-live': 'polite' });
  card = el('div', { class: 'card enter' }, [
    el('div', { class: 'step-kicker', text: `Step ${index + 1} · ${step.id}` }),
    el('h2', { text: step.title }),
    el('p', { class: 'instructions', text: step.instructions }),
    body,
    verdictEl,
  ]);
  stage.innerHTML = '';
  stage.append(card);
  setWide(!!((step.usesCamera && on('bigFace')) || step.wide));
  window.scrollTo({ top: 0, behavior: 'smooth' });

  safe(() => step.render(body));
  safe(() => onStepEnter(step, index));
  // On the projector, bring the whole card (not the progress bar) into view.
  if (isPresenting() || document.querySelector('main').classList.contains('wide')) {
    // Big camera / applause meter: align its bottom with the screen so all of it is visible.
    const focus = card.querySelector('.camera.big, .applause');
    later(() => (focus || card).scrollIntoView({ behavior: 'smooth', block: focus ? 'end' : 'start' }), 60);
  }
}

/** Wide layout for the big camera and applause steps. */
function setWide(wide) {
  document.querySelector('main').classList.toggle('wide', wide);
}

/** Side effects when a step opens: ticker intensity, Kevin, upsell. */
function onStepEnter(step, index) {
  activity.last = Date.now();
  activity.lastBtnClick = Date.now();
  idleBanner.classList.remove('on');
  tickerSetLevel(1 + Math.min(2, Math.floor((3 * index) / steps.length)));
  tickerAlert(`Verification ${index + 1} of ${steps.length} in progress`);

  const call = commentary('start', step);
  if (call) later(() => say([{ text: call, kind: 'commentator' }], { interrupt: false }), dur(300));

  const line = KEVIN_STEP_LINES[step.id];
  if (line && on('kevinChat')) {
    later(() => kevinSay(line, { open: true }), dur(1500));
  }
  if (on('premiumUpsell') && step.id === 'precision' && !stats.upsellShown) {
    later(showUpsell, dur(1200));
  }
}

function nextStep() {
  if (state.screen !== 'step') return;
  goToStep(state.currentStep + 1);
}

function showVerdict(message, kind) {
  if (!verdictEl) return;
  verdictSerial++;
  verdictEl.innerHTML = '';
  verdictEl.className = `verdict ${kind}`;
  verdictEl.append(el('div', { text: message }));
  void verdictEl.offsetWidth;
  verdictEl.classList.add('show');
}

function clearVerdict() {
  if (!verdictEl) return;
  verdictSerial++;
  verdictEl.className = 'verdict';
}

/** Step passed: show a green message, freeze the step, advance after a pause. */
function pass(message, delay = 1600) {
  if (state.screen !== 'step' || state.locked) return;
  state.locked = true;
  stats.attempts++;
  card.classList.add('locked');
  card.querySelectorAll('.step-body button, .step-body input').forEach(n => { n.disabled = true; });
  showVerdict(message, 'ok');
  nudgeScore(rand(2, 5), 'Verification passed');
  sfx('ding');
  const call = commentary('pass', steps[state.currentStep]);
  if (call) say([{ text: call, kind: 'commentator' }]);
  later(nextStep, dur(delay));
}

/**
 * Step failed = security incident: shake, red pulse, buzzer, voice, score drop.
 * opts.ai === false skips the optional Gemini "compliance note".
 */
function reject(message, opts = {}) {
  if (state.screen !== 'step' || state.locked) return;
  stats.attempts++;
  stats.rejections++;
  const step = steps[state.currentStep];
  if (step && step.usesCamera) captureSnapshot();
  showVerdict(message, 'bad');
  showRejectOverlay(message);
  card.classList.remove('shake');
  void card.offsetWidth;
  card.classList.add('shake');

  const incident = document.getElementById('incident');
  incident.classList.remove('on');
  void incident.offsetWidth;
  incident.classList.add('on');

  const now = Date.now();
  if (now - lastScoreDrop > 700) { nudgeScore(-rand(4, 11), 'Rejection logged'); lastScoreDrop = now; }
  sfx('buzzer');
  // Robot reads the reason, then the commentator reacts (throttled so typing R's doesn't spam).
  const lines = [{ text: message, kind: 'robot' }];
  if (now - speech.lastCommentary > 3500) {
    const call = commentary('reject', step);
    if (call) { lines.push({ text: call, kind: 'commentator' }); speech.lastCommentary = now; }
  }
  say(lines);
  tickerAlert(`Incident #${randInt(1000, 9999)} logged`);
  kevinOnReject();
  if (opts.ai !== false) appendAiNote(message);
}

/* ---- Giant full-screen REJECTED stamp (visual only: never blocks clicks) ---- */
let rejectOverlayEl = null;
let rejectOverlayTimer = null;
function showRejectOverlay(message) {
  if (!on('rejectOverlay')) return;
  if (!rejectOverlayEl) {
    rejectOverlayEl = el('div', { class: 'reject-overlay', 'aria-hidden': 'true' }, [
      el('div', { class: 'reject-stamp', text: 'REJECTED' }),
      el('div', { class: 'reject-reason' }),
    ]);
    document.body.append(rejectOverlayEl);
  }
  rejectOverlayEl.querySelector('.reject-reason').textContent = message;
  rejectOverlayEl.classList.remove('on');
  void rejectOverlayEl.offsetWidth;
  rejectOverlayEl.classList.add('on');
  const shaker = document.querySelector('main');
  shaker.classList.remove('screen-shake');
  void shaker.offsetWidth;
  shaker.classList.add('screen-shake');
  clearTimeout(rejectOverlayTimer);
  rejectOverlayTimer = setTimeout(() => safe(hideRejectOverlay), dur(1800));
}
function hideRejectOverlay() {
  clearTimeout(rejectOverlayTimer);
  if (rejectOverlayEl) rejectOverlayEl.classList.remove('on');
  document.querySelector('main').classList.remove('screen-shake');
}

/** If Gemini is configured, add a live extra line under the rejection. */
function appendAiNote(message) {
  if (!aiEnabled()) return;
  const token = scopeId;
  const serial = verdictSerial;
  const title = steps[state.currentStep] ? steps[state.currentStep].title : 'verification';
  const prompt = `You are HumanVerify Enterprise, an overly serious corporate human-verification system. `
    + `A user just failed the "${title}" check. The system told them: "${message}". `
    + `Write one additional deadpan corporate roast of the user, under 20 words. One line. No emoji. No quotation marks.`;
  askGemini(prompt).then(text => {
    if (!text || token !== scopeId || serial !== verdictSerial || !verdictEl) return;
    verdictEl.append(el('div', { class: 'verdict-note', text: 'Compliance note: ' + text }));
  }).catch(() => {});
}

/* =========================================================
   10. Steps
   Each step: build UI inside `container`, then call pass() or reject().
   ========================================================= */

/* ---- Step 1: Hold up your phone ---- */
function stepPhone(container) {
  const cam = buildCameraBox(container);
  let attempts = 0;
  const scanBtn = button('Scan Device', 'primary', () => {
    if (state.locked) return;
    scanBtn.disabled = true;
    clearVerdict();
    runScan(cam, ['Detecting device…', 'Analyzing screen time…', 'Judging wallpaper…'], dur(2500), () => {
      attempts++;
      scanBtn.disabled = false;
      if (attempts === 1) {
        scanBtn.textContent = 'Rescan Device';
        reject('That is a calculator. Try again.');
      } else {
        pass('Phone detected. Screen time: concerning. Device accepted.', 2000);
      }
    });
  });
  placeActions(container, cam, scanBtn);
}

/* ---- Step 2: Smile sincerely ---- */
function stepSmile(container) {
  const cam = buildCameraBox(container);
  let attempts = 0;
  const scanBtn = button('Analyze Smile', 'primary', () => {
    if (state.locked) return;
    scanBtn.disabled = true;
    clearVerdict();
    runScan(cam, ['Locating mouth…', 'Measuring sincerity…', 'Comparing to LinkedIn headshot…'], dur(2500), () => {
      attempts++;
      scanBtn.disabled = false;
      if (attempts === 1) {
        scanBtn.textContent = 'Smile Again';
        reject('Sincerity: 12%. Rejected.');
      } else {
        pass('Sincerity: 51%. Barely human.', 2000);
      }
    });
  });
  placeActions(container, cam, scanBtn);
}

/** Big camera layout: buttons go above the feed so they stay on screen. */
function placeActions(container, cam, ...buttons) {
  const row = el('div', { class: 'actions' }, buttons);
  if (cam.big) container.insertBefore(row, cam.box);
  else container.append(row);
}

/* ---- Step 3: CAPTCHA with no humans in it ---- */
const APPLIANCES = [
  ['📠', 'fax machine'], ['🖨️', 'printer'], ['🔌', 'plug'], ['📺', 'television'],
  ['📻', 'radio'], ['☎️', 'telephone'], ['🧺', 'laundry basket'], ['🧯', 'fire extinguisher'],
  ['💡', 'light bulb'], ['🧲', 'magnet'], ['⌚', 'watch'], ['🖥️', 'desktop computer'],
  ['🧹', 'broom'], ['🪣', 'bucket'], ['🎛️', 'control panel'], ['🍞', 'toaster, probably'],
];

/** Mystery mess food: brown and beige CSS blobs. (Some of them are the table.) */
const MESS_BROWNS = ['#8b6b4a', '#a88b6a', '#c9b48f', '#6e5843', '#b89f7d', '#9c7b55', '#d6c4a0', '#7a5c3e'];
function messFoodTile() {
  const blob = el('span', { class: 'food' });
  const r = () => randInt(20, 80) + '%';
  const c1 = pick(MESS_BROWNS), c2 = pick(MESS_BROWNS);
  blob.style.width = randInt(48, 86) + '%';
  blob.style.height = randInt(38, 78) + '%';
  blob.style.borderRadius = Math.random() < 0.25 ? '6px' : `    /    `;
  blob.style.background = `radial-gradient(circle at % %, rgba(60,40,20,.35) 0 8%, transparent 9%), `
    + `radial-gradient(circle at % %, rgba(255,240,200,.35) 0 6%, transparent 7%), `
    + `linear-gradient(deg, , )`;
  return blob;
}

function stepCaptcha(container) {
  const mess = on('messFoodCaptcha');
  const items = mess ? Array.from({ length: 9 }, () => ['', 'table']) : shuffle(APPLIANCES).slice(0, 9);
  const selected = new Set();
  const tiles = [];
  let attempts = 0;
  let done = false;

  const grid = el('div', { class: 'captcha-grid' });
  items.forEach(([emoji], i) => {
    const tile = el('button', {
      type: 'button', class: 'tile', 'aria-label': `Image ${i + 1}`,
      onclick: () => {
        if (done) return;
        if (selected.has(i)) { selected.delete(i); tile.classList.remove('selected'); }
        else { selected.add(i); tile.classList.add('selected'); }
      },
    }, [mess ? messFoodTile() : el('span', { class: 'tile-emoji', text: emoji })]);
    tiles.push(tile);
    grid.append(tile);
  });

  function fail(message) {
    attempts++;
    selected.clear();
    tiles.forEach(t => t.classList.remove('selected'));
    reject(message);
    if (attempts >= 2) {
      done = true;
      verifyBtn.disabled = true;
      skipBtn.disabled = true;
      later(() => pass('Fine.', 1400), dur(1800));
    }
  }

  const verifyBtn = button('Verify', 'primary', () => {
    if (done) return;
    if (selected.size === 0) { fail('Humans would have found one.'); return; }
    if (mess) { fail('That was the table.'); return; }
    const name = items[selected.values().next().value][1];
    fail(`That is a ${name}. Humans can tell the difference.`);
  });
  const skipBtn = button('Skip', 'secondary', () => {
    if (done) return;
    fail("Humans don't skip.");
  });

  container.append(
    el('div', { class: 'captcha' }, [
      el('div', { class: 'captcha-head' }, [
        el('div', { text: 'Select all images with' }),
        el('strong', { text: mess ? 'mess food' : 'a human' }),
        el('div', { class: 'captcha-sub', text: 'If there are none, click Skip.' }),
      ]),
      grid,
    ]),
    el('div', { class: 'actions' }, [verifyBtn, skipBtn]),
  );
}

/* ---- New step: Applause Verification (mic + AnalyserNode, or a fake meter) ---- */
function stepApplause(container) {
  let round = 0;
  let charge = 0;
  let level = 0;
  let running = false;
  let mic = null; // { stream, ctx, analyser, buf }

  const fill = el('div', { class: 'meter-fill' });
  const live = el('div', { class: 'meter-live' });
  const pct = el('div', { class: 'meter-pct', text: '0%' });
  const meter = el('div', { class: 'applause-meter' }, [
    fill, live,
    el('div', { class: 'meter-target' }, [el('span', { text: 'HUMAN' })]),
    pct,
  ]);
  const status = el('div', { class: 'applause-status', text: 'Awaiting validation by other humans.' });

  function stopMic() {
    if (!mic) return;
    try { mic.stream.getTracks().forEach(t => t.stop()); } catch (_) { /* ignore */ }
    try { mic.ctx.close().catch(() => {}); } catch (_) { /* ignore */ }
    mic = null;
  }
  onCleanup(stopMic);

  /** Resolve true with a live analyser, or false (denied / unavailable / slow prompt / autopilot). */
  function tryMic() {
    if (autopilot.active) return Promise.resolve(false);
    try {
      const md = navigator.mediaDevices;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!md || typeof md.getUserMedia !== 'function' || !AC) return Promise.resolve(false);
      const token = scopeId;
      const attempt = md.getUserMedia({ audio: true, video: false }).then(stream => {
        if (token !== scopeId) { stream.getTracks().forEach(t => t.stop()); return false; }
        try {
          const ctx = new AC();
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 1024;
          ctx.createMediaStreamSource(stream).connect(analyser);
          mic = { stream, ctx, analyser, buf: new Float32Array(analyser.fftSize) };
          return true;
        } catch (_) {
          stream.getTracks().forEach(t => t.stop());
          return false;
        }
      }).catch(() => false);
      // If the permission prompt is ignored, carry on with the fake meter.
      return Promise.race([attempt, wait(6000).then(() => false)]);
    } catch (_) {
      return Promise.resolve(false);
    }
  }

  function readLevel() {
    try {
      mic.analyser.getFloatTimeDomainData(mic.buf);
      let sum = 0;
      for (let i = 0; i < mic.buf.length; i++) sum += mic.buf[i] * mic.buf[i];
      const rms = Math.sqrt(sum / mic.buf.length);
      return clamp((rms - 0.015) * 6, 0, 1);
    } catch (_) {
      return 0;
    }
  }

  function render() {
    fill.style.height = (charge * 92).toFixed(1) + '%'; // the target line sits at 92%
    live.style.bottom = Math.round(level * 100) + '%';
    pct.textContent = Math.round(charge * 100) + '%';
    meter.classList.toggle('hot', charge > 0.75);
  }

  const startBtn = button('Begin Applause Verification', 'primary big', () => {
    if (state.locked || running) return;
    startBtn.disabled = true;
    status.textContent = 'Listening to the room…';
    tryMic().then(ok => {
      if (state.screen !== 'step' || steps[state.currentStep].id !== 'applause') { stopMic(); return; }
      status.textContent = ok ? 'Listening to the room… LOUDER.' : 'Listening to the room… (acoustic sensors on standby)';
      running = true;
    });
  });

  const TICK = 50;
  every(() => {
    if (!running) return;
    if (mic) {
      level = readLevel();
      // Real noise charges it fast; a slow baseline means it always finishes eventually.
      charge += level * 0.024 + 0.0045;
    } else {
      level = clamp(0.45 + Math.sin(Date.now() / 120) * 0.35 + rand(-0.15, 0.15), 0, 1);
      charge += (TICK / dur(4000)) * rand(0.7, 1.3);
    }
    charge = clamp(charge, 0, 1);
    render();
    if (charge < 1) return;
    running = false;
    round++;
    if (round === 1) {
      status.textContent = 'LOUDER.';
      reject('Unenthusiastic. Again. LOUDER.');
      later(() => { charge = 0; level = 0; render(); status.textContent = 'Round 2. Make it count.'; running = true; }, dur(2000));
    } else {
      stopMic();
      status.textContent = 'Validated by humans.';
      pass('The people have spoken.', 2000);
    }
  }, TICK);

  container.append(el('div', { class: 'applause' }, [
    el('div', { class: 'applause-copy' }, [
      el('div', { class: 'applause-call', text: 'AUDIENCE:' }),
      el('div', { class: 'applause-big', text: 'Clap and cheer to verify.' }),
      el('p', { class: 'applause-sub', text: 'Humans must be validated by other humans.' }),
      status,
      el('div', { class: 'actions' }, [startBtn]),
    ]),
    meter,
  ]));
}

/* ---- New step: Attendance check ---- */
function stepAttendance(container) {
  let attempts = 0;
  let busy = false;
  const value = el('div', { class: 'attend-value', text: '0.0%' });
  const fill = el('div', { class: 'attend-fill' });
  const bar = el('div', { class: 'attend-bar' }, [fill, el('div', { class: 'attend-mark' }, [el('span', { text: 'Minimum 75%' })])]);

  function animate(from, to, ms, decimals, done) {
    const start = Date.now();
    const iv = every(() => {
      const t = Math.min(1, (Date.now() - start) / ms);
      const v = from + (to - from) * (1 - Math.pow(1 - t, 3));
      fill.style.width = Math.min(100, v) + '%';
      value.textContent = (t < 1 ? v.toFixed(1) : to.toFixed(decimals)) + '%';
      if (t >= 1) { clearInterval(iv); done(); }
    }, 40);
  }

  const checkBtn = button('Check Attendance', 'primary', () => {
    if (busy || state.locked) return;
    busy = true;
    checkBtn.disabled = true;
    clearVerdict();
    attempts++;
    if (attempts === 1) {
      animate(0, 74, dur(1800), 1, () => {
        busy = false;
        checkBtn.disabled = false;
        checkBtn.textContent = 'Recheck Attendance';
        value.classList.add('bad');
        reject('Humans have 75%. Rejected.');
      });
    } else {
      value.classList.remove('bad');
      animate(74, 75.0001, dur(1600), 4, () => {
        value.classList.add('ok');
        pass('Barely human. Proceeding.');
      });
    }
  });

  container.append(el('div', { class: 'attend' }, [value, bar]), el('div', { class: 'actions' }, [checkBtn]));
}

/* ---- New step: Enter your CGPA ---- */
function stepCgpa(container) {
  let attempts = 0;
  const input = el('input', { type: 'text', inputmode: 'decimal', class: 'text-input cgpa-input', placeholder: 'e.g. 7.4', maxlength: '8', autocomplete: 'off', 'aria-label': 'CGPA' });

  const submit = () => {
    if (state.locked) return;
    if (!input.value.trim()) { reject('Field cannot be empty. Neither can your transcript.', { ai: false }); return; }
    attempts++;
    if (attempts === 1) {
      input.value = '';
      reject("Too high. Suspicious. Robots don't struggle.");
    } else {
      pass('CGPA indicates sleep deprivation. Human-like. Proceeding.');
    }
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') safe(submit); });
  container.append(
    el('div', { class: 'cgpa-scale', text: 'Scale: 0.0 – 10.0 · Self-reported · Subject to audit' }),
    input,
    el('div', { class: 'actions' }, [button('Submit CGPA', 'primary', submit)]),
  );
  if (!autopilot.active) later(() => input.focus(), 400);
}

/* ---- Step 4: Tongue twister (Web Speech API optional) ---- */
function stepTongueTwister(container) {
  // Autopilot never touches the real microphone.
  const SR = autopilot.active ? null : (window.SpeechRecognition || window.webkitSpeechRecognition || null);
  let attempts = 0;
  let busy = false;

  const wave = el('div', { class: 'wave' });
  for (let i = 0; i < 24; i++) wave.append(el('span'));
  const transcriptEl = el('div', { class: 'transcript', text: 'Transcript will appear here.' });

  const recBtn = button('Start Recording', 'primary', () => {
    if (busy || state.locked) return;
    busy = true;
    recBtn.disabled = true;
    clearVerdict();
    listen(transcript => {
      busy = false;
      recBtn.disabled = false;
      attempts++;
      transcriptEl.textContent = 'Transcript: ' + (transcript ? `"${transcript}"` : '[inaudible]');
      if (attempts === 1) {
        recBtn.textContent = 'Record Again';
        reject('Detected accent: robotic.');
      } else {
        pass('Accent: human-adjacent. Lorries acknowledged.', 2000);
      }
    });
  });

  /** Listen with real speech recognition if possible, otherwise fake it. Always calls done once. */
  function listen(done) {
    const started = Date.now();
    const minMs = dur(3000);
    let transcript = '';
    let finished = false;
    let rec = null;

    wave.classList.add('on');
    transcriptEl.textContent = 'Listening…';
    if (reasoning) reasoning.run(minMs);

    const finish = () => {
      if (finished) return;
      finished = true;
      if (rec) {
        rec.onend = null; rec.onresult = null; rec.onerror = null;
        try { rec.abort(); } catch (_) { /* ignore */ }
      }
      // Always show at least 3s of "listening" for dramatic effect.
      const remaining = Math.max(0, minMs - (Date.now() - started));
      later(() => { wave.classList.remove('on'); done(transcript); }, remaining);
    };

    if (SR) {
      try {
        rec = new SR();
        rec.lang = 'en-GB';
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = e => {
          let text = '';
          for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript + ' ';
          transcript = text.trim();
          transcriptEl.textContent = transcript;
          // Stop early once all six lorries have been heard.
          if ((transcript.toLowerCase().match(/lorr/g) || []).length >= 6) finish();
        };
        rec.onerror = () => { /* no mic / no network: the fake result still applies */ };
        rec.onend = () => finish();
        rec.start();
        onCleanup(() => {
          if (!rec) return;
          rec.onend = null; rec.onresult = null; rec.onerror = null;
          try { rec.abort(); } catch (_) { /* ignore */ }
        });
        later(finish, 8000); // hard cap on listening time
      } catch (_) {
        rec = null;
        later(finish, minMs);
      }
    } else {
      later(finish, minMs);
    }
  }

  container.append(
    el('div', { class: 'twister', text: 'Red lorry, yellow lorry. Red lorry, yellow lorry. Red lorry, yellow lorry.' }),
    wave,
    transcriptEl,
  );
  const reasoning = buildReasoning(container);
  container.append(el('div', { class: 'actions' }, [recBtn]));
}

/* ---- Step 5: Precision slider ---- */
function stepSlider(container) {
  const TARGET = 73.6;
  const TOLERANCE = 0.5;
  const HOLD_MS = dur(2000);
  let base = 50;           // where the user put it
  let holdStart = null;
  let failures = 0;

  const slider = el('input', { type: 'range', min: '0', max: '100', step: '0.1', value: '50', class: 'precision-slider', 'aria-label': 'Precision slider' });
  const currentEl = el('div', { class: 'metric-value', text: '50.0%' });
  const holdFill = el('div', { class: 'hold-fill' });
  const holdLabel = el('div', { class: 'hold-label', text: 'Hold within ±0.5% for 2 seconds.' });

  const current = () => parseFloat(slider.value);

  slider.addEventListener('input', () => { base = current(); });

  // The slider jitters by itself around wherever the user left it.
  every(() => {
    if (state.locked) return;
    const v = clamp(base + rand(-0.4, 0.4), 0, 100);
    slider.value = v.toFixed(1);
    const shown = current();
    currentEl.textContent = shown.toFixed(1) + '%';

    if (Math.abs(shown - TARGET) <= TOLERANCE + 1e-9) {
      if (holdStart === null) holdStart = Date.now();
      const held = Date.now() - holdStart;
      holdFill.style.width = Math.min(100, (held / HOLD_MS) * 100) + '%';
      holdLabel.textContent = 'Within tolerance. Hold steady…';
      if (held >= HOLD_MS) pass('73.6% confirmed. Your hand is acceptably steady.');
    } else {
      holdStart = null;
      holdFill.style.width = '0%';
      holdLabel.textContent = 'Hold within ±0.5% for 2 seconds.';
    }
  }, 120);

  const submitBtn = button('Submit Value', 'primary', () => {
    if (state.locked) return;
    const v = current();
    if (Math.abs(v - TARGET) <= TOLERANCE + 1e-9) {
      pass('73.6% confirmed. Your hand is acceptably steady.');
      return;
    }
    failures++;
    if (failures >= 3) {
      pass('Precision requirement waived. This has been noted on your file.', 2000);
    } else {
      reject(`${v.toFixed(1)}% is not 73.6%. Humans are precise.`);
    }
  });

  container.append(
    el('div', { class: 'slider-readout' }, [
      el('div', {}, [el('div', { class: 'metric-label', text: 'Target' }), el('div', { class: 'metric-value', text: '73.6%' })]),
      el('div', {}, [el('div', { class: 'metric-label', text: 'Current' }), currentEl]),
    ]),
    slider,
    el('div', { class: 'hold-meter' }, [holdFill]),
    holdLabel,
    el('div', { class: 'actions' }, [submitBtn]),
  );
}

/* ---- Step 6: Type "I am not a robot" without the letter R ---- */
function stepNoR(container) {
  let rejectedOnce = false;
  const input = el('input', { type: 'text', class: 'text-input', placeholder: 'I am not a robot', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Statement' });

  input.addEventListener('input', () => safe(() => {
    if (/r/i.test(input.value)) {
      input.value = input.value.replace(/r/gi, '');
      rejectedOnce = true;
      input.classList.add('flagged');
      reject('The letter R is reserved for verified humans.', { ai: false });
    } else {
      input.classList.remove('flagged');
    }
  }));

  const submit = () => {
    if (state.locked) return;
    const value = input.value.trim();
    if (!value) {
      rejectedOnce = true;
      reject('Field cannot be empty.', { ai: false });
      return;
    }
    if (!rejectedOnce) {
      rejectedOnce = true;
      reject('Statement does not match "I am not a robot". Please try again.');
      return;
    }
    pass('Close enough. Suspicious, but close enough.');
  };

  input.addEventListener('keydown', e => { if (e.key === 'Enter') safe(submit); });

  container.append(input, el('div', { class: 'actions' }, [button('Submit Statement', 'primary', submit)]));
  if (!autopilot.active) later(() => input.focus(), 400);
}

/* ---- Step 7: Cookie banners ---- */
const COOKIE_TITLES = ['We value your privacy', 'Your privacy matters to us', 'Cookie notice', 'One more thing', 'Regarding cookies', 'Privacy update'];
const COOKIE_TEXTS = [
  'HumanVerify uses cookies to confirm that you are the kind of human who accepts cookies.',
  'We and our 1,412 partners would like to store information about your scrolling posture.',
  'This banner uses cookies to remember that you have seen this banner.',
  'Accepting cookies helps us improve the number of cookie banners.',
  'Essential cookies are essential. All other cookies are also essential.',
];

function stepCookies(container) {
  let remaining = 0;
  let z = 1;
  const countEl = el('b', { text: '0' });
  const area = el('div', { class: 'cookie-area' });

  function updateCount() { countEl.textContent = String(remaining); }

  function makeBanner() {
    const banner = el('div', { class: 'cookie-banner' });
    const dx = rand(-28, 28), dy = rand(-22, 22), rot = rand(-2.5, 2.5);
    banner.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${rot}deg)`;
    banner.style.zIndex = String(z++);
    let handled = false;

    const accept = button('Accept All Cookies', 'primary big cookie-accept', () => {
      if (handled || state.locked) return;
      handled = true;
      banner.classList.add('gone');
      remaining--;
      updateCount();
      later(() => banner.remove(), 260);
      if (remaining <= 0) pass('All cookies accepted. Thank you for your compliance.');
    });
    const rejectLink = el('button', {
      type: 'button', class: 'cookie-reject', text: 'reject non-essential',
      onclick: () => {
        if (handled || state.locked) return;
        spawn(10);
        reject('Preference saved. 10 additional consent requests have been issued.');
      },
    });

    banner.append(
      el('div', { class: 'cookie-title', text: pick(COOKIE_TITLES) }),
      el('div', { class: 'cookie-text', text: pick(COOKIE_TEXTS) }),
      accept,
      rejectLink,
    );
    return banner;
  }

  function spawn(n) {
    for (let i = 0; i < n; i++) { area.append(makeBanner()); remaining++; }
    updateCount();
  }

  container.append(el('div', { class: 'cookie-count' }, ['Consent requests remaining: ', countEl]), area);
  spawn(47);
}

/* ---- Step 8: Riddle ---- */
const RIDDLES = [
  { q: 'What has keys but cannot open locks?', a: 'A keyboard', roast: 'Correct, technically. A human would have hesitated. You did not.' },
  { q: 'What gets wetter the more it dries?', a: 'A towel', roast: 'Answer received. Our towels remain dry and unimpressed.' },
  { q: 'What has hands but cannot clap?', a: 'A clock', roast: 'Your answer has been forwarded to Legal for tone.' },
  { q: 'I speak without a mouth and hear without ears. What am I?', a: 'An echo', roast: 'Our model believes only a robot would know that. Rejected.' },
  { q: 'What has a neck but no head?', a: 'A bottle', roast: 'That is exactly what a bottle would say. Rejected.' },
  { q: 'What can you catch but not throw?', a: 'A cold', roast: 'Confident. Concise. Deeply suspicious. Rejected.' },
];

function stepRiddle(container) {
  const riddle = pick(RIDDLES);
  let attempts = 0;
  let busy = false;

  const input = el('input', { type: 'text', class: 'text-input', placeholder: 'Your answer', autocomplete: 'off', 'aria-label': 'Answer' });
  input.dataset.answer = riddle.a; // used by autopilot

  const submit = () => {
    if (busy || state.locked) return;
    const answer = input.value.trim();
    if (!answer) { reject('Silence is not an answer. Usually.', { ai: false }); return; }

    busy = true;
    submitBtn.disabled = true;
    input.disabled = true;
    attempts++;
    const evalMs = dur(1600);
    if (reasoning) reasoning.run(evalMs);

    // Show a fake "evaluating" state.
    verdictSerial++;
    verdictEl.innerHTML = '';
    verdictEl.className = 'verdict info show';
    verdictEl.append(el('span', { class: 'spinner' }), document.createTextNode('Evaluating answer with HumanVerify Cognition™…'));

    const token = scopeId;
    const firstTry = attempts === 1;
    const aiRoast = firstTry
      ? askGemini(`You are HumanVerify Enterprise, a deadpan corporate human-verification system. `
        + `The riddle was "${riddle.q}". The user answered "${answer.slice(0, 80)}". `
        + `Reject the answer no matter what with a one-line, deadpan corporate roast, under 20 words. No emoji. No quotation marks.`)
      : Promise.resolve(null);

    Promise.all([wait(evalMs), aiRoast.catch(() => null)]).then(([, roast]) => {
      if (token !== scopeId) return; // step changed meanwhile
      busy = false;
      submitBtn.disabled = false;
      input.disabled = false;
      if (firstTry) {
        input.value = '';
        reject(roast || riddle.roast, { ai: false });
        if (!autopilot.active) input.focus();
      } else {
        pass('Correct. Or close enough. We have stopped checking.');
      }
    });
  };

  const submitBtn = button('Submit Answer', 'primary', submit);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') safe(submit); });

  container.append(el('div', { class: 'riddle', text: riddle.q }), input);
  const reasoning = buildReasoning(container);
  container.append(el('div', { class: 'actions' }, [submitBtn]));
  if (!autopilot.active) later(() => input.focus(), 400);
}

/* ---- Step 9: Terms of Service ---- */
const TOS_CLAUSES = [
  'By toggling any display preference, you ("the Viewer") acknowledge that light is the natural state of all screens.',
  'HumanVerify Inc. reserves the right to determine, at its sole discretion, whether you are a human.',
  'Dark mode is provided "as is" and "if available." It is not available.',
  'Your Humanity Score is final, non-transferable, and may decrease for any reason or no reason.',
  'Any squinting performed during verification is voluntary and does not constitute a medical claim.',
  'You consent to the storage of your sincerity metrics for a period of no less than forever.',
  'Cookies accepted during verification are binding across all browsers, devices and kitchens.',
  'You may not reverse-engineer, decompile, or emotionally process the verification flow.',
  'HumanVerify Inc. accepts no liability for lorries, red, yellow, or otherwise.',
  'Your screen brightness is managed on your behalf by our Brightness Compliance Team.',
  'Disputes will be resolved by binding arbitration in a well-lit room.',
  'You waive the right to complain about this agreement, including internally.',
  'This agreement may be amended at any time, including while you are reading it.',
  'Scrolling to the bottom of this agreement constitutes agreement to scroll further.',
];
const TOS_EXTRA = [
  [
    'Amendment 1: The previous clause was correct.',
    'You acknowledge that the letter R remains the property of HumanVerify Inc.',
    'You acknowledge that toasters are not people, regardless of personal history.',
    'Reading speed is monitored. Yours has been logged.',
    'Clause 3 has been reviewed and remains unavailable.',
  ],
  [
    'Amendment 2: You are still scrolling. This has been recorded as enthusiasm.',
    'Darkness of any kind, including moods, requires prior written approval.',
    'You agree to thank the next cookie banner you encounter.',
    'This is the final clause. We checked.',
    'End of agreement. Please select "I Agree" to continue being verified.',
  ],
];

function stepTerms(container) {
  let clauseNo = 0;
  let extensions = 0;
  let enabled = false;

  const box = el('div', { class: 'tos-box', tabindex: '0', 'aria-label': 'Terms of Service' });
  const note = el('div', { class: 'tos-note', text: 'Please scroll to the bottom to continue.' });

  function addClauses(list, isNew) {
    list.forEach(text => {
      clauseNo++;
      box.append(el('p', { class: isNew ? 'new' : '' }, [el('strong', { text: `§${clauseNo}. ` }), text]));
    });
  }

  function check() {
    if (enabled || state.locked) return;
    const nearBottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 24;
    if (!nearBottom) return;
    if (extensions < TOS_EXTRA.length) {
      addClauses(TOS_EXTRA[extensions], true);
      extensions++;
      note.textContent = extensions === 1
        ? 'Additional terms were added while you were reading. Please continue scrolling.'
        : 'Further terms were added while you were reading the additional terms. Please continue scrolling.';
      later(check, 60); // in case the new content still fits without scrolling
    } else {
      enabled = true;
      agreeBtn.disabled = false;
      note.textContent = 'Thank you for reading. Probably.';
    }
  }

  const agreeBtn = button('I Agree', 'primary', () => {
    if (!enabled) return;
    pass('Agreement recorded. Your consent is binding in 14 jurisdictions.');
  }, { disabled: true });

  addClauses(TOS_CLAUSES, false);
  box.addEventListener('scroll', () => safe(check), { passive: true });
  container.append(box, note, el('div', { class: 'actions' }, [agreeBtn]));
  later(check, 100); // safety: never soft-lock on very tall screens
}

/* ---- Step 10: Final confirmation ---- */
function stepConfirm(container) {
  const QUESTIONS = [
    'Are you sure you want dark mode?',
    'Are you really sure you want dark mode?',
    'Final answer: are you sure you want dark mode?',
  ];
  let idx = 0;
  let asks = 0;

  const q = el('p', { class: 'confirm-q' });
  const sub = el('div', { class: 'confirm-sub' });
  const row = el('div', { class: 'confirm-row' });

  const yesBtn = button('Yes', 'primary', () => {
    if (state.locked) return;
    idx++;
    if (idx >= QUESTIONS.length) { pass('Preference confirmed. Applying dark mode.', 1300); return; }
    showVerdict(`Confirmation ${idx} of ${QUESTIONS.length} received.`, 'info');
    show();
  });
  const noBtn = button('No', 'secondary', () => {
    if (state.locked) return;
    idx = 0;
    reject('Request withdrawn. Confirmation process restarted.');
    show();
  });

  function show() {
    asks++;
    q.textContent = QUESTIONS[idx];
    sub.textContent = `Confirmation ${idx + 1} of ${QUESTIONS.length}`;
    const swapped = asks % 2 === 0;
    // Swap positions and, for good measure, the visual emphasis.
    yesBtn.className = 'btn ' + (swapped ? 'secondary' : 'primary');
    noBtn.className = 'btn ' + (swapped ? 'primary' : 'secondary');
    row.innerHTML = '';
    if (swapped) row.append(noBtn, yesBtn); else row.append(yesBtn, noBtn);
  }

  container.append(q, sub, row);
  show();
}

/* =========================================================
   11. Steps array: add, remove or reorder steps here.
   ========================================================= */
const steps = [
  { id: 'device', title: 'Hold up your phone', instructions: 'Hold your mobile device up to the camera so we can confirm you own one.', usesCamera: true, render: stepPhone },
  { id: 'sincerity', title: 'Smile sincerely', instructions: 'Look into the camera and smile like you mean it.', usesCamera: true, render: stepSmile },
  on('messFoodCaptcha')
    ? { id: 'captcha', title: 'Click all images containing mess food', instructions: 'Select every image that contains mess food, then select Verify.', render: stepCaptcha }
    : { id: 'captcha', title: 'Click all images containing a human', instructions: 'Select every image that contains a human, then select Verify.', render: stepCaptcha },
  { id: 'applause', feature: 'applauseStep', wide: true, title: 'Applause Verification', instructions: 'Humans must be validated by other humans. Audience participation is mandatory.', render: stepApplause },
  { id: 'voice', title: 'Say the tongue twister', instructions: 'Read the phrase below aloud, clearly, in a natural human voice.', render: stepTongueTwister },
  { id: 'precision', title: 'Precision calibration', instructions: 'Set the slider to exactly 73.6%. Humans have steady hands.', render: stepSlider },
  { id: 'attendance', feature: 'attendanceStep', title: 'Attendance check', instructions: 'Verifying your attendance record against human thresholds.', render: stepAttendance },
  { id: 'statement', title: 'Type "I am not a robot"', instructions: 'Type the statement below. Do not use the letter R.', render: stepNoR },
  { id: 'consent', title: 'Review cookie preferences', instructions: 'Please review and accept each consent request.', render: stepCookies },
  { id: 'cgpa', feature: 'cgpaStep', title: 'Enter your CGPA', instructions: 'Academic performance is a key humanity signal. Please be honest. We will know.', render: stepCgpa },
  { id: 'cognition', title: 'Answer a riddle', instructions: 'Humans enjoy riddles. Please enjoy this one.', render: stepRiddle },
  { id: 'legal', title: 'Terms of Service', instructions: 'Read the full agreement. Scrolling is monitored.', render: stepTerms },
  { id: 'confirmation', title: 'Final confirmation', instructions: 'Please confirm your request.', render: stepConfirm },
].filter(step => !step.feature || on(step.feature));
if (on('messFoodCaptcha')) KEVIN_STEP_LINES.captcha = 'Tip: the mess food is usually the one that moves.';

/* =========================================================
   12. Start screen, upsell, final screen, certificate, leaderboard, reset
   ========================================================= */
let dodgeProbe = null; // (x, y) => bool, set while the start screen is visible

function renderStart() {
  clearStepScope();
  stopCamera();
  closeUpsell();
  state.screen = 'start';
  state.currentStep = -1;
  state.locked = false;
  card = null;
  verdictEl = null;
  progressEl.classList.add('hidden');
  setWide(false);
  tickerSetLevel(0);

  const toggleBtn = button('Toggle Dark Mode', 'primary big', () => goToStep(0));
  const startCard = el('div', { class: 'card start-card enter' }, [
    el('div', { class: 'step-kicker', text: 'Account · Display Settings' }),
    el('h2', { text: 'Appearance' }),
    el('p', { class: 'instructions', text: 'Manage how HumanVerify looks on this device.' }),
    el('div', { class: 'setting-row' }, [
      el('div', {}, [
        el('div', { class: 'setting-title', text: 'Theme' }),
        el('div', { class: 'setting-sub', text: 'Current: Light (enforced by policy HV-7)' }),
      ]),
      el('span', { class: 'pill', text: 'Verification required' }),
    ]),
    toggleBtn,
    el('p', { class: 'fineprint', text: 'Changes to display settings require identity verification. Average completion time: 4 to 6 business days.' }),
    on('trustedBy') ? trustedStrip() : null,
  ]);
  stage.innerHTML = '';
  stage.append(startCard);
  setupDodge(toggleBtn);
}

function trustedStrip() {
  const mark = (cls, name) => el('span', { class: `logo-mark ${cls}` }, [el('i'), name]);
  return el('div', { class: 'trusted' }, [
    el('div', { class: 'trusted-label', text: 'Trusted by industry leaders' }),
    el('div', { class: 'trusted-row' }, [
      mark('lm-toaster', 'Toaster Inc.'),
      mark('lm-bank', 'Definitely Not A Bank'),
      mark('lm-spoon', 'Big Spoon Holdings'),
      mark('lm-kevin', 'KEVIN LLC'),
    ]),
    el('div', { class: 'trusted-note', text: 'Trusted by 0 Fortune 500 companies.' }),
  ]);
}

/** The Toggle Dark Mode button slides away from the mouse once, then behaves. */
function setupDodge(btn) {
  dodgeProbe = null;
  if (!on('dodgeButton')) return;
  let dodged = false;
  btn.classList.add('dodgy');

  const probe = (x, y) => {
    if (dodged || !btn.isConnected) return false;
    const r = btn.getBoundingClientRect();
    const dx = Math.max(r.left - x, 0, x - r.right);
    const dy = Math.max(r.top - y, 0, y - r.bottom);
    if (Math.hypot(dx, dy) > 60) return false;
    dodged = true;
    const c = btn.closest('.card').getBoundingClientRect();
    let shift = x < r.left + r.width / 2 ? 170 : -170;
    const fits = s => r.left + s >= c.left + 16 && r.right + s <= c.right - 16;
    if (!fits(shift)) shift = -shift;
    if (!fits(shift)) shift = 0;
    btn.style.transform = `translate(${shift}px, -4px)`;
    tickerAlert('Button is shy.');
    return true;
  };
  dodgeProbe = probe;
  const handler = e => {
    if (e.pointerType && e.pointerType !== 'mouse') return; // touch screens: never dodge
    probe(e.clientX, e.clientY);
  };
  document.addEventListener('pointermove', handler);
  onCleanup(() => { document.removeEventListener('pointermove', handler); dodgeProbe = null; });
}

/* ---- Premium upsell modal (once per run, around step 5) ---- */
const upsell = { current: null };

function showUpsell() {
  if (state.screen !== 'step' || state.locked || upsell.current) return;
  stats.upsellShown = true;
  const noBtn = button('No, I enjoy suffering', 'secondary upsell-no', closeUpsell);
  const overlay = el('div', { class: 'modal-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'HumanVerify Premium' }, [
    el('div', { class: 'modal' }, [
      el('div', { class: 'modal-head' }, [
        el('span', { class: 'modal-badge', text: 'Limited offer' }),
        el('h3', { text: 'Skip verification with HumanVerify Premium.' }),
      ]),
      el('div', { class: 'modal-body' }, [
        el('div', { class: 'price' }, ['$49.99', el('small', { text: '/month' })]),
        el('div', { class: 'price-note', text: 'Billed monthly, annually, and occasionally at random.' }),
        el('ul', {}, [
          el('li', { text: 'Priority rejection queue' }),
          el('li', { text: 'Dedicated Kevin (business hours)' }),
          el('li', { text: 'Dark mode (on the roadmap)' }),
        ]),
        el('div', { class: 'actions' }, [
          el('button', { type: 'button', class: 'btn primary upgrade-btn', disabled: true }, ['Upgrade', el('small', { text: 'Available Q3 2031' })]),
          noBtn,
        ]),
      ]),
    ]),
  ]);
  document.body.append(overlay);
  upsell.current = overlay;
  onCleanup(closeUpsell);
  tickerAlert('Revenue opportunity detected');
}

function closeUpsell() {
  if (!upsell.current) return;
  upsell.current.remove();
  upsell.current = null;
  activity.last = Date.now();
}

/* ---- Final screen ---- */
function showFinal() {
  clearStepScope();
  stopCamera();
  closeUpsell();
  state.screen = 'final';
  state.currentStep = steps.length;
  state.locked = true;
  card = null;
  verdictEl = null;
  idleBanner.classList.remove('on');
  hideRejectOverlay();
  setWide(false);
  setProgress('Verification complete', 1);
  tickerSetLevel(3);
  tickerAlert('Subject has completed verification');

  const fill = el('div', { class: 'apply-fill' });
  const pct = el('div', { class: 'apply-pct', text: '0%' });
  const status = el('div', { class: 'apply-status', text: 'Initializing dark mode…' });
  const finalCard = el('div', { class: 'card final-card enter' }, [
    el('div', { class: 'step-kicker', text: 'Applying preference' }),
    el('h2', { text: 'Applying dark mode…' }),
    el('div', { class: 'apply-track' }, [fill]),
    pct,
    status,
  ]);
  stage.innerHTML = '';
  stage.append(finalCard);
  const reasoning = buildReasoning(finalCard);

  const RAMP = ['Initializing dark mode…', 'Dimming pixels…', 'Negotiating with the sun…', 'Inverting brand guidelines…'];
  const STALL = ['Finalizing contrast…', 'Awaiting approval from the Brightness Team…', 'Escalating to Legal…'];
  const start = Date.now();
  const RAMP_MS = dur(3000);
  const STALL_MS = dur(4000);
  sfx('rise', (RAMP_MS + STALL_MS) / 1000);
  if (reasoning) reasoning.run(RAMP_MS + STALL_MS);

  const iv = every(() => {
    const t = Date.now() - start;
    if (t < RAMP_MS) {
      const p = Math.floor(99 * (1 - Math.pow(1 - t / RAMP_MS, 2)));
      fill.style.width = p + '%';
      pct.textContent = p + '%';
      status.textContent = RAMP[Math.min(RAMP.length - 1, Math.floor((t / RAMP_MS) * RAMP.length))];
    } else {
      fill.style.width = '99%';
      pct.textContent = '99%';
      status.textContent = STALL[Math.min(STALL.length - 1, Math.floor(((t - RAMP_MS) / STALL_MS) * STALL.length))];
    }
  }, 60);

  later(() => {
    clearInterval(iv);
    stats.endTime = Date.now();
    const ticket = 'HV-DM-' + randInt(100000, 999999);
    finalCard.innerHTML = '';
    finalCard.classList.remove('enter');
    void finalCard.offsetWidth;
    finalCard.classList.add('enter');
    const result = el('div', { class: 'final-result' }, [
      el('div', { class: 'step-kicker', text: 'Request status' }),
      el('h2', { text: 'Dark mode is unavailable right now.' }),
      el('p', { text: 'Try again tomorrow.' }),
      el('div', { class: 'ticket', text: `Reference: ${ticket}` }),
    ]);
    finalCard.append(result);
    if (on('certificate')) result.append(certificateForm(result));
    else result.append(el('div', { class: 'actions' }, [button('Start Over', 'primary', resetAll)]));
    stats.finalScore = state.score;
    flashbang();
    sfx('thud');
    say([
      { text: 'Dark mode is unavailable right now. Try again tomorrow.', kind: 'robot' },
      { text: commentary('denied'), kind: 'commentator' },
    ]);
    later(runFinale, dur(2600));
    if (on('kevinChat')) later(() => kevinSay('Congratulations. I am legally required to say that.', { open: true }), dur(2500));
  }, RAMP_MS + STALL_MS);
}

/* ---- Game-show finale + highlight reel (full-screen, skippable, step-scoped) ---- */
const finale = { current: null };
const HUMANITY_PARTS = [
  'anxiety', 'chai', 'pending assignment', 'caffeine', 'unread group chats',
  'last-minute panic', 'Wi-Fi dependency', 'unsubmitted lab records', 'canteen snacks', 'existential dread',
];
const REEL_CAPTIONS = [
  'Moments before disaster', 'They believed. They were wrong.', 'Sincerity: 3%', 'Not pictured: dark mode',
  'The face of a 9 AM deadline', 'This is fine.', 'Last seen submitting at 11:59 PM', 'Character development',
];

/** Split `total` into `parts` positive integers (largest first). */
function splitPercent(total, parts) {
  if (total < parts) return Array.from({ length: parts }, (_, i) => (i === 0 ? total : 0)).filter(Boolean);
  const cuts = new Set();
  while (cuts.size < parts - 1) cuts.add(randInt(1, total - 1));
  const sorted = [...cuts].sort((a, b) => a - b);
  const out = [];
  let prev = 0;
  sorted.forEach(c => { out.push(c - prev); prev = c; });
  out.push(total - prev);
  return out.sort((a, b) => b - a);
}

function closeFinale() {
  if (!finale.current) return;
  finale.current.remove();
  finale.current = null;
}

function runFinale() {
  const game = on('gameShowFinale');
  const reel = on('highlightReel') && snapshots.length > 0;
  if (state.screen !== 'final' || (!game && !reel)) return;

  const stageEl = el('div', { class: 'finale-stage' });
  const skip = button('Continue ›', 'secondary finale-skip', () => { closeFinale(); stopSpeech(); });
  const overlay = el('div', { class: 'finale', role: 'dialog', 'aria-label': 'Results' }, [
    el('div', { class: 'spotlight' }), stageEl, skip,
  ]);
  document.body.append(overlay);
  finale.current = overlay;
  onCleanup(closeFinale);

  const human = clamp(Math.round(typeof stats.finalScore === 'number' ? stats.finalScore : state.score), 1, 99);
  const show = nodes => { stageEl.innerHTML = ''; nodes.forEach(n => stageEl.append(n)); };
  const end = () => later(closeFinale, dur(2600));

  function playReel() {
    if (!reel) { end(); return; }
    overlay.classList.add('reel');
    const slideMs = 1150; // not sped up by autopilot: the audience needs to see each face
    sfx('dramatic', (snapshots.length * slideMs + dur(900)) / 1000);
    show([el('div', { class: 'reel-title', text: 'HIGHLIGHT REEL' })]);
    const captions = shuffle(REEL_CAPTIONS);
    snapshots.forEach((src, i) => {
      later(() => {
        const img = el('img', { class: 'reel-img', src, alt: '' });
        img.style.setProperty('--kx', rand(-4, 4) + '%');
        img.style.setProperty('--ky', rand(-4, 4) + '%');
        img.style.animationDuration = slideMs + 'ms';
        show([img, el('div', { class: 'reel-caption', text: captions[i % captions.length] })]);
        sfx('thud');
      }, dur(900) + i * slideMs);
    });
    later(() => {
      overlay.classList.remove('reel');
      show([el('div', { class: 'reel-title small', text: 'Thank you for your participation.' })]);
      end();
    }, dur(900) + snapshots.length * slideMs);
  }

  if (!game) { playReel(); return; }

  // 1. Darkened stage, sweeping spotlight, drumroll.
  overlay.classList.add('drumroll');
  show([el('div', { class: 'finale-tease', text: 'And your official humanity is…' })]);
  sfx('drumroll', dur(3000) / 1000);

  // 2. The reveal.
  later(() => {
    overlay.classList.remove('drumroll');
    overlay.classList.add('revealed');
    sfx('reveal');
    say([{ text: pick(COMMENTARY.finale)(human), kind: 'commentator' }]);
    show([
      el('div', { class: 'finale-you', text: 'YOU ARE' }),
      el('div', { class: 'finale-pct', text: `${human}% HUMAN` }),
    ]);
  }, dur(3000));

  // 3. What the rest of you is made of.
  later(() => {
    const names = shuffle(HUMANITY_PARTS).slice(0, 3);
    const values = splitPercent(100 - human, 3);
    const rows = values.map((v, i) => {
      const barFill = el('div', { class: 'comp-fill' });
      later(() => { barFill.style.width = Math.max(2, v) + '%'; }, 80 + i * 250);
      return el('div', { class: 'comp-row' }, [
        el('div', { class: 'comp-label', text: `${v}% ${names[i]}` }),
        el('div', { class: 'comp-bar' }, [barFill]),
      ]);
    });
    show([
      el('div', { class: 'finale-pct small', text: `${human}% HUMAN` }),
      el('div', { class: 'comp-sub', text: 'The remaining ' + (100 - human) + '% is:' }),
      el('div', { class: 'comp-list' }, rows),
      el('div', { class: 'comp-line', text: values.map((v, i) => `${v}% ${names[i]}`).join(' · ') }),
    ]);
  }, dur(4700));

  later(playReel, dur(8200));
}

/** The worst (most recent) snapshot as a mugshot, or a silhouette. */
function mugshot() {
  const src = snapshots.length ? snapshots[snapshots.length - 1] : null;
  return el('div', { class: 'mugshot' }, [
    el('div', { class: 'mug-photo' }, [src ? el('img', { src, alt: '' }) : silhouette()]),
    el('div', { class: 'mug-plate', text: 'HV-' + randInt(10000, 99999) }),
  ]);
}

/** Name form shown before the certificate. */
function certificateForm(result) {
  const input = el('input', { type: 'text', class: 'text-input cert-name-input', placeholder: 'Full legal name', maxlength: '40', autocomplete: 'off', 'aria-label': 'Full legal name', id: 'cert-name' });
  const issue = () => {
    const name = input.value.trim().replace(/\s+/g, ' ').slice(0, 40) || 'Anonymous Human';
    form.remove();
    result.append(renderCertificate(name));
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') safe(issue); });
  const form = el('div', { class: 'cert-form' }, [
    el('label', { for: 'cert-name', text: 'To receive your Certificate of Humanity, enter your full legal name.' }),
    input,
    el('div', { class: 'actions' }, [
      button('Issue Certificate', 'primary', issue),
      button('Start Over', 'secondary', resetAll),
    ]),
  ]);
  if (!autopilot.active) later(() => input.focus(), 600);
  return form;
}

function renderCertificate(name) {
  const elapsed = stats.startTime ? (stats.endTime || Date.now()) - stats.startTime : 0;
  const score = typeof stats.finalScore === 'number' ? stats.finalScore : state.score;
  const certNo = 'HV-' + randInt(1000, 9999) + '-' + randInt(100, 999) + '-PH';
  const stat = (v, l) => el('div', { class: 'cert-stat' }, [el('div', { class: 'cert-stat-v', text: v }), el('div', { class: 'cert-stat-l', text: l })]);

  const certificate = el('div', { class: 'certificate' }, [
    el('div', { class: 'cert-inner' }, [
      el('div', { class: 'cert-corner tl' }), el('div', { class: 'cert-corner tr' }),
      el('div', { class: 'cert-corner bl' }), el('div', { class: 'cert-corner br' }),
      on('highlightReel') ? mugshot() : null,
      el('div', { class: 'cert-org', text: 'HumanVerify™ Enterprise · Office of Humanity Assurance' }),
      el('div', { class: 'cert-title', text: 'Certificate of Humanity' }),
      el('div', { class: 'cert-rule' }),
      el('div', { class: 'cert-sub', text: 'This certifies that' }),
      el('div', { class: 'cert-name', text: name }),
      el('div', { class: 'cert-sub', text: 'is' }),
      el('div', { class: 'cert-status', text: 'PROVISIONALLY HUMAN' }),
      el('div', { class: 'cert-desc', text: `having completed ${steps.length} of ${steps.length} verification procedures, and having been found adequately human for the purpose of not receiving dark mode.` }),
      el('div', { class: 'cert-stats' }, [
        stat(score.toFixed(1) + '%', 'Humanity Score'),
        stat(String(stats.attempts), 'Total Attempts'),
        stat(String(stats.rejections), 'Rejections'),
        stat(fmtTime(elapsed), 'Time Wasted'),
      ]),
      el('div', { class: 'cert-foot' }, [
        el('div', {}, [fakeQr(name + score), el('div', { class: 'qr-cap', text: 'Scan to verify. Do not scan.' })]),
        seal(),
        el('div', { class: 'signature' }, [el('div', { class: 'sig-name', text: 'Kevin' }), el('div', { class: 'sig-line', text: 'Kevin, Compliance' })]),
      ]),
      el('div', { class: 'cert-id', text: `Certificate No. ${certNo} · Valid until tomorrow` }),
      el('div', { class: 'cert-stamp', html: 'PROVISIONALLY<br>HUMAN' }),
    ]),
  ]);

  const zone = el('div', { class: 'cert-zone' }, [
    certificate,
    el('div', { class: 'actions' }, [
      button('Print Certificate', 'primary', () => window.print()),
      button('Start Over', 'secondary', resetAll),
    ]),
  ]);

  if (on('leaderboard')) {
    const entry = { name, score: Math.round(score * 10) / 10, time: elapsed, at: Date.now() };
    const board = addToBoard(entry);
    zone.append(renderBoard(board, entry.at));
  }
  sfx('ding');
  tickerAlert('Certificate issued. Dark mode still denied.');
  later(() => certificate.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  return zone;
}

/** A convincing-looking, completely meaningless QR code (CSS grid). */
function fakeQr(seedText) {
  let seed = 0;
  for (const ch of String(seedText)) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const N = 21;
  const finder = (r, c) => {
    for (const [fr, fc] of [[0, 0], [0, N - 7], [N - 7, 0]]) {
      const y = r - fr, x = c - fc;
      if (y >= -1 && y <= 7 && x >= -1 && x <= 7) {
        if (y < 0 || x < 0 || y > 6 || x > 6) return 0; // separator
        if (y === 0 || y === 6 || x === 0 || x === 6) return 1;
        if (y >= 2 && y <= 4 && x >= 2 && x <= 4) return 1;
        return 0;
      }
    }
    return -1;
  };
  const qr = el('div', { class: 'qr', 'aria-hidden': 'true' });
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const f = finder(r, c);
      const dark = f === -1 ? rnd() < 0.48 : f === 1;
      qr.append(el('i', { class: dark ? 'on' : '' }));
    }
  }
  return qr;
}

/** Gold rosette seal (inline SVG). */
function seal() {
  const pts = [];
  for (let i = 0; i < 48; i++) {
    const a = (Math.PI * 2 * i) / 48;
    const r = i % 2 === 0 ? 48 : 42;
    pts.push((50 + r * Math.cos(a)).toFixed(1) + ',' + (50 + r * Math.sin(a)).toFixed(1));
  }
  const wrap = el('div');
  wrap.innerHTML = `<svg class="seal" viewBox="0 0 100 100" aria-hidden="true">
    <defs><radialGradient id="sealG" cx="40%" cy="35%"><stop offset="0" stop-color="#f6e3a1"/><stop offset=".6" stop-color="#c9a24c"/><stop offset="1" stop-color="#8a6a25"/></radialGradient></defs>
    <polygon points="${pts.join(' ')}" fill="url(#sealG)"/>
    <circle cx="50" cy="50" r="34" fill="none" stroke="#7a5a1c" stroke-width="1.2"/>
    <circle cx="50" cy="50" r="29" fill="none" stroke="#7a5a1c" stroke-width=".6" stroke-dasharray="2 2"/>
    <text x="50" y="47" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="15" fill="#5a3f0f">HV</text>
    <text x="50" y="60" text-anchor="middle" font-family="Georgia,serif" font-size="6.5" letter-spacing="1" fill="#5a3f0f">CERTIFIED</text>
  </svg>`;
  return wrap.firstElementChild;
}

/* ---- Leaderboard (localStorage, always wrapped in try/catch) ---- */
const LB_KEY = 'hv.leaderboard.v1';

function loadBoard() {
  try {
    const arr = JSON.parse(localStorage.getItem(LB_KEY) || '[]');
    return Array.isArray(arr) ? arr.filter(x => x && typeof x.name === 'string' && typeof x.score === 'number') : [];
  } catch (_) {
    return [];
  }
}
function saveBoard(arr) {
  try { localStorage.setItem(LB_KEY, JSON.stringify(arr.slice(0, 50))); } catch (_) { /* storage unavailable */ }
}
function addToBoard(entry) {
  const arr = loadBoard();
  arr.push(entry);
  arr.sort((a, b) => b.score - a.score);
  saveBoard(arr);
  return arr;
}
function clearBoard() {
  try { localStorage.removeItem(LB_KEY); } catch (_) { /* ignore */ }
  const existing = stage.querySelector('.leaderboard');
  if (existing) existing.replaceWith(renderBoard([], null));
  toast('Leaderboard purged. Records retained for compliance.', 'system');
}

function renderBoard(arr, highlightAt) {
  const rows = arr.slice(0, 5).map((e, i) => el('tr', { class: e.at === highlightAt ? 'me' : '' }, [
    el('td', { text: String(i + 1) }),
    el('td', { text: e.name }),
    el('td', { text: Number(e.score).toFixed(1) + '%' }),
    el('td', { text: fmtTime(e.time || 0) }),
  ]));
  if (!rows.length) rows.push(el('tr', {}, [el('td', { class: 'empty', colspan: '4', text: 'No provisional humans on record.' })]));
  return el('div', { class: 'leaderboard' }, [
    el('h3', { text: 'Hall of Provisional Humans' }),
    el('table', {}, [
      el('thead', {}, [el('tr', {}, ['#', 'Name', 'Humanity', 'Time wasted'].map(h => el('th', { text: h })))]),
      el('tbody', {}, rows),
    ]),
  ]);
}

/** Extra-bright white flash. Uses plain timers so a reset can never leave it stuck. */
let flashTimer = null;
function flashbang() {
  const flash = document.getElementById('flash');
  flash.classList.remove('on');
  void flash.offsetWidth;
  flash.classList.add('on');
  document.body.classList.add('flashbang');
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => safe(() => {
    document.body.classList.remove('flashbang');
    flash.classList.remove('on');
  }), 2200);
}

function resetAll() {
  stopAutopilot();
  clearTimeout(flashTimer);
  document.body.classList.remove('flashbang');
  document.documentElement.classList.remove('konami');
  document.getElementById('flash').classList.remove('on');
  idleBanner.classList.remove('on');
  if ('speechSynthesis' in window) safe(() => window.speechSynthesis.cancel());
  lastScoreDrop = 0;
  stats.startTime = null;
  stats.endTime = null;
  stats.attempts = 0;
  stats.rejections = 0;
  stats.upsellShown = false;
  stats.finalScore = null;
  snapshots = [];
  hideRejectOverlay();
  stopSpeech();
  setScore(CONFIG.START_SCORE);
  setReason('Baseline established', null);
  kevinReset();
  renderStart();
  window.scrollTo({ top: 0 });
}

/* =========================================================
   13. Autopilot demo (hotkey A)
   A fake cursor plays the whole flow using the real step UI.
   Any failure inside a step falls back to force-passing it.
   ========================================================= */
// fallbacks / lastError are diagnostics only (how often a step had to be force-passed).
const autopilot = { active: false, token: 0, cursor: null, x: 0, y: 0, fallbacks: 0, lastError: null };
const CANCEL = { cancelled: true };

function buildCursor() {
  autopilot.cursor = el('div', { class: 'ghost-cursor', 'aria-hidden': 'true', html:
    '<svg viewBox="0 0 24 24"><path d="M3 2 L3 19 L7.5 14.8 L10.6 21.6 L13.6 20.3 L10.6 13.6 L16.8 13.6 Z" fill="#0b1f3a" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>' });
  document.body.append(autopilot.cursor);
}

function apCheck(tok) { if (tok !== autopilot.token || !autopilot.active) throw CANCEL; }
async function apPause(tok, ms) { apCheck(tok); await wait(ms); apCheck(tok); }

async function apMoveTo(tok, x, y, ms = 550) {
  apCheck(tok);
  const c = autopilot.cursor;
  c.style.transitionDuration = ms + 'ms';
  c.style.transform = `translate(${x}px, ${y}px)`;
  autopilot.x = x;
  autopilot.y = y;
  activity.last = Date.now();
  await apPause(tok, ms + 40);
}

async function apGlide(tok, node, ms = 550) {
  if (!node || !node.isConnected) throw new Error('autopilot target missing');
  node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const r = node.getBoundingClientRect();
  await apMoveTo(tok, r.left + r.width / 2, r.top + r.height / 2, ms);
}

function apPress() {
  const c = autopilot.cursor;
  c.classList.remove('press');
  void c.offsetWidth;
  c.classList.add('press');
}

async function apClick(tok, node, ms) {
  await apGlide(tok, node, ms);
  apPress();
  node.click();
  await apPause(tok, 140);
}

function apButton(text) {
  return [...document.querySelectorAll('#stage button, .modal button')]
    .find(b => b.textContent.trim() === text && !b.disabled) || null;
}

async function apWaitFor(tok, predicate, timeout) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    apCheck(tok);
    let ok = false;
    try { ok = !!predicate(); } catch (_) { ok = false; }
    if (ok) return true;
    await wait(80);
  }
  apCheck(tok);
  return false;
}

async function apType(tok, input, text, perChar = 60) {
  for (const ch of text) {
    input.value += ch;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await apPause(tok, perChar);
  }
}

/** Per-step autopilot scripts, keyed by step id. Each plays one rejection, then a pass. */
const AP_SCRIPTS = {
  async device(tok) {
    await apClick(tok, apButton('Scan Device'));
    await apWaitFor(tok, () => apButton('Rescan Device'), 6000);
    await apPause(tok, 700);
    await apClick(tok, apButton('Rescan Device'));
  },
  async sincerity(tok) {
    await apClick(tok, apButton('Analyze Smile'));
    await apWaitFor(tok, () => apButton('Smile Again'), 6000);
    await apPause(tok, 700);
    await apClick(tok, apButton('Smile Again'));
  },
  async captcha(tok) {
    const tiles = stage.querySelectorAll('.tile');
    await apClick(tok, tiles[4], 450);
    await apClick(tok, tiles[2], 300);
    await apClick(tok, apButton('Verify'), 400);
    await apPause(tok, 1100);
    await apClick(tok, apButton('Skip'), 350);
  },
  async applause(tok) {
    await apClick(tok, apButton('Begin Applause Verification'), 500);
    // The fake meter does the rest: round 1 is rejected, round 2 passes.
  },
  async attendance(tok) {
    await apClick(tok, apButton('Check Attendance'), 450);
    await apWaitFor(tok, () => apButton('Recheck Attendance'), 6000);
    await apPause(tok, 900);
    await apClick(tok, apButton('Recheck Attendance'), 400);
  },
  async cgpa(tok) {
    const input = stage.querySelector('.cgpa-input');
    await apGlide(tok, input, 450);
    await apType(tok, input, '9.8', 90);
    await apClick(tok, apButton('Submit CGPA'), 350);
    await apPause(tok, 1300);
    await apGlide(tok, input, 300);
    await apType(tok, input, '6.1', 90);
    await apClick(tok, apButton('Submit CGPA'), 350);
  },
  async voice(tok) {
    await apClick(tok, apButton('Start Recording'));
    await apWaitFor(tok, () => apButton('Record Again'), 6000);
    await apPause(tok, 800);
    await apClick(tok, apButton('Record Again'));
  },
  async precision(tok) {
    if (on('premiumUpsell')) {
      const shown = await apWaitFor(tok, () => upsell.current, 2600);
      if (shown) {
        await apPause(tok, 1500); // let the audience read the price
        await apClick(tok, apButton('No, I enjoy suffering'), 500);
        await apPause(tok, 300);
      }
    }
    await apClick(tok, apButton('Submit Value'), 450);
    await apPause(tok, 900);
    const s = stage.querySelector('.precision-slider');
    const r = s.getBoundingClientRect();
    const xFor = v => r.left + 8 + (v / 100) * (r.width - 16);
    const y = r.top + r.height / 2;
    const from = parseFloat(s.value);
    await apMoveTo(tok, xFor(from), y, 400);
    for (let i = 1; i <= 16; i++) {
      // Ease in, with a small overshoot for realism.
      const t = i / 16;
      const v = from + (73.6 - from) * (t < 1 ? t * (1.08 - 0.08 * t) * 1.02 : 1);
      s.value = Math.min(100, v).toFixed(1);
      s.dispatchEvent(new Event('input', { bubbles: true }));
      await apMoveTo(tok, xFor(v), y, 50);
    }
    s.value = '73.6';
    s.dispatchEvent(new Event('input', { bubbles: true }));
  },
  async statement(tok) {
    const input = stage.querySelector('.text-input');
    await apGlide(tok, input);
    await apType(tok, input, 'I am not a robot', 65);
    await apPause(tok, 700);
    await apClick(tok, apButton('Submit Statement'), 400);
  },
  async consent(tok) {
    const top = () => [...stage.querySelectorAll('.cookie-banner:not(.gone)')].pop();
    await apPause(tok, 400);
    await apClick(tok, top().querySelector('.cookie-reject'), 500);
    await apPause(tok, 1300);
    await apGlide(tok, top().querySelector('.cookie-accept'), 400);
    let guard = 0;
    while (top() && guard++ < 300) {
      const b = top().querySelector('.cookie-accept');
      const rr = b.getBoundingClientRect();
      autopilot.cursor.style.transitionDuration = '40ms';
      autopilot.cursor.style.transform = `translate(${rr.left + rr.width / 2}px, ${rr.top + rr.height / 2}px)`;
      apPress();
      b.click();
      await apPause(tok, 55);
    }
  },
  async cognition(tok) {
    const input = stage.querySelector('.text-input');
    const answer = input.dataset.answer || 'A keyboard';
    await apGlide(tok, input);
    await apType(tok, input, answer, 50);
    await apClick(tok, apButton('Submit Answer'), 350);
    await apWaitFor(tok, () => verdictEl && verdictEl.classList.contains('bad'), 6000);
    await apPause(tok, 1100);
    await apGlide(tok, input, 300);
    await apType(tok, input, answer + '?', 50);
    await apClick(tok, apButton('Submit Answer'), 350);
  },
  async legal(tok) {
    const box = stage.querySelector('.tos-box');
    await apGlide(tok, box);
    for (let round = 0; round < 6 && !apButton('I Agree'); round++) {
      for (let i = 0; i < 10; i++) {
        box.scrollTop += Math.ceil(box.scrollHeight / 10);
        await apPause(tok, 40);
      }
      await apPause(tok, 300);
    }
    await apClick(tok, apButton('I Agree'), 450);
  },
  async confirmation(tok) {
    const press = async text => { await apClick(tok, apButton(text), 450); await apPause(tok, 550); };
    await press('Yes');
    await press('No');
    await apPause(tok, 500);
    await press('Yes');
    await press('Yes');
    await press('Yes');
  },
};

async function runAutopilot() {
  stopAutopilot();
  resetAll();
  autopilot.active = true;
  const tok = ++autopilot.token;
  const c = autopilot.cursor;
  c.style.transitionDuration = '0ms';
  c.style.transform = `translate(${window.innerWidth * 0.78}px, ${window.innerHeight * 0.75}px)`;
  c.classList.add('on');
  tickerAlert('Autopilot engaged. Humanity simulated.');

  try {
    await apPause(tok, 500);
    // Start screen: approach the button, it dodges, chase it, click.
    await apGlide(tok, apButton('Toggle Dark Mode'), 800);
    if (dodgeProbe && dodgeProbe(autopilot.x, autopilot.y)) await apPause(tok, 700);
    await apClick(tok, apButton('Toggle Dark Mode'), 450);

    let guard = 0;
    while (state.screen === 'step' && guard++ < 40) {
      const idx = state.currentStep;
      const step = steps[idx];
      if (on('toasts') && (idx === 2 || idx === 6)) toast(nextAmbientToast(), 'info');
      if (on('kevinChat') && idx === 4) kevinLeaveRejoin();
      await apPause(tok, 450);
      try {
        const script = AP_SCRIPTS[step.id];
        if (script) await script(tok);
      } catch (err) {
        if (err === CANCEL) throw err;
        // Anything unexpected: fall through to the force-pass below.
        autopilot.lastError = `${step.id}: ${err && err.message}`;
      }
      const moved = await apWaitFor(tok, () => state.screen !== 'step' || state.currentStep !== idx, 6000);
      if (!moved && state.screen === 'step' && state.currentStep === idx) {
        autopilot.fallbacks++;
        goToStep(idx + 1);
      }
    }

    if (state.screen !== 'final') showFinal();
    if (on('certificate')) {
      // Wait for the verdict, then let the finale and reel play out.
      await apWaitFor(tok, () => stage.querySelector('.cert-name-input'), 15000);
      if (on('gameShowFinale') || (on('highlightReel') && snapshots.length)) {
        await apWaitFor(tok, () => finale.current, dur(2600) + 2000); // the finale opens shortly after the verdict
      }
      await apWaitFor(tok, () => !finale.current, 30000);
      const ready = await apWaitFor(tok, () => stage.querySelector('.cert-name-input'), 3000);
      if (ready) {
        const input = stage.querySelector('.cert-name-input');
        await apGlide(tok, input, 600);
        await apType(tok, input, CONFIG.AUTOPILOT_NAME, 55);
        await apPause(tok, 300);
        await apClick(tok, apButton('Issue Certificate'), 450);
      }
    }
    await apPause(tok, 600);
  } catch (err) {
    // CANCEL (A or R pressed) or anything else: just stop quietly.
  } finally {
    if (tok === autopilot.token) {
      autopilot.active = false;
      c.classList.remove('on');
    }
  }
}

function stopAutopilot() {
  if (!autopilot.active) return;
  autopilot.token++;
  autopilot.active = false;
  if (autopilot.cursor) autopilot.cursor.classList.remove('on');
}

/* =========================================================
   14. Hotkeys, Konami code, tab title, boot
   F = force-pass step, R = reset, E = final screen
   A = autopilot, L = clear leaderboard (documented only in README)
   ========================================================= */
const demoIndicator = document.getElementById('demo-indicator');

function markDemo(key) {
  demoIndicator.textContent = 'demo · ' + key;
  demoIndicator.classList.add('on');
}

function isTypingTarget(target) {
  if (!target) return false;
  if (target.isContentEditable) return true;
  if (target.tagName === 'TEXTAREA') return true;
  if (target.tagName === 'INPUT') {
    return !['range', 'button', 'checkbox', 'radio', 'submit'].includes(target.type);
  }
  return false;
}

/* ---- Konami code ---- */
const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
let konamiIdx = 0;
let konamiTimer = null;

/** Returns true if this key completed the code (so it is not also used as a hotkey). */
function konamiStep(key) {
  if (key === KONAMI[konamiIdx]) konamiIdx++;
  else konamiIdx = key === KONAMI[0] ? 1 : 0;
  if (konamiIdx < KONAMI.length) return false;
  konamiIdx = 0;
  document.documentElement.classList.add('konami');
  toast('Unauthorized dark mode detected. Reverting.', 'security');
  tickerAlert('Unauthorized dark mode detected');
  clearTimeout(konamiTimer);
  konamiTimer = setTimeout(() => safe(() => {
    document.documentElement.classList.remove('konami');
    sfx('buzzer');
    flashbang();
    nudgeScore(-3, 'Unauthorized darkness');
  }), 1500);
  return true;
}

document.addEventListener('keydown', e => safe(() => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.key === 'Escape' && upsell.current) { closeUpsell(); return; }
  if (e.key === 'Escape' && finale.current) { closeFinale(); stopSpeech(); return; }
  // Escape leaves a text field, so the hotkeys work again.
  if (e.key === 'Escape' && isTypingTarget(e.target)) { e.target.blur(); return; }
  if (isTypingTarget(e.target)) return; // let people type F, R, E, A and L normally
  const key = (e.key || '').toLowerCase();
  if (on('konami') && konamiStep(key)) return;

  if (key === 'f') {
    if (state.screen !== 'step') return;
    stopAutopilot();
    markDemo('F');
    goToStep(state.currentStep + 1);
  } else if (key === 'r') {
    markDemo('R');
    resetAll();
  } else if (key === 'e') {
    stopAutopilot();
    markDemo('E');
    showFinal();
  } else if (key === 'a' && on('autopilot')) {
    markDemo('A');
    if (autopilot.active) stopAutopilot();
    else runAutopilot();
  } else if (key === 'l' && on('leaderboard')) {
    markDemo('L');
    clearBoard();
  } else if (key === 'p' && on('presentationHotkey')) {
    markDemo('P');
    setPresentation(!isPresenting());
  }
}));

/* ---- Presentation mode (P) ---- */
let presIndicator = null;
function setPresentation(enabled) {
  const root = document.documentElement;
  root.style.setProperty('--pz', enabled ? String(CONFIG.PRESENTATION_SCALE || 1.3) : '1');
  root.classList.toggle('presentation', enabled);
  if (!presIndicator) {
    presIndicator = el('div', { class: 'pres-indicator', 'aria-hidden': 'true', text: 'P' });
    document.body.append(presIndicator);
  }
  presIndicator.classList.toggle('on', enabled);
  if (!enabled) hideSubtitle();
  if (enabled && kevin.root) kevinClose();
  syncLayout();
}

/* ---- Tab title gag ---- */
const BASE_TITLE = document.title;
let titleTimer = null;
document.addEventListener('visibilitychange', () => safe(() => {
  if (!on('tabTitle')) return;
  clearTimeout(titleTimer);
  if (document.hidden) {
    document.title = 'Come back, human 🥺';
  } else {
    document.title = 'Welcome back. Humanity −2%.';
    nudgeScore(-2, 'Absence detected');
    titleTimer = setTimeout(() => { document.title = BASE_TITLE; }, 4000);
  }
}));

// Make sure the camera light goes off if the tab is closed mid-scan.
window.addEventListener('pagehide', () => safe(stopCamera));

/* ---- Boot ---- */
safe(() => {
  if (!on('socTicker')) document.getElementById('soc').classList.add('hidden');
  renderMute();
  buildKevin();
  buildCursor();
  setPresentation(!!CONFIG.presentationMode);
  syncLayout();
  setTimeout(() => safe(syncLayout), 400); // after fonts settle
  setScore(CONFIG.START_SCORE);
  renderStart();
  scheduleAmbientToast();
  if (on('systemDarkToast') && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    setTimeout(() => toast('We see you already use dark mode on your system. Cute.', 'system'), 1500);
  }
});
