import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import LockView from "@/components/LockView";
import { getCookieName, verifySessionToken } from "@/lib/security";

export const dynamic = "force-dynamic";

export default async function StageLockPage() {
  const cookieStore = await cookies();
  const session = verifySessionToken(cookieStore.get(getCookieName())?.value);
  if (!session || session.stage !== "locked") {
    notFound();
  }
  return <LockView csrfToken={session.csrf} />;
}
