import { NextRequest, NextResponse } from "next/server";

// Every route the matcher below covers requires an active operator. This is an
// optimistic presence check only (per Next 16 proxy guidance) — real role-based
// authorization still happens server-side via requireOperator() on each page.
// /admin and /reports were previously in the matcher but ungated here, so an
// operator-less request hit a thrown 500 instead of a clean redirect.
const GATED_ROUTES = ["/stock", "/expiring", "/log", "/admin", "/reports"];

export function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (GATED_ROUTES.some((p) => path.startsWith(p))) {
    const op = req.cookies.get("active_operator_id");
    if (!op) return NextResponse.redirect(new URL("/pin", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/stock/:path*",
    "/expiring/:path*",
    "/log/:path*",
    "/admin/:path*",
    "/reports/:path*",
  ],
};
