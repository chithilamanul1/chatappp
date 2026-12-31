import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import ChatView from "@/components/ChatView";
import { getClientSafeProfile, getUserConfigAsync } from "@/lib/auth-config";
import { getCookieName, verifySessionToken } from "@/lib/security";

export const dynamic = "force-dynamic";

export default async function StageChatPage() {
  const cookieStore = await cookies();
  const session = verifySessionToken(cookieStore.get(getCookieName())?.value);
  if (!session || session.stage !== "chat") {
    notFound();
  }
  const user = await getUserConfigAsync(session.uid);
  if (!user) {
    notFound();
  }
  return <ChatView csrfToken={session.csrf} profile={getClientSafeProfile(user)} />;
}
