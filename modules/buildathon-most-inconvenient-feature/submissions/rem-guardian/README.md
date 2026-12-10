# 🌙 REM-Guardian — Proof-of-Sleep Authentication

### Your sleep. Our surveillance.

> Wake up to prove that you're asleep.

**Event:** Most Useless & Most Inconvenient Buildathon 2026

**Organized by:** Google Developers Group on Campus NUST (GDGoC)

**Category:** Useless & Inconvenient

## Team Members

| Name | Email | CMS ID |
|---|---|---|
| Hafsa Ahmed | Hafsa.msaias25seecs@seecs.edu.pk | 538851 |
| Ayesha Ali | aali.msbi25sines@student.nust.edu.pk | 538851 |

## Project Description

REM-Guardian is an intentionally useless and inconvenient AI-powered sleep authentication platform designed to tackle student burnout by making sleep itself an unnecessarily complicated process.

At midnight, the application activates a simulated desktop lockdown, requiring the user to accumulate eight hours of verified eye-closure credits before regaining access.

Using real-time computer vision, the system monitors the user's facial landmarks and eye closure. However, every twenty minutes, a mandatory verification challenge interrupts the user's sleep, requiring them to blink three times within ten seconds.

If the user is actually sleeping and fails to respond, all previously accumulated sleep credits are revoked, the timer resets to zero, and a simulated disciplinary notification is generated for their academic advisor.

Essentially, REM-Guardian is a sleep application that prevents sleep, a wellness platform that prevents wellness, and an anti-burnout system that creates burnout.

## Key Features

- Real-time webcam-based face detection
- MediaPipe facial mesh with 478 facial landmarks
- Bilateral eye closure detection
- Real-time blink counting
- Midnight-triggered simulated desktop lockdown
- Eight-hour sleep credit monitoring
- Automatic periodic verification challenges
- Repeating siren and animated security warnings
- Three-blink authentication within ten seconds
- Automatic sleep credit reset on failed verification
- Simulated disciplinary emails
- Accelerated Buildathon demonstration mode
- Adjustable eye detection thresholds

## Tech Stack

- React.js
- Vite
- JavaScript
- CSS
- MediaPipe Face Landmarker
- WebAssembly
- Web Audio API
- Fullscreen API

## How to Run the Project

### Prerequisites

- Compatible Node.js and npm installation
- A laptop or computer with a webcam
- Chrome or Microsoft Edge browser

### 1. Navigate to the project directory

```bash
cd submissions/rem-guardian
```

### 2. Install dependencies

```bash
npm install
```

For Windows PowerShell users experiencing execution policy restrictions:

```powershell
npm.cmd install
```

### 3. Prepare the MediaPipe model and WASM assets

If these assets are already included in the project, skip this step.

Otherwise, run the following commands in Windows PowerShell from the project directory:

```powershell
New-Item -ItemType Directory -Force public/models
New-Item -ItemType Directory -Force public/wasm
```

Download the pretrained Face Landmarker model:

```powershell
curl.exe -fL "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task" -o public/models/face_landmarker.task
```

Copy the local WebAssembly runtime files:

```powershell
Copy-Item "node_modules/@mediapipe/tasks-vision/wasm/*" "public/wasm/" -Recurse -Force
```

### 4. Start the development server

```bash
npm run dev
```

Alternatively, on Windows PowerShell:

```powershell
npm.cmd run dev
```

Open the localhost URL displayed in the terminal, typically:

http://localhost:5173

Grant webcam access when prompted.

## Demonstration Instructions

1. Launch the application.
2. Start the camera and MediaPipe model.
3. Select the midnight demonstration mode.
4. Wait for the simulated clock to reach midnight.
5. Close your eyes to accumulate sleep credits.
6. When the verification siren activates, blink three times within ten seconds.
7. Successfully completing the challenge preserves your sleep credits.
8. Deliberately miss a verification challenge to observe the sleep credit reset and simulated disciplinary notification.

## Why Is It Useless and Inconvenient?

REM-Guardian attempts to enforce healthy sleeping habits while actively interrupting sleep.

The better you are at sleeping, the more likely you are to miss its mandatory authentication challenges.

The system consequently punishes users for successfully performing the very activity it was designed to encourage.

## Disclaimer

REM-Guardian is a satirical software prototype created for a university Buildathon.

It detects eye closure and blinking, not medically verified sleep or REM sleep. Desktop lockdown and disciplinary email delivery are simulated. Webcam processing is performed locally, and the application is intended only for short, voluntary demonstrations.

---

**REM-Guardian — The only sleep application where being good at sleeping is a security violation.**