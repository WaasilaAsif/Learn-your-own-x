/* config.js — every tunable in one place. Loaded first; everything else reads CONFIG. */
var CONFIG = {
  /* ---- Music ---- */
  // Set to true to play assets/music.mp3 (a royalty-free track you add yourself)
  // instead of the generated soundtrack. Falls back to the generated music if the file is missing.
  USE_CUSTOM_MUSIC: false,
  CUSTOM_MUSIC_SRC: 'assets/music.mp3',
  CUSTOM_MUSIC_RATES: [1.0, 1.1, 1.22],     // playback rate per tier for the custom track

  BPM: [100, 130, 160, 118],               // tier 1..4 (tier 4 then keeps sliding down)
  MASTER_VOLUME: 0.8,
  MUSIC_VOLUME: 0.3,                       // music is quieter than effects
  SFX_VOLUME: 0.75,

  /* ---- The chase: 3 minutes, driven by the clock ---- */
  CHASE_MS: 180000,                        // the chase lasts 3 minutes; dignity drains 100% -> 0% over it
  TIER_MIN_MS: [0, 30000, 70000, 120000],  // chase time at which tiers 1..4 begin
  CATCH_FROM_MS: 120000,                   // before 2:00 the button is unreachable (keep-out always on)
  CATCH_CHANCE: 0.2,                       // at 2:00, one roll per round: 20% chance it's catchable in the last minute
  CATCH_DANGER_RADIUS: 50,                 // when catchable: it reacts late...
  CATCH_SPEED: 0.32,                       // ...and runs slowly, so a quick click can land
  TIER_WORDS: ['', 'UH OH', "OKAY NOW IT'S PERSONAL", "...I'M TIRED"],

  /* ---- Escape trigger ---- */
  DANGER_RADIUS: [110, 130, 150, 85],      // px from the button edge, per tier (hover)
  TOUCH_DODGE_RADIUS: [120, 140, 160, 95], // px from the button edge, per tier (taps)
  DANGER_JITTER: [0.82, 1.18],             // random factor so the radius isn't predictable
  CLICK_DODGE_RADIUS: 40,                  // mousedown this close = last-second dodge
  NEAR_MISS_RADIUS: 20,                    // click this close = near miss (shake + line)
  KEEP_OUT: 45,                            // px: the cursor can't get closer than this to the button (unless it's catchable)
  COOLDOWN_MS: [250, 400],                 // pause between escapes so the motion reads
  EDGE_MARGIN: 16,                         // the button always stays this far inside the viewport

  /* ---- Movement ---- */
  SPEED: [0.75, 1.0, 1.35, 0.75],          // speed multiplier per tier (tier 4 also decays)
  MAX_MOVE_MS: 9000,                       // watchdog: a move taking longer than this is aborted
  NEXT_ROUND_SIZE: 0.62,                   // size of the "click me 2" button

  /* Escape move weights per tier. A move is never picked twice in a row. */
  MOVE_WEIGHTS: {
    1: { dash: 5, duck: 3, shrink: 3 },
    2: { dash: 4, teleport: 3, duck: 2, jumpOver: 3, shrink: 2, spin: 3, decoys: 2, hideHud: 2 },
    3: { dash: 3, teleport: 3, jumpOver: 2, spin: 2, shrink: 1, duck: 1, decoys: 2, wallExit: 3,
         fakeFaint: 2, cursorSwap: 2, hideHud: 1 },
    4: { tiredDash: 5, stumble: 3, duck: 1 }
  },

  /* ---- Personality ---- */
  LINE_CHANCE: 0.7,                        // chance an escape comes with a speech line
  BUBBLE_MS: 2600,
  IDLE_MS: 6000,                           // no input for this long = "Haar maan li?"
  CURSOR_SWAP_COOLDOWN_MS: 20000,
  CURSOR_SWAP_MS: 1500,

  /* ---- Ending ---- */
  VERDICT_MS: 7500,                        // how long the "YOU LOST" roast lasts
  CELEBRATION_MS: 8000,                    // how long the "YOU CLICKED IT" result screen stays up
  NOTHING_MS: 2000
};
