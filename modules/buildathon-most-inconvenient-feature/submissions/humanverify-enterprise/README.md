# HumanVerify™ Enterprise

**Track:** Most Inconvenient

A web app with one job: a **Toggle Dark Mode** button. Before it works, you have to pass thirteen human-verification checks. They include smiling sincerely for the webcam, getting the audience to clap loudly enough, typing "I am not a robot" without the letter R, accepting 47 cookie banners and confirming three times. A sports commentator narrates your failures, and Kevin from Compliance offers support he is legally unable to give. At the end, dark mode is unavailable, so please try again tomorrow. You do get a game-show reveal of how human you are and a printable **Certificate of Humanity** with your mugshot on it.

Built with plain HTML, CSS and vanilla JavaScript. No frameworks, no build step, no external assets.

## Team Members

- **Name:** Eiman Zahra
  - **Email:** zahraeiman20@gmail.com
  - **CMS ID:** 521627
- **Name:** Shahzad Jatoi
  - **Email:** shahzadjato1800@gmail.com
  - **CMS ID:** 515796

## How to Run

The camera and microphone checks need a local web server, because browsers block them on `file://` pages.

1. Clone the repository and go to this folder:

   ```bash
   cd modules/buildathon-most-inconvenient-feature/submissions/humanverify-enterprise
   ```

2. Start a local server, for example:

   ```bash
   python -m http.server 8000
   ```

   (Or open the folder in VS Code and use **Open with Live Server**.)

3. Open **http://localhost:8000** in Chrome and click **Toggle Dark Mode**.

Notes:

- Sound starts after your first click, because of browser autoplay rules.
- Camera and microphone are optional. If you deny them, every check falls back to a convincing fake.
- Press `A` to run the autopilot demo, which plays the whole flow in about 90 seconds. `R` resets everything.

Full technical documentation (all thirteen checks, hotkeys, feature switches and the optional Gemini integration) is in [TECHNICAL.md](TECHNICAL.md).
