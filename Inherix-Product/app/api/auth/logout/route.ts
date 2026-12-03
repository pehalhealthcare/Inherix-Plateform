import { NextRequest, NextResponse } from "next/server";

import { buildBackendUrl } from "@/lib/backend-api";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let backendSetCookies: string[] = [];

  const authHeader = request.headers.get("authorization");
  const cookieHeader = request.headers.get("cookie");

  try {
    const backendResponse = await fetch(buildBackendUrl("/auth/logout"), {
      method: "POST",
      headers: {
        ...(authHeader ? { authorization: authHeader } : {}),
        ...(cookieHeader ? { cookie: cookieHeader } : {}),
        "Content-Type": request.headers.get("content-type") ?? "application/json",
      },
      body: await request.text().catch(() => ""),
      cache: "no-store",
    });
    backendSetCookies = backendResponse.headers.getSetCookie?.() ?? [];
  } catch {
    // Ignore backend unreachable error during logout
  }

  const nextResponse = new NextResponse(JSON.stringify({ success: true, message: "Logged out successfully" }), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
    },
  });

  // Forward backend's own Set-Cookie headers
  for (const cookieStr of backendSetCookies) {
    nextResponse.headers.append("Set-Cookie", cookieStr);
  }

  // Delete via Next.js response cookies API
  const cookieNames = ["inherix_access_token", "inherix_refresh_token", "inherix_browser_session", "auth_token", "token", "session"];
  for (const name of cookieNames) {
    nextResponse.cookies.delete(name);
    nextResponse.cookies.set(name, "", {
      path: "/",
      maxAge: 0,
      expires: new Date(0),
      sameSite: "lax",
    });
  }

  // Raw header fallback for legacy/subdomain HTTP cookies
  const expiredSuffix = "Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";
  for (const name of cookieNames) {
    nextResponse.headers.append("Set-Cookie", `${name}=; ${expiredSuffix}`);
    nextResponse.headers.append("Set-Cookie", `${name}=; ${expiredSuffix}; HttpOnly`);
    nextResponse.headers.append("Set-Cookie", `${name}=; ${expiredSuffix}; Secure`);
    nextResponse.headers.append("Set-Cookie", `${name}=; ${expiredSuffix}; HttpOnly; Secure`);
  }

  return nextResponse;
}

