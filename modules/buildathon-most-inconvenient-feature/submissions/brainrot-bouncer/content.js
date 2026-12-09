/* ===========================================================
   Brainrot Bouncer v2 🚪🧠
   Solve a puzzle to watch ONE Instagram reel.

   Puzzles (all generated randomly by the program):
     1) Sudoku 4x4      - new puzzle every time
     2) Crack the Code  - new secret code + clues every time
     3) Math            - new random expression every time
     4) Riddles         - big bank, shuffled so none repeat
                          until all of them have been used
   =========================================================== */
(() => {
  "use strict";

  /* ---------- SETTINGS (change these while practicing) ---------- */
  // true  = the bouncer shows on EVERY Instagram page (easy for testing)
  // false = only on Reels pages (the real thing)
  const TEST_MODE = false;
  // How long (ms) after you scroll before the bouncer comes back
  const RELOCK_DELAY = 800;
  // Voice Rant Mode: how many seconds you must TALK (300 = 5 minutes)
  // TIP: set to 10 while practicing so you can test it quickly
  const RANT_SECONDS = 300;
  // How loud your voice must be to count as "speaking" (0.01 = very
  // sensitive, 0.05 = needs louder voice). Tune this for your microphone.
  const VOICE_THRESHOLD = 0.02;
  // The "Solved" counter goes back to 0 after this many hours
  const TOTAL_RESET_HOURS = 24;

  /* ---------- STATE ---------- */
  let unlocked = false;       // true while you are "allowed" to watch a reel
  let overlay = null;         // our full-screen div
  let currentPuzzle = null;   // the puzzle on screen
  let cycleIndex = 0;         // position in PUZZLE_ORDER (see below)
  const lastKeys = {};        // last puzzle of each type, so we never repeat it
  let wrongCount = 0;         // wrong tries on the current puzzle
  let streak = 0;             // solved in a row without a wrong answer / peeking
  let lastPath = location.pathname;
  let relockTimer = null;

  /* ---------- HELPERS ---------- */
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // "The Piano!" -> "piano"   |   "A towel" -> "towel"
  const norm = (s) =>
    String(s)
      .toLowerCase()
      .trim()
      .replace(/^(a|an|the)\s+/, "")
      .replace(/[^a-z0-9]/g, "");

  // "Solved" counter that resets itself after TOTAL_RESET_HOURS (24 h).
  // The 24 hours start from the first puzzle you solve in a period.
  function getTotal() {
    try {
      const start = parseInt(localStorage.getItem("bb_total_start") || "0", 10);
      const total = parseInt(localStorage.getItem("bb_total") || "0", 10);
      if (start && Date.now() - start >= TOTAL_RESET_HOURS * 3600 * 1000) {
        localStorage.setItem("bb_total", "0");
        localStorage.removeItem("bb_total_start");
        return 0;
      }
      if (!start && total > 0) localStorage.setItem("bb_total_start", String(Date.now()));
      return total;
    } catch (e) { return 0; }
  }
  function addTotal() {
    try {
      const total = getTotal(); // applies the reset first if 24 h have passed
      if (!localStorage.getItem("bb_total_start")) {
        localStorage.setItem("bb_total_start", String(Date.now()));
      }
      localStorage.setItem("bb_total", String(total + 1));
    } catch (e) {}
  }

  function isReels() {
    const p = location.pathname;
    return p.startsWith("/reels") || p.startsWith("/reel/");
  }
  const shouldGate = () => TEST_MODE || isReels();
  const isLocked = () => shouldGate() && !unlocked;

  function pauseVideos() {
    document.querySelectorAll("video").forEach((v) => {
      if (!v.paused) v.pause();
    });
  }
  function resumeVisibleVideo() {
    document.querySelectorAll("video").forEach((v) => {
      const r = v.getBoundingClientRect();
      const mid = r.top + r.height / 2;
      if (mid > 0 && mid < window.innerHeight) v.play().catch(() => {});
    });
  }

  /* ===========================================================
     PUZZLES
     Each puzzle is an object:
       type   -> name (used to avoid repeating the same type)
       title  -> text shown above the puzzle
       hint   -> shown after 2 wrong tries
       render(box) -> draws the puzzle inside the box
       check(box)  -> returns true if the answer is correct
     =========================================================== */

  /* ------------------------------------------------------------
     1) SUDOKU 4x4  (randomly generated every time)
     ------------------------------------------------------------ */
  function canPlace(g, r, c, v) {
    for (let i = 0; i < 4; i++) {
      if (g[r][i] === v || g[i][c] === v) return false;
    }
    const br = r - (r % 2);
    const bc = c - (c % 2);
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        if (g[br + i][bc + j] === v) return false;
      }
    }
    return true;
  }

  // Fill a complete random valid grid using backtracking
  function randomSolvedGrid() {
    const g = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    function fill(idx) {
      if (idx === 16) return true;
      const r = Math.floor(idx / 4);
      const c = idx % 4;
      for (const v of shuffle([1, 2, 3, 4])) {
        if (canPlace(g, r, c, v)) {
          g[r][c] = v;
          if (fill(idx + 1)) return true;
          g[r][c] = 0;
        }
      }
      return false;
    }
    fill(0);
    return g;
  }

  // Count solutions (stops early once it reaches `limit`)
  function countSolutions(g, limit) {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (g[r][c] === 0) {
          let count = 0;
          for (let v = 1; v <= 4; v++) {
            if (canPlace(g, r, c, v)) {
              g[r][c] = v;
              count += countSolutions(g, limit - count);
              g[r][c] = 0;
              if (count >= limit) return count;
            }
          }
          return count;
        }
      }
    }
    return 1; // no empty cell = one complete solution
  }

  // Remove numbers one by one, keeping only puzzles with ONE solution
  function generateSudoku() {
    const solution = randomSolvedGrid();
    const puzzle = solution.map((row) => row.slice());
    const target = randInt(8, 10); // blanks to create (6-8 numbers stay visible)
    let removed = 0;
    for (const idx of shuffle([...Array(16).keys()])) {
      if (removed >= target) break;
      const r = Math.floor(idx / 4);
      const c = idx % 4;
      const backup = puzzle[r][c];
      puzzle[r][c] = 0;
      if (countSolutions(puzzle.map((row) => row.slice()), 2) !== 1) {
        puzzle[r][c] = backup; // would make it ambiguous, put it back
      } else {
        removed++;
      }
    }
    return { puzzle, solution };
  }

  function makeSudokuPuzzle() {
    const { puzzle, solution } = generateSudoku();
    return {
      type: "sudoku",
      key: puzzle.flat().join(""),
      title: "🧩 Sudoku (use numbers 1-4)",
      hint: "Each row, column and 2x2 box needs 1, 2, 3, 4 exactly once",
      render(box) {
        let html = '<div class="bb-sudoku">';
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            const val = puzzle[r][c];
            const border = (c === 1 ? " bb-right" : "") + (r === 1 ? " bb-bottom" : "");
            if (val) {
              html += `<input class="bb-cell bb-given${border}" value="${val}" disabled>`;
            } else {
              html += `<input class="bb-cell${border}" data-r="${r}" data-c="${c}" maxlength="1" inputmode="numeric" autocomplete="off">`;
            }
          }
        }
        html += "</div>";
        box.innerHTML = html;
        // Only allow digits 1-4
        box.querySelectorAll(".bb-cell:not(.bb-given)").forEach((cell) => {
          cell.addEventListener("input", () => {
            cell.value = cell.value.replace(/[^1-4]/g, "");
          });
        });
      },
      check(box) {
        const g = puzzle.map((row) => row.slice());
        for (const cell of box.querySelectorAll(".bb-cell:not(.bb-given)")) {
          const v = parseInt(cell.value, 10);
          if (!v) return false; // an empty cell
          g[+cell.dataset.r][+cell.dataset.c] = v;
        }
        const ok = (arr) => new Set(arr).size === 4 && arr.every((n) => n >= 1 && n <= 4);
        for (let i = 0; i < 4; i++) {
          if (!ok(g[i])) return false;                    // row
          if (!ok(g.map((row) => row[i]))) return false;  // column
        }
        for (let br = 0; br < 4; br += 2) {
          for (let bc = 0; bc < 4; bc += 2) {             // 2x2 boxes
            if (!ok([g[br][bc], g[br][bc + 1], g[br + 1][bc], g[br + 1][bc + 1]])) return false;
          }
        }
        return true;
      },
    };
  }

  /* ------------------------------------------------------------
     2) CRACK THE CODE  (Mastermind-style, random every time)
     The program picks a secret 3-digit code (all digits different)
     and builds clues until only ONE code fits them all.
     ------------------------------------------------------------ */
  const ALL_CODES = (() => {
    const list = [];
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 10; j++)
        for (let k = 0; k < 10; k++)
          if (i !== j && j !== k && i !== k) list.push(`${i}${j}${k}`);
    return list;
  })();

  // w = right digit in the right place, m = right digit in the wrong place
  function feedback(guess, code) {
    let w = 0;
    let m = 0;
    for (let i = 0; i < 3; i++) {
      if (guess[i] === code[i]) w++;
      else if (code.includes(guess[i])) m++;
    }
    return { w, m };
  }

  function clueText(w, m) {
    if (!w && !m) return "None of the digits are in the code";
    const parts = [];
    if (w) parts.push(`${w} digit${w > 1 ? "s" : ""} correct and in the right place`);
    if (m) parts.push(`${m} digit${m > 1 ? "s" : ""} correct but in the wrong place`);
    return parts.join(", ");
  }

  function generateCode() {
    const code = pick(ALL_CODES);
    let candidates = ALL_CODES.slice();
    const clues = [];
    let guard = 0;
    while (candidates.length > 1 && clues.length < 10 && guard++ < 200) {
      // try 8 random guesses, keep the one that removes the most candidates
      let best = null;
      for (let t = 0; t < 8; t++) {
        const g = pick(ALL_CODES);
        if (g === code || clues.some((c) => c.guess === g)) continue;
        const fb = feedback(g, code);
        const rest = candidates.filter((x) => {
          const f = feedback(g, x);
          return f.w === fb.w && f.m === fb.m;
        });
        if (!best || rest.length < best.rest.length) best = { g, fb, rest };
      }
      if (!best) continue;
      clues.push({ guess: best.g, text: clueText(best.fb.w, best.fb.m) });
      candidates = best.rest;
    }
    return { code, clues, candidates };
  }

  function makeCodePuzzle() {
    const { code, clues, candidates } = generateCode();
    return {
      type: "code",
      key: code,
      title: "🔐 Crack the Code",
      hint: "Start with the clue that says none of the digits are in the code and cross those digits out",
      render(box) {
        const clueHtml = clues
          .map(
            (c) => `
          <div class="bb-clue">
            <span class="bb-clue-digits">${c.guess.split("").map((d) => `<b>${d}</b>`).join("")}</span>
            <span class="bb-clue-text">${c.text}</span>
          </div>`
          )
          .join("");
        box.innerHTML = `
          <div class="bb-code-intro">Find the secret 3-digit code. All its digits are different.</div>
          <div class="bb-clues">${clueHtml}</div>
          <input class="bb-input bb-code-input" type="text" maxlength="3" inputmode="numeric" placeholder="???" autocomplete="off">`;
        const input = box.querySelector(".bb-code-input");
        input.addEventListener("input", () => {
          input.value = input.value.replace(/[^0-9]/g, "");
        });
      },
      check(box) {
        return candidates.includes(box.querySelector(".bb-code-input").value);
      },
    };
  }

  /* ------------------------------------------------------------
     3) MATH  (expression is built randomly by the program)
     ------------------------------------------------------------ */
  const MATH_MAKERS = [
    () => { const a = randInt(2, 12), b = randInt(2, 9), c = randInt(1, 30); return [`${a} × ${b} + ${c}`, a * b + c]; },
    () => { const a = randInt(3, 12), b = randInt(3, 9), p = a * b, c = randInt(1, p - 1); return [`${a} × ${b} − ${c}`, p - c]; },
    () => { const a = randInt(10, 60), b = randInt(10, 60), c = randInt(5, 40); return [`${a} + ${b} + ${c}`, a + b + c]; },
    () => { const a = randInt(40, 99), b = randInt(10, 39), c = randInt(5, 30); return [`${a} − ${b} + ${c}`, a - b + c]; },
    () => { const a = randInt(1, 9), b = randInt(1, 9), c = randInt(2, 9); return [`(${a} + ${b}) × ${c}`, (a + b) * c]; },
    () => { const a = randInt(2, 6), b = randInt(2, 6), c = randInt(2, 6); return [`${a} × ${b} × ${c}`, a * b * c]; },
    () => { const b = randInt(2, 9), q = randInt(2, 12), c = randInt(1, 25); return [`${b * q} ÷ ${b} + ${c}`, q + c]; },
  ];

  function makeMathPuzzle() {
    const [text, answer] = pick(MATH_MAKERS)();
    return {
      type: "math",
      key: text,
      title: "🧮 Quick math",
      hint: "Brackets first, then × and ÷, then + and −",
      render(box) {
        box.innerHTML = `
          <div class="bb-big">${text} = ?</div>
          <input class="bb-input" type="text" inputmode="numeric" placeholder="Answer..." autocomplete="off">`;
      },
      check(box) {
        return parseInt(box.querySelector(".bb-input").value, 10) === answer;
      },
    };
  }

  /* ------------------------------------------------------------
     4) RIDDLES  (short, easy, classic ones)
     The riddles are shuffled like a deck of cards and saved in
     localStorage, so none repeats until ALL have been used.
     ------------------------------------------------------------ */
  const RIDDLES = [
    { q: "What has keys but can't open any locks?", a: ["piano", "keyboard"] },
    { q: "What gets wetter the more it dries?", a: ["towel"] },
    { q: "What has hands but can't clap?", a: ["clock", "watch"] },
    { q: "I speak without a mouth and hear without ears. What am I?", a: ["echo"] },
    { q: "What has to be broken before you can use it?", a: ["egg"] },
    { q: "The more you take, the more you leave behind. What am I?", a: ["footsteps", "steps", "footstep"] },
    { q: "What can travel around the world while staying in a corner?", a: ["stamp"] },
    { q: "What has a neck but no head?", a: ["bottle", "shirt"] },
    { q: "What has an eye but cannot see?", a: ["needle"] },
    { q: "What goes up but never comes down?", a: ["age", "your age"] },
    { q: "What has teeth but cannot bite?", a: ["comb", "zip", "zipper", "saw", "gear"] },
    { q: "What has one head, one foot and four legs?", a: ["bed"] },
    { q: "What can you catch but not throw?", a: ["cold", "a cold"] },
    { q: "What has words but never speaks?", a: ["book"] },
    { q: "What building has the most stories?", a: ["library"] },
    { q: "What is full of holes but still holds water?", a: ["sponge"] },
    { q: "What begins with T, ends with T, and has T inside it?", a: ["teapot"] },
    { q: "What is always in front of you but can't be seen?", a: ["future", "the future"] },
    { q: "What can fill a room but takes up no space?", a: ["light", "air", "sound"] },
    { q: "What invention lets you look right through a wall?", a: ["window"] },
    { q: "What belongs to you but other people use it more than you do?", a: ["name", "your name"] },
    { q: "What has legs but doesn't walk?", a: ["table", "chair"] },
    { q: "What is black when it's clean and white when it's dirty?", a: ["chalkboard", "blackboard"] },
    { q: "What comes down but never goes up?", a: ["rain"] },
    { q: "What can you break without touching it?", a: ["promise", "a promise"] },
    { q: "What has a thumb and four fingers but isn't alive?", a: ["glove"] },
    { q: "What kind of room has no doors or windows?", a: ["mushroom"] },
    { q: "What gets bigger the more you take away from it?", a: ["hole"] },
    { q: "What is so fragile that saying its name breaks it?", a: ["silence"] },
    { q: "What has a bank but no money?", a: ["river"] },
    { q: "Which month has 28 days?", a: ["all", "all of them", "every month", "each month"] },
    { q: "What is cut on a table but never eaten?", a: ["cards", "deck of cards", "deck", "playing cards"] },
    { q: "I'm tall when I'm young and short when I'm old. What am I?", a: ["candle"] },
    { q: "What has ears but cannot hear?", a: ["corn", "cornfield"] },
    { q: "What has a ring but no finger?", a: ["phone", "telephone"] },
    { q: "What goes up when the rain comes down?", a: ["umbrella"] },
    { q: "What can you hold without ever touching it?", a: ["breath", "your breath"] },
    { q: "What gets sharper the more you use it?", a: ["brain", "mind", "your brain"] },
    { q: "What is always coming but never arrives?", a: ["tomorrow"] },
    { q: "What flies without wings?", a: ["time"] },
    { q: "What can you keep after giving it to someone?", a: ["word", "your word", "promise"] },
    { q: "What has a head and a tail but no body?", a: ["coin"] },
    { q: "What is made of water but dies if you put it in water?", a: ["ice", "ice cube"] },
    { q: "What comes at night without being called and is lost in the day without being stolen?", a: ["stars", "star"] },
    { q: "What kind of band never plays music?", a: ["rubber band", "rubber"] },
    { q: "What has a tongue but cannot talk?", a: ["shoe"] },
    { q: "What can be cracked, made, told and played?", a: ["joke", "a joke"] },
    { q: "What goes up and down without moving?", a: ["stairs", "staircase"] },
    { q: "What has cities but no houses, mountains but no trees, and water but no fish?", a: ["map"] },
    { q: "What do you call cheese that isn't yours?", a: ["nacho cheese", "nacho"] },
    { q: "What do you call a sleeping bull?", a: ["bulldozer"] },
    { q: "What is orange and sounds like a parrot?", a: ["carrot"] },
    { q: "What can you hear but not touch or see?", a: ["voice", "sound", "echo"] },
    { q: "If you have me, you want to share me. If you share me, you no longer have me. What am I?", a: ["secret"] },
    { q: "Mary's father has five daughters: Nana, Nene, Nini, Nono and ...?", a: ["mary"] },
    { q: "What goes around the house but never moves?", a: ["fence", "wall"] },
    { q: "What has a heart but no other organs?", a: ["artichoke", "lettuce", "cabbage"] },
    { q: "What do you throw out when you need it and take back in when you don't?", a: ["anchor"] },
    { q: "What is always hungry, must be fed, and turns your finger red if you touch it?", a: ["fire"] },
    { q: "What can you see in the middle of March and April that you can't see at the start or end of either month?", a: ["r", "letter r"] },
  ];

  // Picks the next riddle from a shuffled "deck" saved in localStorage
  function nextRiddle() {
    let deck = [];
    try { deck = JSON.parse(localStorage.getItem("bb_riddle_deck") || "[]"); } catch (e) {}
    deck = deck.filter((i) => Number.isInteger(i) && i >= 0 && i < RIDDLES.length);
    if (deck.length === 0) deck = shuffle([...Array(RIDDLES.length).keys()]);
    const idx = deck.pop();
    try { localStorage.setItem("bb_riddle_deck", JSON.stringify(deck)); } catch (e) {}
    return RIDDLES[idx];
  }

  function makeRiddlePuzzle() {
    const r = nextRiddle();
    const answers = r.a.map(norm);
    return {
      type: "riddle",
      key: r.q,
      title: "🤔 Solve the riddle",
      hint: `The answer starts with “${r.a[0][0].toUpperCase()}” and has ${r.a[0].length} letters`,
      render(box) {
        box.innerHTML = `
          <div class="bb-text">${r.q}</div>
          <input class="bb-input" type="text" placeholder="Your answer..." autocomplete="off">`;
      },
      check(box) {
        const v = norm(box.querySelector(".bb-input").value);
        return v.length > 0 && answers.includes(v);
      },
    };
  }

  /* ------------------------------------------------------------
     5) VOICE RANT MODE  (talk for RANT_SECONDS to earn a reel)
     Talk about ANY topic you like. The microphone only measures
     how loud you are (nothing is recorded or sent anywhere), and
     the timer runs only while you are speaking.
     ------------------------------------------------------------ */
  const RANT_CHEERS = [
    "Mhm. Go on. 👀", "Interesting. Tell me more. 🕴️", "The bouncer is listening... 🎧",
    "Wow. Okay. Keep going. 😮", "That's valid. Continue. 📝",
  ];

  function makeRantPuzzle() {
    let remainingMs = RANT_SECONDS * 1000;
    let speakingUntil = 0;
    let timer = null;
    let stream = null;
    let audioCtx = null;
    let stopped = false;
    const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

    function stopMic() {
      if (timer) { clearInterval(timer); timer = null; }
      if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
      if (audioCtx) { audioCtx.close().catch(() => {}); audioCtx = null; }
    }

    return {
      type: "rant",
      title: "🎤 Voice Rant Mode",
      hint: "Keep talking out loud until the timer reaches 0:00",
      wrongMsg: "The bouncer isn't done listening yet. Keep talking! 🎤",
      softFail: true, // clicking early does not reset your streak
      render(box) {
        box.innerHTML = `
          <div class="bb-text">Talk about <b>anything you like</b> for ${fmt(RANT_SECONDS)}.<br>The timer only runs while you are speaking.</div>
          <div class="bb-rant-timer">⏱ ${fmt(Math.ceil(remainingMs / 1000))}</div>
          <div class="bb-mic-bar"><div class="bb-mic-fill"></div></div>
          <div class="bb-rant-status">🎙️ Allow the microphone when Chrome asks...</div>
          <div class="bb-rant-cheer"></div>`;
        const timerEl = box.querySelector(".bb-rant-timer");
        const fillEl = box.querySelector(".bb-mic-fill");
        const statusEl = box.querySelector(".bb-rant-status");
        const cheerEl = box.querySelector(".bb-rant-cheer");

        navigator.mediaDevices
          .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
          .then((s) => {
            if (stopped) { s.getTracks().forEach((t) => t.stop()); return; }
            stream = s;
            const AC = window.AudioContext || window.webkitAudioContext;
            audioCtx = new AC();
            audioCtx.resume().catch(() => {});
            box.addEventListener("click", () => { if (audioCtx) audioCtx.resume().catch(() => {}); });
            const analyser = audioCtx.createAnalyser();
            analyser.fftSize = 1024;
            audioCtx.createMediaStreamSource(s).connect(analyser);
            const data = new Uint8Array(analyser.fftSize);
            statusEl.textContent = "🎙️ Listening... start talking!";
            let last = Date.now();
            let lastMinute = Math.ceil(remainingMs / 60000);

            timer = setInterval(() => {
              const now = Date.now();
              const dt = now - last;
              last = now;
              if (remainingMs <= 0) return;

              analyser.getByteTimeDomainData(data);
              let sum = 0;
              for (let i = 0; i < data.length; i++) {
                const v = (data[i] - 128) / 128;
                sum += v * v;
              }
              const rms = Math.sqrt(sum / data.length);
              fillEl.style.width = Math.min(100, rms * 600) + "%";

              if (rms > VOICE_THRESHOLD) speakingUntil = now + 1500; // short gaps between words are ok
              if (now < speakingUntil) {
                remainingMs -= dt;
                statusEl.textContent = "🗣️ Great, keep talking!";
              } else {
                statusEl.textContent = "⏸ Paused. Keep talking!";
              }

              if (remainingMs <= 0) {
                remainingMs = 0;
                timerEl.textContent = "✅ Done! Press “Let me in”";
                statusEl.textContent = "";
                cheerEl.textContent = "";
                fillEl.style.width = "0%";
                stopMic(); // release the microphone
                return;
              }
              timerEl.textContent = `⏱ ${fmt(Math.ceil(remainingMs / 1000))}`;
              const minuteNow = Math.ceil(remainingMs / 60000);
              if (minuteNow < lastMinute) {
                lastMinute = minuteNow;
                cheerEl.textContent = pick(RANT_CHEERS);
              }
            }, 200);
          })
          .catch(() => {
            statusEl.textContent =
              "🚫 Microphone blocked. Allow it (🔒 in the address bar) and reload, or press “Different puzzle”.";
          });
      },
      check() {
        return remainingMs <= 0;
      },
      cleanup() {
        stopped = true;
        stopMic();
      },
    };
  }

  const PUZZLE_MAKERS = {
    math: makeMathPuzzle,
    rant: makeRantPuzzle,
    sudoku: makeSudokuPuzzle,
    code: makeCodePuzzle,
    riddle: makeRiddlePuzzle,
  };

  // The bouncer goes through ALL puzzles in this order, then starts again.
  // A new reel starts at a random point of the cycle (see showOverlay);
  // "Different puzzle" moves to the next one (see the skip button).
  const PUZZLE_ORDER = ["math", "rant", "sudoku", "code", "riddle"];

  function makeNextPuzzle() {
    const type = PUZZLE_ORDER[cycleIndex % PUZZLE_ORDER.length];
    let puzzle = PUZZLE_MAKERS[type]();
    // never show the exact same puzzle as last time of this type
    for (let i = 0; i < 5 && puzzle.key && puzzle.key === lastKeys[type]; i++) {
      puzzle = PUZZLE_MAKERS[type]();
    }
    lastKeys[type] = puzzle.key;
    return puzzle;
  }

  /* ===========================================================
     OVERLAY (the bouncer)
     =========================================================== */
  const WRONG_MESSAGES = [
    "Wrong. Your brain called, it wants a refund. 🧠💸",
    "Nope. The bouncer is not impressed. 🕴️",
    "Incorrect. Maybe scroll less, think more. 📉",
    "Not even close. Did you try using the brain? 🤨",
    "Wrong! Your screen time report is crying. 😭",
    "Denied. Go drink some water and try again. 🚰",
  ];

  function buildOverlay() {
    overlay = document.createElement("div");
    overlay.id = "bb-overlay";
    overlay.innerHTML = `
      <div class="bb-card">
        <div class="bb-bouncer">🕴️</div>
        <h1>Brainrot Bouncer</h1>
        <p class="bb-sub">Solve this to watch <b>ONE</b> reel.</p>
        <div class="bb-title"></div>
        <div class="bb-box"></div>
        <div class="bb-msg"></div>
        <div class="bb-buttons">
          <button class="bb-submit">Let me in</button>
          <button class="bb-skip">Different puzzle</button>
        </div>
        <div class="bb-stats"></div>
      </div>`;
    (document.body || document.documentElement).appendChild(overlay);

    overlay.querySelector(".bb-submit").addEventListener("click", submitAnswer);
    overlay.querySelector(".bb-skip").addEventListener("click", () => {
      streak = 0;
      cycleIndex = (cycleIndex + 1) % PUZZLE_ORDER.length;
      newPuzzle();
    });

    // Keep keys typed inside our overlay away from Instagram's shortcuts
    ["keydown", "keyup", "keypress"].forEach((type) => {
      overlay.addEventListener(type, (e) => {
        e.stopPropagation();
        if (type === "keydown" && e.key === "Enter" && e.target.tagName !== "TEXTAREA") submitAnswer();
      });
    });
  }

  function updateStats() {
    overlay.querySelector(".bb-stats").textContent =
      `🔥 Streak: ${streak}   |   ✅ Solved in 24h: ${getTotal()}`;
  }

  function newPuzzle() {
    wrongCount = 0;
    if (currentPuzzle && currentPuzzle.cleanup) currentPuzzle.cleanup();
    currentPuzzle = makeNextPuzzle();
    overlay.querySelector(".bb-title").textContent = currentPuzzle.title;
    const box = overlay.querySelector(".bb-box");
    currentPuzzle.render(box);
    const msg = overlay.querySelector(".bb-msg");
    msg.textContent = "";
    updateStats();
    const first = box.querySelector("input:not([disabled])");
    if (first) setTimeout(() => first.focus(), 50);
  }

  function showOverlay() {
    if (!overlay) buildOverlay();
    if (overlay.style.display !== "flex") {
      overlay.style.display = "flex";
      cycleIndex = randInt(0, PUZZLE_ORDER.length - 1); // new reel: random start
      newPuzzle();
    }
    pauseVideos();
  }

  function hideOverlay() {
    if (currentPuzzle && currentPuzzle.cleanup) currentPuzzle.cleanup();
    if (overlay) overlay.style.display = "none";
  }

  function isOverlayVisible() {
    return overlay && overlay.style.display === "flex";
  }

  function submitAnswer() {
    if (!currentPuzzle) return;
    const box = overlay.querySelector(".bb-box");
    const msg = overlay.querySelector(".bb-msg");

    if (currentPuzzle.check(box)) {
      streak++;
      addTotal();
      showToast(streak > 1 ? `Correct! 🔥 ${streak} in a row. Enjoy ONE reel.` : "Correct! Enjoy ONE reel. 🎉");
      unlocked = true;
      hideOverlay();
      setTimeout(resumeVisibleVideo, 100);
    } else {
      if (!currentPuzzle.softFail) streak = 0;
      wrongCount++;
      msg.textContent = currentPuzzle.wrongMsg || pick(WRONG_MESSAGES);
      if (wrongCount >= 2) {
        msg.textContent += `  💡 Hint: ${currentPuzzle.hint}`;
      }
      const card = overlay.querySelector(".bb-card");
      card.classList.remove("bb-shake");
      void overlay.offsetWidth; // restart the shake animation
      card.classList.add("bb-shake");
      updateStats();
    }
  }

  function showToast(text) {
    const t = document.createElement("div");
    t.className = "bb-toast";
    t.textContent = text;
    (document.body || document.documentElement).appendChild(t);
    setTimeout(() => t.remove(), 2200);
  }

  /* ===========================================================
     LOCKING / UNLOCKING THE SCROLL
     =========================================================== */
  function lock() {
    unlocked = false;
    if (shouldGate()) showOverlay();
  }

  function scheduleRelock() {
    if (relockTimer) return;
    relockTimer = setTimeout(() => {
      relockTimer = null;
      lock();
    }, RELOCK_DELAY);
  }

  // While locked, block scrolling and keyboard from reaching Instagram
  function blocker(e) {
    if (!isLocked() || !overlay) return;
    const inside = overlay.contains(e.target);
    if (inside) {
      // allow scrolling inside the overlay only if it really overflows (small windows)
      if (e.type === "wheel" && overlay.scrollHeight > overlay.clientHeight) return;
      if (e.type === "keydown" || e.type === "keyup" || e.type === "keypress") return;
    }
    e.preventDefault();
    e.stopPropagation();
  }
  window.addEventListener("wheel", blocker, { capture: true, passive: false });
  window.addEventListener("touchmove", blocker, { capture: true, passive: false });
  ["keydown", "keyup", "keypress"].forEach((t) =>
    window.addEventListener(t, blocker, { capture: true })
  );

  // While unlocked, the first attempt to scroll down brings the bouncer back
  window.addEventListener(
    "wheel",
    (e) => {
      if (unlocked && shouldGate() && e.deltaY > 0) scheduleRelock();
    },
    { passive: true }
  );
  window.addEventListener("keydown", (e) => {
    if (unlocked && shouldGate() && (e.key === "ArrowDown" || e.key === "PageDown")) {
      scheduleRelock();
    }
  });

  /* ===========================================================
     WATCHER: Instagram changes URLs without reloading the page,
     so we check every 400 ms.
     =========================================================== */
  function tick() {
    // URL changed (new reel / navigated somewhere) -> bouncer again
    if (location.pathname !== lastPath) {
      lastPath = location.pathname;
      unlocked = false;
    }

    if (!shouldGate()) {
      unlocked = false;
      hideOverlay();
      return;
    }

    if (!unlocked) {
      if (!isOverlayVisible()) showOverlay();
      pauseVideos(); // keep reels paused behind the overlay
    }
  }

  setInterval(tick, 400);
  tick();

  console.log("🕴️ Brainrot Bouncer v6 is running. TEST_MODE =", TEST_MODE);
})();
