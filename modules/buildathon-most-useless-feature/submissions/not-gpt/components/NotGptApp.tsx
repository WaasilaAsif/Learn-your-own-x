"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  DEFAULT_SETTINGS,
  type CallPhase,
  type CallSession,
  type NotGptSettings,
  type SystemDiagnostics,
} from "@/lib/types";
import { SettingsModal } from "./SettingsModal";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  callSession?: CallSession;
}

interface Conversation {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
}

const STORAGE_CHATS_KEY = "notgpt_conversations_v1";
const STORAGE_SETTINGS_KEY = "notgpt_settings_v1";

const STARTER_PROMPTS = [
  "Explain quantum computing like I'm five",
  "What should I eat for dinner tonight?",
  "How do I center a div in CSS?",
  "Give me a good excuse to skip a meeting",
];

function isActivePhase(phase?: CallPhase): boolean {
  return (
    phase === "dialing" ||
    phase === "ringing" ||
    phase === "connected" ||
    phase === "speaking" ||
    phase === "listening"
  );
}

function isTerminalPhase(phase?: CallPhase): boolean {
  return (
    phase === "completed" ||
    phase === "no_answer" ||
    phase === "cancelled" ||
    phase === "error"
  );
}

function getPhaseLabel(session: CallSession): string {
  switch (session.phase) {
    case "dialing":
      return `Dialing ${session.contactName} on WhatsApp...`;
    case "ringing":
      return `Ringing ${session.contactName} (${session.remainingSeconds}s left) · auto-detecting pickup`;
    case "connected":
      return `${session.contactName} picked up! Starting ${session.voice} voice automatically...`;
    case "speaking":
      return `Speaking query to ${session.contactName} via ${session.voice} robotic voice...`;
    case "listening":
      return `Query read to ${session.contactName} — call active (auto-detecting hangup)`;
    case "completed":
      return `Consulted ${session.contactName}`;
    case "no_answer":
      return `${session.contactName} didn't pick up (${session.timeoutSeconds}s) · ${session.playedFunnySound?.label ?? "Funny SFX"
        }`;
    case "cancelled":
      return "Call cancelled";
    case "error":
      return "WhatsApp call error";
    default:
      return "Idle";
  }
}

function getDeadpanReply(session: CallSession): string | null {
  if (session.answerTranscript) {
    return session.answerTranscript;
  }
  switch (session.phase) {
    case "no_answer":
      return `I called ${session.contactName} (${session.phoneNumber}) on WhatsApp and waited ${session.timeoutSeconds} seconds, but he did not pick up. ${session.playedFunnySound
          ? `Played "${session.playedFunnySound.label}" (${session.playedFunnySound.caption}).`
          : ""
        } Please try your prompt again once ${session.contactName} looks at his phone.`;
    case "completed":
      return `Consulted ${session.contactName} (${session.phoneNumber}) over WhatsApp via ${session.voice} robotic voice.`;
    case "cancelled":
      return `Stopped calling ${session.contactName} before he could answer.`;
    case "error":
      return `Unable to reach ${session.contactName} on WhatsApp: ${session.error ?? "Unknown error"
        }.`;
    default:
      return null;
  }
}

export function NotGptApp() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<NotGptSettings>(DEFAULT_SETTINGS);
  const [customContactOverride, setCustomContactOverride] = useState(false);
  const [diagnostics, setDiagnostics] = useState<SystemDiagnostics | null>(
    null
  );
  const [hydrated, setHydrated] = useState(false);
  const [expandedLogs, setExpandedLogs] = useState<Record<string, boolean>>({});
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  const eventSourcesRef = useRef<Map<string, EventSource>>(new Map());
  const playedBrowserSfxRef = useRef<Set<string>>(new Set());
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const refreshDiagnostics = useCallback(async () => {
    try {
      const res = await fetch("/api/diagnostics", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { diagnostics: SystemDiagnostics };
        setDiagnostics(data.diagnostics);
        if (data.diagnostics?.envConfig) {
          const { contactName, phoneNumber, timeoutSeconds } =
            data.diagnostics.envConfig;
          setSettings((prev) => ({
            ...prev,
            contactName,
            phoneNumber,
            timeoutSeconds,
          }));
        }
      }
    } catch {
      // ignore
    }
  }, []);

  // Load persisted state on mount (in async microtask to avoid synchronous setState in effect)
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      try {
        const rawChats = localStorage.getItem(STORAGE_CHATS_KEY);
        if (rawChats) {
          const parsed = JSON.parse(rawChats) as Conversation[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setConversations(parsed);
            setActiveConvId(parsed[0].id);
          }
        }
        const rawSettings = localStorage.getItem(STORAGE_SETTINGS_KEY);
        if (rawSettings) {
          const parsed = JSON.parse(rawSettings) as Partial<NotGptSettings>;
          // Always let .env control contactName & phoneNumber on fresh page load
          const { contactName: _c, phoneNumber: _p, ...rest } = parsed;
          void _c;
          void _p;
          setSettings((prev) => ({ ...prev, ...rest }));
        }
      } catch {
        // ignore storage errors
      }
      setHydrated(true);
      void refreshDiagnostics();
    });
    return () => {
      active = false;
    };
  }, [refreshDiagnostics]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_CHATS_KEY, JSON.stringify(conversations));
    } catch {
      // ignore
    }
  }, [conversations, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings, hydrated]);

  // Clean up SSE streams on unmount
  useEffect(() => {
    const map = eventSourcesRef.current;
    return () => {
      for (const es of map.values()) {
        es.close();
      }
      map.clear();
    };
  }, []);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConvId) ?? null,
    [conversations, activeConvId]
  );

  // Check if any call in the current chat is currently live
  const activeCallMessage = useMemo(() => {
    const msgs = activeConversation?.messages ?? [];
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].callSession && isActivePhase(msgs[i].callSession?.phase)) {
        return msgs[i];
      }
    }
    return null;
  }, [activeConversation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConversation?.messages.length, activeCallMessage?.callSession?.phase]);

  const updateCallSessionInState = useCallback(
    (convId: string, msgId: string, session: CallSession) => {
      // Play funny sound in browser ONLY if the server did not play it via afplay
      if (
        session.phase === "no_answer" &&
        session.playedFunnySound &&
        !session.soundPlayedOnServer &&
        !playedBrowserSfxRef.current.has(session.id)
      ) {
        playedBrowserSfxRef.current.add(session.id);
        const audio = new Audio(`/sounds/${session.playedFunnySound.file}`);
        void audio.play().catch(() => {
          // ignore autoplay restriction
        });
      }

      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== convId) return conv;
          return {
            ...conv,
            updatedAt: Date.now(),
            messages: conv.messages.map((m) =>
              m.id === msgId ? { ...m, callSession: session } : m
            ),
          };
        })
      );
    },
    []
  );

  const attachCallStream = useCallback(
    (convId: string, msgId: string, callId: string) => {
      const existing = eventSourcesRef.current.get(callId);
      if (existing) existing.close();

      const es = new EventSource(`/api/call/${callId}/stream`);
      eventSourcesRef.current.set(callId, es);

      es.onmessage = (ev) => {
        try {
          const session = JSON.parse(ev.data) as CallSession;
          updateCallSessionInState(convId, msgId, session);
          if (isTerminalPhase(session.phase)) {
            es.close();
            eventSourcesRef.current.delete(callId);
          }
        } catch {
          // ignore parse error
        }
      };

      es.onerror = () => {
        // Close if terminal; EventSource auto-reconnects otherwise
        if (es.readyState === EventSource.CLOSED) {
          eventSourcesRef.current.delete(callId);
        }
      };
    },
    [updateCallSessionInState]
  );

  const handleNewChat = () => {
    setActiveConvId(null);
    setInput("");
    setTimeout(() => textareaRef.current?.focus(), 0);
  };

  const handleDeleteChat = (id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConvId === id) {
      setActiveConvId(null);
    }
  };

  const handleSend = useCallback(
    async (promptOverride?: string) => {
      const text = (promptOverride ?? input).trim();
      if (!text) return;

      setInput("");
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }

      const now = Date.now();
      const userMsgId = crypto.randomUUID();
      const assistantMsgId = crypto.randomUUID();
      let targetConvId = activeConvId;

      const userMsg: ChatMessage = {
        id: userMsgId,
        role: "user",
        content: text,
        createdAt: now,
      };

      const placeholderSession: CallSession = {
        id: "pending-" + assistantMsgId,
        query: text,
        spokenScript: text,
        contactName: settings.contactName,
        phoneNumber: settings.phoneNumber,
        phase: "dialing",
        startedAt: now,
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
        logs: [
          {
            timestamp: now,
            text: `Dispatching query to ${settings.contactName} (${settings.phoneNumber})...`,
          },
        ],
      };

      const assistantMsg: ChatMessage = {
        id: assistantMsgId,
        role: "assistant",
        content: "",
        createdAt: now + 1,
        callSession: placeholderSession,
      };

      if (!targetConvId) {
        targetConvId = crypto.randomUUID();
        const title = text.length > 42 ? `${text.slice(0, 42)}…` : text;
        const newConv: Conversation = {
          id: targetConvId,
          title,
          updatedAt: now,
          messages: [userMsg, assistantMsg],
        };
        setConversations((prev) => [newConv, ...prev]);
        setActiveConvId(targetConvId);
      } else {
        const convIdSnapshot = targetConvId;
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convIdSnapshot
              ? {
                ...c,
                updatedAt: now,
                messages: [...c.messages, userMsg, assistantMsg],
              }
              : c
          )
        );
      }

      try {
        const payloadSettings: Partial<NotGptSettings> = customContactOverride
          ? settings
          : {
            ...settings,
            contactName: undefined,
            phoneNumber: undefined,
          };

        const res = await fetch("/api/call", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query: text,
            settings: payloadSettings,
          }),
        });

        const data = (await res.json()) as {
          session?: CallSession;
          error?: string;
        };

        if (!res.ok || !data.session) {
          updateCallSessionInState(targetConvId, assistantMsgId, {
            ...placeholderSession,
            phase: "error",
            error: data.error || "Failed to initiate WhatsApp call",
            endedAt: Date.now(),
          });
          return;
        }

        updateCallSessionInState(targetConvId, assistantMsgId, data.session);
        attachCallStream(targetConvId, assistantMsgId, data.session.id);
      } catch (err) {
        updateCallSessionInState(targetConvId, assistantMsgId, {
          ...placeholderSession,
          phase: "error",
          error:
            err instanceof Error ? err.message : "Network error starting call",
          endedAt: Date.now(),
        });
      }
    },
    [
      input,
      activeConvId,
      settings,
      customContactOverride,
      updateCallSessionInState,
      attachCallStream,
    ]
  );

  const handleCallAction = async (
    convId: string,
    msgId: string,
    callId: string,
    action: "pickup" | "repeat" | "no_answer" | "complete" | "cancel",
    transcript?: string
  ) => {
    setBusyActionId(`${callId}:${action}`);
    try {
      const res = await fetch(`/api/call/${callId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, transcript }),
      });
      if (res.ok) {
        const data = (await res.json()) as { session?: CallSession };
        if (data.session) {
          updateCallSessionInState(convId, msgId, data.session);
        }
      }
    } finally {
      setBusyActionId(null);
    }
  };

  const handleReplaySound = async (file: string, soundId: string) => {
    try {
      const res = await fetch("/api/diagnostics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test_sound", soundId }),
      });
      const data = (await res.json()) as { playedOnServer?: boolean };
      if (!data.playedOnServer) {
        const audio = new Audio(`/sounds/${file}`);
        void audio.play();
      }
    } catch {
      const audio = new Audio(`/sounds/${file}`);
      void audio.play();
    }
  };

  const handleOpenAccessibility = async () => {
    await fetch("/api/diagnostics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "open_accessibility" }),
    });
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const toggleLogs = (msgId: string) => {
    setExpandedLogs((prev) => ({ ...prev, [msgId]: !prev[msgId] }));
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#212121] text-[#ececec]">
      {/* Left Sidebar */}
      <aside
        className={`${sidebarOpen ? "w-[260px]" : "w-0"
          } flex-shrink-0 overflow-hidden bg-[#171717] transition-all duration-200 border-r border-white/[0.06]`}
      >
        <div className="flex h-full w-[260px] flex-col">
          {/* Sidebar top */}
          <div className="flex items-center justify-between px-3 py-3">
            <button
              type="button"
              onClick={handleNewChat}
              className="flex flex-1 items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-[#ececec] hover:bg-white/[0.07] transition"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white text-[11px] font-bold text-black">
                N
              </span>
              <span>New chat</span>
              <svg
                className="ml-auto h-4 w-4 text-[#9b9b9b]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
            </button>
          </div>

          {/* Chat history */}
          <div className="flex-1 overflow-y-auto px-2 py-1 space-y-0.5">
            {conversations.length === 0 ? (
              <div className="px-3 py-6 text-xs text-[#6f6f6f]">
                No calls logged yet.
              </div>
            ) : (
              conversations.map((conv) => {
                const isSelected = conv.id === activeConvId;
                return (
                  <div
                    key={conv.id}
                    className={`group flex items-center rounded-lg text-sm transition ${isSelected
                        ? "bg-white/[0.1] text-white"
                        : "text-[#b4b4b4] hover:bg-white/[0.06] hover:text-white"
                      }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveConvId(conv.id)}
                      className="flex-1 truncate px-2.5 py-2 text-left text-[13px]"
                    >
                      {conv.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteChat(conv.id)}
                      className="mr-1.5 hidden rounded p-1 text-[#8e8e8e] hover:text-white group-hover:block"
                      aria-label="Delete chat"
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M18 6 6 18M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Sidebar footer */}
          <div className="border-t border-white/[0.06] p-2.5">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-white/[0.07] transition"
            >
              <span
                className={`h-2 w-2 rounded-full flex-shrink-0 ${settings.dryRun
                    ? "bg-amber-400"
                    : diagnostics?.whatsappInstalled
                      ? "bg-emerald-400"
                      : "bg-zinc-500"
                  }`}
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-medium text-[#ececec]">
                  {settings.contactName}
                </div>
                <div className="truncate font-mono text-[11px] text-[#8e8e8e]">
                  {settings.phoneNumber}
                </div>
              </div>
              <svg
                className="h-4 w-4 text-[#9b9b9b]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top bar */}
        <header className="flex h-14 flex-shrink-0 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="rounded-lg p-2 text-[#b4b4b4] hover:bg-white/[0.07] hover:text-white transition"
              aria-label="Toggle sidebar"
            >
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <path d="M9 4v16" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-base font-semibold text-[#ececec] hover:bg-white/[0.06] transition"
            >
              <span>NOT-GPT</span>
              <span className="text-xs font-normal text-[#8e8e8e]">
                1.0 · {settings.voice}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {settings.dryRun && (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-400/20 transition"
              >
                Dry-Run Mode
              </button>
            )}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="rounded-lg px-2.5 py-1.5 text-xs text-[#b4b4b4] hover:bg-white/[0.07] hover:text-white transition"
            >
              Settings
            </button>
          </div>
        </header>

        {/* Messages or Empty State */}
        <main className="flex-1 overflow-y-auto">
          {!activeConversation || activeConversation.messages.length === 0 ? (
            <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center px-4 pb-20 text-center">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-base font-bold text-white">
                N
              </div>
              <h1 className="text-2xl font-medium tracking-tight text-white sm:text-3xl">
                What can I help with?
              </h1>
              <p className="mt-2 text-xs text-[#8e8e8e]">
                Ask anything. Every prompt dials {settings.contactName} (
                <span className="font-mono">{settings.phoneNumber}</span>) on
                WhatsApp and reads it out loud in a robotic voice.
              </p>

              <div className="mt-8 grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleSend(prompt)}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 text-left text-[13px] text-[#c7c7c7] hover:border-white/15 hover:bg-white/[0.06] hover:text-white transition"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-6 px-4 pb-10 pt-4">
              {activeConversation.messages.map((msg) => {
                if (msg.role === "user") {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[82%] rounded-3xl bg-[#2f2f2f] px-5 py-3 text-[15px] leading-relaxed text-[#ececec] whitespace-pre-wrap">
                        {msg.content}
                      </div>
                    </div>
                  );
                }

                const session = msg.callSession;
                const logsOpen = Boolean(expandedLogs[msg.id]);
                const replyText = session
                  ? getDeadpanReply(session)
                  : msg.content;
                const live = isActivePhase(session?.phase);
                const progressPct =
                  session && session.timeoutSeconds > 0
                    ? Math.round(
                      (session.remainingSeconds / session.timeoutSeconds) *
                      100
                    )
                    : 0;

                return (
                  <div key={msg.id} className="flex items-start gap-3.5">
                    <div className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#171717] text-xs font-semibold text-white">
                      N
                    </div>

                    <div className="min-w-0 flex-1 space-y-3">
                      {session && (
                        <div className="rounded-2xl border border-white/[0.09] bg-[#1b1b1b] p-3.5 text-sm">
                          {/* Reasoning / Call status header */}
                          <button
                            type="button"
                            onClick={() => toggleLogs(msg.id)}
                            className="flex w-full items-center gap-2.5 text-left"
                          >
                            {session.phase === "speaking" ? (
                              <span className="flex h-4 items-end gap-[2px]">
                                <span className="h-3.5 w-[2.5px] rounded-full bg-emerald-400 animate-eq-1" />
                                <span className="h-3.5 w-[2.5px] rounded-full bg-emerald-400 animate-eq-2" />
                                <span className="h-3.5 w-[2.5px] rounded-full bg-emerald-400 animate-eq-3" />
                                <span className="h-3.5 w-[2.5px] rounded-full bg-emerald-400 animate-eq-4" />
                              </span>
                            ) : live ? (
                              <span className="relative flex h-2.5 w-2.5 flex-shrink-0">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
                              </span>
                            ) : session.phase === "no_answer" ? (
                              <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full bg-amber-400" />
                            ) : session.phase === "error" ? (
                              <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full bg-red-400" />
                            ) : (
                              <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full bg-zinc-500" />
                            )}

                            <span className="flex-1 text-[13px] font-medium text-[#dfdfdf]">
                              {getPhaseLabel(session)}
                            </span>

                            <span className="text-[11px] text-[#8e8e8e]">
                              {logsOpen ? "Hide trace" : "Call trace"}
                            </span>
                          </button>

                          {/* 3-step hands-free workflow strip while active */}
                          {live && (
                            <div className="mt-3 grid grid-cols-3 gap-1.5 text-[11px]">
                              {[
                                {
                                  step: "1. Call",
                                  done: session.phase !== "dialing",
                                  active: session.phase === "dialing",
                                },
                                {
                                  step: "2. Auto-Pickup",
                                  done:
                                    session.phase === "connected" ||
                                    session.phase === "speaking" ||
                                    session.phase === "listening",
                                  active: session.phase === "ringing",
                                },
                                {
                                  step: `3. ${session.voice} Speaks`,
                                  done: session.phase === "listening",
                                  active:
                                    session.phase === "connected" ||
                                    session.phase === "speaking",
                                },
                              ].map((item) => (
                                <div
                                  key={item.step}
                                  className={`rounded-lg border px-2 py-1 text-center font-medium transition ${item.done
                                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                                      : item.active
                                        ? "border-white/25 bg-white/10 text-white"
                                        : "border-white/[0.06] bg-white/[0.02] text-[#6e6e6e]"
                                    }`}
                                >
                                  {item.done ? "✓ " : ""}
                                  {item.step}
                                </div>
                              ))}
                            </div>
                          )}

                          {/* 60-second countdown bar while ringing */}
                          {session.phase === "ringing" && (
                            <div className="mt-3 space-y-1.5">
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                                <div
                                  className="h-full rounded-full bg-white/80 transition-all duration-500"
                                  style={{ width: `${progressPct}%` }}
                                />
                              </div>
                              <div className="flex items-center justify-between text-[11px] text-[#9b9b9b]">
                                  <span>
                                    Hands-free: {session.voice} speaks
                                    automatically on pickup
                                  </span>
                                  <span className="font-mono">
                                    {session.remainingSeconds}s left
                                  </span>
                              </div>
                            </div>
                          )}

                          {/* Accessibility hint if auto-click couldn't fire */}
                          {live &&
                            session.needsAccessibility &&
                            session.phase === "ringing" && (
                              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                                <span>
                                  Opened {session.contactName}&apos;s WhatsApp
                                  chat. Tap Voice Call in WhatsApp (or grant
                                  Accessibility for hands-free auto-dial).
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void handleOpenAccessibility()}
                                  className="rounded-md bg-amber-400/20 px-2 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-400/30 transition"
                                >
                                  Accessibility Settings
                                </button>
                              </div>
                            )}

                          {/* Spoken robotic script while speaking or listening */}
                          {(session.phase === "speaking" ||
                            session.phase === "listening") && (
                              <div className="mt-3 rounded-xl border border-white/[0.08] bg-[#141414] px-3 py-2.5 font-mono text-xs text-[#cfcfcf]">
                                <div className="mb-1 text-[10px] uppercase tracking-wider text-[#7f7f7f]">
                                  Robotic Voice ({session.voice})
                                </div>
                                &ldquo;{session.spokenScript}&rdquo;
                              </div>
                            )}

                          {/* Discreet manual override controls (optional — pickup is auto-detected) */}
                          {(session.phase === "dialing" ||
                            session.phase === "ringing") && (
                                <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-2.5">
                                  <span className="text-[11px] text-[#7a7a7a]">
                                    Manual override:
                                  </span>
                                  <button
                                    type="button"
                                    disabled={Boolean(busyActionId)}
                                    onClick={() =>
                                      void handleCallAction(
                                        activeConversation.id,
                                        msg.id,
                                        session.id,
                                        "pickup"
                                      )
                                    }
                                    className="rounded-md border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] text-[#dfdfdf] hover:bg-white/10 transition disabled:opacity-50"
                                  >
                                    Speak Now
                                  </button>
                                  <button
                                    type="button"
                                    disabled={Boolean(busyActionId)}
                                    onClick={() =>
                                      void handleCallAction(
                                        activeConversation.id,
                                        msg.id,
                                        session.id,
                                        "no_answer"
                                      )
                                    }
                                    className="rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-[#a6a6a6] hover:bg-white/[0.08] hover:text-white transition disabled:opacity-50"
                                  >
                                    Play No-Answer SFX
                                  </button>
                                  <button
                                    type="button"
                                    disabled={Boolean(busyActionId)}
                                    onClick={() =>
                                      void handleCallAction(
                                        activeConversation.id,
                                        msg.id,
                                        session.id,
                                        "cancel"
                                      )
                                    }
                                    className="ml-auto rounded-md px-2 py-1 text-[11px] text-[#8e8e8e] hover:text-white transition disabled:opacity-50"
                                  >
                                    Cancel
                                  </button>
                                </div>
                          )}

                                {(session.phase === "connected" ||
                                  session.phase === "speaking" ||
                                  session.phase === "listening") && (
                                    <div className="mt-3 space-y-2.5">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <button
                                          type="button"
                                          disabled={Boolean(busyActionId)}
                                          onClick={() =>
                                            void handleCallAction(
                                              activeConversation.id,
                                              msg.id,
                                              session.id,
                                              "repeat"
                                            )
                                          }
                                          className="rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs text-white hover:bg-white/10 transition disabled:opacity-50"
                                        >
                                          Repeat Robotic Query
                                        </button>
                                        <button
                                          type="button"
                                          disabled={Boolean(busyActionId)}
                                          onClick={() =>
                                            void handleCallAction(
                                              activeConversation.id,
                                              msg.id,
                                              session.id,
                                              "complete",
                                              answerDrafts[msg.id]
                                            )
                                          }
                                          className="rounded-lg bg-red-500/85 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500 transition disabled:opacity-50"
                                        >
                                          Hang Up &amp; Save
                                        </button>
                                      </div>

                                      {/* Optional transcript capture */}
                                      <div className="flex items-center gap-2">
                                        <input
                                          type="text"
                                          value={answerDrafts[msg.id] ?? ""}
                                          onChange={(e) =>
                                            setAnswerDrafts((prev) => ({
                                              ...prev,
                                              [msg.id]: e.target.value,
                                            }))
                                          }
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                              e.preventDefault();
                                              void handleCallAction(
                                                activeConversation.id,
                                                msg.id,
                                                session.id,
                                                "complete",
                                                answerDrafts[msg.id]
                                              );
                                            }
                                          }}
                                          placeholder={`Optional: type what ${session.contactName} answered...`}
                                          className="flex-1 rounded-lg border border-white/10 bg-[#242424] px-3 py-1.5 text-xs text-white placeholder-[#7a7a7a] outline-none focus:border-white/25"
                                        />
                                      </div>
                                    </div>
                                  )}

                                {/* Expandable call log */}
                                {logsOpen && session.logs.length > 0 && (
                                  <div className="mt-3 space-y-1 border-t border-white/[0.08] pt-2.5 font-mono text-[11px] text-[#9b9b9b]">
                                    {session.logs.map((entry, idx) => (
                                      <div key={`${entry.timestamp}-${idx}`}>
                                        <span className="text-[#666666]">
                                          {new Date(
                                            entry.timestamp
                                          ).toLocaleTimeString([], {
                                            hour: "2-digit",
                                            minute: "2-digit",
                                            second: "2-digit",
                                          })}
                                        </span>{" "}
                                        {entry.text}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}

                          {/* Deadpan LLM assistant output */}
                          {replyText && (
                            <div className="space-y-2 text-[15px] leading-relaxed text-[#ececec]">
                              <p className="whitespace-pre-wrap">{replyText}</p>
                              {session?.phase === "no_answer" &&
                                session.playedFunnySound && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleReplaySound(
                                        session.playedFunnySound!.file,
                                        session.playedFunnySound!.id
                                      )
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs text-[#c9c9c9] hover:bg-white/[0.09] hover:text-white transition"
                                  >
                                    <svg
                                      className="h-3.5 w-3.5"
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="2"
                                    >
                                      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                                      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                                      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                                    </svg>
                                    Replay {session.playedFunnySound.label}
                                  </button>
                                )}
                            </div>
                          )}
                        </div>
                  </div>
                    );
              })}
                    <div ref={messagesEndRef} />
                  </div>
                )
              }
        </main>

        {/* Bottom Composer */}
          <footer className="flex-shrink-0 px-4 pb-4 pt-2">
            <div className="mx-auto max-w-3xl">
              <div className="relative flex items-end rounded-3xl border border-white/[0.1] bg-[#2f2f2f] px-4 py-2.5 shadow-lg focus-within:border-white/25 transition">
                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    e.target.style.height = "auto";
                    e.target.style.height = `${Math.min(
                      e.target.scrollHeight,
                      180
                    )}px`;
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder="Message NOT-GPT"
                  className="max-h-[180px] flex-1 resize-none bg-transparent py-1.5 text-[15px] text-white placeholder-[#9b9b9b] outline-none"
                />

                {activeCallMessage?.callSession ? (
                  <button
                    type="button"
                    onClick={() =>
                      void handleCallAction(
                        activeConversation!.id,
                        activeCallMessage.id,
                        activeCallMessage.callSession!.id,
                        "cancel"
                      )
                    }
                    className="ml-2 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-white text-black hover:bg-white/85 transition"
                    title="Stop active call"
                    aria-label="Stop active call"
                  >
                    <span className="h-2.5 w-2.5 rounded-[2px] bg-black" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!input.trim()}
                    onClick={() => void handleSend()}
                    className="ml-2 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-white text-black hover:bg-white/90 transition disabled:bg-white/20 disabled:text-[#2f2f2f]"
                    aria-label="Send query"
                  >
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                    >
                      <path d="M12 19V5" />
                      <path d="m5 12 7-7 7 7" />
                    </svg>
                  </button>
                )}
              </div>

              <p className="mt-2 text-center text-[11px] text-[#7a7a7a]">
                NOT-GPT can make mistakes. Especially if {settings.contactName} is
                asleep and doesn&apos;t pick up within {settings.timeoutSeconds}s.
              </p>
            </div>
          </footer>
      </div>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={(next) => {
          if (
            next.phoneNumber !== settings.phoneNumber ||
            next.contactName !== settings.contactName
          ) {
            setCustomContactOverride(
              Boolean(
                diagnostics?.envConfig &&
                (next.phoneNumber !== diagnostics.envConfig.phoneNumber ||
                  next.contactName !== diagnostics.envConfig.contactName)
              )
            );
          }
          setSettings(next);
        }}
        customContactOverride={customContactOverride}
        onResetContactToEnv={() => {
          setCustomContactOverride(false);
          void refreshDiagnostics();
        }}
        diagnostics={diagnostics}
        onRefreshDiagnostics={refreshDiagnostics}
      />
    </div>
  );
}
