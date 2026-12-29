import { getUserConfig } from "@/lib/auth-config";
import {
  checkSameOrigin,
  getSessionFromRequest,
  jsonNoStore,
  rateLimit,
  verifyCsrfHeader,
} from "@/lib/security";
import { enqueueSignal } from "@/lib/signal-store";

const ALLOWED_SIGNAL_TYPES = new Set(["offer", "answer", "ice-candidate", "end-call"]);

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) {
    return jsonNoStore({ error: "Forbidden" }, { status: 403 });
  }

  const session = getSessionFromRequest(request);
  if (!session || session.stage !== "chat") {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }
  if (!verifyCsrfHeader(request, session)) {
    return jsonNoStore({ error: "Invalid request token" }, { status: 403 });
  }

  const user = getUserConfig(session.uid);
  if (!user) {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }

  const limit = rateLimit(`signal:${user.id}`, { maxAttempts: 120, windowMs: 60 * 1000 });
  if (!limit.allowed) {
    return jsonNoStore({ error: "Rate limit exceeded" }, { status: 429 });
  }

  let body: { type?: unknown; payload?: unknown };
  try {
    body = (await request.json()) as { type?: unknown; payload?: unknown };
  } catch {
    return jsonNoStore({ error: "Invalid request" }, { status: 400 });
  }

  const type = typeof body.type === "string" ? body.type : "";
  if (!ALLOWED_SIGNAL_TYPES.has(type)) {
    return jsonNoStore({ error: "Invalid signal type" }, { status: 400 });
  }

  const serialized = JSON.stringify(body.payload ?? {});
  if (serialized.length > 32_000) {
    return jsonNoStore({ error: "Signal payload too large" }, { status: 413 });
  }

  try {
    await enqueueSignal({
      room: user.room,
      from: user.id,
      to: user.partnerId,
      type: type as "offer" | "answer" | "ice-candidate" | "end-call",
      payload: body.payload ?? null,
    });
    return jsonNoStore({ success: true });
  } catch {
    return jsonNoStore({ error: "Service unavailable" }, { status: 503 });
  }
}
