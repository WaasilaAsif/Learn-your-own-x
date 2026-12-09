# SockMatch 🧦

**The dating app for the 1 in 3 socks that are currently single.**

> A fully functional compatibility engine with real precision and recall metrics, solving a problem nobody has. The sock pairs it creates cannot legally be worn.

**Live demo:** [https://tinder-for-socks.vercel.app/]
**Track:** Most Useless
**Team:** Maryam Amit (Frontend) and Romaisa Kashif (Content and Data)

## What it is

SockMatch is a fully functional, polished, Tinder-style dating app for lonely single socks. Swipe through 30 heartfelt profiles of socks lost to the dryer, the radiator and the back of the washing machine. Swipe right to like, left to nope. Behind every swipe is a real weighted compatibility engine that scores foot, color, pattern and age, and each sock has its own pickiness, so a sock only likes you back if you clear its bar. Your analytics track match rate, swipe accuracy and the socks you missed who would have liked you back. The premium tier, Sock Gold, costs $0.00 per month and changes nothing. It works perfectly and serves no purpose whatsoever.

## Features

- Swipe with mouse, touch, the ✕ / ♥ buttons, or the Left and Right arrow keys
- 30 sock profiles, each with its own portrait, bio, dealbreakers and deeply concerning location
- Real compatibility engine: weighted foot, color, pattern and age scoring against your own sock
- Every sock has its own pickiness, so matches are earned, not given
- Sock analytics: match rate, like rate, swipe accuracy, average compatibility and missed connections
- Sock Gold paywall every 10 swipes ($0.00 per month)
- Restart the deck any time (your stats are too proud to reset)

## How to run

Requires Node.js 18 or newer.

```bash
git clone [TODO: REPO URL]
cd Tinder-for-Socks
npm install
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173).

To build and deploy:

```bash
npm run build
npx vercel --prod
```

## Tech

React + Vite, plain CSS, static JSON data (`src/data/socks.json`, `src/data/copy.json`). No backend, no database, no wearable outcomes.
