import { sendServerDiscordAlert } from "@/lib/notifications";
import { rateLimitPersistent } from "@/lib/rate-limit-mongo";
import { checkSameOrigin, getClientIp, jsonNoStore } from "@/lib/security";

export async function POST(request: Request) {
  if (!checkSameOrigin(request)) {
    return jsonNoStore({ error: "Forbidden" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const ua = request.headers.get("user-agent") || "Unknown Device";

  // Rate limit alerts to avoid webhook flood
  const limit = await rateLimitPersistent(`tamper:${ip}`, {
    maxAttempts: 3,
    windowMs: 60 * 1000,
    lockoutMs: 60 * 1000,
  });

  if (limit.allowed) {
    let reason = "DevTools / Inspect Element opened";
    try {
      const body = (await request.json()) as { reason?: string };
      if (typeof body?.reason === "string" && body.reason.length < 120) {
        reason = body.reason;
      }
    } catch {}

    void sendServerDiscordAlert(
      `🚨 **SECURITY ALERT: INSPECT ELEMENT / TAMPER DETECTED!**\n> ⚠️ Trigger: **${reason}**\n> 🛡️ Action: Page blanked and redirected.\n> 🌐 IP: \`${ip}\`\n> 📱 Device: \`${ua.slice(0, 100)}\``
    );
  }

  return jsonNoStore({ ok: true, redirect: "https://openlibrary.org" });
}
