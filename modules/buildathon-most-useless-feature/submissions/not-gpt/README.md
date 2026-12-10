# NOT-GPT

A plain LLM chat interface that, under the hood, places an **actual WhatsApp call** to **Abdul Wasiq (`+92 325 0505438`)** (configured in `.env`) and reads your query out loud to him in a robotic voice (`Zarvox`). If he doesn't pick up within **60 seconds**, it automatically cancels the call and plays a funny sound effect.

## How It Works

1. You type any query into the plain LLM chat box.
2. NOT-GPT opens the configured contact's chat in WhatsApp Desktop (`whatsapp://send?phone=...`) and triggers a Voice Call.
3. A **60-second countdown** begins while monitoring WhatsApp's call window:
   - **If he picks up**: macOS `say` reads your query out loud using a robotic voice (`Zarvox` by default, with `Trinoids`, `Fred`, `Ralph`, `Albert`, `Whisper`, and `Cellos` selectable in Settings).
   - **If he doesn't pick up within 60 seconds** (or declines): NOT-GPT hangs up and blasts a funny sound effect (`Sad Trombone`, `Clown Honk & Slide Whistle`, `Awkward Crickets`, or `Wrong Answer Buzzer`).

## Configuration (`.env`)

Edit [`.env`](./.env) to change the target WhatsApp number, contact name, or timeout — changes take effect immediately without restarting the server:

```env
IMRAN_CONTACT_NAME="[Add your saved contact name]"
IMRAN_PHONE_NUMBER="[Add phone number with contry code]"
CALL_TIMEOUT_SECONDS=60
```

## Running Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## macOS Setup Tips

- **Hands-free auto-dial & pickup detection**: Grant Accessibility permission to your terminal/IDE in **System Settings → Privacy & Security → Accessibility** (there is a one-click button inside **Settings**). Without Accessibility permission, NOT-GPT still opens the WhatsApp chat automatically — you just click Voice Call once and use the inline **"Picked Up — Read Query"** button.
- **Crystal-clear robotic audio into WhatsApp**: By default, NOT-GPT plays the robotic voice through your Mac's speakers (picked up by your mic). If you have a virtual audio device like **Background Music** or **BlackHole**, select **`Dual: Background Music + Speakers`** in Settings and set WhatsApp's Microphone to `Background Music`.
