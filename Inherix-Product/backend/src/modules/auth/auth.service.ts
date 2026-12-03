import type { IncomingMessage } from "node:http";
import { randomInt, randomUUID } from "node:crypto";
import { parse as parseCookie } from "cookie";

import type { AppEnv } from "../../config/env.js";
import type { Logger } from "../../config/logger.js";
import { getPool } from "../../db/pool.js";
import { parseDuration, randomToken, sha256Hex } from "../../lib/crypto.js";
import { signJwt, verifyJwt } from "../../lib/jwt.js";
import { hashPassword, passwordPolicyViolations, verifyPassword } from "../../lib/password.js";
import { createPostgresAuthStore, type AuthStore } from "./auth.store.js";
import type {
  AuthRequestContext,
  AuthResponse,
  PublicUser,
  SessionRecord,
  UserRecord,
} from "./types.js";
import { createEmailService } from "../email/email.service.js";
import { createSmsService, type SmsService } from "../sms/sms.service.js";
import { createRbacService } from "../rbac/rbac.service.js";
import { resolveDashboardLandingPath } from "../rbac/permissions.js";

type RegisterInput = {
  fullName: string;
  email: string;
  mobile: string;
  password: string;
  invitationToken?: string | null;
  mobileAlreadyVerified?: boolean;
};

type LoginInput = {
  email: string;
  password: string;
  invitationToken?: string | null;
};

type VerificationRequestInput = {
  email?: string;
};

type VerifyEmailInput = {
  token: string;
  email?: string | null;
  code?: string | null;
};

type ForgotPasswordInput = {
  email: string;
};

type ResetPasswordInput = {
  token: string;
  password: string;
};

type MfaVerifyInput = {
  email: string;
  code: string;
  invitationToken?: string | null;
};

const loginRateLimitWindowMs = 15 * 60 * 1000;
const forgotPasswordRateLimitWindowMs = 60 * 60 * 1000;
const refreshRateLimitWindowMs = 15 * 60 * 1000;
const mfaChallengeWindowMs = 10 * 60 * 1000;
const browserSessionCookieName = "inherix_browser_session";
const privilegedRoles = new Set<PublicUser["role"]>(["VERIFICATION_OFFICER", "ADMIN", "SUPER_ADMIN"]);

type TokenPayload = {
  sub?: string;
  sessionId?: string;
  tokenType?: "access" | "refresh";
};

function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
    status: user.status,
    isEmailVerified: user.isEmailVerified,
    isMobileVerified: user.isMobileVerified,
    mfaEnabled: user.mfaEnabled,
    mustResetPassword: user.mustResetPassword,
    lastLoginAt: user.lastLoginAt,
  };
}

function nextPathForUser(user: PublicUser) {
  if (!user.isEmailVerified) {
    return "/onboarding/verify-email";
  }

  if (user.mustResetPassword) {
    return "/onboarding/force-reset-password";
  }

  return resolveDashboardLandingPath(user.role);
}

function buildInvitationAcceptPath(token: string | null | undefined) {
  if (!token?.trim()) {
    return null;
  }

  return `/onboarding/accept-invitation?token=${encodeURIComponent(token.trim())}`;
}

function requireAuthSecrets(env: AppEnv) {
  if (!env.JWT_ACCESS_SECRET || !env.JWT_REFRESH_SECRET) {
    throw new Error("JWT_ACCESS_SECRET and JWT_REFRESH_SECRET are required for auth flows.");
  }
}

function requiresPrivilegedMfa(_user: UserRecord, env: AppEnv) {
  return env.NODE_ENV !== "development";
}


function getAuthStore(env: AppEnv) {
  return createPostgresAuthStore(getPool(env));
}

function getRefreshTokenTtl(env: AppEnv) {
  return parseDuration(env.REFRESH_TOKEN_TTL);
}

function getAccessTokenTtl(env: AppEnv) {
  return parseDuration(env.ACCESS_TOKEN_TTL);
}

function createAccessToken(user: UserRecord, sessionId: string, env: AppEnv) {
  requireAuthSecrets(env);

  return signJwt(
    {
      sub: user.id,
      sessionId,
      tokenType: "access",
      email: user.email,
      role: user.role,
    },
    env.JWT_ACCESS_SECRET!,
    getAccessTokenTtl(env)
  );
}

function createRefreshToken(user: UserRecord, sessionId: string, env: AppEnv) {
  requireAuthSecrets(env);

  return signJwt(
    {
      sub: user.id,
      sessionId,
      tokenType: "refresh",
    },
    env.JWT_REFRESH_SECRET!,
    getRefreshTokenTtl(env)
  );
}

function buildSessionSignature(input: {
  deviceInfo: string | null;
  browserInfo: string | null;
  locationInfo: string | null;
}) {
  return [input.deviceInfo ?? "", input.browserInfo ?? "", input.locationInfo ?? ""].join("|");
}

function getCookieToken(request: IncomingMessage, cookieName: string) {
  const rawCookie = request.headers.cookie;

  if (!rawCookie) {
    return null;
  }

  const parsed = parseCookie(rawCookie);
  return parsed[cookieName] ?? null;
}

function getBearerToken(request: IncomingMessage) {
  const authorization = request.headers.authorization;

  if (authorization) {
    const value = Array.isArray(authorization) ? authorization[0] : authorization;
    const [scheme, token] = value.split(" ");

    if (scheme === "Bearer" && token) {
      return token.trim();
    }
  }

  if (request.url) {
    try {
      const url = new URL(request.url, "http://localhost");
      const tokenParam = url.searchParams.get("token") || url.searchParams.get("access_token");
      if (tokenParam) {
        return tokenParam.trim();
      }
    } catch {
      // Ignore URL parsing errors
    }
  }

  return null;
}

function buildAuthEnvelope(message: string, data: Record<string, unknown>, requestId: string) {
  return {
    success: true,
    message,
    data,
    timestamp: new Date().toISOString(),
    requestId,
  };
}

function buildErrorEnvelope(message: string, errorCode: string, requestId: string) {
  return {
    success: false,
    message,
    errorCode,
    timestamp: new Date().toISOString(),
    requestId,
  };
}

function createAuditValue(value: Record<string, unknown> | null | undefined) {
  return value ?? null;
}

async function logAuthEvent(
  store: AuthStore,
  input: {
    userId: string | null;
    role: PublicUser["role"] | null;
    action: string;
    entityType: string | null;
    entityId: string | null;
    oldValue?: Record<string, unknown> | null;
    newValue?: Record<string, unknown> | null;
    ipAddress: string | null;
    deviceInfo: string | null;
    eventType: string;
    eventDescription: string | null;
    riskLevel: "LOW" | "MEDIUM" | "HIGH";
  }
) {
  await store.insertAuditLog({
    userId: input.userId,
    role: input.role,
    action: input.action,
    moduleName: "auth",
    entityType: input.entityType,
    entityId: input.entityId,
    oldValue: createAuditValue(input.oldValue),
    newValue: createAuditValue(input.newValue),
    ipAddress: input.ipAddress,
    deviceInfo: input.deviceInfo,
  });

  await store.insertSecurityEvent({
    userId: input.userId,
    eventType: input.eventType,
    eventDescription: input.eventDescription,
    ipAddress: input.ipAddress,
    deviceInfo: input.deviceInfo,
    riskLevel: input.riskLevel,
  });
}

async function enforceRateLimit(
  store: AuthStore,
  eventTypes: string[],
  ipAddress: string | null,
  since: Date,
  maxAttempts: number,
  errorMessage: string,
  requestId: string,
  userId: string | null = null
) {
  if (!ipAddress?.trim() && !userId) {
    return null;
  }

  const attempts = await store.countSecurityEvents(eventTypes, ipAddress, since, userId);

  if (attempts >= maxAttempts) {
    return {
      statusCode: 429,
      body: buildErrorEnvelope(errorMessage, "RATE_LIMITED", requestId),
    } satisfies AuthResponse;
  }

  return null;
}

async function issueSessionTokens(
  store: AuthStore,
  env: AppEnv,
  user: UserRecord,
  context: AuthRequestContext
) {
  const sessionId = randomUUID();
  const refreshToken = createRefreshToken(user, sessionId, env);
  const accessToken = createAccessToken(user, sessionId, env);
  const refreshTokenHash = sha256Hex(refreshToken);
  const expiresAt = new Date(Date.now() + getRefreshTokenTtl(env));

  await store.createSession({
    id: sessionId,
    userId: user.id,
    refreshTokenHash,
    ipAddress: context.ipAddress,
    deviceInfo: context.deviceInfo,
    browserInfo: context.browserInfo,
    locationInfo: context.locationInfo,
    userAgent: context.userAgent,
    expiresAt,
  });

  return {
    sessionId,
    refreshToken,
    accessToken,
  };
}

async function issueMfaChallenge(
  store: AuthStore,
  emailService: ReturnType<typeof createEmailService>,
  smsService: SmsService,
  logger: Logger,
  user: UserRecord,
  context: AuthRequestContext,
  channel: "EMAIL" | "SMS" = "EMAIL"
) {
  const code = randomInt(0, 1000000).toString().padStart(6, "0");
  await store.createAuthToken({
    userId: user.id,
    tokenHash: sha256Hex(code),
    purpose: "MFA_CHALLENGE",
    expiresAt: new Date(Date.now() + mfaChallengeWindowMs),
    metadata: {
      email: user.email,
      mobile: user.mobile,
      channel,
      role: user.role,
      deviceInfo: context.deviceInfo,
      browserInfo: context.browserInfo,
    },
  });

  if (channel === "SMS" && user.mobile) {
    try {
      await smsService.sendSmsOtp(user.mobile);
    } catch (error) {
      logger.warn("SMS MFA challenge delivery via Twilio failed", {
        userId: user.id,
        mobile: user.mobile,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  } else {
    try {
      await emailService.sendMfaChallengeEmail(user.email, user.fullName, code, user.role);
    } catch (error) {
      logger.warn("Email MFA challenge delivery via AWS SES failed", {
        userId: user.id,
        email: user.email,
        role: user.role,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return code;
}

function validateAccessToken(token: string, env: AppEnv) {
  if (!env.JWT_ACCESS_SECRET) {
    return null;
  }

  const payload = verifyJwt<TokenPayload>(token, env.JWT_ACCESS_SECRET);

  if (!payload || payload.tokenType !== "access" || typeof payload.sub !== "string") {
    return null;
  }

  return payload;
}

function validateRefreshToken(token: string, env: AppEnv) {
  if (!env.JWT_REFRESH_SECRET) {
    return null;
  }

  const payload = verifyJwt<TokenPayload>(token, env.JWT_REFRESH_SECRET);

  if (!payload || payload.tokenType !== "refresh" || typeof payload.sub !== "string" || typeof payload.sessionId !== "string") {
    return null;
  }

  return payload;
}

/**
 * Decodes a JWT payload WITHOUT verifying signature or expiry.
 * Only used in logout to extract sessionId when the access token may be expired.
 */
function decodeJwtSessionId(token: string): string | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const raw = Buffer.from(parts[1], "base64url").toString("utf8");
    const payload = JSON.parse(raw) as Record<string, unknown>;
    return typeof payload.sessionId === "string" ? payload.sessionId : null;
  } catch {
    return null;
  }
}

async function resolveSessionFromRequest(
  request: IncomingMessage,
  context: AuthRequestContext,
  env: AppEnv,
  store: AuthStore
) {
  const bearerToken = getBearerToken(request);
  if (bearerToken) {
    const payload = validateAccessToken(bearerToken, env);
    // Only use bearer-based auth if the token is valid AND not expired.
    // If expired, fall through to cookie-based auth below.
    if (payload) {
      const user = await store.findUserById(payload.sub ?? "");
      if (!user) {
        return null;
      }

      const session = payload.sessionId ? await store.findSessionById(payload.sessionId) : null;
      if (payload.sessionId && (!session || !session.isActive)) {
        return null;
      }

      return {
        user,
        session,
        accessToken: bearerToken,
        authenticatedBy: "access" as const,
      };
    }
    // Token expired or invalid — fall through to cookie-based session resolution
  }

  const browserSessionCookie = getCookieToken(request, browserSessionCookieName);
  if (!browserSessionCookie) {
    return null;
  }

  const refreshToken = getCookieToken(request, env.AUTH_COOKIE_NAME);
  if (!refreshToken) {
    return null;
  }

  const payload = validateRefreshToken(refreshToken, env);
  if (!payload) {
    return null;
  }

  const tokenHash = sha256Hex(refreshToken);
  const session = await store.findSessionById(payload.sessionId ?? "");
  if (!session || !session.isActive || session.refreshTokenHash !== tokenHash) {
    if (session?.id) {
      await store.revokeSession(session.id);
    }
    return null;
  }

  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    await store.revokeSession(session.id);
    return null;
  }

  const user = await store.findUserById(payload.sub ?? "");
  if (!user) {
    return null;
  }

  const accessToken = createAccessToken(user, session.id, env);
  return {
    user,
    session,
    accessToken,
    authenticatedBy: "refresh" as const,
  };
}

export function createAuthService(
  env: AppEnv,
  logger: Logger,
  store = getAuthStore(env),
  emailService = createEmailService(env, logger),
  smsService = createSmsService(env, logger)
) {
  const rbac = createRbacService(store);

  async function buildAuthenticatedUserPayload(
    user: UserRecord,
    accessToken?: string,
    sessionId?: string,
    nextPathOverride?: string | null
  ) {
    const permissions = await rbac.listPermissionsForRole(user.role);

    return {
      user: toPublicUser(user),
      permissions,
      accessToken,
      sessionId: sessionId ?? null,
      nextPath: nextPathOverride ?? nextPathForUser(toPublicUser(user)),
    };
  }

  async function register(input: RegisterInput, context: AuthRequestContext): Promise<AuthResponse> {
    if (!input.fullName.trim() || !input.email.trim() || !input.mobile.trim() || !input.password.trim()) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope("All registration fields are required.", "VALIDATION_ERROR", context.requestId),
      };
    }

    const { formatted: formattedMobile, isValid: isMobileValid } = smsService.normalizeMobile(input.mobile);
    if (!isMobileValid) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope("A valid 10-digit Indian mobile number starting with 6, 7, 8, or 9 is required (+91).", "INVALID_MOBILE", context.requestId),
      };
    }

    const passwordViolations = passwordPolicyViolations(input.password);
    if (passwordViolations.length) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope(passwordViolations[0] ?? "Password policy failed.", "PASSWORD_POLICY_VIOLATION", context.requestId),
      };
    }

    const email = input.email.trim().toLowerCase();
    const existingUser = await store.findUserByEmail(email);
    const passwordHash = await hashPassword(input.password);

    let user: UserRecord;

    const invitedSignup = Boolean(input.invitationToken?.trim());

    if (existingUser && existingUser.isEmailVerified && !invitedSignup) {
      return {
        statusCode: 409,
        body: buildErrorEnvelope("An account already exists for this email address.", "EMAIL_ALREADY_REGISTERED", context.requestId),
      };
    }

    if (existingUser) {
      const updated = await store.updateUser(existingUser.id, {
        fullName: input.fullName.trim(),
        mobile: formattedMobile,
        passwordHash,
        role: invitedSignup ? "NOMINEE" : existingUser.role,
        status: "ACTIVE",
        isEmailVerified: invitedSignup ? true : existingUser.isEmailVerified,
        isMobileVerified: Boolean(input.mobileAlreadyVerified || existingUser.isMobileVerified),
      });

      if (!updated) {
        return {
          statusCode: 500,
          body: buildErrorEnvelope("Registration could not be completed.", "REGISTRATION_FAILED", context.requestId),
        };
      }

      user = updated;
    } else {
      user = await store.createUser({
        fullName: input.fullName.trim(),
        email,
        mobile: formattedMobile,
        passwordHash,
        role: invitedSignup ? "NOMINEE" : "CUSTOMER",
        status: "ACTIVE",
        isEmailVerified: invitedSignup,
        isMobileVerified: Boolean(input.mobileAlreadyVerified),
        mustResetPassword: false,
      });
    }

    if (invitedSignup) {
      await store.updateUser(user.id, { isEmailVerified: true });
      user.isEmailVerified = true;

      const sessionTokens = await issueSessionTokens(store, env, user, context);

      return {
        statusCode: 201,
        refreshToken: sessionTokens.refreshToken,
        body: buildAuthEnvelope(
          "Nominee account created successfully.",
          {
            role: user.role,
            ...(await buildAuthenticatedUserPayload(
              user,
              sessionTokens.accessToken,
              sessionTokens.sessionId,
              "/dashboard/released-documents/request"
            )),
          },
          context.requestId
        ),
      };
    }

    const verificationToken = randomToken(32);
    const otpCode = String(Math.floor(100000 + Math.random() * 900000));

    await Promise.all([
      store.createAuthToken({
        userId: user.id,
        tokenHash: sha256Hex(verificationToken),
        purpose: "EMAIL_VERIFICATION",
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        metadata: { email: user.email, otpCode },
      }),
      store.createAuthToken({
        userId: user.id,
        tokenHash: sha256Hex(otpCode),
        purpose: "EMAIL_VERIFICATION",
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        metadata: { email: user.email, verificationToken },
      }),
    ]);

    try {
      await emailService.sendVerificationEmail(user.email, verificationToken, user.fullName, otpCode);
    } catch (error) {
      logger.warn("Verification email delivery failed during registration", {
        userId: user.id,
        email: user.email,
        error: error instanceof Error ? error.message : String(error),
      });
    }

    // Only dispatch Twilio SMS OTP if mobile was NOT already verified inline during registration
    if (user.mobile && !input.mobileAlreadyVerified) {
      try {
        await smsService.sendSmsOtp(user.mobile);
      } catch (error) {
        logger.warn("Mobile SMS OTP delivery via Twilio failed during registration", {
          userId: user.id,
          mobile: user.mobile,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    await logAuthEvent(store, {
      userId: user.id,
      role: user.role,
      action: "REGISTERED",
      entityType: "user",
      entityId: user.id,
      newValue: {
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        status: user.status,
        isEmailVerified: user.isEmailVerified,
      },
      ipAddress: context.ipAddress,
      deviceInfo: context.deviceInfo,
      eventType: "REGISTERED",
      eventDescription: "A new INHERIX account was created.",
      riskLevel: "LOW",
    });

    // Return requiresMobileOtp so the frontend can redirect to the mobile verification page
    return {
      statusCode: 201,
      body: buildAuthEnvelope(
        "Registration successful. Please verify your mobile number and email.",
        {
          userId: user.id,
          email: user.email,
          mobile: user.mobile ?? null,
          role: user.role,
          status: user.status,
          isEmailVerified: user.isEmailVerified,
          requiresMobileOtp: Boolean(user.mobile),
        },
        context.requestId
      ),
    };
  }

  async function login(input: LoginInput, context: AuthRequestContext): Promise<AuthResponse> {
    if (!input.email.trim() || !input.password.trim()) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope("Email and password are required.", "VALIDATION_ERROR", context.requestId),
      };
    }

    const email = input.email.trim().toLowerCase();
    const user = await store.findUserByEmail(email);
    const rateLimited = await enforceRateLimit(
      store,
      ["LOGIN_FAILED"],
      context.ipAddress,
      new Date(Date.now() - loginRateLimitWindowMs),
      10,
      "Too many login attempts. Please try again later.",
      context.requestId,
      user?.id ?? null
    );

    if (rateLimited) {
      return rateLimited;
    }

    const invitationNextPath = buildInvitationAcceptPath(input.invitationToken);

    if (!user || user.status !== "ACTIVE") {
      await logAuthEvent(store, {
        userId: user?.id ?? null,
        role: user?.role ?? null,
        action: "LOGIN_FAILED",
        entityType: "user",
        entityId: user?.id ?? null,
        ipAddress: context.ipAddress,
        deviceInfo: context.deviceInfo,
        eventType: "LOGIN_FAILED",
        eventDescription: "Failed login attempt.",
        riskLevel: "MEDIUM",
      });

      return {
        statusCode: user?.status === "ACTIVE" ? 401 : 403,
        body: buildErrorEnvelope("Invalid email or password.", user?.status === "ACTIVE" ? "INVALID_CREDENTIALS" : "ACCOUNT_DISABLED", context.requestId),
      };
    }

    const matches = await verifyPassword(input.password, user.passwordHash);
    if (!matches) {
      await logAuthEvent(store, {
        userId: user.id,
        role: user.role,
        action: "LOGIN_FAILED",
        entityType: "user",
        entityId: user.id,
        ipAddress: context.ipAddress,
        deviceInfo: context.deviceInfo,
        eventType: "LOGIN_FAILED",
        eventDescription: "Failed login attempt.",
        riskLevel: "MEDIUM",
      });

      return {
        statusCode: 401,
        body: buildErrorEnvelope("Invalid email or password.", "INVALID_CREDENTIALS", context.requestId),
      };
    }

    if (!user.isEmailVerified && privilegedRoles.has(user.role)) {
      await logAuthEvent(store, {
        userId: user.id,
        role: user.role,
        action: "LOGIN_BLOCKED_EMAIL_UNVERIFIED",
        entityType: "user",
        entityId: user.id,
        ipAddress: context.ipAddress,
        deviceInfo: context.deviceInfo,
        eventType: "LOGIN_BLOCKED_EMAIL_UNVERIFIED",
        eventDescription: "Privileged sign-in blocked until email verification is complete.",
        riskLevel: "MEDIUM",
      });

      return {
        statusCode: 403,
        body: buildErrorEnvelope(
          "This privileged account must verify its email before signing in.",
          "EMAIL_VERIFICATION_REQUIRED",
          context.requestId
        ),
      };
    }

    if (user.mustResetPassword) {
      const sessionTokens = await issueSessionTokens(store, env, user, context);
      await store.touchLastLogin(user.id);

      await logAuthEvent(store, {
        userId: user.id,
        role: user.role,
        action: "PASSWORD_RESET_REQUIRED",
        entityType: "user",
        entityId: user.id,
        newValue: {
          email: user.email,
          role: user.role,
          mustResetPassword: true,
        },
        ipAddress: context.ipAddress,
        deviceInfo: context.deviceInfo,
        eventType: "PASSWORD_RESET_REQUIRED",
        eventDescription: "User must reset password before accessing the dashboard.",
        riskLevel: "MEDIUM",
      });

      return {
        statusCode: 200,
        refreshToken: sessionTokens.refreshToken,
        body: buildAuthEnvelope(
          "Password reset required.",
          {
            ...(await buildAuthenticatedUserPayload(
              { ...user, lastLoginAt: new Date().toISOString() },
              sessionTokens.accessToken,
              sessionTokens.sessionId,
              invitationNextPath
            )),
            passwordResetRequired: true,
            nextPath: "/onboarding/force-reset-password",
          },
          context.requestId
        ),
      };
    }

    if (!user.isMobileVerified && (user.role === "ADMIN" || user.role === "SUPER_ADMIN" || user.role === "VERIFICATION_OFFICER")) {
      return {
        statusCode: 202,
        body: buildAuthEnvelope(
          "Mobile verification required for this privileged account.",
          {
            requiresMobileVerification: true,
            email: user.email,
            mobile: user.mobile ?? null,
            role: user.role,
            nextPath: "/onboarding/verify-mobile",
          },
          context.requestId
        ),
      };
    }

    if (requiresPrivilegedMfa(user, env)) {
      let mfaChallengeCode: string | null = null;

      try {
        mfaChallengeCode = await issueMfaChallenge(store, emailService, smsService, logger, user, context, "EMAIL");
      } catch (error) {
        logger.warn("MFA challenge delivery failed", {
          userId: user.id,
          email: user.email,
          role: user.role,
          error: error instanceof Error ? error.message : String(error),
        });
      }

      await logAuthEvent(store, {
        userId: user.id,
        role: user.role,
        action: "MFA_CHALLENGE_SENT",
        entityType: "user",
        entityId: user.id,
        newValue: {
          email: user.email,
          role: user.role,
          privileged: privilegedRoles.has(user.role),
          mfaEnabled: user.mfaEnabled,
        },
        ipAddress: context.ipAddress,
        deviceInfo: context.deviceInfo,
        eventType: "MFA_CHALLENGE_SENT",
        eventDescription: "Privileged sign-in requires a verification code.",
        riskLevel: "LOW",
      });

      return {
        statusCode: 202,
        body: buildAuthEnvelope(
          "MFA verification required.",
          {
            mfaRequired: true,
            delivery: "EMAIL",
            email: user.email,
            role: user.role,
            nextPath: invitationNextPath ?? resolveDashboardLandingPath(user.role),
            ...(env.NODE_ENV !== "production" && mfaChallengeCode
              ? { mfaCodePreview: mfaChallengeCode }
              : {}),
          },
          context.requestId
        ),
      };
    }

    const sessionTokens = await issueSessionTokens(store, env, user, context);
    await store.touchLastLogin(user.id);

    const sessions = await store.listSessions(user.id);
    const currentSignature = buildSessionSignature({
      deviceInfo: context.deviceInfo,
      browserInfo: context.browserInfo,
      locationInfo: context.locationInfo,
    });
    const trustedDevice = sessions.find(
      (session) =>
        session.id !== sessionTokens.sessionId &&
        session.trustedAt &&
        !session.trustRevokedAt &&
        buildSessionSignature(session) === currentSignature
    );

    if (trustedDevice) {
      await store.trustSessionById(sessionTokens.sessionId, trustedDevice.trustLabel ?? context.deviceInfo ?? "Trusted device");
    } else if (sessions.some((session) => session.id !== sessionTokens.sessionId)) {
      await logAuthEvent(store, {
        userId: user.id,
        role: user.role,
        action: "SUSPICIOUS_LOGIN_DETECTED",
        entityType: "session",
        entityId: sessionTokens.sessionId,
        newValue: {
          ipAddress: context.ipAddress,
          browserInfo: context.browserInfo,
          deviceInfo: context.deviceInfo,
          locationInfo: context.locationInfo,
          reason: "New device or location detected.",
        },
        ipAddress: context.ipAddress,
        deviceInfo: context.deviceInfo,
        eventType: "SUSPICIOUS_LOGIN_DETECTED",
        eventDescription: "A new login was detected from a device that has not been trusted yet.",
        riskLevel: "HIGH",
      });
    }

    await logAuthEvent(store, {
      userId: user.id,
      role: user.role,
      action: "LOGIN_SUCCESS",
      entityType: "session",
      entityId: sessionTokens.sessionId,
      newValue: {
        ipAddress: context.ipAddress,
        browserInfo: context.browserInfo,
        deviceInfo: context.deviceInfo,
        locationInfo: context.locationInfo,
      },
      ipAddress: context.ipAddress,
      deviceInfo: context.deviceInfo,
      eventType: "LOGIN_SUCCESS",
      eventDescription: "User authenticated successfully.",
      riskLevel: "LOW",
    });

    return {
      statusCode: 200,
      refreshToken: sessionTokens.refreshToken,
      body: buildAuthEnvelope(
        "Login successful.",
        await buildAuthenticatedUserPayload(
          { ...user, lastLoginAt: new Date().toISOString() },
          sessionTokens.accessToken,
          sessionTokens.sessionId,
          invitationNextPath
        ),
        context.requestId
      ),
    };
  }

  async function verifyMfaChallenge(input: MfaVerifyInput, context: AuthRequestContext): Promise<AuthResponse> {
    if (!input.email.trim() || !input.code.trim()) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope("Email and verification code are required.", "VALIDATION_ERROR", context.requestId),
      };
    }

    const email = input.email.trim().toLowerCase();
    const user = await store.findUserByEmail(email);
    const rateLimited = await enforceRateLimit(
      store,
      ["MFA_CHALLENGE_FAILED"],
      context.ipAddress,
      new Date(Date.now() - loginRateLimitWindowMs),
      10,
      "Too many verification attempts. Please try again later.",
      context.requestId,
      user?.id ?? null
    );

    if (rateLimited) {
      return rateLimited;
    }

    const invitationNextPath = buildInvitationAcceptPath(input.invitationToken);
    if (!user || user.status !== "ACTIVE" || !requiresPrivilegedMfa(user, env)) {
      return {
        statusCode: 403,
        body: buildErrorEnvelope("This account cannot complete privileged sign-in.", "ACCOUNT_DISABLED", context.requestId),
      };
    }

    const tokenHash = sha256Hex(input.code.trim());
    const record = await store.findAuthToken(tokenHash, "MFA_CHALLENGE");
    let isCodeValid = Boolean(record && record.userId === user.id && !record.usedAt && new Date(record.expiresAt).getTime() > Date.now());

    if (!isCodeValid && user.mobile) {
      const smsCheck = await smsService.verifySmsOtp(user.mobile, input.code.trim());
      if (smsCheck.success) {
        isCodeValid = true;
      }
    }

    if (!isCodeValid) {
      await logAuthEvent(store, {
        userId: user.id,
        role: user.role,
        action: "MFA_CHALLENGE_FAILED",
        entityType: "user",
        entityId: user.id,
        ipAddress: context.ipAddress,
        deviceInfo: context.deviceInfo,
        eventType: "MFA_CHALLENGE_FAILED",
        eventDescription: "Invalid privileged sign-in code.",
        riskLevel: "MEDIUM",
      });

      return {
        statusCode: 401,
        body: buildErrorEnvelope("The verification code is invalid or has expired.", "INVALID_TOKEN", context.requestId),
      };
    }

    const sessionTokens = await issueSessionTokens(store, env, user, context);
    if (record) {
      await store.consumeAuthToken(record.id);
    }
    await store.touchLastLogin(user.id);

    await logAuthEvent(store, {
      userId: user.id,
      role: user.role,
      action: "MFA_CHALLENGE_VERIFIED",
      entityType: "session",
      entityId: sessionTokens.sessionId,
      newValue: {
        email: user.email,
        role: user.role,
        verified: true,
      },
      ipAddress: context.ipAddress,
      deviceInfo: context.deviceInfo,
      eventType: "MFA_CHALLENGE_VERIFIED",
      eventDescription: "Privileged sign-in code verified.",
      riskLevel: "LOW",
    });

    await logAuthEvent(store, {
      userId: user.id,
      role: user.role,
      action: "LOGIN_SUCCESS",
      entityType: "session",
      entityId: sessionTokens.sessionId,
      newValue: {
        ipAddress: context.ipAddress,
        browserInfo: context.browserInfo,
        deviceInfo: context.deviceInfo,
        locationInfo: context.locationInfo,
        privilegedMfa: true,
      },
      ipAddress: context.ipAddress,
      deviceInfo: context.deviceInfo,
      eventType: "LOGIN_SUCCESS",
      eventDescription: "User authenticated successfully after MFA.",
      riskLevel: "LOW",
    });

    return {
      statusCode: 200,
      refreshToken: sessionTokens.refreshToken,
      body: buildAuthEnvelope(
        "Login successful.",
        await buildAuthenticatedUserPayload(
          { ...user, lastLoginAt: new Date().toISOString() },
          sessionTokens.accessToken,
          sessionTokens.sessionId,
          invitationNextPath
        ),
        context.requestId
      ),
    };
  }

  async function refresh(request: IncomingMessage, context: AuthRequestContext): Promise<AuthResponse> {
    const rateLimited = await enforceRateLimit(
      store,
      ["TOKEN_REFRESHED"],
      context.ipAddress,
      new Date(Date.now() - refreshRateLimitWindowMs),
      30,
      "Too many token refresh attempts. Please try again later.",
      context.requestId
    );

    if (rateLimited) {
      return rateLimited;
    }

    const refreshToken = getCookieToken(request, env.AUTH_COOKIE_NAME);
    if (!refreshToken) {
      return {
        statusCode: 401,
        body: buildErrorEnvelope("Authentication is required.", "UNAUTHORIZED", context.requestId),
      };
    }

    const payload = validateRefreshToken(refreshToken, env);
    if (!payload) {
      return {
        statusCode: 401,
        body: buildErrorEnvelope("Authentication is required.", "UNAUTHORIZED", context.requestId),
      };
    }

    const session = await store.findSessionById(payload.sessionId ?? "");
    if (!session || !session.isActive || session.refreshTokenHash !== sha256Hex(refreshToken)) {
      if (session?.id) {
        await store.revokeSession(session.id);
      }

      await logAuthEvent(store, {
        userId: payload.sub ?? null,
        role: null,
        action: "TOKEN_REFRESHED",
        entityType: "session",
        entityId: payload.sessionId ?? null,
        ipAddress: context.ipAddress,
        deviceInfo: context.deviceInfo,
        eventType: "TOKEN_REFRESHED",
        eventDescription: "Invalid refresh token reuse detected.",
        riskLevel: "HIGH",
      });

      return {
        statusCode: 401,
        body: buildErrorEnvelope("Authentication is required.", "UNAUTHORIZED", context.requestId),
      };
    }

    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      await store.revokeSession(session.id);
      return {
        statusCode: 401,
        body: buildErrorEnvelope("Authentication is required.", "UNAUTHORIZED", context.requestId),
      };
    }

    const user = await store.findUserById(payload.sub ?? "");
    if (!user || user.status !== "ACTIVE") {
      return {
        statusCode: 403,
        body: buildErrorEnvelope("Account access is not available.", "ACCOUNT_DISABLED", context.requestId),
      };
    }

    const nextRefreshToken = createRefreshToken(user, session.id, env);
    const nextAccessToken = createAccessToken(user, session.id, env);
    await store.rotateSession(session.id, sha256Hex(nextRefreshToken), new Date(Date.now() + getRefreshTokenTtl(env)));

    await logAuthEvent(store, {
      userId: user.id,
      role: user.role,
      action: "TOKEN_REFRESHED",
      entityType: "session",
      entityId: session.id,
      ipAddress: context.ipAddress,
      deviceInfo: context.deviceInfo,
      eventType: "TOKEN_REFRESHED",
      eventDescription: "Access token rotated successfully.",
      riskLevel: "LOW",
    });

    return {
      statusCode: 200,
      refreshToken: nextRefreshToken,
      body: buildAuthEnvelope(
        "Token refreshed.",
        await buildAuthenticatedUserPayload(user, nextAccessToken),
        context.requestId
      ),
    };
  }

  async function logout(request: IncomingMessage, context: AuthRequestContext): Promise<AuthResponse> {
    const authenticated = await resolveSessionFromRequest(request, context, env, store);

    if (authenticated?.session) {
      await store.revokeSession(authenticated.session.id);
      await logAuthEvent(store, {
        userId: authenticated.user.id,
        role: authenticated.user.role,
        action: "LOGOUT",
        entityType: "session",
        entityId: authenticated.session.id,
        ipAddress: context.ipAddress,
        deviceInfo: context.deviceInfo,
        eventType: "LOGOUT",
        eventDescription: "User logged out.",
        riskLevel: "LOW",
      });
    } else {
      // Fallback 1: Decode (without verifying expiry) the bearer access token to get sessionId
      const bearerToken = getBearerToken(request);
      if (bearerToken) {
        const sessionId = decodeJwtSessionId(bearerToken);
        if (sessionId) {
          await store.revokeSession(sessionId);
        }
      }

      // Fallback 2: Decode (without verifying expiry) the refresh token cookie to get sessionId
      const refreshToken = getCookieToken(request, env.AUTH_COOKIE_NAME);
      if (refreshToken) {
        const sessionId = decodeJwtSessionId(refreshToken);
        if (sessionId) {
          await store.revokeSession(sessionId);
        }
      }
    }

    return {
      statusCode: 200,
      clearRefreshCookie: true,
      body: buildAuthEnvelope("Logged out successfully.", { nextPath: "/onboarding/login" }, context.requestId),
    };
  }

  async function me(request: IncomingMessage, context: AuthRequestContext): Promise<AuthResponse> {
    const authenticated = await resolveSessionFromRequest(request, context, env, store);

    if (!authenticated?.user) {
      return {
        statusCode: 401,
        body: buildErrorEnvelope("Authentication is required.", "UNAUTHORIZED", context.requestId),
      };
    }

    return {
      statusCode: 200,
      body: buildAuthEnvelope(
        "Authenticated user retrieved.",
        await buildAuthenticatedUserPayload(
          authenticated.user,
          authenticated.authenticatedBy === "refresh" ? authenticated.accessToken : undefined,
          authenticated.session?.id
        ),
        context.requestId
      ),
    };
  }

  async function forceResetPassword(input: ResetPasswordInput & { currentPassword?: string; mobileOtp?: string }, context: AuthRequestContext, request: IncomingMessage): Promise<AuthResponse> {
    if (!input.password.trim()) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope("New password is required.", "VALIDATION_ERROR", context.requestId),
      };
    }

    const authenticated = await resolveSessionFromRequest(request, context, env, store);
    if (!authenticated?.user) {
      return {
        statusCode: 401,
        body: buildErrorEnvelope("Authentication is required.", "UNAUTHORIZED", context.requestId),
      };
    }

    const user = authenticated.user;
    if (!user.mustResetPassword) {
      return {
        statusCode: 409,
        body: buildErrorEnvelope("This account does not require a password reset.", "PASSWORD_RESET_NOT_REQUIRED", context.requestId),
      };
    }

    // Require mobile OTP for force-reset if the user has a mobile number
    if (user.mobile) {
      const mobileOtp = (input.mobileOtp ?? "").trim();
      let otpVerified = Boolean(user.isMobileVerified);

      if (!otpVerified && mobileOtp) {
        const smsCheck = await smsService.verifySmsOtp(user.mobile, mobileOtp);
        if (smsCheck.success) {
          otpVerified = true;
          await store.updateUser(user.id, { isMobileVerified: true });
        }
      }

      if (!otpVerified && !mobileOtp) {
        return {
          statusCode: 400,
          body: buildErrorEnvelope(
            "A mobile OTP verification code is required to reset your password.",
            "MOBILE_OTP_REQUIRED",
            context.requestId
          ),
        };
      }

      if (!otpVerified) {
        await logAuthEvent(store, {
          userId: user.id,
          role: user.role,
          action: "FORCE_RESET_MOBILE_OTP_FAILED",
          entityType: "user",
          entityId: user.id,
          ipAddress: context.ipAddress,
          deviceInfo: context.deviceInfo,
          eventType: "FORCE_RESET_MOBILE_OTP_FAILED",
          eventDescription: "Mobile OTP failed during forced password reset.",
          riskLevel: "HIGH",
        });

        return {
          statusCode: 401,
          body: buildErrorEnvelope(
            "The mobile OTP code is invalid or has expired. Please request a new one.",
            "INVALID_MOBILE_OTP",
            context.requestId
          ),
        };
      }
    }

    const passwordViolations = passwordPolicyViolations(input.password);
    if (passwordViolations.length) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope(passwordViolations[0] ?? "Password policy failed.", "PASSWORD_POLICY_VIOLATION", context.requestId),
      };
    }

    const passwordHash = await hashPassword(input.password);
    await store.updateUser(user.id, { passwordHash, mustResetPassword: false });
    await store.revokeAllUserSessions(user.id, "Password reset completed");
    const sessionTokens = await issueSessionTokens(store, env, user, context);

    await logAuthEvent(store, {
      userId: user.id,
      role: user.role,
      action: "PASSWORD_RESET_COMPLETED",
      entityType: "user",
      entityId: user.id,
      newValue: { passwordUpdated: true, mustResetPassword: false, mobileOtpVerified: Boolean(user.mobile) },
      ipAddress: context.ipAddress,
      deviceInfo: context.deviceInfo,
      eventType: "PASSWORD_RESET_COMPLETED",
      eventDescription: "First-login password reset completed (mobile OTP verified).",
      riskLevel: "LOW",
    });

    return {
      statusCode: 200,
      refreshToken: sessionTokens.refreshToken,
      body: buildAuthEnvelope(
        "Password updated successfully.",
        { reset: true, nextPath: resolveDashboardLandingPath(user.role), passwordResetRequired: false },
        context.requestId
      ),
    };
  }

  async function sessions(request: IncomingMessage, context: AuthRequestContext): Promise<AuthResponse> {
    const authenticated = await resolveSessionFromRequest(request, context, env, store);
    if (!authenticated?.user) {
      return {
        statusCode: 401,
        body: buildErrorEnvelope("Authentication is required.", "UNAUTHORIZED", context.requestId),
      };
    }

    const sessions = await store.listActiveSessions(authenticated.user.id);
    return {
      statusCode: 200,
      body: buildAuthEnvelope(
        "Sessions retrieved.",
        {
          sessions,
        },
        context.requestId
      ),
    };
  }

  async function revokeSession(request: IncomingMessage, context: AuthRequestContext, sessionId: string): Promise<AuthResponse> {
    const authenticated = await resolveSessionFromRequest(request, context, env, store);
    if (!authenticated?.user) {
      return {
        statusCode: 401,
        body: buildErrorEnvelope("Authentication is required.", "UNAUTHORIZED", context.requestId),
      };
    }

    const target = await store.findSessionById(sessionId);
    if (!target || target.userId !== authenticated.user.id) {
      return {
        statusCode: 404,
        body: buildErrorEnvelope("Session not found.", "SESSION_NOT_FOUND", context.requestId),
      };
    }

    await store.revokeSession(sessionId);
    await logAuthEvent(store, {
      userId: authenticated.user.id,
      role: authenticated.user.role,
      action: "SESSION_REVOKED",
      entityType: "session",
      entityId: sessionId,
      ipAddress: context.ipAddress,
      deviceInfo: context.deviceInfo,
      eventType: "SESSION_REVOKED",
      eventDescription: "A session was revoked by the user.",
      riskLevel: "LOW",
    });

    return {
      statusCode: 200,
      body: buildAuthEnvelope("Session revoked.", { sessionId }, context.requestId),
    };
  }

  async function requestEmailVerification(
    request: IncomingMessage,
    input: VerificationRequestInput,
    context: AuthRequestContext
  ): Promise<AuthResponse> {
    if (!input.email && !request.headers.authorization && !request.headers.cookie) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope("An email address is required.", "VALIDATION_ERROR", context.requestId),
      };
    }

    const rateLimited = await enforceRateLimit(
      store,
      ["EMAIL_VERIFICATION_REQUESTED"],
      context.ipAddress,
      new Date(Date.now() - forgotPasswordRateLimitWindowMs),
      5,
      "Too many verification requests. Please try again later.",
      context.requestId
    );

    if (rateLimited) {
      return rateLimited;
    }

    let user: UserRecord | null = null;
    let email = input.email?.trim().toLowerCase() ?? "";

    const authenticated = await resolveSessionFromRequest(request, context, env, store);
    if (authenticated?.user) {
      user = authenticated.user;
      email = user.email;
    } else if (email) {
      user = await store.findUserByEmail(email);
    }

    if (user) {
      const token = randomToken(32);
      const otpCode = String(Math.floor(100000 + Math.random() * 900000));

      await Promise.all([
        store.createAuthToken({
          userId: user.id,
          tokenHash: sha256Hex(token),
          purpose: "EMAIL_VERIFICATION",
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
          metadata: { email: user.email, otpCode },
        }),
        store.createAuthToken({
          userId: user.id,
          tokenHash: sha256Hex(otpCode),
          purpose: "EMAIL_VERIFICATION",
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
          metadata: { email: user.email, verificationToken: token },
        }),
      ]);

      try {
        await emailService.sendVerificationEmail(user.email, token, user.fullName, otpCode);
      } catch (error) {
        logger.warn("Verification email delivery failed", {
          userId: user.id,
          email: user.email,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      await logAuthEvent(store, {
        userId: user.id,
        role: user.role,
        action: "EMAIL_VERIFICATION_REQUESTED",
        entityType: "user",
        entityId: user.id,
        ipAddress: context.ipAddress,
        deviceInfo: context.deviceInfo,
        eventType: "EMAIL_VERIFICATION_REQUESTED",
        eventDescription: "Verification email requested.",
        riskLevel: "LOW",
      });
    }

    return {
      statusCode: 200,
      body: buildAuthEnvelope(
        "If the email address exists, a verification link has been sent.",
        { email: email || null },
        context.requestId
      ),
    };
  }

  async function verifyEmail(input: VerifyEmailInput, context: AuthRequestContext): Promise<AuthResponse> {
    const rawToken = (input.token || input.code || "").trim();
    if (!rawToken) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope("The verification token or code is required.", "VALIDATION_ERROR", context.requestId),
      };
    }

    const tokenHash = sha256Hex(rawToken);
    const record = await store.findAuthToken(tokenHash, "EMAIL_VERIFICATION");

    if (!record || record.usedAt || new Date(record.expiresAt).getTime() <= Date.now()) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope("The verification code or link is invalid or has expired.", "INVALID_TOKEN", context.requestId),
      };
    }

    const userId = record.userId;
    const user = userId ? await store.findUserById(userId) : null;

    if (!user) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope("The verification link is invalid or has expired.", "INVALID_TOKEN", context.requestId),
      };
    }

    if (!user.isEmailVerified) {
      await store.updateUser(user.id, { isEmailVerified: true });
    }

    await store.consumeAuthToken(record.id);
    await logAuthEvent(store, {
      userId: user.id,
      role: user.role,
      action: "EMAIL_VERIFIED",
      entityType: "user",
      entityId: user.id,
      newValue: { isEmailVerified: true },
      ipAddress: context.ipAddress,
      deviceInfo: context.deviceInfo,
      eventType: "EMAIL_VERIFIED",
      eventDescription: "Email address verified.",
      riskLevel: "LOW",
    });

    return {
      statusCode: 200,
      body: buildAuthEnvelope("Email verified successfully.", { verified: true }, context.requestId),
    };
  }

  async function forgotPassword(input: ForgotPasswordInput, context: AuthRequestContext): Promise<AuthResponse> {
    if (!input.email.trim()) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope("Email is required.", "VALIDATION_ERROR", context.requestId),
      };
    }

    const rateLimited = await enforceRateLimit(
      store,
      ["PASSWORD_RESET_REQUESTED"],
      context.ipAddress,
      new Date(Date.now() - forgotPasswordRateLimitWindowMs),
      5,
      "Too many password reset requests. Please try again later.",
      context.requestId
    );

    if (rateLimited) {
      return rateLimited;
    }

    const email = input.email.trim().toLowerCase();
    const user = await store.findUserByEmail(email);

    let maskedMobile: string | null = null;

    if (user && user.status === "ACTIVE") {
      const token = randomToken(32);
      await store.createAuthToken({
        userId: user.id,
        tokenHash: sha256Hex(token),
        purpose: "PASSWORD_RESET",
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        metadata: { email: user.email },
      });

      try {
        await emailService.sendPasswordResetEmail(user.email, token, user.fullName);
      } catch (error) {
        logger.warn("Password reset email delivery failed", {
          userId: user.id,
          email: user.email,
          error: error instanceof Error ? error.message : String(error),
        });
      }

      // Also dispatch Twilio mobile OTP for the password reset gate
      if (user.mobile) {
        try {
          const smsResult = await smsService.sendSmsOtp(user.mobile);
          if (smsResult.success) {
            // Mask mobile for display: +91 XXXXX XX789 → show last 3 digits only
            const { formatted } = smsService.normalizeMobile(user.mobile);
            const digits = formatted.replace(/\D/g, "");
            maskedMobile = `+${digits.slice(0, 2)} XXXXX XX${digits.slice(-3)}`;
            logger.info(`Password reset SMS OTP dispatched to ${formatted}`);
          }
        } catch (error) {
          logger.warn("Password reset SMS OTP delivery via Twilio failed", {
            userId: user.id,
            mobile: user.mobile,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
    }

    await logAuthEvent(store, {
      userId: user?.id ?? null,
      role: user?.role ?? null,
      action: "PASSWORD_RESET_REQUESTED",
      entityType: "user",
      entityId: user?.id ?? null,
      ipAddress: context.ipAddress,
      deviceInfo: context.deviceInfo,
      eventType: "PASSWORD_RESET_REQUESTED",
      eventDescription: "Password reset requested via email link and mobile OTP.",
      riskLevel: "LOW",
    });

    return {
      statusCode: 200,
      body: buildAuthEnvelope(
        "If the email address exists, a password reset link has been sent.",
        {
          email,
          maskedMobile,
          hasMobileOtp: Boolean(maskedMobile),
        },
        context.requestId
      ),
    };
  }

  async function resetPassword(input: ResetPasswordInput & { mobileOtp?: string }, context: AuthRequestContext): Promise<AuthResponse> {
    if (!input.token.trim() || !input.password.trim()) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope("Reset token and password are required.", "VALIDATION_ERROR", context.requestId),
      };
    }

    const rateLimited = await enforceRateLimit(
      store,
      ["PASSWORD_RESET_COMPLETED"],
      context.ipAddress,
      new Date(Date.now() - forgotPasswordRateLimitWindowMs),
      10,
      "Too many password reset attempts. Please try again later.",
      context.requestId
    );

    if (rateLimited) {
      return rateLimited;
    }

    const passwordViolations = passwordPolicyViolations(input.password);
    if (passwordViolations.length) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope(passwordViolations[0] ?? "Password policy failed.", "PASSWORD_POLICY_VIOLATION", context.requestId),
      };
    }

    const tokenHash = sha256Hex(input.token);
    const record = await store.findAuthToken(tokenHash, "PASSWORD_RESET");
    if (!record || record.usedAt || new Date(record.expiresAt).getTime() <= Date.now()) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope("The reset link is invalid or has expired.", "INVALID_TOKEN", context.requestId),
      };
    }

    const user = record.userId ? await store.findUserById(record.userId) : null;
    if (!user) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope("The reset link is invalid or has expired.", "INVALID_TOKEN", context.requestId),
      };
    }

    // Validate mobile OTP if the user has a mobile number and an OTP was provided
    if (user.mobile) {
      const mobileOtp = (input.mobileOtp ?? "").trim();
      let otpVerified = Boolean(user.isMobileVerified);

      if (!otpVerified && mobileOtp) {
        const smsCheck = await smsService.verifySmsOtp(user.mobile, mobileOtp);
        if (smsCheck.success) {
          otpVerified = true;
          await store.updateUser(user.id, { isMobileVerified: true });
        }
      }

      if (!otpVerified && !mobileOtp) {
        return {
          statusCode: 400,
          body: buildErrorEnvelope(
            "A mobile OTP verification code is required to reset your password.",
            "MOBILE_OTP_REQUIRED",
            context.requestId
          ),
        };
      }

      if (!otpVerified) {
        await logAuthEvent(store, {
          userId: user.id,
          role: user.role,
          action: "PASSWORD_RESET_MOBILE_OTP_FAILED",
          entityType: "user",
          entityId: user.id,
          ipAddress: context.ipAddress,
          deviceInfo: context.deviceInfo,
          eventType: "PASSWORD_RESET_MOBILE_OTP_FAILED",
          eventDescription: "Mobile OTP verification failed during password reset.",
          riskLevel: "HIGH",
        });

        return {
          statusCode: 401,
          body: buildErrorEnvelope(
            "The mobile OTP code is invalid or has expired. Please request a new one.",
            "INVALID_MOBILE_OTP",
            context.requestId
          ),
        };
      }

      logger.info(`Mobile OTP verified for password reset. userId=${user.id}`);
    }

    const passwordHash = await hashPassword(input.password);
    await store.updateUser(user.id, { passwordHash });
    await store.revokeAllUserSessions(user.id);
    await store.consumeAuthToken(record.id);

    await logAuthEvent(store, {
      userId: user.id,
      role: user.role,
      action: "PASSWORD_RESET_COMPLETED",
      entityType: "user",
      entityId: user.id,
      newValue: { passwordUpdated: true, sessionsRevoked: true, mobileOtpVerified: Boolean(user.mobile) },
      ipAddress: context.ipAddress,
      deviceInfo: context.deviceInfo,
      eventType: "PASSWORD_RESET_COMPLETED",
      eventDescription: "Password reset completed and sessions revoked (mobile OTP verified).",
      riskLevel: "LOW",
    });

    return {
      statusCode: 200,
      body: buildAuthEnvelope("Password updated successfully.", { reset: true }, context.requestId),
    };
  }

  async function requestMfaOtp(
    input: { email: string; channel?: "EMAIL" | "SMS" },
    context: AuthRequestContext
  ): Promise<AuthResponse> {
    if (!input.email.trim()) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope("Email address is required.", "VALIDATION_ERROR", context.requestId),
      };
    }

    const email = input.email.trim().toLowerCase();
    const user = await store.findUserByEmail(email);
    if (!user || user.status !== "ACTIVE") {
      return {
        statusCode: 404,
        body: buildErrorEnvelope("Account not found or inactive.", "USER_NOT_FOUND", context.requestId),
      };
    }

    const channel = input.channel === "SMS" ? "SMS" : "EMAIL";
    const code = await issueMfaChallenge(store, emailService, smsService, logger, user, context, channel);

    return {
      statusCode: 200,
      body: buildAuthEnvelope(
        `Verification code dispatched via ${channel === "SMS" ? "Mobile SMS" : "Email"}.`,
        {
          channel,
          email: user.email,
          mobile: user.mobile,
          ...(env.NODE_ENV !== "production" ? { mfaCodePreview: code } : {}),
        },
        context.requestId
      ),
    };
  }

  async function requestSmsVerification(
    input: { mobile: string },
    context: AuthRequestContext
  ): Promise<AuthResponse> {
    const result = await smsService.sendSmsOtp(input.mobile);
    if (!result.success) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope(result.message, "SMS_DISPATCH_FAILED", context.requestId),
      };
    }
    return {
      statusCode: 200,
      body: buildAuthEnvelope(result.message, { dispatched: true }, context.requestId),
    };
  }

  async function verifySms(
    input: { mobile: string; code: string },
    context: AuthRequestContext
  ): Promise<AuthResponse> {
    const result = await smsService.verifySmsOtp(input.mobile, input.code);
    if (!result.success) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope(result.message, "INVALID_OTP", context.requestId),
      };
    }

    const { formatted } = smsService.normalizeMobile(input.mobile);
    const user = await store.findUserByMobile(formatted);
    if (user) {
      await store.updateUser(user.id, { isMobileVerified: true });
    }

    return {
      statusCode: 200,
      body: buildAuthEnvelope("Mobile OTP verified successfully.", { verified: true }, context.requestId),
    };
  }

  /**
   * requestMobileOtp — Send a Twilio OTP to a mobile number.
   * Accepts either a raw mobile number or resolves it from an email address.
   * Used for:
   *   - First-time account creation mobile verification
   *   - Password reset mobile OTP gate
   *   - Force-reset password mobile OTP gate
   */
  async function requestMobileOtp(
    input: { mobile?: string; email?: string },
    context: AuthRequestContext
  ): Promise<AuthResponse> {
    const rateLimited = await enforceRateLimit(
      store,
      ["MOBILE_OTP_SENT"],
      context.ipAddress,
      new Date(Date.now() - forgotPasswordRateLimitWindowMs),
      5,
      "Too many OTP requests. Please wait before trying again.",
      context.requestId
    );

    if (rateLimited) {
      return rateLimited;
    }

    let mobile = (input.mobile ?? "").trim();

    // Resolve mobile from email if not directly provided
    if (!mobile && input.email) {
      const email = input.email.trim().toLowerCase();
      const user = await store.findUserByEmail(email);
      if (user?.mobile) {
        mobile = user.mobile;
      }
    }

    if (!mobile) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope(
          "A mobile number is required to send an OTP.",
          "MOBILE_REQUIRED",
          context.requestId
        ),
      };
    }

    const result = await smsService.sendSmsOtp(mobile);
    if (!result.success) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope(result.message, "SMS_DISPATCH_FAILED", context.requestId),
      };
    }

    // Return masked mobile for display
    const { formatted } = smsService.normalizeMobile(mobile);
    const digits = formatted.replace(/\D/g, "");
    const maskedMobile = `+${digits.slice(0, 2)} XXXXX XX${digits.slice(-3)}`;

    await logAuthEvent(store, {
      userId: null,
      role: null,
      action: "MOBILE_OTP_SENT",
      entityType: "user",
      entityId: null,
      ipAddress: context.ipAddress,
      deviceInfo: context.deviceInfo,
      eventType: "MOBILE_OTP_SENT",
      eventDescription: "Mobile OTP dispatched via Twilio Verify.",
      riskLevel: "LOW",
    });

    return {
      statusCode: 200,
      body: buildAuthEnvelope(
        "OTP sent to your mobile number.",
        { dispatched: true, maskedMobile },
        context.requestId
      ),
    };
  }

  /**
   * verifyMobileOtp — Verify a Twilio OTP code against a mobile number.
   * Accepts mobile directly, or resolves it from an email address.
   * On success, marks the user's mobile as verified in the database.
   */
  async function verifyMobileOtp(
    input: { mobile?: string; email?: string; code: string },
    context: AuthRequestContext
  ): Promise<AuthResponse> {
    const code = (input.code ?? "").trim();
    if (!code) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope("The OTP code is required.", "VALIDATION_ERROR", context.requestId),
      };
    }

    let mobile = (input.mobile ?? "").trim();
    let user: UserRecord | null = null;

    // Resolve mobile from email if not directly provided
    if (!mobile && input.email) {
      const email = input.email.trim().toLowerCase();
      user = await store.findUserByEmail(email);
      if (user?.mobile) {
        mobile = user.mobile;
      }
    }

    if (!mobile) {
      return {
        statusCode: 400,
        body: buildErrorEnvelope(
          "A mobile number is required to verify the OTP.",
          "MOBILE_REQUIRED",
          context.requestId
        ),
      };
    }

    const result = await smsService.verifySmsOtp(mobile, code);
    if (!result.success) {
      await logAuthEvent(store, {
        userId: user?.id ?? null,
        role: user?.role ?? null,
        action: "MOBILE_OTP_FAILED",
        entityType: "user",
        entityId: user?.id ?? null,
        ipAddress: context.ipAddress,
        deviceInfo: context.deviceInfo,
        eventType: "MOBILE_OTP_FAILED",
        eventDescription: "Mobile OTP verification failed.",
        riskLevel: "MEDIUM",
      });

      return {
        statusCode: 401,
        body: buildErrorEnvelope(
          "The OTP code is invalid or has expired. Please request a new code.",
          "INVALID_MOBILE_OTP",
          context.requestId
        ),
      };
    }

    // Mark the user's mobile as verified
    if (!user && mobile) {
      const { formatted } = smsService.normalizeMobile(mobile);
      user = await store.findUserByMobile(formatted);
    }

    if (user && !user.isMobileVerified) {
      await store.updateUser(user.id, { isMobileVerified: true });
    }

    await logAuthEvent(store, {
      userId: user?.id ?? null,
      role: user?.role ?? null,
      action: "MOBILE_OTP_VERIFIED",
      entityType: "user",
      entityId: user?.id ?? null,
      newValue: { isMobileVerified: true },
      ipAddress: context.ipAddress,
      deviceInfo: context.deviceInfo,
      eventType: "MOBILE_OTP_VERIFIED",
      eventDescription: "Mobile OTP verified successfully via Twilio.",
      riskLevel: "LOW",
    });

    return {
      statusCode: 200,
      body: buildAuthEnvelope(
        "Mobile number verified successfully.",
        { verified: true },
        context.requestId
      ),
    };
  }

  return {
    register,
    login,
    verifyMfaChallenge,
    requestMfaOtp,
    requestMobileOtp,
    verifyMobileOtp,
    requestSmsVerification,
    verifySms,
    refresh,
    logout,
    me,
    sessions,
    revokeSession,
    requestEmailVerification,
    verifyEmail,
    forgotPassword,
    resetPassword,
    forceResetPassword,
    getAuthSnapshot: async (request: IncomingMessage, context: AuthRequestContext) => resolveSessionFromRequest(request, context, env, store),
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
