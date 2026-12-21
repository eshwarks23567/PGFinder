import { NextResponse, type NextRequest } from "next/server";

/** Anonymous visitor cookie, used only to count contacts per visitor. */
export function proxy(req: NextRequest) {
  if (req.cookies.get("vid")) return NextResponse.next();
  const id = crypto.randomUUID();
  const headers = new Headers(req.headers);
  headers.set("cookie", [req.headers.get("cookie"), `vid=${id}`].filter(Boolean).join("; "));
  const res = NextResponse.next({ request: { headers } }); // so this first request already sees it
  res.cookies.set("vid", id, { httpOnly: true, sameSite: "lax", maxAge: 31_536_000, path: "/" });
  return res;
}

export const config = { matcher: ["/((?!api|_next|favicon.ico).*)"] };
