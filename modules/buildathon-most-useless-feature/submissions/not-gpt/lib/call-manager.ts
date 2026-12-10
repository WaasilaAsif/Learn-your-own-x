import crypto from "node:crypto";
import { EventEmitter } from "node:events";
import { getEnvContactConfig } from "./env-config";
import {
  clickWhatsAppVoiceCallButton,
  endWhatsAppCall,
  getLatestCallHistoryPk,
  getNewCallHistoryEvent,
  isAccessibilityEnabled,
  measureWhatsAppUdpDelta,
  openWhatsAppChat,
  playSoundFileOnMac,
  pollWhatsAppCallWindow,
  sanitizeVoice,
  speakRoboticVoice,
  type ActiveSpeechHandle,
} from "./macos-whatsapp";
import {
  DEFAULT_SETTINGS,
  FUNNY_SOUNDS,
  type CallSession,
  type FunnySoundId,
  type FunnySoundOption,
  type NotGptSettings,
} from "./types";

interface ManagedCall {
  session: CallSession;
  settings: NotGptSettings;
  tickTimer: ReturnType<typeof setInterval> | null;
  pollTimer: ReturnType<typeof setInterval> | null;
  historyTimer: ReturnType<typeof setInterval> | null;
  udpLoopStopped: boolean;
  pollInFlight: boolean;
  historyPollInFlight: boolean;
  sawActiveCallWindow: boolean;
  consecutiveIdlePolls: number;
  consecutiveVoipTicks: number;
  baselineCallHistoryPk: number | null;
  speechHandle: ActiveSpeechHandle | null;
}

function pickFunnySound(id: FunnySoundId): FunnySoundOption {
  if (id === "random") {
    const idx = Math.floor(Math.random() * FUNNY_SOUNDS.length);
    return FUNNY_SOUNDS[idx] ?? FUNNY_SOUNDS[0];
  }
  return FUNNY_SOUNDS.find((s) => s.id === id) ?? FUNNY_SOUNDS[0];
}

function buildRoboticScript(
  query: string,
  contactName: string,
  includeIntro: boolean
): string {
  const cleanQuery = query.replace(/\s+/g, " ").trim();
  if (!includeIntro) {
    return cleanQuery;
  }
  const safeName = contactName.trim() || "Abdul Wasiq";
  return `Incoming query for Not G P T. Hello ${safeName}. A human has asked the following question. ${cleanQuery}. Please respond now.`;
}

class CallManager {
  private calls = new Map<string, ManagedCall>();
  private activeCallId: string | null = null;
  private emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(50);
  }

  public subscribe(
    callId: string,
    listener: (session: CallSession) => void
  ): () => void {
    const eventName = `update:${callId}`;
    this.emitter.on(eventName, listener);
    return () => {
      this.emitter.off(eventName, listener);
    };
  }

  public getSession(callId: string): CallSession | null {
    const managed = this.calls.get(callId);
    return managed ? this.cloneSession(managed.session) : null;
  }

  public getActiveSession(): CallSession | null {
    if (!this.activeCallId) return null;
    return this.getSession(this.activeCallId);
  }

  private cloneSession(session: CallSession): CallSession {
    return {
      ...session,
      logs: [...session.logs],
      playedFunnySound: session.playedFunnySound
        ? { ...session.playedFunnySound }
        : null,
    };
  }

  private emit(managed: ManagedCall) {
    const snapshot = this.cloneSession(managed.session);
    this.emitter.emit(`update:${managed.session.id}`, snapshot);
  }

  private addLog(managed: ManagedCall, text: string) {
    managed.session.logs.push({
      timestamp: Date.now(),
      text,
    });
  }

  private clearCountdownTimer(managed: ManagedCall) {
    if (managed.tickTimer) {
      clearInterval(managed.tickTimer);
      managed.tickTimer = null;
    }
    managed.udpLoopStopped = true;
  }

  private clearAllTimers(managed: ManagedCall) {
    this.clearCountdownTimer(managed);
    if (managed.pollTimer) {
      clearInterval(managed.pollTimer);
      managed.pollTimer = null;
    }
    if (managed.historyTimer) {
      clearInterval(managed.historyTimer);
      managed.historyTimer = null;
    }
  }

  private stopSpeech(managed: ManagedCall) {
    if (managed.speechHandle) {
      managed.speechHandle.stop();
      managed.speechHandle = null;
    }
  }

  public async startCall(
    query: string,
    partialSettings?: Partial<NotGptSettings>
  ): Promise<CallSession> {
    // Cancel any currently active call before starting a new one
    if (this.activeCallId) {
      const prev = this.calls.get(this.activeCallId);
      if (
        prev &&
        !["completed", "no_answer", "cancelled", "error"].includes(
          prev.session.phase
        )
      ) {
        await this.cancelCall(this.activeCallId, "Superseded by a new query");
      }
    }

    const envCfg = getEnvContactConfig();
    const settings: NotGptSettings = {
      ...DEFAULT_SETTINGS,
      contactName: envCfg.contactName,
      phoneNumber: envCfg.phoneNumber,
      ...partialSettings,
      voice: sanitizeVoice(partialSettings?.voice ?? DEFAULT_SETTINGS.voice),
      timeoutSeconds: Math.max(
        5,
        Math.min(
          180,
          Math.round(partialSettings?.timeoutSeconds ?? envCfg.timeoutSeconds)
        )
      ),
      speechRate: Math.max(
        90,
        Math.min(300, Math.round(partialSettings?.speechRate ?? 165))
      ),
    };

    const id = crypto.randomUUID();
    const spokenScript = buildRoboticScript(
      query,
      settings.contactName,
      settings.includeIntro
    );

    const session: CallSession = {
      id,
      query: query.trim(),
      spokenScript,
      contactName: settings.contactName,
      phoneNumber: settings.phoneNumber,
      phase: "dialing",
      startedAt: Date.now(),
      ringingStartedAt: null,
      connectedAt: null,
      endedAt: null,
      timeoutSeconds: settings.timeoutSeconds,
      remainingSeconds: settings.timeoutSeconds,
      voice: settings.voice,
      audioDevice: settings.audioDevice,
      dryRun: settings.dryRun,
      chatOpened: false,
      callAutoClicked: false,
      needsAccessibility: false,
      playedFunnySound: null,
      soundPlayedOnServer: false,
      answerTranscript: null,
      error: null,
      logs: [],
    };

    const managed: ManagedCall = {
      session,
      settings,
      tickTimer: null,
      pollTimer: null,
      historyTimer: null,
      udpLoopStopped: false,
      pollInFlight: false,
      historyPollInFlight: false,
      sawActiveCallWindow: false,
      consecutiveIdlePolls: 0,
      consecutiveVoipTicks: 0,
      baselineCallHistoryPk: null,
      speechHandle: null,
    };

    this.calls.set(id, managed);
    this.activeCallId = id;
    this.addLog(
      managed,
      `Received query. Routing directly to ${settings.contactName} (${settings.phoneNumber}) on WhatsApp.`
    );
    this.emit(managed);

    // Run dialing workflow asynchronously so the HTTP response returns the call ID immediately
    void this.dialAndMonitor(managed);

    return this.cloneSession(session);
  }

  private isCancelled(managed: ManagedCall): boolean {
    return managed.session.phase === "cancelled";
  }

  private async dialAndMonitor(managed: ManagedCall) {
    const { session, settings } = managed;

    if (settings.dryRun) {
      this.addLog(
        managed,
        "Dry-run mode enabled — skipping real WhatsApp call, simulating 60s ring timer."
      );
      session.phase = "ringing";
      session.ringingStartedAt = Date.now();
      this.emit(managed);
      this.startCountdownAndPolling(managed, false);
      return;
    }

    // Snapshot CallHistory.sqlite MAX(Z_PK) BEFORE dialing so we can detect
    // the exact WhatsApp call outcome (answered vs missed/declined) the moment it finishes
    managed.baselineCallHistoryPk = await getLatestCallHistoryPk();
    if (this.isCancelled(managed)) return;

    // Step 1: Open target contact's WhatsApp chat directly via whatsapp://send?phone=...
    const openResult = await openWhatsAppChat(settings.phoneNumber);
    if (this.isCancelled(managed)) return;

    if (!openResult.ok) {
      session.phase = "error";
      session.error =
        openResult.error || "Could not launch WhatsApp Desktop on this Mac.";
      session.endedAt = Date.now();
      this.addLog(managed, `Failed to open WhatsApp: ${session.error}`);
      this.emit(managed);
      return;
    }

    session.chatOpened = true;
    this.addLog(
      managed,
      `Opened WhatsApp chat for ${settings.contactName} (${settings.phoneNumber}).`
    );
    this.emit(managed);

    // Step 2: Try clicking the Voice Call button via macOS Accessibility
    const accessibilityOk = await isAccessibilityEnabled();
    if (this.isCancelled(managed)) return;

    if (accessibilityOk) {
      this.addLog(managed, "Initiating WhatsApp voice call...");
      this.emit(managed);

      const clickRes = await clickWhatsAppVoiceCallButton();
      if (this.isCancelled(managed)) return;

      if (clickRes.clicked) {
        session.callAutoClicked = true;
        this.addLog(
          managed,
          `WhatsApp voice call triggered (${clickRes.reason}). Waiting up to ${settings.timeoutSeconds}s for pickup...`
        );
      } else {
        this.addLog(
          managed,
          `WhatsApp chat is open, but auto-click couldn't locate the Voice Call button (${clickRes.reason}). Click Voice Call in WhatsApp — the ${settings.timeoutSeconds}s timer is running.`
        );
      }
    } else {
      session.needsAccessibility = true;
      this.addLog(
        managed,
        `WhatsApp chat opened! Grant macOS Accessibility permission in Settings for 100% hands-free dialing, or tap Voice Call in WhatsApp now.`
      );
    }

    session.phase = "ringing";
    session.ringingStartedAt = Date.now();
    this.emit(managed);

    this.startCountdownAndPolling(managed, accessibilityOk);
  }

  private startCountdownAndPolling(
    managed: ManagedCall,
    enableAccessibilityPolling: boolean
  ) {
    const { session, settings } = managed;
    const startedMs = session.ringingStartedAt ?? Date.now();

    // Countdown timer every 500ms for smooth UI accuracy (only active while ringing)
    managed.tickTimer = setInterval(() => {
      if (session.phase !== "ringing") {
        this.clearCountdownTimer(managed);
        return;
      }
      const elapsedSec = Math.floor((Date.now() - startedMs) / 1000);
      const remaining = Math.max(0, settings.timeoutSeconds - elapsedSec);
      if (remaining !== session.remainingSeconds) {
        session.remainingSeconds = remaining;
        this.emit(managed);
      }
      if (remaining <= 0) {
        this.clearCountdownTimer(managed);
        void this.handleNoAnswer(
          managed,
          `${settings.contactName} did not pick up within ${settings.timeoutSeconds} seconds.`
        );
      }
    }, 500);

    // Ground-truth WhatsApp CallHistory.sqlite watcher (works across ringing,
    // speaking, AND listening — even without Accessibility permission!)
    if (!settings.dryRun && managed.baselineCallHistoryPk !== null) {
      managed.historyTimer = setInterval(async () => {
        if (managed.historyPollInFlight) return;
        if (
          ["completed", "no_answer", "cancelled", "error"].includes(
            session.phase
          )
        ) {
          this.clearAllTimers(managed);
          return;
        }
        managed.historyPollInFlight = true;
        try {
          const ev = await getNewCallHistoryEvent(
            managed.baselineCallHistoryPk!
          );
          if (!ev) return;

          if (
            ["completed", "no_answer", "cancelled", "error"].includes(
              session.phase
            )
          ) {
            return;
          }

          if (ev.wasAnswered) {
            // WhatsApp confirmed the call connected and just ended — NEVER play trombone!
            const durLabel =
              ev.durationSeconds > 0
                ? `${Math.round(ev.durationSeconds)}s`
                : "connected";
            this.finishAsCompleted(
              managed,
              `Call with ${settings.contactName} ended (${durLabel} — confirmed answered by WhatsApp).`
            );
          } else if (
            session.connectedAt !== null ||
            session.phase === "speaking" ||
            session.phase === "listening"
          ) {
            // Call was already marked connected/speaking — end cleanly without trombone
            this.finishAsCompleted(
              managed,
              `Call with ${settings.contactName} ended.`
            );
          } else {
            // Unanswered / declined / failed while still ringing
            const reasonMap: Record<number, string> = {
              1: `${settings.contactName} did not answer the WhatsApp call.`,
              4: `${settings.contactName} declined the WhatsApp call.`,
              5: `${settings.contactName} was unavailable on WhatsApp.`,
            };
            const reason =
              reasonMap[ev.outcome] ??
              `${settings.contactName} did not pick up (outcome ${ev.outcome}).`;
            await this.handleNoAnswer(managed, reason, true);
          }
        } finally {
          managed.historyPollInFlight = false;
        }
      }, 1000);
    }

    // Live UDP VoIP audio-stream pickup detector (via macOS `nettop -m udp`).
    // Works 100% automatically even if Accessibility labels change!
    if (!settings.dryRun) {
      void this.runUdpPickupWatcher(managed, startedMs);
    }

    // Accessibility-based live pickup & call-window watcher every 1.2s
    if (enableAccessibilityPolling && !settings.dryRun) {
      managed.pollTimer = setInterval(async () => {
        if (managed.pollInFlight) return;
        if (
          ["completed", "no_answer", "cancelled", "error"].includes(
            session.phase
          )
        ) {
          this.clearAllTimers(managed);
          return;
        }
        managed.pollInFlight = true;
        try {
          const poll = await pollWhatsAppCallWindow();
          if (
            ["completed", "no_answer", "cancelled", "error"].includes(
              session.phase
            )
          ) {
            return;
          }

          if (poll.state === "ringing" || poll.state === "connected") {
            managed.sawActiveCallWindow = true;
            managed.consecutiveIdlePolls = 0;
          }

          if (session.phase === "ringing") {
            if (poll.state === "connected") {
              this.addLog(
                managed,
                `Pickup detected automatically! (${poll.detail})`
              );
              await this.handlePickedUp(managed);
            } else if (poll.state === "declined") {
              await this.handleNoAnswer(
                managed,
                `${settings.contactName} declined or missed the call (${poll.detail}).`
              );
            } else if (
              poll.state === "idle" &&
              managed.sawActiveCallWindow &&
              Date.now() - startedMs > 6000
            ) {
              managed.consecutiveIdlePolls += 1;
              // Wait 2 consecutive idle checks (~2.4s) AND consult CallHistory.sqlite
              // before deciding whether the call was answered or missed!
              if (managed.consecutiveIdlePolls >= 2) {
                const ev =
                  managed.baselineCallHistoryPk !== null
                    ? await getNewCallHistoryEvent(
                        managed.baselineCallHistoryPk
                      )
                    : null;
                if (ev?.wasAnswered) {
                  this.finishAsCompleted(
                    managed,
                    `Call with ${settings.contactName} ended (${Math.round(ev.durationSeconds)}s — confirmed answered by WhatsApp).`
                  );
                } else {
                  await this.handleNoAnswer(
                    managed,
                    `WhatsApp call window closed before ${settings.contactName} picked up.`
                  );
                }
              }
            }
          } else if (session.phase === "listening") {
            // Detect call hangup after robotic voice finished speaking
            if (poll.state === "idle" && managed.sawActiveCallWindow) {
              managed.consecutiveIdlePolls += 1;
              if (managed.consecutiveIdlePolls >= 2) {
                this.finishAsCompleted(
                  managed,
                  `WhatsApp call window closed — call with ${settings.contactName} finished.`
                );
              }
            }
          }
        } finally {
          managed.pollInFlight = false;
        }
      }, 1200);
    }
  }

  private async runUdpPickupWatcher(managed: ManagedCall, startedMs: number) {
    const { session } = managed;
    managed.udpLoopStopped = false;
    managed.consecutiveVoipTicks = 0;

    while (!managed.udpLoopStopped && session.phase === "ringing") {
      const sample = await measureWhatsAppUdpDelta();
      if (managed.udpLoopStopped || session.phase !== "ringing") return;

      // Skip the first 2.5s after dialing to ignore initial ICE/STUN handshake bursts
      if (Date.now() - startedMs < 2500) {
        continue;
      }

      const { bytesIn, bytesOut } = sample;
      const total = bytesIn + bytesOut;

      // Sustained bidirectional SRTP/Opus voice traffic ONLY occurs after pickup
      const looksLikeLiveVoice =
        (bytesIn >= 250 && bytesOut >= 600 && total >= 1400) ||
        (bytesOut >= 1500 && bytesIn >= 150);

      if (looksLikeLiveVoice) {
        managed.consecutiveVoipTicks += 1;
        if (managed.consecutiveVoipTicks === 1) {
          this.addLog(
            managed,
            `Detected live WhatsApp VoIP audio stream (${bytesIn} B/s in, ${bytesOut} B/s out) — confirming pickup...`
          );
          this.emit(managed);
        }
        if (managed.consecutiveVoipTicks >= 2) {
          this.addLog(
            managed,
            `Pickup confirmed via live WhatsApp VoIP stream (${bytesIn} B/s in, ${bytesOut} B/s out)! Starting robotic voice automatically...`
          );
          await this.handlePickedUp(managed);
          return;
        }
      } else {
        managed.consecutiveVoipTicks = 0;
      }
    }
  }

  private finishAsCompleted(managed: ManagedCall, logText: string) {
    const { session } = managed;
    if (
      ["completed", "no_answer", "cancelled", "error"].includes(session.phase)
    ) {
      return;
    }
    this.clearAllTimers(managed);
    this.stopSpeech(managed);
    session.phase = "completed";
    session.endedAt = Date.now();
    this.addLog(managed, logText);
    this.emit(managed);
  }

  public async markPickedUp(callId: string): Promise<CallSession | null> {
    const managed = this.calls.get(callId);
    if (!managed) return null;
    if (
      managed.session.phase === "ringing" ||
      managed.session.phase === "dialing"
    ) {
      this.addLog(
        managed,
        `${managed.session.contactName} picked up! Launching robotic voice...`
      );
      await this.handlePickedUp(managed);
    }
    return this.cloneSession(managed.session);
  }

  private async handlePickedUp(managed: ManagedCall) {
    const { session } = managed;
    // Stop the 60s no-answer countdown, but keep CallHistory & UI watchers alive
    // so we automatically detect when the call ends!
    this.clearCountdownTimer(managed);

    session.connectedAt = Date.now();
    session.phase = "connected";
    this.emit(managed);

    // Small natural pause so the audio channel settles before the robot speaks
    await new Promise((r) => setTimeout(r, 700));
    if (session.phase !== "connected") return;

    await this.speakCurrentQuery(managed);
  }

  public async repeatQuery(callId: string): Promise<CallSession | null> {
    const managed = this.calls.get(callId);
    if (!managed) return null;
    if (
      ["connected", "speaking", "listening", "completed"].includes(
        managed.session.phase
      )
    ) {
      this.addLog(
        managed,
        `Repeating query out loud via ${managed.settings.voice}...`
      );
      await this.speakCurrentQuery(managed);
    }
    return this.cloneSession(managed.session);
  }

  private async speakCurrentQuery(managed: ManagedCall) {
    const { session, settings } = managed;
    this.stopSpeech(managed);

    session.phase = "speaking";
    this.addLog(
      managed,
      `Reading query aloud with robotic voice "${settings.voice}" (${
        settings.audioDevice === "default"
          ? "System Speakers"
          : settings.audioDevice
      }).`
    );
    this.emit(managed);

    const handle = speakRoboticVoice({
      text: session.spokenScript,
      voice: settings.voice,
      rate: settings.speechRate,
      audioDevice: settings.audioDevice,
    });
    managed.speechHandle = handle;

    await handle.done;

    if (managed.speechHandle === handle) {
      managed.speechHandle = null;
    }

    if (session.phase === "speaking") {
      session.phase = "listening";
      this.addLog(
        managed,
        `Finished reading query to ${settings.contactName}. Waiting for his human wisdom...`
      );
      this.emit(managed);
    }
  }

  public async forceNoAnswer(callId: string): Promise<CallSession | null> {
    const managed = this.calls.get(callId);
    if (!managed) return null;
    if (
      managed.session.phase === "ringing" ||
      managed.session.phase === "dialing"
    ) {
      await this.handleNoAnswer(
        managed,
        `${managed.session.contactName} did not pick up.`
      );
    }
    return this.cloneSession(managed.session);
  }

  private async handleNoAnswer(
    managed: ManagedCall,
    reason: string,
    alreadyEndedInWhatsApp = false
  ) {
    const { session, settings } = managed;
    if (
      session.phase === "no_answer" ||
      session.phase === "cancelled" ||
      session.phase === "completed" ||
      session.connectedAt !== null
    ) {
      return;
    }

    this.clearAllTimers(managed);
    this.stopSpeech(managed);

    if (!settings.dryRun && !alreadyEndedInWhatsApp) {
      const ended = await endWhatsAppCall();
      if (ended) {
        this.addLog(managed, "Cancelled outgoing WhatsApp ring.");
      }
      // Give WhatsApp ~450ms to flush CallHistory.sqlite, then verify it wasn't actually answered!
      if (managed.baselineCallHistoryPk !== null) {
        await new Promise((r) => setTimeout(r, 450));
        const ev = await getNewCallHistoryEvent(managed.baselineCallHistoryPk);
        if (ev?.wasAnswered) {
          this.finishAsCompleted(
            managed,
            `WhatsApp confirmed ${settings.contactName} answered (${Math.round(ev.durationSeconds)}s). Skipping no-answer sound effect.`
          );
          return;
        }
      }
    }

    session.remainingSeconds = 0;
    session.phase = "no_answer";
    session.endedAt = Date.now();
    this.addLog(managed, reason);

    const sound = pickFunnySound(settings.funnySound);
    session.playedFunnySound = sound;
    const playedOnMac = await playSoundFileOnMac(sound.file);
    session.soundPlayedOnServer = playedOnMac;

    this.addLog(
      managed,
      `Played funny sound effect: ${sound.label} (${sound.caption})`
    );
    this.emit(managed);
  }

  public async completeCall(
    callId: string,
    answerTranscript?: string
  ): Promise<CallSession | null> {
    const managed = this.calls.get(callId);
    if (!managed) return null;

    this.clearAllTimers(managed);
    this.stopSpeech(managed);

    if (!managed.settings.dryRun) {
      await endWhatsAppCall();
    }

    managed.session.phase = "completed";
    managed.session.endedAt = Date.now();
    if (answerTranscript && answerTranscript.trim()) {
      managed.session.answerTranscript = answerTranscript.trim();
    }
    this.addLog(
      managed,
      `Call with ${managed.session.contactName} ended.`
    );
    this.emit(managed);
    return this.cloneSession(managed.session);
  }

  public async cancelCall(
    callId: string,
    reason = "Call cancelled by user."
  ): Promise<CallSession | null> {
    const managed = this.calls.get(callId);
    if (!managed) return null;

    this.clearAllTimers(managed);
    this.stopSpeech(managed);

    if (!managed.settings.dryRun) {
      await endWhatsAppCall();
    }

    managed.session.phase = "cancelled";
    managed.session.endedAt = Date.now();
    this.addLog(managed, reason);
    this.emit(managed);
    return this.cloneSession(managed.session);
  }
}

const globalForNotGpt = globalThis as unknown as {
  __notGptCallManager?: CallManager;
};

export const callManager =
  globalForNotGpt.__notGptCallManager ??
  (globalForNotGpt.__notGptCallManager = new CallManager());
