import { connection, NextResponse } from "next/server";
import { callManager } from "@/lib/call-manager";
import type { NotGptSettings } from "@/lib/types";

export async function GET() {
  await connection();
  const active = callManager.getActiveSession();
  return NextResponse.json({ session: active });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      query?: string;
      settings?: Partial<NotGptSettings>;
    };

    const query = typeof body.query === "string" ? body.query.trim() : "";
    if (!query) {
      return NextResponse.json(
        { error: "Query is required." },
        { status: 400 }
      );
    }

    const session = await callManager.startCall(query, body.settings);
    return NextResponse.json({ session }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to start call";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
