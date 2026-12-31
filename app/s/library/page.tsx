import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import DecoyView from "@/components/DecoyView";
import { getCookieName, verifySessionToken } from "@/lib/security";

export const dynamic = "force-dynamic";

export default async function StageLibraryPage() {
  const cookieStore = await cookies();
  const session = verifySessionToken(cookieStore.get(getCookieName())?.value);
  if (!session || session.stage !== "decoy") {
    notFound();
  }
  return <DecoyView csrfToken={session.csrf} />;
}
