# HumanVerify™ Enterprise

*Securing dark mode since 2026.*

A serious enterprise web app with one button: **Toggle Dark Mode**. Before your preference can be applied, you have to pass thirteen human-verification checks while a Security Operations Center watches you, a sports commentator narrates your failures, Kevin from Compliance offers no help, and the audience has to clap you through. When you finish, dark mode is unavailable. You do receive a certificate, with your mugshot.

Built for the **Inconvenient** track. Plain HTML, CSS and vanilla JavaScript. No frameworks, no build step, no npm, no external assets. Everything works offline with no API keys.

## Run it

Use a local server, not `file://`, so the camera and microphone APIs are allowed.

**Option A: VS Code Live Server**
1. Open this folder in VS Code.
2. Right-click `index.html` and choose **Open with Live Server**.

**Option B: Python**
```bash
cd you-are-human
python -m http.server 8000
```
Then open <http://localhost:8000> in Chrome.

> Audio (sound effects and the narrator voice) starts only after your first click or key press, because of browser autoplay rules. Use the 🔊 / 🔇 button in the header to mute everything. The setting is remembered.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page shell: header, mute toggle, Humanity Score, SOC ticker, stage, footer |
| `style.css` | Enterprise styling, animations, certificate, print stylesheet |
| `script.js` | `CONFIG`, step engine, the thirteen steps, and every feature module |
| `README.md` | This file |

To add, remove or reorder a step, edit the `steps` array in `script.js`. Each entry has an `id`, `title`, `instructions`, and a `render(container)` function. An optional `feature` names the `CONFIG.features` flag that switches the step off. Inside a step, call `pass(message)` on success or `reject(message)` on failure. Use `later()` and `every()` instead of `setTimeout` and `setInterval` so timers are cleaned up when the step changes. Wrap durations in `dur(ms)` so autopilot can speed them up.

## Features and their switches

Every upgrade can be turned off in `CONFIG.features` at the top of `script.js`. Set a flag to `false` and reload.

| Flag | What it does |
| --- | --- |
| `kevinChat` | **Kevin from Compliance.** A support chat in the bottom-right corner. It opens by itself at certain steps, shows "Kevin is typing…" for 2–4 seconds, then sends one unhelpful line (20 lines, never the same one twice in a row). You can reply, and Kevin always answers. He sometimes leaves the chat and rejoins. The panel minimizes itself after a few seconds so it never blocks a step. |
| `narratorVoice` | **Robotic narrator.** Reads each rejection aloud in a flat, slow voice using the browser's built-in `speechSynthesis`, preferring offline system voices. Skipped silently if unavailable or muted. |
| `soundEffects` | **Synthesized sound effects** (Web Audio, no files): buzzer on rejection, a corporate ding on pass, a rising tone during "Applying dark mode…", a thud at the verdict, and soft typing clicks for Kevin. |
| `socTicker` | **Security Operations Center ticker.** A slim bar under the header with a pulsing LIVE badge, scrolling surveillance updates, and an alert slot. It gets faster and redder as you progress. |
| `toasts` | **Ambient toasts** every 20–40 seconds ("Your mother has been notified of this verification attempt."). Each one dismisses itself after 4 seconds and never blocks clicks. |
| `certificate` | **Certificate of Humanity.** After the final verdict, you enter your name and receive a printable certificate: ornate border, serif type, final Humanity Score, attempts, rejections, time wasted, a fake QR code, a gold seal, a red PROVISIONALLY HUMAN stamp and Kevin's signature. **Print Certificate** prints only the certificate, in landscape. |
| `smartScore` | **Smarter Humanity Score.** A live reason line under the meter ("Confident click +0.3%", "Hesitation detected −1.2%"). After 8 seconds idle on a step, the score drops faster and a red "Inactivity detected. Humanity declining." banner appears. 5 or more clicks within 1 second gives "Aggression detected. Humanity +5%. Robots don't rage." |
| `dodgeButton` | **Shy button.** The first time the mouse approaches **Toggle Dark Mode**, the button slides aside and the ticker reports "Button is shy." It then stays still. It never dodges on touch screens. |
| `aiReasoning` | **Fake AI reasoning panel.** A monospace "reasoning trace" types out absurd chain-of-thought during scans, listening, riddle evaluation and the final loader. |
| `premiumUpsell` | **Premium upsell.** Once per run, on step 5: "Skip verification with HumanVerify Premium. $49.99/month." The Upgrade button is disabled ("Available Q3 2031"). "No, I enjoy suffering" (or Esc) closes it. |
| `tabTitle` | **Tab title gag.** Switch tabs and the title becomes "Come back, human 🥺". When you return: "Welcome back. Humanity −2%." |
| `systemDarkToast` | If your OS is already in dark mode: "We see you already use dark mode on your system. Cute." |
| `trustedBy` | Fictional "Trusted by" logo strip on the start screen (Toaster Inc., Definitely Not A Bank, Big Spoon Holdings, Kevin LLC). "Trusted by 0 Fortune 500 companies." |
| `autopilot` | **Autopilot demo** on hotkey `A` (see below). |
| `leaderboard` | **Hall of Provisional Humans.** The top 5 certificates (name, score, time wasted), saved in `localStorage`. |
| `konami` | **Konami code** easter egg (see below). |

### Upgrade 3: funny for the audience

| Flag | What it does |
| --- | --- |
| `commentator` | **Sports commentator voice.** A second, high-energy voice (rate 1.15, pitch 1.1) narrates step starts, rejections ("OH NO. That is a FAKE smile, folks. Unbelievable scenes."), passes ("They've done it! The crowd goes mild!") and the finale. The robot still reads system messages. The two voices share one speech queue, so they never talk over each other; important moments interrupt, ambient lines wait their turn. Respects mute. |
| `rejectOverlay` | **Giant REJECTED.** Every rejection slams a huge rotated red REJECTED stamp across the whole screen (scale 3 → 1 with a bounce), shakes the page, plays the buzzer and shows the reason in 48px+ text. It disappears after about 1.8 seconds and never blocks clicks. |
| `bigFace` | **Your face on the big screen.** The camera steps fill about 60% of the screen and show three drifting detection boxes with labels that change every 1.5 seconds ("NERVOUS 94%", "HAS NOT SUBMITTED ASSIGNMENT", "AURA: −400"…). If the camera is denied, a silhouette gets the same treatment. |
| `applauseStep` | **Applause Verification** (step 4). "AUDIENCE: Clap and cheer to verify." A full-height volume meter driven by the microphone (Web Audio `AnalyserNode`). The first fill is rejected ("Unenthusiastic. Again. LOUDER."), the second passes ("The people have spoken."). Noise fills it in about 2 seconds; a slow baseline fills it within about 11 seconds even in a silent room. If the mic is denied, unavailable or the prompt is ignored for 6 seconds, the meter fakes a 4-second rise. |
| `attendanceStep` | **Attendance check.** The bar climbs to 74% ("Humans have 75%. Rejected."), then to 75.0001% ("Barely human. Proceeding."). |
| `cgpaStep` | **Enter your CGPA.** First answer: "Too high. Suspicious. Robots don't struggle." Second: "CGPA indicates sleep deprivation. Human-like. Proceeding." |
| `messFoodCaptcha` | The CAPTCHA becomes **"Select all images containing mess food"**: a grid of mysterious brown and beige blobs. Any selection: "That was the table." |
| `studentCopy` | Extra student-life lines for Kevin ("Have you tried emailing the HOD?", "Expect a reply in 6–8 semesters."), toasts (deadlines, the LMS being down, 8 AM classes), the ticker and the commentator. |
| `gameShowFinale` | **Game-show finale.** After the verdict: a dark stage, a sweeping spotlight and a 3-second drumroll, then "YOU ARE 41% HUMAN" (your final score) and animated bars for the rest ("31% anxiety · 20% chai · 8% pending assignment"), picked from 10 components and always adding up to 100%. A **Continue ›** button (or Esc) skips it. |
| `highlightReel` | **Highlight reel + mugshot.** A webcam snapshot is taken at every rejection on the camera steps. After the reveal, a HIGHLIGHT REEL shows each one full-screen with a slow zoom, a caption ("Moments before disaster", "They believed. They were wrong.") and ominous music. The last snapshot becomes the mugshot on the certificate. Snapshots are kept only in memory and cleared by R and Start Over. With no snapshots, the reel is skipped and the certificate shows a silhouette. |
| `presentationHotkey` | Hotkey `P` toggles **presentation mode** (see below). |

`CONFIG.presentationMode` (default `true`) starts the app in **presentation mode**: the page is scaled up by `CONFIG.PRESENTATION_SCALE` (1.3), the SOC ticker and the small toasts are hidden, and Kevin's messages appear as large subtitles at the bottom of the screen instead of in the chat bubble. A faint "P" in the bottom-left corner shows it is on. Press `P` to switch back to the normal desktop layout.

Other settings in `CONFIG`: `AUTOPILOT_SPEED` (timing multiplier during autopilot), `AUTOPILOT_NAME` (name on the autopilot certificate), `TOAST_MIN_MS` / `TOAST_MAX_MS`, and `START_SCORE`.

## The thirteen steps

1. Hold up your phone (camera) · 2. Smile sincerely (camera) · 3. Mess food CAPTCHA · 4. **Applause Verification** (audience) · 5. Tongue twister (mic) · 6. Precision slider + Premium upsell · 7. **Attendance check** · 8. Type "I am not a robot" without R · 9. 47 cookie banners · 10. **Enter your CGPA** · 11. Riddle · 12. Terms of Service · 13. Final confirmation ×3

Then: "Applying dark mode…" stalls at 99% → "Dark mode is unavailable right now. Try again tomorrow." → white flash → game-show reveal → highlight reel → Certificate of Humanity → Hall of Provisional Humans.

## Optional integrations (all fall back quietly)

- **Webcam** (steps 1 and 2): if permission is denied or there is no camera, a silhouette placeholder reads "Camera feed encrypted for your privacy". The stream stops when you leave step 2, reset, or jump to the end.
- **Microphone, applause** (step 4): needs mic permission; otherwise the meter is faked. The mic is released as soon as the step ends.
- **Web Speech API** (step 5): if Chrome can recognise speech, the live transcript appears. Without a mic, permission or internet (Chrome's recognition is cloud-based), the step fakes a 3-second listening animation.
- Autopilot never touches the camera prompt, the microphone or speech recognition; it uses the fake versions.
- **Gemini API**: off by default. See below.

### Adding a Gemini key (optional)

1. Get a key from Google AI Studio.
2. In `script.js`, set `CONFIG.GEMINI_API_KEY = "your-key-here"`. Change `GEMINI_MODEL` if Google retires the default model name.
3. With a key set, the riddle roast is generated live, and each rejection gets an extra live "Compliance note".

If the key is empty, the browser is offline, the request fails, or it takes longer than 4 seconds, the app uses the hardcoded lines.

> **Warning:** do not commit a real API key to a public repository. The key sits in client-side JavaScript, so anyone who can load the page can read it. Use a throwaway key with a low quota, and clear it before you push.

## Hidden hotkeys

They do not appear anywhere on the page.

| Key | Action |
| --- | --- |
| `F` | Force-pass the current step |
| `R` | Reset to the start screen (also resets the score, stats, Kevin and snapshots, stops the camera, and stops autopilot) |
| `E` | Jump to the final screen |
| `A` | Start the **autopilot demo**. Press `A` again (or `R`) to stop it. |
| `P` | Toggle **presentation mode** (on by default) |
| `L` | Clear the leaderboard |
| `Esc` | Leave a text field, close the Premium upsell, or skip the finale |
| `↑ ↑ ↓ ↓ ← → ← → B A` | Konami code: the page goes dark for 1.5 seconds, a toast reports "Unauthorized dark mode detected. Reverting.", then it snaps back to bright white with the buzzer. |

- Hotkeys are ignored while the cursor is in a text field (the "I am not a robot", CGPA and riddle steps, the certificate name field, Kevin's chat box), so typing still works. Press **Esc** or click outside the field first.
- After you use a hotkey, a faint "demo" label appears in the bottom-left corner.
- Ctrl+R still reloads the page as normal.

### Autopilot (`A`)

A fake cursor plays the whole flow using the real UI: the button dodges, every step (applause, attendance and CGPA included) shows its first-try rejection and then passes, with the giant REJECTED stamp, the commentator, Kevin and the upsell along the way. Then it plays the game-show reveal and the highlight reel, and ends on a certificate for "Esteemed Judge". It takes about 90 seconds. If a step ever gets stuck, autopilot force-passes it and carries on, so it always reaches the end. Use it as a backup if live interaction fails, or run it while you pitch.

## 60-second pitch (deadpan)

> Every day, millions of people toggle dark mode without proving they are human.
>
> We think that is unacceptable.
>
> Introducing HumanVerify Enterprise: real-time humanity monitoring for the most sensitive setting on your device.
>
> Our vision model reads your face live, on the big screen, behind me. It knows when you are nervous. It knows when you last slept. It knows about the assignment.
>
> And because humans must be validated by other humans, our patented Applause Verification uses the most advanced sensor in this building: you. When the screen says so, you will be needed for verification. Please be louder than you think is necessary. It will not be enough the first time.
>
> Kevin from Compliance is available around the clock. He cannot help you. Legally, he can't. A professional commentator covers every failure live.
>
> At the end, we confirm three times that you want dark mode. Then we deny it, reveal exactly how human you are, and issue a Certificate of Humanity, with your mugshot. Provisionally.
>
> We don't toggle dark mode. We protect it.
>
> HumanVerify. SOC 2 Type II Pending. ISO 27001-ish. Thank you. Please do not toggle anything on your way out.