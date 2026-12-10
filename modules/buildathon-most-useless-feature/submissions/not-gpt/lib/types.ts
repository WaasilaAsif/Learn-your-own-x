export type CallPhase =
  | "idle"
  | "dialing"
  | "ringing"
  | "connected"
  | "speaking"
  | "listening"
  | "completed"
  | "no_answer"
  | "cancelled"
  | "error";

export type RoboticVoice =
  | "Zarvox"
  | "Trinoids"
  | "Fred"
  | "Ralph"
  | "Albert"
  | "Whisper"
  | "Cellos";

export type FunnySoundId =
  | "sad-trombone"
  | "cartoon-fail"
  | "awkward-crickets"
  | "game-show-buzzer"
  | "random";

export interface FunnySoundOption {
  id: Exclude<FunnySoundId, "random">;
  label: string;
  file: string;
  caption: string;
}

export const FUNNY_SOUNDS: FunnySoundOption[] = [
  {
    id: "sad-trombone",
    label: "Sad Trombone (Wah-Wah-Waaah)",
    file: "sad-trombone.wav",
    caption: "Wah-wah-wah-waaaah...",
  },
  {
    id: "cartoon-fail",
    label: "Clown Honk & Slide Whistle",
    file: "cartoon-fail.wav",
    caption: "Honk-honk! *whistle drop* BOING!",
  },
  {
    id: "awkward-crickets",
    label: "Awkward Crickets",
    file: "awkward-crickets.wav",
    caption: "*chirp... chirp... chirp...*",
  },
  {
    id: "game-show-buzzer",
    label: "Wrong Answer Buzzer",
    file: "game-show-buzzer.wav",
    caption: "BZZZT! Womp-womp...",
  },
];

export interface NotGptSettings {
  contactName: string;
  phoneNumber: string;
  timeoutSeconds: number;
  voice: RoboticVoice;
  speechRate: number;
  audioDevice: string; // "default" | "dual:<device>" | "<device>"
  funnySound: FunnySoundId;
  includeIntro: boolean;
  dryRun: boolean;
}

export const DEFAULT_SETTINGS: NotGptSettings = {
  contactName: "Abdul Wasiq",
  phoneNumber: "+92 325 0505438",
  timeoutSeconds: 60,
  voice: "Zarvox",
  speechRate: 165,
  audioDevice: "default",
  funnySound: "sad-trombone",
  includeIntro: true,
  dryRun: false,
};

export interface CallLogEntry {
  timestamp: number;
  text: string;
}

export interface CallSession {
  id: string;
  query: string;
  spokenScript: string;
  contactName: string;
  phoneNumber: string;
  phase: CallPhase;
  startedAt: number;
  ringingStartedAt: number | null;
  connectedAt: number | null;
  endedAt: number | null;
  timeoutSeconds: number;
  remainingSeconds: number;
  voice: RoboticVoice;
  audioDevice: string;
  dryRun: boolean;
  chatOpened: boolean;
  callAutoClicked: boolean;
  needsAccessibility: boolean;
  playedFunnySound: FunnySoundOption | null;
  soundPlayedOnServer: boolean;
  answerTranscript: string | null;
  error: string | null;
  logs: CallLogEntry[];
}

export interface AudioDeviceInfo {
  id: string;
  name: string;
}

export interface SystemDiagnostics {
  platform: string;
  whatsappInstalled: boolean;
  whatsappRunning: boolean;
  accessibilityEnabled: boolean;
  sayAvailable: boolean;
  afplayAvailable: boolean;
  audioDevices: AudioDeviceInfo[];
  hasVirtualAudio: boolean;
  virtualAudioName: string | null;
  envConfig: {
    contactName: string;
    phoneNumber: string;
    timeoutSeconds: number;
  };
}
