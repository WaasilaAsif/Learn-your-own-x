# Brainrot Bouncer 🚪🧠

**Track:** Most Inconvenient

## Team Members

| Name | Email | CMS ID |
|------|-------|--------|
| Alishba Atif | aatif.msbi26sines@student.nust.edu.pk | 583317 |
| Alishba Noor | anoor.msbi26sines@student.nust.edu.pk | 582985 |

## Short Description

🚪🧠 Brainrot Bouncer: YOUR GET IT WHEN YOU EARN IT!! EARNING WHAT????? AN INSTAGRAM REEL🤩 

Proudly solves no problem. Makes the easiest task (watching a reel) as painful as possible: talk out loud for 5 whole minutes , solve Sudoku, crack a code, or answer riddles . Then enjoy exactly one reel. Scroll again and the bouncer is back. Zero productivity gained. 10/10 inconvenient.

100% RAGEBAITE😈. YOUR ME TIME SUCESSFULLY WASTED🤌🏻

Built with plain JavaScript, HTML/CSS and a JSON manifest. No frameworks and no external services.

## How to Run

1. Get the project files. They are in the folder `submissions/brainrot-bouncer/` of this repo. Either download the whole repo (Code → Download ZIP, then unzip it and open `submissions/brainrot-bouncer`), or download the 3 files (`manifest.json`, `content.js`, `style.css`) and put them together in one new folder on your computer, for example `brainrot-bouncer`. All 3 files must be in the same folder.
2. Open Google Chrome (or Edge) and go to `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select that folder (the one that directly contains `manifest.json`, `content.js`, `style.css` ).
5. Open https://www.instagram.com/reels/ and the bouncer will appear.
6. For the voice puzzle, click Allow when Chrome asks for the microphone. It only measures loudness and records nothing.

**Testing tip:** in `content.js`, set `RANT_SECONDS = 10` for a quick 10-second voice puzzle (default is 300 seconds = 5 minutes).

## Files

- `manifest.json`: extension settings
- `content.js`: all the logic (puzzles, scroll lock, counters)
- `style.css`: the look of the bouncer overlay
