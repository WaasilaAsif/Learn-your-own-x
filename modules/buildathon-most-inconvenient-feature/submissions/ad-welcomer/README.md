# Ad Welcomer

**The world's first ad UN-blocker. Every ad deserves to be seen.**

GDGoC NUST Buildathon 2026 · Track 02: Most Inconvenient

## Team

| Name | Email | CMS ID |
|---|---|---|
| Syed Muhammad Nadey Ali | s.nadishah@gmail.com | 547911 |
| Abdullah Farhan | abdullahfarhan696@gmail.com | 574717 |

## About

Ad Welcomer is a Chrome extension that does the opposite of an ad blocker. It fills every website with fake ads: skip timers that count up, close buttons that run away, cookie banners that multiply, and ads written by AI (Google Gemini) about whatever you are looking at. Something new goes wrong every few seconds, forever.

It comes with **AdGPT**, a chatbot that is confidently wrong, roasts you for asking, and stops mid answer for sponsored breaks.

All ads are fake. No real ad network, no tracking, nothing collected.

## How to run

**Ad Welcomer (Chrome extension)**
1. Download this `ad-welcomer` folder.
2. Open Chrome and go to `chrome://extensions`
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the `ad-welcomer` folder.
5. Pin the extension and click **Ad Welcomer** to open its settings.
6. Open any website. Welcome the ads.

Optional: paste a free Gemini API key (from aistudio.google.com) in **🎯 AI targeting** for real Gemini written ads. Without a key, the extension uses its offline ad generator.

**AdGPT:** open https://adgpt-one.vercel.app/ in Chrome with Ad Welcomer turned on, so the extension's ads pile on top.

## Deployed link

AdGPT: https://adgpt-one.vercel.app/

## Pitch

The slides we presented are in `Ad-Welcomer-Pitch.pptx` and the script is in `PITCH-SCRIPT.md`.

## What it does
| Feature | The inconvenience |
|---|---|
| Unskippable pre-roll | "Skip ad in 5"… 6… 7… counts **up**. Skipping unlocks the next ad 🎁 |
| 🎯 AI-targeted ads | Reads what you're looking at and makes an ad *about you*. "We saw you looking at that 👀" |
| Fake Google results | Sponsored results injected between real Google search results |
| Inline ads | Ads between paragraphs of any article |
| Evil pop-ups | X runs away · tiny X · fake X (also an ad) · "watch an ad to close this ad" · "yes, I hate saving money and my family" |
| Multiplying cookie banners | Reject → 2 new banners. That's just science |
| Bottom banner | Close it → it comes back bigger. Then it hires a lawyer |
| Reverse ad-block detection | "Please disable your lack of ad blocker" |
| Sponsored cursor & keystrokes | "This keystroke ('e') was brought to you by…" |
| Scroll tax | 2,500 free pixels, then watch an ad to unlock more |
| 📺 Pakistani Drama Break mode | Full-screen commercial break every 45 s. "Hum haazir hote hain break ke baad" |
| "Remove ads – $0.99" | To remove ads, please watch 3 ads |
| Turning it off | Requires watching a 10-second mandatory farewell ad |
| 🚧 Link toll | Clicking any link → "one quick toll ad" before you're allowed to leave |
| 📺 Video mid-rolls | Any video on any site gets paused for a mid-roll ad. "Your video was getting too good" |
| 🖱️ Sponsored right-click | Custom menu: Back (watch 1 ad), Reload (Premium), Inspect (Rs. 499/mo), Hot singles in this menu |
| 📋 Clipboard ads | Copy any text → an ad gets pasted along with it |
| ™ Sponsored words | Random words in articles become `word™`, sponsored by a brand. Each use costs Rs. 2 |
| 💬 Shabana Aunty from Sales | Live chat that won't stop messaging. "Seen kar ke chhor diya? 💔" She doesn't minimize |
| 🎡 1,000,000th visitor wheel | Spin to win a car, Rs 1 crore, a Murree trip… always lands on MORE ADS |
| 📈 Growing ad | "This ad grows every second you ignore it" |
| 🔊 Ads read aloud | "Accessibility mode": the browser reads ads out loud |
| 🔔 Fake notification prompt | "localhost wants to: Show notifications, Show MORE notifications, Call your mother". Block is a Premium feature |
| 🌍 Sponsored earthquakes | The page shakes. "This earthquake was sponsored by Insurance²" |
| Tab title hijack | "(4) 🔔 New ad for you!" · switch tabs → "👀 Come back! The ads miss you 🥺" |

Intensity: **Mild → Times Square → Free Mobile Game → Pakistani Drama Break**

## Chaos timeline (Times Square and up)
A new event every 15 s, with a 🌡️ Chaos meter in the corner:
Battery 3% → page flips upside down → cat delivers an ad → "select all ads" CAPTCHA → two ads fight →
article catches an ad infection → cursor buffering → ads go on strike → gravity → 🎆 finale.

Ads now come in 9 styles: 2005 banner, photocopied flyer, newspaper classifieds, mobile game,
WhatsApp forward, luxury, fake security alert, stock-photo ad, and the old gradient card, plus a "You may also like" clickbait grid.

## Privacy
All ads are fake and local. No tracking, no ad network, nothing collected.
With a Gemini key, the page title and ~600 characters of visible text are sent to Gemini to write the ad.
Mail, banking, login, WhatsApp and Google Docs/Drive pages are never sent, and they use the offline generator instead.

## Local test page (no Chrome install needed)
`python3 -m http.server 8765` in this folder → http://localhost:8765/test/index.html?level=3 (level 1–4)
