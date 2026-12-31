import { NextRequest, NextResponse } from "next/server";
import {
  getAdminCookieName,
  getCookieName,
  verifyAdminSessionToken,
  verifySessionToken,
} from "./lib/security";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Block direct external access to internal stage routes
  if (pathname.startsWith("/s/") || pathname === "/s" || pathname.startsWith("/adm/") || pathname === "/adm") {
    return new NextResponse("Not Found", { status: 404 });
  }

  // Server-side rewrite for / (browser URL always remains /)
  if (pathname === "/") {
    const rawToken = request.cookies.get(getCookieName())?.value;
    const session = verifySessionToken(rawToken);

    let target = "/s/login";
    if (session) {
      if (session.stage === "2fa") target = "/s/gate";
      else if (session.stage === "decoy") target = "/s/library";
      else if (session.stage === "locked") target = "/s/lock";
      else if (session.stage === "chat") target = "/s/chat";
    }

    const url = request.nextUrl.clone();
    url.pathname = target;
    return NextResponse.rewrite(url);
  }

  // Server-side rewrite for /admin (browser URL always remains /admin)
  if (pathname === "/admin" || pathname === "/admin/") {
    const rawAdmin = request.cookies.get(getAdminCookieName())?.value;
    const admin = verifyAdminSessionToken(rawAdmin);

    const url = request.nextUrl.clone();
    url.pathname = admin && admin.admin ? "/adm/panel" : "/adm/login";
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/admin", "/admin/", "/s", "/s/:path*", "/adm", "/adm/:path*"],
};
