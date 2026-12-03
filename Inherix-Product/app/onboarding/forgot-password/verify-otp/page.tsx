"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, KeyRound, RefreshCw, Smartphone, ShieldCheck } from "lucide-react";

import BrandHeader from "@/components/onboarding/BrandHeader";
import OnboardingShell from "@/components/onboarding/OnboardingShell";
import { Button } from "@/components/inherix/button";
import { backendJsonFetch } from "@/lib/auth-state";

function VerifyOtpContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get("email") ?? "";
  const maskedMobile = searchParams.get("masked") ?? "your mobile number";

  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [cooldown, setCooldown] = useState(50);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (cooldown > 0) {
      const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [cooldown]);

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

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleSubmit = async (event?: FormEvent) => {
    if (event) event.preventDefault();

    const code = otpDigits.join("");
    if (code.length !== 6) {
      setError("Please enter the complete 6-digit OTP from your SMS.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const response = await backendJsonFetch("/auth/mobile-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(
          payload?.message ?? "The OTP is invalid or has expired. Please try again."
        );
      }

      setSuccessMessage(
        "Mobile verified! Redirecting — check your email for the password reset link."
      );
      setSubmitting(false);

      setTimeout(() => {
        router.push(`/onboarding/forgot-password/reset-sent?email=${encodeURIComponent(email)}`);
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (resending || cooldown > 0 || !email) return;

    setResending(true);
    setError("");

    try {
      const response = await backendJsonFetch("/auth/mobile-otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.message ?? "Unable to send a new OTP. Please try again.");
      }

      setCooldown(60);
      setOtpDigits(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="max-w-[620px] space-y-6">
      <div className="space-y-3">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[#163B8B]">
          Mobile OTP Required
        </p>
        <h2 className="text-[clamp(2.1rem,3.5vw,3.3rem)] font-black leading-[0.98] tracking-tight text-[#0F172A]">
          Verify your mobile to reset your password.
        </h2>
        <p className="max-w-[52ch] text-[16px] leading-7 text-[#64748B]">
          A 6-digit security code was sent to{" "}
          <strong className="text-slate-900">{maskedMobile}</strong>. Verify it below — then check your email for the password reset link.
        </p>
      </div>

      {/* Mobile info card */}
      <div className="flex items-start gap-4 rounded-3xl border border-[#C7D2FE] bg-[#EEF4FF] p-5 shadow-sm">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#163B8B] text-white shadow-md">
          <Smartphone className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-bold text-[#0F172A]">Two-step password reset</h3>
          <p className="text-sm leading-6 text-slate-600">
            <span className="font-semibold text-[#163B8B]">Step 1:</span> Enter your mobile OTP below.
            <br />
            <span className="font-semibold text-[#163B8B]">Step 2:</span> Click the reset link sent to{" "}
            <strong>{email || "your email"}</strong>.
          </p>
        </div>
      </div>

      {/* Success */}
      {successMessage ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 flex items-start gap-3 shadow-sm">
          <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-base font-bold text-emerald-950">Mobile Verified</p>
            <p className="text-sm text-emerald-700 mt-1">{successMessage}</p>
          </div>
        </div>
      ) : null}

      {/* Error */}
      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 shadow-sm text-red-700 flex items-start gap-3">
          <KeyRound className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-red-900">Verification Issue</p>
            <p className="text-sm font-medium text-red-700 mt-0.5">{error}</p>
          </div>
        </div>
      ) : null}

      {/* OTP form */}
      {!successMessage ? (
        <form
          onSubmit={handleSubmit}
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
                disabled={submitting}
                aria-label={`OTP digit ${index + 1}`}
              />
            ))}
          </div>

          <Button
            type="submit"
            className="h-[52px] w-full rounded-2xl font-bold"
            disabled={submitting || otpDigits.join("").length !== 6}
          >
            {submitting ? "Verifying…" : "Verify & Proceed to Email Reset"}
          </Button>
        </form>
      ) : null}

      {/* Resend + navigation */}
      {!successMessage ? (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleResend}
            disabled={resending || cooldown > 0}
            className="flex items-center gap-1.5 text-sm font-semibold text-[#163B8B] disabled:opacity-50 hover:underline"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} />
            {resending
              ? "Sending new code…"
              : cooldown > 0
              ? `Resend in ${cooldown}s`
              : "Resend OTP"}
          </button>

          <Link
            href="/onboarding/forgot-password"
            className="text-sm font-medium text-slate-500 hover:text-slate-900"
          >
            Use a different email
          </Link>
        </div>
      ) : null}

      <div className="flex items-start gap-3 rounded-[24px] border border-[#DCE3EC] bg-white/70 p-4 shadow-[0_12px_28px_rgba(15,23,42,0.04)]">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#163B8B]" />
        <p className="text-sm leading-6 text-[#4B5563]">
          Mobile OTP verification ensures only the account owner can reset the password.
        </p>
      </div>
    </div>
  );
}

export default function ForgotPasswordVerifyOtpPage() {
  return (
    <OnboardingShell
      badge="Mobile Verification"
      title="Confirm your identity with a mobile OTP."
      subtitle="Enter the 6-digit code sent to your mobile number to proceed with the password reset."
      highlight="This extra step protects your account from unauthorized password changes."
      primaryImage={{
        src: "/onboarding-showcase/login-secondary-1.jpg",
        alt: "Secure mobile OTP verification for password reset",
        caption: "Identity check",
      }}
    >
      <div className="flex flex-col gap-8">
        <BrandHeader />
        <Suspense fallback={<div className="p-6 text-slate-500 font-medium">Loading verification view…</div>}>
          <VerifyOtpContent />
        </Suspense>
      </div>
    </OnboardingShell>
  );
}
