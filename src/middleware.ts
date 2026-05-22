import { NextRequest, NextResponse } from "next/server";

const KITCHEN_ROUTES = ["/stock", "/expiring", "/log"];

export function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (KITCHEN_ROUTES.some((p) => path.startsWith(p))) {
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
