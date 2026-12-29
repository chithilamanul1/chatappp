import { getSessionFromRequest, jsonNoStore } from "@/lib/security";

export async function GET(request: Request) {
  const session = getSessionFromRequest(request);
  if (!session || session.stage !== "chat") {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }

  const publicKey = process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null;
  if (!publicKey) {
    return jsonNoStore({ error: "Push notifications not configured" }, { status: 503 });
  }

  return jsonNoStore({ publicKey });
}
