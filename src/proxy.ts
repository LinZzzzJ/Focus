import { NextRequest, NextResponse } from "next/server";

// Single private instance. Never trust a client-supplied forwarding header.
let remaining = 240, start = Date.now();
export function proxy(request: NextRequest) {
  if (!["GET", "HEAD"].includes(request.method))
    return new Response(null, { status: 405 });
  if (request.url.length > 2048) return new Response(null, { status: 414 });
  if (Date.now() - start >= 60000) {
    start = Date.now();
    remaining = 240;
  }
  if (--remaining < 0)
    return new Response(null, { status: 429, headers: { "Retry-After": "60" } });
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'", "base-uri 'none'", "frame-ancestors 'none'",
    "object-src 'none'", "form-action 'none'", "img-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    "script-src 'nonce-" + nonce + "' 'strict-dynamic'" + (dev ? " 'unsafe-eval'" : ""),
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("x-focus-policy", policy.replace("frame-ancestors 'none'; ", ""));
  headers.set("Content-Security-Policy", policy);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", policy);
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  return res;
}
export const config = { matcher: ["/", "/api/:path*"] };
