"use client";

import { useState } from "react";
import {
  DEFAULT_SETTINGS,
  FUNNY_SOUNDS,
  type FunnySoundId,
  type NotGptSettings,
  type RoboticVoice,
  type SystemDiagnostics,
} from "@/lib/types";

const ROBOTIC_VOICES: { value: RoboticVoice; label: string }[] = [
  { value: "Zarvox", label: "Zarvox (Classic Metallic Robot)" },
  { value: "Trinoids", label: "Trinoids (Alien Synth Robot)" },
  { value: "Fred", label: "Fred (1984 Macintosh Robot)" },
  { value: "Ralph", label: "Ralph (Deadpan Deep Bot)" },
  { value: "Albert", label: "Albert (Raspy Glitch Bot)" },
  { value: "Whisper", label: "Whisper (Creepy Whisper Bot)" },
  { value: "Cellos", label: "Cellos (Singing Chaos)" },
];

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: NotGptSettings;
  onChange: (next: NotGptSettings) => void;
  customContactOverride: boolean;
  onResetContactToEnv: () => void;
  diagnostics: SystemDiagnostics | null;
  onRefreshDiagnostics: () => Promise<void>;
}

export function SettingsModal({
  open,
  onClose,
  settings,
  onChange,
  customContactOverride,
  onResetContactToEnv,
  diagnostics,
  onRefreshDiagnostics,
}: SettingsModalProps) {
  const [testingVoice, setTestingVoice] = useState(false);
  const [testingSound, setTestingSound] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  if (!open) return null;

  const update = <K extends keyof NotGptSettings>(
    key: K,
    value: NotGptSettings[K]
  ) => {
    onChange({ ...settings, [key]: value });
  };

  const handleTestVoice = async () => {
    setTestingVoice(true);
    setStatusNote(null);
    try {
      await fetch("/api/diagnostics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test_voice",
          voice: settings.voice,
          speechRate: settings.speechRate,
          audioDevice: settings.audioDevice,
        }),
      });
      setStatusNote(`Speaking test line with ${settings.voice}...`);
    } catch {
      setStatusNote("Failed to trigger macOS robotic voice.");
    } finally {
      setTestingVoice(false);
    }
  };

  const handleTestSound = async () => {
    setTestingSound(true);
    setStatusNote(null);
    try {
      const res = await fetch("/api/diagnostics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test_sound",
          soundId: settings.funnySound,
        }),
      });
      const data = (await res.json()) as {
        sound?: { file: string; label: string };
        playedOnServer?: boolean;
      };
      if (data.sound && !data.playedOnServer) {
        const audio = new Audio(`/sounds/${data.sound.file}`);
        void audio.play();
      }
      if (data.sound) {
        setStatusNote(`Played: ${data.sound.label}`);
      }
    } catch {
      setStatusNote("Could not play sound effect.");
    } finally {
      setTestingSound(false);
    }
  };

  const handleOpenAccessibility = async () => {
    await fetch("/api/diagnostics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "open_accessibility" }),
    });
    setStatusNote(
      "Opened macOS Accessibility Settings. Enable your terminal/IDE, then click Refresh."
    );
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await onRefreshDiagnostics();
    setRefreshing(false);
  };

  const audioOptions: { value: string; label: string }[] = [
    { value: "default", label: "System Default Speakers (Plays into Mac Mic)" },
  ];
  if (diagnostics?.virtualAudioName) {
    audioOptions.push({
      value: `dual:${diagnostics.virtualAudioName}`,
      label: `Dual: ${diagnostics.virtualAudioName} + Speakers (Best for WhatsApp Mic)`,
    });
  }
  for (const dev of diagnostics?.audioDevices ?? []) {
    audioOptions.push({
      value: dev.name,
      label: `${dev.name} (Device #${dev.id})`,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-2xl border border-white/10 bg-[#1e1e1e] text-[#ececec] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-[#1e1e1e]/95 px-6 py-4 backdrop-blur-xs">
          <div>
            <h2 className="text-base font-semibold text-white">
              NOT-GPT Backend Settings
            </h2>
            <p className="text-xs text-[#9b9b9b]">
              Configure the human neural engine (WhatsApp Call + Robotic TTS)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#9b9b9b] hover:bg-white/10 hover:text-white transition"
            aria-label="Close settings"
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="space-y-6 p-6 text-sm">
          {/* Contact section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-medium uppercase tracking-wider text-[#9b9b9b]">
                Human Neural Endpoint
              </h3>
              {customContactOverride ? (
                <button
                  type="button"
                  onClick={onResetContactToEnv}
                  className="rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] text-[#d4d4d4] hover:bg-white/10 transition"
                >
                  Reset to .env
                </button>
              ) : (
                <span className="font-mono text-[11px] text-emerald-400">
                  Synced with .env
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs text-[#b4b4b4]">Friend&apos;s Name</span>
                <input
                  type="text"
                  value={settings.contactName}
                  onChange={(e) => update("contactName", e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#2a2a2a] px-3 py-2 text-sm text-white outline-none focus:border-white/30"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[#b4b4b4]">WhatsApp Number</span>
                <input
                  type="text"
                  value={settings.phoneNumber}
                  onChange={(e) => update("phoneNumber", e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#2a2a2a] px-3 py-2 font-mono text-sm text-white outline-none focus:border-white/30"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <div className="flex items-center justify-between text-xs text-[#b4b4b4]">
                <span>No-Answer Timeout</span>
                <span className="font-mono text-white">
                  {settings.timeoutSeconds}s
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={120}
                step={5}
                value={settings.timeoutSeconds}
                onChange={(e) =>
                  update("timeoutSeconds", Number(e.target.value))
                }
                className="w-full accent-white"
              />
            </label>
          </div>

          {/* Robotic voice */}
          <div className="space-y-3 border-t border-white/10 pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-medium uppercase tracking-wider text-[#9b9b9b]">
                Robotic Voice &amp; Audio Routing
              </h3>
              <button
                type="button"
                onClick={handleTestVoice}
                disabled={testingVoice}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-white hover:bg-white/10 transition disabled:opacity-50"
              >
                {testingVoice ? "Speaking..." : "Test Voice"}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs text-[#b4b4b4]">macOS Robot Voice</span>
                <select
                  value={settings.voice}
                  onChange={(e) =>
                    update("voice", e.target.value as RoboticVoice)
                  }
                  className="w-full rounded-lg border border-white/10 bg-[#2a2a2a] px-3 py-2 text-sm text-white outline-none focus:border-white/30"
                >
                  {ROBOTIC_VOICES.map((v) => (
                    <option key={v.value} value={v.value}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <div className="flex items-center justify-between text-xs text-[#b4b4b4]">
                  <span>Speech Speed</span>
                  <span className="font-mono text-white">
                    {settings.speechRate} wpm
                  </span>
                </div>
                <input
                  type="range"
                  min={110}
                  max={240}
                  step={5}
                  value={settings.speechRate}
                  onChange={(e) =>
                    update("speechRate", Number(e.target.value))
                  }
                  className="mt-2.5 w-full accent-white"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-[#b4b4b4]">Audio Output Device</span>
              <select
                value={settings.audioDevice}
                onChange={(e) => update("audioDevice", e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#2a2a2a] px-3 py-2 text-sm text-white outline-none focus:border-white/30"
              >
                {audioOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[#8e8e8e]">
                Default Speakers works immediately (WhatsApp mic hears your
                speakers). For studio-clean injection, select{" "}
                <span className="text-[#cccccc]">
                  Dual: {diagnostics?.virtualAudioName ?? "Background Music"} +
                  Speakers
                </span>{" "}
                and set WhatsApp&apos;s Microphone to{" "}
                <span className="text-[#cccccc]">
                  {diagnostics?.virtualAudioName ?? "Background Music"}
                </span>
                .
              </p>
            </label>

            <label className="flex items-center justify-between rounded-lg border border-white/10 bg-[#262626] px-3 py-2.5">
              <div>
                <div className="text-xs font-medium text-white">
                  Robotic Intro Preamble
                </div>
                <div className="text-[11px] text-[#8e8e8e]">
                  Announces &quot;Incoming query for Not G P T. Hello{" "}
                  {settings.contactName}...&quot; before reading your prompt
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.includeIntro}
                onChange={(e) => update("includeIntro", e.target.checked)}
                className="h-4 w-4 accent-white"
              />
            </label>
          </div>

          {/* Funny sound effects */}
          <div className="space-y-3 border-t border-white/10 pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-medium uppercase tracking-wider text-[#9b9b9b]">
                60s No-Answer Sound Effect
              </h3>
              <button
                type="button"
                onClick={handleTestSound}
                disabled={testingSound}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-white hover:bg-white/10 transition disabled:opacity-50"
              >
                {testingSound ? "Playing..." : "Preview SFX"}
              </button>
            </div>
            <select
              value={settings.funnySound}
              onChange={(e) =>
                update("funnySound", e.target.value as FunnySoundId)
              }
              className="w-full rounded-lg border border-white/10 bg-[#2a2a2a] px-3 py-2 text-sm text-white outline-none focus:border-white/30"
            >
              {FUNNY_SOUNDS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
              <option value="random">Random Funny Sound Effect</option>
            </select>
          </div>

          {/* System diagnostics */}
          <div className="space-y-3 border-t border-white/10 pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-medium uppercase tracking-wider text-[#9b9b9b]">
                macOS Call Automation Status
              </h3>
              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-white hover:bg-white/10 transition"
              >
                {refreshing ? "Checking..." : "Refresh"}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 rounded-xl border border-white/10 bg-[#252525] p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#b4b4b4]">WhatsApp Desktop</span>
                <span
                  className={
                    diagnostics?.whatsappInstalled
                      ? "text-emerald-400"
                      : "text-amber-400"
                  }
                >
                  {diagnostics?.whatsappInstalled
                    ? diagnostics.whatsappRunning
                      ? "Installed & Running"
                      : "Installed (Not Running)"
                    : "Not Detected"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#b4b4b4]">
                  macOS Robotic Voice (`say`)
                </span>
                <span
                  className={
                    diagnostics?.sayAvailable
                      ? "text-emerald-400"
                      : "text-red-400"
                  }
                >
                  {diagnostics?.sayAvailable ? "Ready" : "Unavailable"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#b4b4b4]">
                  Auto-Dial &amp; Pickup Detection (Accessibility)
                </span>
                <span
                  className={
                    diagnostics?.accessibilityEnabled
                      ? "text-emerald-400"
                      : "text-amber-400"
                  }
                >
                  {diagnostics?.accessibilityEnabled
                    ? "Enabled"
                    : "Permission Needed"}
                </span>
              </div>
              {diagnostics && !diagnostics.accessibilityEnabled && (
                <div className="mt-1 flex flex-col gap-2 rounded-lg border border-amber-500/20 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                  <p>
                    Without Accessibility permission, NOT-GPT still opens{" "}
                    {settings.contactName}&apos;s WhatsApp chat automatically —
                    you just tap the Voice Call button once and click &quot;
                    {settings.contactName} Picked Up&quot; when he answers. For
                    100% hands-free dialing &amp; pickup detection, enable your
                    terminal/IDE in Privacy &amp; Security → Accessibility.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenAccessibility}
                    className="self-start rounded-md bg-amber-400/20 px-2.5 py-1 font-medium text-amber-100 hover:bg-amber-400/30 transition"
                  >
                    Open macOS Accessibility Settings
                  </button>
                </div>
              )}
            </div>

            <label className="flex items-center justify-between rounded-lg border border-white/10 bg-[#262626] px-3 py-2.5">
              <div>
                <div className="text-xs font-medium text-white">
                  Dry-Run Simulation Mode
                </div>
                <div className="text-[11px] text-[#8e8e8e]">
                  Skip actually ringing {settings.contactName} (useful for
                  testing the timer, robotic voice &amp; funny SFX without
                  waking him up)
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.dryRun}
                onChange={(e) => update("dryRun", e.target.checked)}
                className="h-4 w-4 accent-white"
              />
            </label>
          </div>

          {statusNote && (
            <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-[#d4d4d4]">
              {statusNote}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={() => {
                onChange({
                  ...DEFAULT_SETTINGS,
                  contactName:
                    diagnostics?.envConfig.contactName ??
                    DEFAULT_SETTINGS.contactName,
                  phoneNumber:
                    diagnostics?.envConfig.phoneNumber ??
                    DEFAULT_SETTINGS.phoneNumber,
                  timeoutSeconds:
                    diagnostics?.envConfig.timeoutSeconds ??
                    DEFAULT_SETTINGS.timeoutSeconds,
                });
                onResetContactToEnv();
              }}
              className="text-xs text-[#9b9b9b] hover:text-white transition"
            >
              Reset defaults
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-white px-4 py-2 text-xs font-medium text-black hover:bg-white/90 transition"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
