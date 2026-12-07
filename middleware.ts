import { NextRequest, NextResponse } from "next/server";
import { verifierSession } from "@/lib/auth";
export async function middleware(req: NextRequest) {
  if (await verifierSession(req.cookies.get("session")?.value)) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", req.url));
}
export const config = { matcher: ["/dashboard/:path*"] };
