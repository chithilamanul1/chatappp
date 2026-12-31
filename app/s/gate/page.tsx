import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import ThemeGateView from "@/components/ThemeGateView";
import { getCookieName, verifySessionToken } from "@/lib/security";

export const dynamic = "force-dynamic";

export default async function StageGatePage() {
  const cookieStore = await cookies();
  const session = verifySessionToken(cookieStore.get(getCookieName())?.value);
  if (!session || session.stage !== "2fa") {
    notFound();
  }
  return <ThemeGateView csrfToken={session.csrf} />;
}
