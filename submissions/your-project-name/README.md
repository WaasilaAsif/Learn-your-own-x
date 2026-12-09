[README.md](https://github.com/user-attachments/files/36117024/README.md)
# Click Me If You Can

**Category:** Most Inconvenient

## Team Members

| Name | Email | CMS ID |
|------|-------|--------|
| Zainab Ali | zali.msbi26sines@student.nust.edu.pk | zali.msbi26sines |
| Sadia Saad |  |  |

## Description

A big friendly **CLICK ME** button with a face that refuses to be clicked. Every attempt makes it escape in a different ridiculous way (dash, teleport, duck, jump over, decoys, fake faint, cursor swap and more) while it says something cheeky, and the chase music speeds up as things escalate.

The chase lasts 3 minutes and your **Dignity** meter drains with it. For the first 2 minutes the button can't be clicked and you can't even get near it. In the last minute there is a 20% chance it is tired enough to catch. Catch it and you win with whatever dignity you have left. Otherwise you lose all your dignity at 3:00 and the button roasts you.

All music and sound effects are generated in code with the Web Audio API, so there are no audio files.

## Deployed Link

https://click-if-you-can.netlify.app/

## How to Run

No server, internet, install or build step is needed.

1. Download or clone this folder.
2. Double-click `index.html` to open it in the latest Chrome, Edge or Firefox.
3. Press any key or tap the screen to wake the button up and start the music.

Works with a mouse or a touch screen, at any width from 375 px up.

## Controls

| Input | Action |
|---|---|
| Mouse / touch | Try to click the button |
| `M` or the speaker icon | Mute / unmute |

### Presenter keys (hidden in the game)

| Key | Action |
|---|---|
| `1`-`4` | Jump to that tier |
| `C` | Jump to the last minute and make the button catchable |
| `E` | Jump to the losing ending |
| `D` | Trigger the decoys |
| `F` | Trigger the fake faint |
| `R` | Reset to the start screen |

## Built With

Plain HTML, CSS and vanilla JavaScript. No libraries or frameworks.

## Files

```
index.html
styles.css
js/
  config.js    tunable numbers
  lines.js     speech-bubble lines
  audio.js     music sequencer and sound effects (Web Audio)
  button.js    the button character and animation engine
  escapes.js   every escape move
  effects.js   dust, confetti, screen shake, comic words
  main.js      game state, input, HUD, ending, presenter keys
```
