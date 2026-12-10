import { execFile, spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { getEnvContactConfig } from "./env-config";
import type {
  AudioDeviceInfo,
  RoboticVoice,
  SystemDiagnostics,
} from "./types";

const execFileAsync = promisify(execFile);

const ALLOWED_VOICES = new Set<RoboticVoice>([
  "Zarvox",
  "Trinoids",
  "Fred",
  "Ralph",
  "Albert",
  "Whisper",
  "Cellos",
]);

export function sanitizePhone(phone: string): string {
  return phone.replace(/[^\d]/g, "");
}

export function sanitizeVoice(voice: string): RoboticVoice {
  if (ALLOWED_VOICES.has(voice as RoboticVoice)) {
    return voice as RoboticVoice;
  }
  return "Zarvox";
}

async function runCmd(
  bin: string,
  args: string[],
  timeoutMs = 3000
): Promise<{ ok: boolean; stdout: string; stderr: string }> {
  try {
    const { stdout, stderr } = await execFileAsync(bin, args, {
      timeout: timeoutMs,
      maxBuffer: 1024 * 1024,
    });
    return { ok: true, stdout: stdout.trim(), stderr: stderr.trim() };
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    return {
      ok: false,
      stdout: (e.stdout ?? "").trim(),
      stderr: (e.stderr ?? e.message ?? "").trim(),
    };
  }
}

export async function isAccessibilityEnabled(): Promise<boolean> {
  if (process.platform !== "darwin") return false;
  const res = await runCmd(
    "osascript",
    [
      "-e",
      'tell application "System Events" to return UI elements enabled',
    ],
    2200
  );
  return res.ok && res.stdout.toLowerCase() === "true";
}

export async function listAudioDevices(): Promise<AudioDeviceInfo[]> {
  if (process.platform !== "darwin") return [];
  const res = await runCmd("/usr/bin/say", ["-a", "?"], 2500);
  if (!res.ok) return [];
  const devices: AudioDeviceInfo[] = [];
  for (const line of res.stdout.split("\n")) {
    const match = line.match(/^\s*(\d+)\s+(.+?)\s*$/);
    if (match) {
      devices.push({ id: match[1], name: match[2] });
    }
  }
  return devices;
}

export async function getSystemDiagnostics(): Promise<SystemDiagnostics> {
  const isMac = process.platform === "darwin";
  const whatsappPaths = [
    "/Applications/WhatsApp.localized/WhatsApp.app",
    "/Applications/WhatsApp.app",
  ];
  const whatsappInstalled =
    isMac && whatsappPaths.some((p) => fs.existsSync(p));

  const [pgrepRes, accessibilityEnabled, audioDevices] = await Promise.all([
    isMac
      ? runCmd("pgrep", ["-x", "WhatsApp"], 1500)
      : Promise.resolve({ ok: false, stdout: "", stderr: "" }),
    isAccessibilityEnabled(),
    listAudioDevices(),
  ]);

  const virtualDevice =
    audioDevices.find((d) =>
      /blackhole|background music|loopback|vb-cable|soundflower/i.test(d.name)
    ) ?? null;

  return {
    platform: process.platform,
    whatsappInstalled,
    whatsappRunning: pgrepRes.ok && pgrepRes.stdout.length > 0,
    accessibilityEnabled,
    sayAvailable: isMac && fs.existsSync("/usr/bin/say"),
    afplayAvailable: isMac && fs.existsSync("/usr/bin/afplay"),
    audioDevices,
    hasVirtualAudio: Boolean(virtualDevice),
    virtualAudioName: virtualDevice?.name ?? null,
    envConfig: getEnvContactConfig(),
  };
}

export async function openAccessibilitySettings(): Promise<boolean> {
  if (process.platform !== "darwin") return false;
  const res = await runCmd(
    "open",
    [
      "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility",
    ],
    2500
  );
  return res.ok;
}

export async function openWhatsAppChat(phone: string): Promise<{
  ok: boolean;
  error?: string;
}> {
  const digits = sanitizePhone(phone);
  if (!digits || digits.length < 7) {
    return { ok: false, error: "Invalid phone number" };
  }

  const url = `whatsapp://send?phone=${digits}`;
  const openRes = await runCmd("open", [url], 4000);
  if (!openRes.ok) {
    return {
      ok: false,
      error: openRes.stderr || "Failed to open WhatsApp URL scheme",
    };
  }

  // Bring WhatsApp to front cleanly
  await runCmd(
    "osascript",
    ["-e", 'tell application "WhatsApp" to activate'],
    2500
  );

  return { ok: true };
}

/**
 * Attempts to click the Voice Call button in the currently open WhatsApp Desktop chat.
 * Requires macOS Accessibility permission for the host terminal / Node runtime.
 */
export async function clickWhatsAppVoiceCallButton(): Promise<{
  clicked: boolean;
  reason: string;
}> {
  const enabled = await isAccessibilityEnabled();
  if (!enabled) {
    return {
      clicked: false,
      reason: "accessibility_disabled",
    };
  }

  const script = `
tell application "WhatsApp" to activate
delay 0.9
tell application "System Events"
  if not (exists process "WhatsApp") then
    return "no_process"
  end if
  tell process "WhatsApp"
    set frontmost to true
    delay 0.3
    -- Strategy 1: Check Menu Bar for Voice Call / Audio Call
    try
      repeat with mbItem in menu bar items of menu bar 1
        try
          repeat with mItem in menu items of menu 1 of mbItem
            set mName to ""
            try
              set mName to name of mItem as text
            end try
            if (mName is "Voice Call" or mName is "Audio Call" or mName is "Voice call" or mName is "Audio call") then
              if enabled of mItem then
                click mItem
                delay 0.5
                return "clicked_menu:" & mName
              end if
            end if
          end repeat
        end try
      end repeat
    end try

    -- Strategy 2: Search window 1 UI buttons for Voice/Audio Call
    if (count of windows) is 0 then
      return "no_window"
    end if

    set mainWin to window 1
    set allEls to {}
    try
      set allEls to entire contents of mainWin
    end try

    repeat with el in allEls
      try
        set elRole to role of el as text
        if elRole is "AXButton" then
          set elDesc to ""
          set elName to ""
          set elHelp to ""
          try
            set elDesc to (description of el as text)
          end try
          try
            set elName to (name of el as text)
          end try
          try
            set elHelp to (help of el as text)
          end try
          set combined to (elDesc & " " & elName & " " & elHelp)
          ignoring case
            if (combined contains "voice call" or combined contains "audio call") and not (combined contains "video") and not (combined contains "end") and not (combined contains "missed") then
              click el
              delay 0.7
              -- Confirm modal sheet if WhatsApp asks "Start WhatsApp voice call to ...?"
              try
                set confirmEls to entire contents of window 1
                repeat with cEl in confirmEls
                  try
                    if (role of cEl as text) is "AXButton" then
                      set cName to ""
                      try
                        set cName to (name of cEl as text)
                      end try
                      if cName is "Call" or cName is "Voice call" or cName is "Voice Call" or cName is "Start Call" then
                        click cEl
                        exit repeat
                      end if
                    end if
                  end try
                end repeat
              end try
              return "clicked_button:" & combined
            end if
          end ignoring
        end if
      end try
    end repeat
  end tell
end tell
return "button_not_found"
`;

  const res = await runCmd("osascript", ["-e", script], 8500);
  if (!res.ok) {
    return {
      clicked: false,
      reason: res.stderr || "osascript_failed",
    };
  }

  if (
    res.stdout.startsWith("clicked_menu:") ||
    res.stdout.startsWith("clicked_button:")
  ) {
    return { clicked: true, reason: res.stdout };
  }

  return { clicked: false, reason: res.stdout || "button_not_found" };
}

export interface WhatsAppCallHistoryEvent {
  pk: number;
  outcome: number; // 0 = answered/connected, 1 = missed/unanswered/cancelled, 4 = declined, 5 = failed/unavailable
  durationSeconds: number;
  bytesReceived: number;
  bytesSent: number;
  wasAnswered: boolean;
}

const CALL_HISTORY_DB = path.join(
  os.homedir(),
  "Library",
  "Group Containers",
  "group.net.whatsapp.WhatsApp.shared",
  "CallHistory.sqlite"
);

export async function getLatestCallHistoryPk(): Promise<number | null> {
  if (process.platform !== "darwin" || !fs.existsSync(CALL_HISTORY_DB)) {
    return null;
  }
  const res = await runCmd(
    "/usr/bin/sqlite3",
    [
      "-readonly",
      CALL_HISTORY_DB,
      "SELECT COALESCE(MAX(Z_PK), 0) FROM ZWACDCALLEVENT;",
    ],
    2000
  );
  if (!res.ok) return null;
  const n = Number(res.stdout.trim());
  return Number.isFinite(n) ? n : null;
}

export async function getNewCallHistoryEvent(
  afterPk: number
): Promise<WhatsAppCallHistoryEvent | null> {
  if (process.platform !== "darwin" || !fs.existsSync(CALL_HISTORY_DB)) {
    return null;
  }
  const safePk = Math.max(0, Math.floor(afterPk));
  const sql = `SELECT Z_PK, COALESCE(ZOUTCOME, -1), COALESCE(ZDURATION, 0), COALESCE(ZBYTESRECEIVED, 0), COALESCE(ZBYTESSENT, 0) FROM ZWACDCALLEVENT WHERE Z_PK > ${safePk} ORDER BY Z_PK DESC LIMIT 1;`;
  const res = await runCmd(
    "/usr/bin/sqlite3",
    ["-readonly", "-separator", "|", CALL_HISTORY_DB, sql],
    2000
  );
  if (!res.ok || !res.stdout.trim()) return null;

  const parts = res.stdout.trim().split("|");
  if (parts.length < 5) return null;

  const pk = Number(parts[0]);
  const outcome = Number(parts[1]);
  const durationSeconds = Number(parts[2]);
  const bytesReceived = Number(parts[3]);
  const bytesSent = Number(parts[4]);

  if (!Number.isFinite(pk) || pk <= safePk) return null;

  const wasAnswered =
    outcome === 0 || bytesReceived > 0 || bytesSent > 0;

  return {
    pk,
    outcome,
    durationSeconds: Number.isFinite(durationSeconds) ? durationSeconds : 0,
    bytesReceived: Number.isFinite(bytesReceived) ? bytesReceived : 0,
    bytesSent: Number.isFinite(bytesSent) ? bytesSent : 0,
    wasAnswered,
  };
}

export interface UdpTrafficSample {
  bytesIn: number;
  bytesOut: number;
  whatsappRunning: boolean;
}

/**
 * Measures WhatsApp Desktop's exact 1-second UDP VoIP traffic delta via `nettop`.
 * WhatsApp uses TCP for all chats/media and ONLY streams sustained bidirectional
 * UDP (SRTP/Opus) packets once a voice/video call is actually picked up.
 */
export async function measureWhatsAppUdpDelta(): Promise<UdpTrafficSample> {
  if (process.platform !== "darwin") {
    return { bytesIn: 0, bytesOut: 0, whatsappRunning: false };
  }
  const pidRes = await runCmd("/usr/bin/pgrep", ["-x", "WhatsApp"], 1500);
  if (!pidRes.ok || !pidRes.stdout.trim()) {
    return { bytesIn: 0, bytesOut: 0, whatsappRunning: false };
  }
  const pid = pidRes.stdout.trim().split("\n")[0]?.trim();
  if (!pid || !/^\d+$/.test(pid)) {
    return { bytesIn: 0, bytesOut: 0, whatsappRunning: false };
  }

  const res = await runCmd(
    "/usr/bin/nettop",
    ["-m", "udp", "-d", "-P", "-L", "2", "-s", "1", "-J", "bytes_in,bytes_out", "-p", pid],
    3500
  );
  if (!res.ok || !res.stdout) {
    return { bytesIn: 0, bytesOut: 0, whatsappRunning: true };
  }

  // nettop -d outputs cumulative totals in block 1 and exact 1s delta in block 2
  const blocks = res.stdout.split(",bytes_in,bytes_out,").slice(1);
  const deltaBlock = blocks[1] ?? "";
  let bytesIn = 0;
  let bytesOut = 0;

  for (const line of deltaBlock.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split(",");
    if (parts.length >= 3) {
      const rx = Number(parts[1]);
      const tx = Number(parts[2]);
      if (Number.isFinite(rx)) bytesIn += rx;
      if (Number.isFinite(tx)) bytesOut += tx;
    }
  }

  return { bytesIn, bytesOut, whatsappRunning: true };
}

export type DetectedCallState =
  | "ringing"
  | "connected"
  | "declined"
  | "idle"
  | "unknown";

/**
 * Inspects WhatsApp Desktop windows via Accessibility using a fast depth-limited
 * traversal that skips giant chat scroll/table lists (preventing 3s timeouts).
 */
export async function pollWhatsAppCallWindow(): Promise<{
  state: DetectedCallState;
  detail: string;
}> {
  const script = `
on collectUI(container, depth, outList)
  if depth > 14 then return outList
  try
    set kids to UI elements of container
  on error
    return outList
  end try

  repeat with el in kids
    try
      set r to role of el as text
      -- Skip massive chat message lists and menus so polling stays fast
      if r is "AXScrollArea" or r is "AXTable" or r is "AXOutline" or r is "AXList" or r is "AXWebArea" or r is "AXMenuBar" or r is "AXMenu" then
        -- skip heavy container
      else
        if r is "AXStaticText" or r is "AXButton" or r is "AXHeading" then
          set v to ""
          set d to ""
          set n to ""
          set t to ""
          try
            set v to value of el as text
          end try
          try
            set d to description of el as text
          end try
          try
            set n to name of el as text
          end try
          try
            set t to title of el as text
          end try
          set txt to v & "|" & d & "|" & n & "|" & t
          if (length of txt) > 3 and (length of txt) < 120 then
            set end of outList to r & "::" & txt
          end if
        else
          -- Recurse into all non-leaf containers (including Mac Catalyst AXGroup/AXUnknown)
          set outList to my collectUI(el, depth + 1, outList)
        end if
      end if
    end try
  end repeat
  return outList
end collectUI

tell application "System Events"
  if not (exists process "WhatsApp") then
    return "NO_PROCESS"
  end if
  tell process "WhatsApp"
    set winCount to count of windows
    if winCount is 0 then
      return "NO_WINDOWS"
    end if

    set outputLines to {"WINCOUNT:" & winCount}
    repeat with wIdx from 1 to winCount
      try
        set w to window wIdx
        set wTitle to ""
        try
          set wTitle to name of w as text
        end try
        set end of outputLines to "WIN:" & wIdx & ":" & wTitle
        set collected to my collectUI(w, 0, {})
        repeat with itemLine in collected
          set end of outputLines to "EL:" & wIdx & ":" & (itemLine as text)
        end repeat
      end try
    end repeat

    set AppleScript's text item delimiters to linefeed
    return outputLines as text
  end tell
end tell
`;

  const res = await runCmd("osascript", ["-e", script], 3500);
  if (!res.ok) {
    return { state: "unknown", detail: res.stderr || "poll_error" };
  }

  const raw = res.stdout.trim();
  if (raw === "NO_PROCESS" || raw === "NO_WINDOWS") {
    return { state: "idle", detail: raw };
  }

  const lines = raw.split("\n");
  const joined = raw.toLowerCase();

  // Check for explicit declined / unanswered / ended markers
  if (
    joined.includes("declined") ||
    joined.includes("no answer") ||
    joined.includes("unanswered") ||
    joined.includes("busy") ||
    joined.includes("unavailable") ||
    joined.includes("call ended")
  ) {
    return {
      state: "declined",
      detail: "WhatsApp UI reported unanswered/declined",
    };
  }

  const hasRingingText =
    joined.includes("ringing") ||
    joined.includes("calling") ||
    joined.includes("connecting");

  const hasActiveCallControls =
    joined.includes("end call") ||
    joined.includes("leave call") ||
    joined.includes("hang up") ||
    joined.includes("mute") ||
    joined.includes("unmute");

  // Search ALL fields (value, description, name, title) of AXStaticText/AXHeading
  // for a live call duration timer like "0:01", "00:01", "1:23", "01:23"
  let foundCallTimer: string | null = null;
  if (hasActiveCallControls) {
    for (const line of lines) {
      if (!line.startsWith("EL:")) continue;
      const roleMarkerIdx = line.indexOf("::");
      if (roleMarkerIdx === -1) continue;
      const prefix = line.slice(0, roleMarkerIdx);
      const payload = line.slice(roleMarkerIdx + 2);
      if (!prefix.endsWith("AXStaticText") && !prefix.endsWith("AXHeading")) {
        continue;
      }
      for (const field of payload.split("|")) {
        const clean = field.trim();
        const match = clean.match(/\b(\d{1,2}:\d{2}(?::\d{2})?)\b/);
        if (match) {
          const timerStr = match[1];
          // Avoid matching AM/PM wall-clock timestamps (e.g. "3:36 PM")
          if (!/\b(am|pm)\b/i.test(clean)) {
            const [minsOrHrs] = timerStr.split(":").map(Number);
            // Call durations start at 00:00 / 0:01 / 01:xx (typically < 10 min during pickup)
            if (Number.isFinite(minsOrHrs) && minsOrHrs <= 10) {
              foundCallTimer = timerStr;
              break;
            }
          }
        }
      }
      if (foundCallTimer) break;
    }
  }

  if (foundCallTimer && !hasRingingText) {
    return {
      state: "connected",
      detail: `Detected active call timer (${foundCallTimer})`,
    };
  }

  if (hasRingingText) {
    return { state: "ringing", detail: "Call is ringing" };
  }

  if (hasActiveCallControls) {
    return { state: "ringing", detail: "Active call window visible" };
  }

  return { state: "idle", detail: "No active call UI visible" };
}

export async function endWhatsAppCall(): Promise<boolean> {
  const enabled = await isAccessibilityEnabled();
  if (!enabled) return false;

  const script = `
tell application "System Events"
  if not (exists process "WhatsApp") then return "no_process"
  tell process "WhatsApp"
    repeat with w in windows
      try
        set els to entire contents of w
        repeat with el in els
          try
            if (role of el as text) is "AXButton" then
              set d to ""
              set n to ""
              try
                set d to description of el as text
              end try
              try
                set n to name of el as text
              end try
              set combined to d & " " & n
              ignoring case
                if combined contains "end call" or combined contains "leave call" or combined contains "cancel call" or combined contains "hang up" then
                  click el
                  return "ended"
                end if
              end ignoring
            end if
          end try
        end repeat
      end try
    end repeat
  end tell
end tell
return "not_found"
`;

  const res = await runCmd("osascript", ["-e", script], 3000);
  return res.ok && res.stdout === "ended";
}

export interface ActiveSpeechHandle {
  stop: () => void;
  done: Promise<void>;
}

/**
 * Speaks text out loud with macOS robotic `say` voice.
 * Supports:
 *   - "default": system default output device
 *   - "dual:<device>": plays simultaneously to virtual audio device AND default speakers
 *   - "<device>": plays specifically to named CoreAudio device (e.g. "Background Music")
 */
export function speakRoboticVoice(opts: {
  text: string;
  voice: RoboticVoice;
  rate: number;
  audioDevice: string;
}): ActiveSpeechHandle {
  const safeVoice = sanitizeVoice(opts.voice);
  const safeRate = Math.max(90, Math.min(300, Math.round(opts.rate || 165)));
  const procs: ChildProcess[] = [];

  const spawnSay = (deviceArg: string | null) => {
    const args: string[] = ["-v", safeVoice, "-r", String(safeRate)];
    if (deviceArg && deviceArg !== "default") {
      args.push("-a", deviceArg);
    }
    args.push(opts.text);

    const p = spawn("/usr/bin/say", args, { stdio: "ignore" });
    procs.push(p);
    return new Promise<void>((resolve) => {
      p.on("close", () => resolve());
      p.on("error", () => resolve());
    });
  };

  let promises: Promise<void>[];
  if (opts.audioDevice.startsWith("dual:")) {
    const virtualDev = opts.audioDevice.slice("dual:".length);
    promises = [spawnSay(virtualDev), spawnSay(null)];
  } else {
    promises = [spawnSay(opts.audioDevice)];
  }

  return {
    stop: () => {
      for (const p of procs) {
        try {
          p.kill("SIGTERM");
        } catch {
          // ignore
        }
      }
    },
    done: Promise.all(promises).then(() => undefined),
  };
}

export async function playSoundFileOnMac(
  soundFileName: string
): Promise<boolean> {
  if (process.platform !== "darwin") return false;
  const safeName = path.basename(soundFileName);
  const fullPath = path.join(process.cwd(), "public", "sounds", safeName);
  if (!fs.existsSync(fullPath)) return false;

  try {
    const child = spawn("/usr/bin/afplay", [fullPath], {
      stdio: "ignore",
      detached: true,
    });
    child.unref();
    return true;
  } catch {
    return false;
  }
}
