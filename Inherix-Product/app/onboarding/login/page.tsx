"use client";

import { useState, useRef, useEffect } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import {
  Eye, EyeOff, Lock, Mail, PhoneCall, ShieldCheck,
  MessageSquare, ArrowRight, RefreshCw
} from "lucide-react";

import BrandHeader from "@/components/onboarding/BrandHeader";
import { Button } from "@/components/inherix/button";
import { Input } from "@/components/inherix/input";
import { BackendApiError } from "@/lib/backend-api";
import { backendJsonFetch, setAccessToken } from "@/lib/auth-state";
import { loadNomineeInvitationContext } from "@/lib/nominees";
import OnboardingShell from "@/components/onboarding/OnboardingShell";

function resolveSafeRedirectPath(
  role: string | undefined,
  invitationToken: string | null,
  nextPath: string | null,
  backendNextPath: string | undefined
) {
  const normalizedRole = (role || "CUSTOMER").toUpperCase();

  if (normalizedRole === "CUSTOMER") {
    // Customers must never land on NOMINEE or ADMIN-only routes
    if (
      nextPath &&
      !nextPath.startsWith("/onboarding/accept-invitation") &&
      !nextPath.startsWith("/dashboard/released-documents") &&
      !nextPath.startsWith("/dashboard/admin") &&
      !nextPath.startsWith("/dashboard/emergency/verification")
    ) {
      return nextPath;
    }
    return "/dashboard";
  }

  if (normalizedRole === "NOMINEE") {
    if (invitationToken) {
      return `/onboarding/accept-invitation?token=${encodeURIComponent(invitationToken)}`;
    }
    if (
      nextPath &&
      (nextPath.startsWith("/onboarding/accept-invitation") ||
        nextPath.startsWith("/dashboard/released-documents") ||
        nextPath.startsWith("/dashboard/connections"))
    ) {
      return nextPath;
    }
    return backendNextPath || "/dashboard/released-documents";
  }

  if (normalizedRole === "VERIFICATION_OFFICER") {
    return backendNextPath || "/dashboard/emergency/verification";
  }

  if (normalizedRole === "ADMIN" || normalizedRole === "SUPER_ADMIN") {
    return backendNextPath || "/dashboard/admin";
  }

  return backendNextPath || "/dashboard";
}

export default function LoginScreen() {
  const [search] = useState(() => (typeof window !== "undefined" ? window.location.search : ""));
  const [email, setEmail] = useState(() =>
    typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("email") ?? "" : ""
  );
  const [password, setPassword] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [mfaRequired, setMfaRequired] = useState(false);
  const [otpChannel, setOtpChannel] = useState<"EMAIL" | "SMS">("EMAIL");
  const [otpSentTo, setOtpSentTo] = useState(""); // tracks where OTP was sent
  const [smsRequesting, setSmsRequesting] = useState(false);
  const [smsNotice, setSmsNotice] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<"email" | "password" | "verificationCode", string>>>({});
  const [touched, setTouched] = useState<Partial<Record<"email" | "password" | "verificationCode", boolean>>>({});
  const [invitationContext, setInvitationContext] = useState<{
    fullName: string;
    email: string | null;
    expiresAt: string | null;
    isExpired: boolean;
    invitationStatus: string;
  } | null>(null);

  const otpInputRef = useRef<HTMLInputElement>(null);

  const searchParams = new URLSearchParams(search);
  const loginMode = searchParams.get("mode");
  const nextPath = searchParams.get("next");
  const invitationTokenFromNext = nextPath?.includes("/onboarding/accept-invitation")
    ? new URLSearchParams((nextPath?.split("?")[1] ?? "")).get("token")
    : null;
  const invitationTokenFromQuery = searchParams.get("token");
  const invitationToken = (invitationTokenFromNext ?? invitationTokenFromQuery)?.trim() || null;
  const invitationFlowActive = Boolean(
    invitationToken &&
    (loginMode === "nominee" ||
      Boolean(invitationTokenFromQuery) ||
      Boolean(invitationTokenFromNext) ||
      nextPath?.startsWith("/onboarding/accept-invitation"))
  );

  useEffect(() => {
    if (error && typeof window !== "undefined") {
      const el = document.getElementById("login-error-banner");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  }, [error]);

  // Focus OTP input when MFA step appears
  useEffect(() => {
    if (mfaRequired) {
      setTimeout(() => otpInputRef.current?.focus(), 150);
    }
  }, [mfaRequired]);

  useEffect(() => {
    if (!invitationToken) {
      setInvitationContext(null);
      return;
    }

    let cancelled = false;

    const loadInvitationContext = async () => {
      try {
        const payload = await loadNomineeInvitationContext(invitationToken);
        if (cancelled) return;
        setInvitationContext(payload.invitation);
        if (payload.invitation.email && !email) {
          setEmail(payload.invitation.email);
        }
      } catch {
        if (!cancelled) setInvitationContext(null);
      }
    };

    void loadInvitationContext();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invitationToken]);

  const validateField = (
    field: "email" | "password" | "verificationCode",
    value: string,
    currentMfaRequired = mfaRequired
  ) => {
    if (field === "email") {
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? "" : "Enter a valid email address.";
    }
    if (field === "password") {
      return value.trim() ? "" : "Password is required.";
    }
    const normalized = value.replace(/\D/g, "");
    return currentMfaRequired && normalized.length === 6 ? "" : "Enter the 6-digit verification code.";
  };

  const validateForm = () => {
    const nextErrors: Partial<Record<"email" | "password" | "verificationCode", string>> = {
      email: validateField("email", email),
      password: mfaRequired ? undefined : validateField("password", password),
      verificationCode: mfaRequired ? validateField("verificationCode", verificationCode) : undefined,
    };
    for (const key of Object.keys(nextErrors) as Array<"email" | "password" | "verificationCode">) {
      if (!nextErrors[key]) delete nextErrors[key];
    }
    setFieldErrors(nextErrors);
    setTouched({ email: true, password: true, verificationCode: true });
    return nextErrors;
  };

  const handleChange = (field: "email" | "password" | "verificationCode", value: string) => {
    if (field === "email") setEmail(value);
    if (field === "password") setPassword(value);
    if (field === "verificationCode") setVerificationCode(value.replace(/\D/g, "").slice(0, 6));

    const nextErrors = { ...fieldErrors };
    nextErrors[field] = validateField(field, value) || undefined;
    setFieldErrors(nextErrors);
  };

  const handleBlur = (field: "email" | "password" | "verificationCode") => {
    setTouched((current) => ({ ...current, [field]: true }));
    const value = field === "email" ? email : field === "password" ? password : verificationCode;
    setFieldErrors((current) => ({
      ...current,
      [field]: validateField(field, value) || undefined,
    }));
  };

  const requestSmsOtp = async () => {
    setSmsRequesting(true);
    setSmsNotice("");
    setError("");
    try {
      const res = await backendJsonFetch("/auth/mfa/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, channel: "SMS" }),
      });
      const p = await res.json().catch(() => null);
      if (!res.ok) {
        setError(p?.message || "Failed to send SMS OTP. Please try again.");
        return;
      }
      setOtpChannel("SMS");
      setSmsNotice(p?.message || "OTP code sent to your registered mobile number via SMS.");
      setVerificationCode("");
      setTimeout(() => otpInputRef.current?.focus(), 100);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to request SMS OTP.");
    } finally {
      setSmsRequesting(false);
    }
  };

  const requestEmailOtp = async () => {
    setSmsRequesting(true);
    setSmsNotice("");
    setError("");
    try {
      const res = await backendJsonFetch("/auth/mfa/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, channel: "EMAIL" }),
      });
      const p = await res.json().catch(() => null);
      if (!res.ok) {
        setError(p?.message || "Failed to resend Email OTP. Please try again.");
        return;
      }
      setOtpChannel("EMAIL");
      setSmsNotice(p?.message || "A new OTP code was sent to your email address.");
      setVerificationCode("");
      setTimeout(() => otpInputRef.current?.focus(), 100);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to resend Email OTP.");
    } finally {
      setSmsRequesting(false);
    }
  };

  const createAccountHref = (() => {
    if (!invitationFlowActive || !invitationToken) return "/onboarding/create-account";
    const params = new URLSearchParams();
    params.set("token", invitationToken);
    if (email.trim()) params.set("email", email.trim());
    params.set("next", `/onboarding/accept-invitation?token=${encodeURIComponent(invitationToken)}`);
    return `/onboarding/create-account?${params.toString()}`;
  })();

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    const validation = validateForm();
    if (Object.keys(validation).length > 0) {
      setError("Please fix the highlighted fields.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = mfaRequired ? "/auth/mfa/verify" : "/auth/login";
      const body = mfaRequired
        ? { email, code: verificationCode, invitationToken }
        : { email, password, invitationToken };

      const response = await backendJsonFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const payload = await response.json().catch(() => null);

      // Admin/Officer requires mobile verification first
      if (response.status === 202 && payload?.data?.requiresMobileVerification) {
        const userEmail = payload.data.email || email;
        const userMobile = payload.data.mobile || "";
        window.location.assign(
          `/onboarding/verify-mobile?email=${encodeURIComponent(userEmail)}&mobile=${encodeURIComponent(userMobile)}`
        );
        return;
      }

      // MFA step — email OTP was sent automatically by backend
      if (response.status === 202 && payload?.data?.mfaRequired) {
        setOtpChannel("EMAIL");
        setOtpSentTo(email);
        setSmsNotice("");
        setMfaRequired(true);
        setVerificationCode("");
        setError("");
        return;
      }

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          setError(
            payload?.message ??
            (mfaRequired
              ? "Invalid verification code. Please check and try again."
              : invitationFlowActive
              ? "This invitation may need a new account. Use the create account option below."
              : "Invalid email or password.")
          );
          return;
        }
        if (response.status === 503 && payload?.errorCode === "DATABASE_UNAVAILABLE") {
          setError("The backend cannot reach the database right now. Please try again in a moment.");
          return;
        }
        setError(payload?.message ?? "Unable to sign in right now. Please try again.");
        return;
      }

      const accessToken = payload?.data?.accessToken;
      if (typeof accessToken === "string") setAccessToken(accessToken);

      const userRole = payload?.data?.user?.role;
      const sessionNextPath = resolveSafeRedirectPath(userRole, invitationToken, nextPath, payload?.data?.nextPath);
      window.location.assign(sessionNextPath);
    } catch (loginError) {
      if (loginError instanceof BackendApiError) {
        if (loginError.statusCode === 503 && loginError.errorCode === "DATABASE_UNAVAILABLE") {
          setError("The backend cannot reach the database right now.");
          return;
        }
        setError(loginError.message);
        return;
      }
      setError("The backend is not reachable right now. Make sure the backend and database are running.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <OnboardingShell
      badge="Welcome back"
      title="A secure sign-in for your continuity workspace."
      subtitle="Access your saved records, trusted contacts, and release settings with a clean, trusted login flow."
      highlight="Your information is encrypted and accessible only through a structured release process."
      primaryImage={{
        src: "/onboarding-showcase/login-hero.jpg",
        alt: "Secure vault and digital lock concept",
        caption: "Secure access",
      }}
    >
      <div className="flex flex-col gap-8 sm:gap-10">
        <BrandHeader />

        <div className="w-full max-w-[520px] space-y-6">
          {/* Page header */}
          <div className="space-y-2">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[#163B8B]">Welcome back</p>
            <h2 className="text-[clamp(2rem,3.5vw,3.2rem)] font-black leading-[0.98] tracking-tight text-[#0F172A]">
              {mfaRequired ? "Verify your identity." : "Sign in to your continuity workspace."}
            </h2>
            <p className="max-w-[50ch] text-[15px] leading-7 text-slate-500">
              {mfaRequired
                ? otpChannel === "SMS"
                  ? "A 6-digit code was sent to your registered mobile number."
                  : "A 6-digit verification code was sent to your email address."
                : "Access your family records, trusted contacts, and release settings."}
            </p>
          </div>

          {/* Invitation badge */}
          {invitationFlowActive && !mfaRequired ? (
            <div className="rounded-2xl border border-[#C7D2FE] bg-[#EEF4FF] p-4">
              <div className="flex items-center gap-2 text-[#163B8B]">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span className="text-xs font-bold uppercase tracking-wider">Nominee Invitation Active</span>
              </div>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                {invitationContext
                  ? `Sign in as nominee ${invitationContext.fullName}${invitationContext.email ? ` (${invitationContext.email})` : ""}.`
                  : "Sign in with your invited email to accept your nominee invitation."}
              </p>
            </div>
          ) : null}

          {/* MFA Email OTP sent notice */}
          {mfaRequired && !error ? (
            <div className="rounded-2xl border border-[#C7D2FE] bg-[#EEF4FF] p-4 shadow-sm flex items-start gap-3">
              {otpChannel === "SMS" ? (
                <PhoneCall className="h-5 w-5 text-[#163B8B] shrink-0 mt-0.5" />
              ) : (
                <Mail className="h-5 w-5 text-[#163B8B] shrink-0 mt-0.5" />
              )}
              <div>
                <p className="text-sm font-bold text-[#0F172A]">
                  {otpChannel === "SMS" ? "SMS OTP Sent" : "Email OTP Sent"}
                </p>
                <p className="text-sm text-slate-600 mt-0.5">
                  {otpChannel === "SMS"
                    ? "Check your registered mobile number for the 6-digit code."
                    : `Check your inbox at ${otpSentTo || email} for the 6-digit code.`}
                </p>
              </div>
            </div>
          ) : null}

          {/* SMS switch success notice */}
          {smsNotice && !error ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 flex items-start gap-2 text-emerald-800">
              <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
              <p className="text-sm font-medium">{smsNotice}</p>
            </div>
          ) : null}

          {/* Error banner */}
          {error ? (
            <div
              id="login-error-banner"
              className="scroll-mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 shadow-sm flex items-start gap-3"
            >
              <Lock className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-red-900">Sign-in Issue</p>
                <p className="text-sm text-red-700 mt-0.5">{error}</p>
              </div>
            </div>
          ) : null}

          {/* Login form */}
          <form className="space-y-4" onSubmit={onSubmit}>

            {/* Email field — always visible */}
            <div>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  type="email"
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => handleChange("email", e.target.value)}
                  onBlur={() => handleBlur("email")}
                  className="pl-11 h-[52px] text-sm"
                  disabled={submitting || (mfaRequired && Boolean(email))}
                  autoComplete="email"
                />
              </div>
              {touched.email && fieldErrors.email ? (
                <p className="mt-1.5 text-xs font-medium text-red-600">{fieldErrors.email}</p>
              ) : null}
            </div>

            {/* Password field — credential step only */}
            {!mfaRequired ? (
              <div>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder="Password"
                    value={password}
                    onChange={(e) => handleChange("password", e.target.value)}
                    onBlur={() => handleBlur("password")}
                    className="pl-11 pr-12 h-[52px] text-sm"
                    disabled={submitting}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-[#163B8B]"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {touched.password && fieldErrors.password ? (
                  <p className="mt-1.5 text-xs font-medium text-red-600">{fieldErrors.password}</p>
                ) : null}
              </div>
            ) : null}

            {/* MFA OTP step */}
            {mfaRequired ? (
              <div className="space-y-4">
                {/* OTP input */}
                <div>
                  <div className="relative">
                    <ShieldCheck className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      ref={otpInputRef}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder={`6-digit ${otpChannel === "SMS" ? "SMS" : "email"} verification code`}
                      value={verificationCode}
                      onChange={(e) => handleChange("verificationCode", e.target.value)}
                      onBlur={() => handleBlur("verificationCode")}
                      className="pl-11 h-[52px] text-sm tracking-widest"
                      disabled={submitting}
                    />
                  </div>
                  {touched.verificationCode && fieldErrors.verificationCode ? (
                    <p className="mt-1.5 text-xs font-medium text-red-600">{fieldErrors.verificationCode}</p>
                  ) : null}
                </div>

                {/* OTP channel switcher — clean, professional, subtle */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">
                    Code delivery options
                  </p>

                  {/* Resend email OTP */}
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2 text-slate-600">
                      <Mail className="h-4 w-4 text-[#163B8B] shrink-0" />
                      <span className="text-sm font-medium">
                        {otpChannel === "EMAIL" ? "Sent via email" : "Resend to email instead"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void requestEmailOtp()}
                      disabled={smsRequesting || submitting}
                      className="flex items-center gap-1.5 text-xs font-bold text-[#163B8B] hover:text-[#1E40AF] disabled:opacity-50 transition"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${smsRequesting && otpChannel === "EMAIL" ? "animate-spin" : ""}`} />
                      Resend
                    </button>
                  </div>

                  <div className="h-px bg-slate-200" />

                  {/* Switch to SMS OTP */}
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2 text-slate-600">
                      <PhoneCall className="h-4 w-4 text-slate-400 shrink-0" />
                      <span className="text-sm font-medium text-slate-500">
                        {otpChannel === "SMS" ? "Code sent via SMS" : "Prefer to use your phone instead?"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void requestSmsOtp()}
                      disabled={smsRequesting || submitting || otpChannel === "SMS"}
                      className="flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#163B8B] disabled:opacity-40 disabled:cursor-default transition"
                    >
                      {smsRequesting && otpChannel !== "SMS" ? (
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <MessageSquare className="h-3.5 w-3.5" />
                      )}
                      {otpChannel === "SMS" ? "SMS sent ✓" : "Send SMS code"}
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {/* Forgot password / Back to password links */}
            <div className="flex items-center justify-between gap-3">
              {!mfaRequired ? (
                <Link
                  href="/onboarding/forgot-password"
                  className="text-sm font-medium text-[#2453A6] hover:underline"
                >
                  Forgot password?
                </Link>
              ) : (
                <button
                  type="button"
                  className="text-sm font-medium text-slate-500 hover:text-slate-800 transition flex items-center gap-1"
                  onClick={() => {
                    setMfaRequired(false);
                    setVerificationCode("");
                    setOtpChannel("EMAIL");
                    setSmsNotice("");
                    setError("");
                    setFieldErrors((c) => ({ ...c, verificationCode: undefined }));
                  }}
                >
                  ← Use password instead
                </button>
              )}
            </div>

            {/* Submit */}
            <Button
              type="submit"
              className="flex h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl text-base font-bold"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  {mfaRequired ? "Verifying…" : "Signing in…"}
                </>
              ) : (
                <>
                  <ShieldCheck className="h-5 w-5" />
                  {mfaRequired ? "Verify & Sign In" : "Sign In"}
                  {!mfaRequired && <ArrowRight className="h-4 w-4 ml-auto" />}
                </>
              )}
            </Button>
          </form>

          {/* Register link */}
          {!mfaRequired ? (
            <div className="text-sm text-slate-500">
              Don&apos;t have an account?{" "}
              <Link href={createAccountHref} className="font-semibold text-[#2453A6] hover:text-[#1E40AF] transition">
                Create Account
              </Link>
            </div>
          ) : null}

          {/* Nominee invitation create account card */}
          {invitationFlowActive && !mfaRequired ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-2">
              <p className="text-sm font-semibold text-slate-800">No account yet?</p>
              <p className="text-sm leading-6 text-slate-500">
                Create the invited nominee account, verify it, then sign in here to complete the invitation.
              </p>
              <div className="pt-1">
                <Link
                  href={createAccountHref}
                  className="inline-flex items-center gap-2 h-10 rounded-xl bg-[#163B8B] px-4 text-sm font-bold text-white hover:bg-[#12306f] transition"
                >
                  Create invited account
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ) : null}

          {/* Trust badge */}
          <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white/70 p-4 shadow-sm">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#163B8B]" />
            <p className="text-sm leading-6 text-slate-500">
              Your information is encrypted and accessible only through a structured release process.
            </p>
          </div>
        </div>
      </div>
    </OnboardingShell>
  );
}
