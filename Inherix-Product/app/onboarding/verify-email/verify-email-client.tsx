"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, KeyRound, Mail, RefreshCw, Send, ShieldCheck } from "lucide-react";

import BrandHeader from "@/components/onboarding/BrandHeader";
import OnboardingShell from "@/components/onboarding/OnboardingShell";
import { Button } from "@/components/inherix/button";
import { Input } from "@/components/inherix/input";
import { Notice } from "@/components/inherix/notice";
import { backendJsonFetch } from "@/lib/auth-state";

export default function VerifyEmailClient({
  token,
  email: initialEmail = "",
  nextPath,
}: {
  token: string;
  email: string;
  nextPath?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(Boolean(token));
  const [activeEmail, setActiveEmail] = useState(initialEmail);
  const [emailInput, setEmailInput] = useState(initialEmail);
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [submittingOtp, setSubmittingOtp] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [resendNotice, setResendNotice] = useState("");
  const [cooldown, setCooldown] = useState(() => (token ? 0 : 45));

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  // Cooldown countdown
  useEffect(() => {
    if (cooldown > 0) {
      const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [cooldown]);

  useEffect(() => {
    if (error && typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [error]);

  const handleVerificationSuccess = () => {
    setSuccessMessage("Email verified successfully! Redirecting to sign in…");
    setLoading(false);
    setSubmittingOtp(false);

    // Only forward next= path if it's a genuine accept-invitation link with a token.
    // Never redirect customers to released-documents, admin, or other RBAC-gated paths.
    const isValidInvitationNext = Boolean(
      nextPath &&
      nextPath.startsWith("/onboarding/accept-invitation") &&
      nextPath.includes("token=")
    );

    setTimeout(() => {
      if (isValidInvitationNext) {
        router.push(`/onboarding/login?next=${encodeURIComponent(nextPath!)}`);
      } else {
        // Always land on clean login for regular customers
        router.push("/onboarding/login");
      }
    }, 1200);
  };


  // Auto-verify if 1-click token is in query params
  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    const verifyLink = async () => {
      const response = await backendJsonFetch("/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      if (cancelled) return;

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        setLoading(false);
        setError(payload?.message ?? "This email verification link is invalid or has expired.");
        return;
      }

      handleVerificationSuccess();
    };

    void verifyLink();

    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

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
      for (let i = 0; i < 6; i++) {
        next[i] = pasted[i] || "";
      }
      setOtpDigits(next);
      const nextFocus = Math.min(pasted.length, 5);
      inputRefs.current[nextFocus]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = digitsOnly.slice(-1);
    setOtpDigits(next);

    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const submitOtp = async (event?: FormEvent) => {
    if (event) event.preventDefault();

    const code = otpDigits.join("");
    if (code.length !== 6) {
      setError("Please enter the complete 6-digit email OTP code.");
      return;
    }

    const targetEmail = activeEmail || emailInput.trim();
    if (!targetEmail) {
      setError("Please enter your email address.");
      return;
    }

    setSubmittingOtp(true);
    setError("");

    try {
      const response = await backendJsonFetch("/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, email: targetEmail }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.message ?? "Invalid verification code. Please check and try again.");
      }

      handleVerificationSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected verification error occurred.");
      setSubmittingOtp(false);
    }
  };

  const handleResendEmail = async (targetEmail: string) => {
    const cleanEmail = targetEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address to send the verification code.");
      return;
    }

    setIsResending(true);
    setError("");
    setResendNotice("");

    try {
      const response = await backendJsonFetch("/auth/verify-email/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail }),
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(payload?.message ?? "Unable to send a new verification email.");
      }

      setActiveEmail(cleanEmail);
      setEmailInput(cleanEmail);
      setResendNotice(`New verification link and 6-digit OTP code sent via Gmail to ${cleanEmail}. Please check your inbox and spam folder.`);
      setCooldown(60);
      setOtpDigits(["", "", "", "", "", ""]);
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to resend verification email.");
    } finally {
      setIsResending(false);
    }
  };

  const displayEmail = activeEmail || emailInput || "your email address";

  return (
    <OnboardingShell
      badge="Email Verification"
      title="Verify your email address."
      subtitle="Click the 1-click verification link sent to your inbox, or enter the 6-digit email OTP code below."
      highlight="Verification emails are dispatched via secure Gmail SMTP to your inbox (check spam folder if needed)."
      primaryImage={{
        src: "/onboarding-showcase/login-secondary-2.jpg",
        alt: "Secure email verification flow concept",
        caption: "Verification flow",
      }}
    >
      <div className="flex flex-col gap-8">
        <BrandHeader />

        <div className="max-w-[620px] space-y-6">
          <div className="space-y-3">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[#163B8B]">
              Step 2 — Email Verification
            </p>
            <h2 className="text-[clamp(2.1rem,3.5vw,3.3rem)] font-black leading-[0.98] tracking-tight text-[#0F172A]">
              {token ? "Confirming verification link…" : "Verify your email address."}
            </h2>
            <p className="max-w-[52ch] text-[16px] leading-7 text-[#64748B]">
              {token
                ? "Checking your verification link with INHERIX servers…"
                : activeEmail
                ? `We sent a verification email to ${activeEmail}. Click the link in the email or enter the 6-digit code below.`
                : "A verification email containing a 1-click link and 6-digit OTP code was sent to your email address."}
            </p>
          </div>

          {/* Loading state when verifying link token */}
          {loading ? (
            <Notice title="Confirming Link">Please wait while we confirm your email verification link…</Notice>
          ) : null}

          {/* Success banner */}
          {successMessage ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-800 flex items-start gap-3 shadow-sm">
              <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-base font-bold text-emerald-950">Verification Successful</p>
                <p className="text-sm text-emerald-700 mt-1">{successMessage}</p>
              </div>
            </div>
          ) : null}

          {/* Resend success notice */}
          {resendNotice && !successMessage ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 flex items-start gap-3 shadow-sm">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <p className="text-sm font-semibold leading-6 text-emerald-900">{resendNotice}</p>
            </div>
          ) : null}

          {/* Error banner */}
          {error ? (
            <div id="notice-error-container">
              <Notice title="Verification Issue" className="border-red-200 bg-red-50 [&>svg]:text-red-600">
                <span className="text-red-900 font-medium">{error}</span>
              </Notice>
            </div>
          ) : null}

          {!token && !successMessage ? (
            <div className="space-y-6">
              {/* Primary Email Verification Banner */}
              <div className="rounded-3xl border border-[#C7D2FE] bg-[#EEF4FF] p-6 shadow-sm">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#163B8B] text-white shadow-md">
                    <Mail className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-[#0F172A]">Check your inbox</h3>
                    <p className="text-sm leading-6 text-slate-600">
                      Click the verification link sent to <strong className="text-slate-900">{displayEmail}</strong> to verify your account automatically.
                    </p>
                  </div>
                </div>
              </div>

              {/* 6-Digit Email OTP Form */}
              <form onSubmit={submitOtp} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
                <div className="flex items-center gap-2 text-slate-800">
                  <KeyRound className="h-5 w-5 text-[#163B8B]" />
                  <span className="text-sm font-bold uppercase tracking-wider text-slate-700">Enter 6-Digit Email OTP Code</span>
                </div>
                <p className="text-xs text-slate-500">
                  Can&apos;t click the link? Enter the 6-digit verification code from your email below:
                </p>

                <div className="flex gap-1.5 sm:gap-3">
                  {otpDigits.map((digit, index) => (
                    <input
                      key={index}
                      ref={(el) => {
                        inputRefs.current[index] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleDigitChange(index, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(index, e)}
                      className="h-11 sm:h-14 w-full text-center text-lg sm:text-xl font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:border-[#163B8B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#163B8B]/20 transition-all"
                      disabled={submittingOtp}
                      aria-label={`OTP digit ${index + 1}`}
                    />
                  ))}
                </div>

                <Button
                  type="submit"
                  className="h-13 w-full rounded-2xl font-bold text-base mt-2"
                  disabled={submittingOtp || otpDigits.join("").length !== 6}
                >
                  {submittingOtp ? "Verifying Code…" : "Verify OTP Code"}
                </Button>
              </form>

              {/* Professional Resend & Email Card */}
              <div className="rounded-3xl border border-slate-200 bg-slate-50/80 p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 text-slate-800">
                    <RefreshCw className="h-4 w-4 text-[#163B8B]" />
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Didn&apos;t receive the email?
                    </span>
                  </div>
                  {cooldown > 0 ? (
                    <span className="rounded-full bg-slate-200/80 px-3 py-1 text-xs font-bold text-slate-600">
                      Resend in {cooldown}s
                    </span>
                  ) : null}
                </div>

                {/* Email address input row */}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      type="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="Enter your email address"
                      className="pl-10 h-11 text-sm bg-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleResendEmail(emailInput || activeEmail)}
                    disabled={isResending || cooldown > 0 || !emailInput.trim()}
                    className="shrink-0 rounded-xl border border-[#163B8B] bg-[#163B8B] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1E40AF] disabled:opacity-50 disabled:cursor-not-allowed transition-all whitespace-nowrap flex items-center justify-center gap-2"
                  >
                    <Send className="h-4 w-4" />
                    {isResending ? "Sending Email…" : "Resend Link & Code"}
                  </button>
                </div>
              </div>

              {/* Footer navigation */}
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => router.push("/onboarding/login")}
                  className="text-sm font-semibold text-slate-500 hover:text-slate-900 transition"
                >
                  ← Back to login
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </OnboardingShell>
  );
}
