const accessTokenCookieName = "inherix_access_token";

let accessToken: string | null = readStoredAccessToken();

function readStoredAccessToken() {
  const cookieToken = readCookieAccessToken();
  if (cookieToken) {
    persistAccessToken(cookieToken);

    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem("inherix_access_token");
      } catch {
        // Ignore storage cleanup failures and continue with the cookie-backed session.
      }
    }

    return cookieToken;
  }

  if (typeof window === "undefined") {
    return null;
  }

  try {
    window.localStorage.removeItem("inherix_access_token");
  } catch {
    // Ignore storage cleanup failures and fall back to the in-memory token.
  }

  return null;
}

function readCookieAccessToken() {
  if (typeof document === "undefined") {
    return null;
  }

  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${accessTokenCookieName}=`));

  if (!match) {
    return null;
  }

  const rawValue = match.slice(accessTokenCookieName.length + 1);

  try {
    return decodeURIComponent(rawValue);
  } catch {
    return rawValue || null;
  }
}

function persistAccessToken(token: string | null) {
  if (typeof document === "undefined") {
    return;
  }

  try {
    const secureFlag = typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";

    if (token) {
      document.cookie = `${accessTokenCookieName}=${encodeURIComponent(token)}; Path=/; SameSite=Lax${secureFlag}`;
    } else {
      document.cookie = `${accessTokenCookieName}=; Path=/; Max-Age=0; SameSite=Lax${secureFlag}`;
    }

    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem("inherix_access_token");
      } catch {
        // Ignore storage cleanup failures and continue with the cookie-backed session.
      }
    }
  } catch {
    // Ignore storage failures and continue with in-memory auth state.
  }
}

let isSignedOut = false;

export function setAccessToken(token: string | null) {
  if (token) {
    isSignedOut = false;
  }
  accessToken = token;
  persistAccessToken(token);
}

export function getAccessToken() {
  if (isSignedOut) {
    return null;
  }
  if (!accessToken) {
    accessToken = readStoredAccessToken();
  }

  return accessToken;
}

export function clearAccessToken() {
  accessToken = null;
  persistAccessToken(null);
}

export async function performSignOut() {
  if (typeof window === "undefined") return;

  isSignedOut = true;
  const currentToken = accessToken;
  accessToken = null;

  try {
    persistAccessToken(null);
  } catch {
    // Ignore
  }

  try {
    window.localStorage.clear();
    window.sessionStorage.clear();
  } catch {
    // Ignore
  }

  // 1. Call backend /auth/logout endpoint directly from browser to revoke session & clear cookies
  try {
    const backendBase = (
      (typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_BASE_URL) ||
      "/api/v1"
    ).replace(/\/+$/, "");

    await fetch(`${backendBase}/auth/logout`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(currentToken ? { Authorization: `Bearer ${currentToken}` } : {}),
      },
    }).catch(() => {});
  } catch {
    // Continue
  }

  // 2. Clear all document cookies accessible by JS across paths & domains
  if (typeof document !== "undefined") {
    const cookieKeys = [accessTokenCookieName, "inherix_access_token", "inherix_refresh_token", "inherix_browser_session", "auth_token", "token", "session"];
    const paths = ["/", "/dashboard", "/onboarding", "/api", "/api/v1"];
    const hostname = window.location.hostname;
    const domainParts = hostname.split(".");
    const rootDomain = domainParts.length > 1 ? `.${domainParts.slice(-2).join(".")}` : "";

    for (const key of cookieKeys) {
      for (const p of paths) {
        try {
          document.cookie = `${key}=; Path=${p}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
          document.cookie = `${key}=; Path=${p}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax; Secure`;
          if (rootDomain) {
            document.cookie = `${key}=; Path=${p}; Domain=${rootDomain}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
            document.cookie = `${key}=; Path=${p}; Domain=${rootDomain}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax; Secure`;
          }
        } catch {
          // Continue
        }
      }
    }
  }

  // 3. Force hard navigation replacing history entry directly to login page
  window.location.replace("/onboarding/login");
}


export async function backendJsonFetch(path: string, init: RequestInit = {}) {
  const { buildBackendUrl } = await import("./backend-api");
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  const token = getAccessToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(buildBackendUrl(path), {
    ...init,
    headers,
    credentials: "include",
  });
}

export async function backendBinaryFetch(path: string, init: RequestInit = {}) {
  const { buildBackendUrl } = await import("./backend-api");
  const headers = new Headers(init.headers);
  const token = getAccessToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  return fetch(buildBackendUrl(path), {
    ...init,
    headers,
    credentials: "include",
  });
}
