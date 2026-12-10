import { connection, NextResponse } from "next/server";
import { callManager } from "@/lib/call-manager";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  await connection();
  const { id } = await context.params;
  const session = callManager.getSession(id);
  if (!session) {
    return NextResponse.json({ error: "Call not found" }, { status: 404 });
  }
  return NextResponse.json({ session });
}

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  try {
    const body = (await request.json()) as {
      action?: "pickup" | "repeat" | "no_answer" | "complete" | "cancel";
      transcript?: string;
    };

    let session = null;
    switch (body.action) {
      case "pickup":
        session = await callManager.markPickedUp(id);
        break;
      case "repeat":
        session = await callManager.repeatQuery(id);
        break;
      case "no_answer":
        session = await callManager.forceNoAnswer(id);
        break;
      case "complete":
        session = await callManager.completeCall(id, body.transcript);
        break;
      case "cancel":
        session = await callManager.cancelCall(id);
        break;
      default:
        return NextResponse.json(
          { error: "Unsupported action" },
          { status: 400 }
        );
    }

    if (!session) {
      return NextResponse.json({ error: "Call not found" }, { status: 404 });
    }
    return NextResponse.json({ session });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update call";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
