import { connection, NextResponse } from "next/server";
import { getEnvContactConfig } from "@/lib/env-config";
import {
  getSystemDiagnostics,
  openAccessibilitySettings,
  openWhatsAppChat,
  playSoundFileOnMac,
  sanitizeVoice,
  speakRoboticVoice,
} from "@/lib/macos-whatsapp";
import {
  DEFAULT_SETTINGS,
  FUNNY_SOUNDS,
  type FunnySoundId,
} from "@/lib/types";

export async function GET() {
  await connection();
  const diagnostics = await getSystemDiagnostics();
  return NextResponse.json({ diagnostics });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?:
        | "open_accessibility"
        | "test_voice"
        | "test_sound"
        | "open_chat";
      voice?: string;
      speechRate?: number;
      audioDevice?: string;
      sampleText?: string;
      soundId?: FunnySoundId;
      phoneNumber?: string;
    };

    if (body.action === "open_accessibility") {
      const ok = await openAccessibilitySettings();
      return NextResponse.json({ ok });
    }

    if (body.action === "open_chat") {
      const result = await openWhatsAppChat(
        body.phoneNumber || getEnvContactConfig().phoneNumber
      );
      return NextResponse.json(result);
    }

    if (body.action === "test_voice") {
      const voice = sanitizeVoice(body.voice || DEFAULT_SETTINGS.voice);
      const rate = Number(body.speechRate) || DEFAULT_SETTINGS.speechRate;
      const audioDevice = body.audioDevice || "default";
      const contactName = getEnvContactConfig().contactName;
      const text =
        body.sampleText?.trim() ||
        `Hello ${contactName}. This is Not G P T testing robotic voice transmission. Beep boop.`;

      const handle = speakRoboticVoice({ text, voice, rate, audioDevice });
      void handle.done;
      return NextResponse.json({ ok: true, voice, audioDevice });
    }

    if (body.action === "test_sound") {
      const soundId = body.soundId || "sad-trombone";
      const sound =
        soundId === "random"
          ? FUNNY_SOUNDS[Math.floor(Math.random() * FUNNY_SOUNDS.length)]
          : FUNNY_SOUNDS.find((s) => s.id === soundId) ?? FUNNY_SOUNDS[0];

      const playedOnServer = await playSoundFileOnMac(sound.file);
      return NextResponse.json({
        ok: true,
        sound,
        playedOnServer,
      });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Action failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
