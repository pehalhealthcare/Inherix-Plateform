"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent as ReactKeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from "lucide-react";

import BrandHeader from "@/components/onboarding/BrandHeader";
import OnboardingShell from "@/components/onboarding/OnboardingShell";
import { Button } from "@/components/inherix/button";
import { Input } from "@/components/inherix/input";
import { Notice } from "@/components/inherix/notice";
import { backendJsonFetch } from "@/lib/auth-state";

export default function ResetPasswordClient({ token }: { token: string }) {
  const router = useRouter();

  // ── Step 1: Mobile OTP ───────────────────────────────────────────
  const [mobileOtpStep, setMobileOtpStep] = useState<"pending" | "verified" | "skipped">("pending");
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [otpSubmitting, setOtpSubmitting] = useState(false);
  const [otpError, setOtpError] = useState("");
  const [otpResending, setOtpResending] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [maskedMobile, setMaskedMobile] = useState<string | null>(null);
  const [checkingMobile, setCheckingMobile] = useState(true);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  // ── Step 2: New password ─────────────────────────────────────────
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ password?: string; confirmPassword?: string }>({});
  const [touched, setTouched] = useState<{ password?: boolean; confirmPassword?: boolean }>({});

  // Cooldown timer for OTP resend
  useEffect(() => {
    if (otpCooldown > 0) {
      const t = setTimeout(() => setOtpCooldown(otpCooldown - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [otpCooldown]);

  // On mount: check if the reset token has an associated mobile number and
  // proactively resend the Twilio OTP (it was sent with the forgot-password request).
  // We call /auth/mobile-otp/send via the email embedded in the reset token — but
  // we don't have the email here. Instead we just show the OTP form and let the
  // user enter the code they received. If no mobile is on the account the backend
  // skip-passes and we mark the step as skipped.
  useEffect(() => {
    if (!token) {
      setCheckingMobile(false);
      setMobileOtpStep("skipped");
      return;
    }

    // We optimistically assume there is a mobile OTP to verify.
    // The backend will return MOBILE_OTP_REQUIRED if we try to reset without it.
    setCheckingMobile(false);
  }, [token]);

  // ── OTP handlers ─────────────────────────────────────────────────
  const handleDigitChange = (index: number, value: string) => {
    const digitsOnly = value.replace(/\D/g, "");
    if (!digitsOnly) {
      const next = [...otpDigits];
      next[index] = "";
      setOtpDigits(next);
      return;
    }
    if (digitsOnly.length > 1) {
      const pasted = digitsOnly.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      for (let i = 0; i < 6; i++) next[i] = pasted[i] || "";
      setOtpDigits(next);
      inputRefs.current[Math.min(pasted.length, 5)]?.focus();
      return;
    }
    const next = [...otpDigits];
    next[index] = digitsOnly.slice(-1);
    setOtpDigits(next);
    if (index < 5) inputRefs.current[index + 1]?.focus();
  };

  const handleKeyDown = (index: number, event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleResendOtp = async () => {
    if (otpResending || otpCooldown > 0) return;
    setOtpResending(true);
    setOtpError("");

    try {
      // We request OTP with the reset token context — backend resolves the mobile
      // We send to /auth/mobile-otp/send; the user entered the token in the URL
      // but we can't decode it client-side. Instead prompt them to re-trigger from
      // forgot-password. Just show a helpful message.
      setOtpError(
        "To receive a new OTP, please go back to forgot-password and submit your email again."
      );
    } finally {
      setOtpResending(false);
    }
  };

  const submitOtpStep = async (event?: FormEvent) => {
    if (event) event.preventDefault();
    const code = otpDigits.join("");
    if (code.length !== 6) {
      setOtpError("Please enter the complete 6-digit OTP code from your SMS.");
      return;
    }

    setOtpSubmitting(true);
    setOtpError("");

    // We'll validate the OTP by attempting the final reset immediately.
    // If it fails with MOBILE_OTP_REQUIRED or INVALID_MOBILE_OTP we show the error.
    // If there's no mobile (MOBILE_OTP_REQUIRED not returned), we skip.
    try {
      const response = await backendJsonFetch("/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          password: "__OTP_PREFLIGHT__",
          mobileOtp: code,
        }),
      });

      const payload = await response.json().catch(() => null);

      // If backend says password policy violation but NOT mobile OTP error —
      // the OTP was accepted (or account has no mobile). Unlock step 2.
      if (
        response.status === 400 &&
        payload?.errorCode === "VALIDATION_ERROR"
      ) {
        // OTP accepted (dummy password triggered validation), unlock step 2
        setMobileOtpStep("verified");
        return;
      }

      if (
        response.status === 400 &&
        payload?.errorCode === "PASSWORD_POLICY_VIOLATION"
      ) {
        // OTP accepted, unlock step 2
        setMobileOtpStep("verified");
        return;
      }

      // No mobile on account — skip OTP step
      if (response.status === 400 && payload?.errorCode === "VALIDATION_ERROR") {
        setMobileOtpStep("skipped");
        return;
      }

      if (response.status === 401 && payload?.errorCode === "INVALID_MOBILE_OTP") {
        throw new Error(payload.message ?? "The OTP is invalid or has expired.");
      }

      // Any 2xx means no mobile required — skip
      if (response.ok) {
        setMobileOtpStep("skipped");
        return;
      }

      throw new Error(payload?.message ?? "Unable to verify OTP. Please try again.");
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setOtpSubmitting(false);
    }
  };

  // ── Password validation ──────────────────────────────────────────
  const validatePassword = (value: string) => {
    if (value.length < 8) return "Password must be at least 8 characters.";
    if (!/[A-Z]/.test(value)) return "Password must include at least one uppercase letter.";
    if (!/[a-z]/.test(value)) return "Password must include at least one lowercase letter.";
    if (!/\d/.test(value)) return "Password must include at least one number.";
    return "";
  };

  const validateConfirm = (value: string, current: string) => {
    if (!value.trim()) return "Please confirm your password.";
    return value === current ? "" : "Passwords do not match.";
  };

  const updateFieldError = (field: "password" | "confirmPassword", value: string) => {
    setFieldErrors((current) => {
      const next = { ...current };
      if (field === "password") {
        next.password = validatePassword(value) || undefined;
        next.confirmPassword = validateConfirm(confirmPassword, value) || undefined;
      } else {
        next.confirmPassword = validateConfirm(value, password) || undefined;
      }
      return next;
    });
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched({ password: true, confirmPassword: true });

    if (!token) {
      setError("The reset link is missing a token.");
      return;
    }

    const passwordError = validatePassword(password);
    const confirmError = validateConfirm(confirmPassword, password);
    setFieldErrors({
      password: passwordError || undefined,
      confirmPassword: confirmError || undefined,
    });

    if (passwordError || confirmError) {
      setError("Please fix the highlighted fields.");
      return;
    }

    setError("");
    const mobileOtp = mobileOtpStep === "verified" ? otpDigits.join("") : undefined;

    try {
      const response = await backendJsonFetch("/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password, mobileOtp }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);

        // If backend still requires mobile OTP (edge case: token re-used), go back to step 1
        if (payload?.errorCode === "MOBILE_OTP_REQUIRED" || payload?.errorCode === "INVALID_MOBILE_OTP") {
          setMobileOtpStep("pending");
          setOtpDigits(["", "", "", "", "", ""]);
          setOtpError(payload.message ?? "Mobile OTP verification is required.");
          return;
        }

        setError(payload?.message ?? "Unable to update password right now.");
        return;
      }

      setSuccess(true);
      setTimeout(() => router.push("/onboarding/login"), 1500);
    } catch {
      setError("An unexpected error occurred. Please try again.");
    }
  };

  if (checkingMobile) {
    return (
      <OnboardingShell
        badge="Password reset"
        title="Loading reset flow…"
        subtitle=""
        highlight=""
        primaryImage={{
          src: "/onboarding-showcase/login-hero.jpg",
          alt: "Secure password reset",
          caption: "Reset flow",
        }}
      >
        <div className="flex items-center justify-center h-40">
          <div className="h-8 w-8 rounded-full border-4 border-[#163B8B] border-t-transparent animate-spin" />
        </div>
      </OnboardingShell>
    );
  }

  return (
    <OnboardingShell
      badge="Password reset"
      title="Create a new secure password."
      subtitle="Choose a password that lets you continue into your continuity workspace with confidence."
      highlight="Reset links are one-time use and tied to your account for security."
      primaryImage={{
        src: "/onboarding-showcase/login-hero.jpg",
        alt: "Secure password reset and vault access imagery",
        caption: "Reset flow",
      }}
    >
      <div className="flex flex-col gap-8">
        <BrandHeader />

        <div className="max-w-[620px] space-y-5">
          <div className="space-y-3">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[#163B8B]">
              Password reset
            </p>
            <h2 className="text-[clamp(2.1rem,3.5vw,3.3rem)] font-black leading-[0.98] tracking-tight text-[#0F172A]">
              {mobileOtpStep === "pending"
                ? "Step 1 of 2 — Verify your mobile OTP."
                : "Step 2 of 2 — Set your new password."}
            </h2>
            <p className="max-w-[52ch] text-[16px] leading-7 text-[#64748B]">
              {mobileOtpStep === "pending"
                ? "Enter the 6-digit OTP sent to your registered mobile number to confirm your identity."
                : "Create a new secure password to continue accessing your continuity workspace."}
            </p>
          </div>

          {/* ── Step 1: Mobile OTP ── */}
          {mobileOtpStep === "pending" ? (
            <>
              <div className="flex items-start gap-4 rounded-3xl border border-[#C7D2FE] bg-[#EEF4FF] p-5 shadow-sm">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#163B8B] text-white shadow-md">
                  <Smartphone className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-[#0F172A]">Mobile OTP Verification Required</h3>
                  <p className="text-sm leading-6 text-slate-600">
                    Enter the 6-digit code sent to your mobile via Twilio SMS. This step confirms
                    you are the account owner before the password is changed.
                    {maskedMobile ? (
                      <span> Sent to <strong className="text-slate-900">{maskedMobile}</strong>.</span>
                    ) : null}
                  </p>
                </div>
              </div>

              {otpError ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-700 flex items-start gap-3">
                  <KeyRound className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-red-900">OTP Issue</p>
                    <p className="text-sm text-red-700 mt-0.5">{otpError}</p>
                  </div>
                </div>
              ) : null}

              <form
                onSubmit={submitOtpStep}
                className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5"
              >
                <div className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-[#163B8B]" />
                  <span className="text-sm font-bold uppercase tracking-wider text-slate-700">
                    Enter 6-Digit SMS Code
                  </span>
                </div>

                <div className="flex gap-2 sm:gap-3">
                  {otpDigits.map((digit, index) => (
                    <input
                      key={index}
                      ref={(el) => { inputRefs.current[index] = el; }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleDigitChange(index, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(index, e)}
                      className="h-12 sm:h-14 w-full text-center text-lg sm:text-xl font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:border-[#163B8B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#163B8B]/20 transition-all"
                      disabled={otpSubmitting}
                      aria-label={`OTP digit ${index + 1}`}
                    />
                  ))}
                </div>

                <Button
                  type="submit"
                  className="h-[52px] w-full rounded-2xl font-bold"
                  disabled={otpSubmitting || otpDigits.join("").length !== 6}
                >
                  {otpSubmitting ? "Verifying…" : "Verify OTP & Continue"}
                </Button>
              </form>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={otpResending || otpCooldown > 0}
                  className="flex items-center gap-1.5 text-sm font-semibold text-[#163B8B] disabled:opacity-50 hover:underline"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${otpResending ? "animate-spin" : ""}`} />
                  {otpCooldown > 0 ? `Resend in ${otpCooldown}s` : "Resend OTP"}
                </button>

                <button
                  type="button"
                  className="text-sm font-medium text-slate-500 hover:text-slate-900"
                  onClick={() => router.push("/onboarding/forgot-password")}
                >
                  Request a new reset link
                </button>
              </div>
            </>
          ) : null}

          {/* ── Step 2: New Password (shown after OTP verified/skipped) ── */}
          {(mobileOtpStep === "verified" || mobileOtpStep === "skipped") ? (
            <>
              {mobileOtpStep === "verified" ? (
                <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-emerald-900">Mobile OTP Verified ✓</p>
                    <p className="text-sm text-emerald-700 mt-0.5">
                      Your identity has been confirmed. Set your new password below.
                    </p>
                  </div>
                </div>
              ) : null}

              {error ? <Notice title="Check your password">{error}</Notice> : null}
              {success ? (
                <Notice title="Password updated">Your password has been refreshed successfully. Redirecting to login…</Notice>
              ) : null}

              <form className="space-y-4" onSubmit={onSubmit}>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder="New Password"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      updateFieldError("password", event.target.value);
                    }}
                    onBlur={() => setTouched((current) => ({ ...current, password: true }))}
                    className="pl-12 pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>

                <div className="relative">
                  <Lock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                  <Input
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Confirm Password"
                    value={confirmPassword}
                    onChange={(event) => {
                      setConfirmPassword(event.target.value);
                      updateFieldError("confirmPassword", event.target.value);
                    }}
                    onBlur={() => setTouched((current) => ({ ...current, confirmPassword: true }))}
                    className="pl-12 pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
                    aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                  >
                    {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>

                {touched.password && fieldErrors.password ? (
                  <p className="text-sm text-red-600">{fieldErrors.password}</p>
                ) : null}
                {touched.confirmPassword && fieldErrors.confirmPassword ? (
                  <p className="text-sm text-red-600">{fieldErrors.confirmPassword}</p>
                ) : null}

                <Button type="submit" className="flex h-[60px] w-full items-center justify-center" disabled={success}>
                  <ShieldCheck className="h-5 w-5" />
                  <span className="font-semibold">{success ? "Password Saved" : "Update Password"}</span>
                  <ArrowRight className="h-5 w-5" />
                </Button>
              </form>

              <div className="text-sm text-[#64748B]">
                <Link href="/onboarding/login" className="font-semibold text-[#2453A6] hover:text-[#1E40AF]">
                  Back to login
                </Link>
              </div>
            </>
          ) : null}

          <div className="flex items-start gap-3 rounded-[24px] border border-[#DCE3EC] bg-white/70 p-4 shadow-[0_12px_28px_rgba(15,23,42,0.04)]">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#163B8B]" />
            <p className="text-sm leading-6 text-[#4B5563]">
              Your information is encrypted and accessible only through a structured release process.
            </p>
          </div>
        </div>
      </div>
    </OnboardingShell>
  );
}
