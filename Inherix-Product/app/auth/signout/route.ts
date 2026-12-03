import { NextRequest, NextResponse } from "next/server";

import { buildBackendUrl } from "@/lib/backend-api";

export const dynamic = "force-dynamic";

const cookieNames = [
  "inherix_access_token",
  "inherix_refresh_token",
  "inherix_browser_session",
];

/**
 * GET /auth/signout
 *
 * Server-side logout handler. The browser navigates here directly (window.location.replace),
 * so ALL cookies (including HttpOnly) are forwarded automatically by the browser.
 * We forward them to NestJS to revoke the session in PostgreSQL, then clear all cookies
 * and redirect to the login page.
 *
 * This avoids all fetch()/CORS/Nginx-routing complexities that plagued the API-route approach.
 */
export async function GET(request: NextRequest) {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const authCookie = request.cookies.get("inherix_access_token");
  const authHeader = authCookie?.value ? `Bearer ${authCookie.value}` : undefined;

  // Revoke the backend session (fire-and-forget — we clear cookies regardless of result)
  try {
    const headers = {
      "Content-Type": "application/json",
      ...(authHeader ? { authorization: authHeader } : {}),
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
    };
    try {
      await fetch(buildBackendUrl("/auth/logout"), {
        method: "POST",
        headers,
        cache: "no-store",
      });
    } catch {
      await fetch("http://127.0.0.1:8080/api/v1/auth/logout", {
        method: "POST",
        headers,
        cache: "no-store",
      }).catch(() => {});
    }
  } catch {
    // Backend unreachable — still clear cookies and redirect
  }

  // Build redirect URL
  const loginUrl = new URL(
    "/onboarding/login",
    process.env.FRONTEND_ORIGIN ?? request.nextUrl.origin
  );
  const response = NextResponse.redirect(loginUrl);

  // Clear all session cookies on response
  for (const name of cookieNames) {
    response.cookies.set(name, "", { path: "/", maxAge: 0, expires: new Date(0), sameSite: "lax" });
  }

  response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
  return response;
}
