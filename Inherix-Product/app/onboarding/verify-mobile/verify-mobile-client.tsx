"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, KeyRound, RefreshCw, Smartphone } from "lucide-react";

import BrandHeader from "@/components/onboarding/BrandHeader";
import OnboardingShell from "@/components/onboarding/OnboardingShell";
import { Button } from "@/components/inherix/button";
import { Input } from "@/components/inherix/input";
import { Notice } from "@/components/inherix/notice";
import { backendJsonFetch } from "@/lib/auth-state";

type Props = {
  mobile?: string;   // raw mobile passed from registration (e.g. "+919876543210")
  email?: string;    // to redirect back to verify-email or dashboard
  nextPath?: string; // for invitation / dashboard redirect flow
};

export default function VerifyMobileClient({ mobile: initialMobile = "", email = "", nextPath }: Props) {
  const router = useRouter();
  const [mobileInput, setMobileInput] = useState<string>(() => {
    const cleaned = (initialMobile || "").replace(/\D/g, "");
    if (cleaned.length >= 10) return cleaned.slice(-10);
    return "";
  });
  const [activeMobile, setActiveMobile] = useState<string>(() => {
    const cleaned = (initialMobile || "").replace(/\D/g, "");
    if (cleaned.length >= 10) return `+91${cleaned.slice(-10)}`;
    return "";
  });
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [otpSent, setOtpSent] = useState<boolean>(Boolean(initialMobile));
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [cooldown, setCooldown] = useState(0);

  const maskedMobile = (() => {
    const digits = (activeMobile || "").replace(/\D/g, "");
    if (digits.length >= 10) {
      return `+91 XXXXX XX${digits.slice(-3)}`;
    }
    return activeMobile || "your mobile number";
  })();

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (cooldown > 0) {
      const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [cooldown]);

  // Send initial OTP on mount if activeMobile is provided
  useEffect(() => {
    if (!activeMobile) return;
    void sendOtp(activeMobile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sendOtp = async (targetMobile: string) => {
    const cleanMobile = targetMobile.startsWith("+") ? targetMobile : `+91${targetMobile.replace(/\D/g, "").slice(-10)}`;
    setResending(true);
    setError("");

    try {
      const response = await backendJsonFetch("/auth/mobile-otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile: cleanMobile, email }),
      });
      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(payload?.message ?? "Failed to send mobile OTP. Please check the mobile number.");
      }

      setActiveMobile(cleanMobile);
      setOtpSent(true);
      setCooldown(45);
      setOtpDigits(["", "", "", "", "", ""]);
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send mobile OTP.");
    } finally {
      setResending(false);
    }
  };

  const handleSendOtpClick = () => {
    const cleaned = mobileInput.replace(/\D/g, "").slice(-10);
    if (!/^[6-9]\d{9}$/.test(cleaned)) {
      setError("Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.");
      return;
    }
    void sendOtp(`+91${cleaned}`);
  };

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
        body: JSON.stringify({ mobile: activeMobile, email, code }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(
          payload?.message ?? "The OTP is invalid or has expired. Please try again."
        );
      }

      setSuccessMessage("Mobile number verified successfully!");
      setSubmitting(false);

      const targetPath = nextPath || (email ? `/onboarding/verify-email?email=${encodeURIComponent(email)}` : "/onboarding/login");
      setTimeout(() => {
        router.push(targetPath);
      }, 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
      setSubmitting(false);
    }
  };

  return (
    <OnboardingShell
      badge="Mobile Security"
      title="Verify your mobile number."
      subtitle="Verify your mobile number via Twilio SMS to secure your INHERIX account."
      highlight="Your mobile number is used for security verification and continuity alerts."
      primaryImage={{
        src: "/onboarding-showcase/login-secondary-2.jpg",
        alt: "Mobile phone with secure OTP code",
        caption: "Mobile verification",
      }}
    >
      <div className="flex flex-col gap-8">
        <BrandHeader />

        <div className="max-w-[620px] space-y-6">
          <div className="space-y-3">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[#163B8B]">
              Mobile Verification Required
            </p>
            <h2 className="text-[clamp(2.1rem,3.5vw,3.3rem)] font-black leading-[0.98] tracking-tight text-[#0F172A]">
              Verify your mobile number.
            </h2>
            <p className="max-w-[52ch] text-[16px] leading-7 text-[#64748B]">
              {otpSent
                ? `We sent a 6-digit security code via SMS to ${maskedMobile}. Enter it below.`
                : "Enter your mobile number below to receive a 6-digit SMS verification code via Twilio."}
            </p>
          </div>

          {/* Success message */}
          {successMessage ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-800 flex items-start gap-3 shadow-sm">
              <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-base font-bold text-emerald-950">Mobile Verified</p>
                <p className="text-sm text-emerald-700 mt-1">{successMessage}</p>
              </div>
            </div>
          ) : null}

          {/* Dynamic Error Notice */}
          {error ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 shadow-sm text-red-700 flex items-start gap-3">
              <KeyRound className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-red-900">Verification Issue</p>
                <p className="text-sm font-medium text-red-700 mt-0.5">{error}</p>
              </div>
            </div>
          ) : null}

          {/* Mobile number input form if OTP not sent yet */}
          {!otpSent && !successMessage ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <label htmlFor="mobileInput" className="block text-sm font-bold text-slate-800">
                Enter Mobile Number
              </label>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <div className="relative flex-1">
                  <div className="pointer-events-none absolute left-3.5 top-1/2 flex -translate-y-1/2 items-center gap-1.5 font-bold text-[#0F172A] select-none text-sm border-r border-slate-300 pr-2.5">
                    <span className="text-base">🇮🇳</span>
                    <span>+91</span>
                  </div>
                  <Input
                    id="mobileInput"
                    inputMode="tel"
                    value={mobileInput}
                    onChange={(e) => setMobileInput(e.target.value.replace(/\D/g, "").slice(0, 10))}
                    placeholder="XXXXX XXXXX"
                    className="pl-24"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSendOtpClick}
                  disabled={resending || mobileInput.length !== 10}
                  className="shrink-0 rounded-xl border border-[#163B8B] bg-[#163B8B] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1E40AF] disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                >
                  <Smartphone className="h-4 w-4" />
                  {resending ? "Sending…" : "Send Mobile OTP"}
                </button>
              </div>
            </div>
          ) : null}

          {/* OTP Code Form */}
          {otpSent && !successMessage ? (
            <form
              onSubmit={handleSubmit}
              className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5"
            >
              <div className="flex items-center justify-between flex-wrap gap-2 text-slate-800">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-[#163B8B]" />
                  <span className="text-sm font-bold uppercase tracking-wider text-slate-700">
                    Enter 6-Digit SMS Code
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setOtpSent(false)}
                  className="text-xs font-semibold text-[#163B8B] hover:underline"
                >
                  Change number ({maskedMobile})
                </button>
              </div>

              {/* 6-box OTP input */}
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
                    disabled={submitting}
                    aria-label={`OTP digit ${index + 1}`}
                  />
                ))}
              </div>

              <Button
                type="submit"
                className="h-[52px] w-full rounded-2xl font-bold text-base"
                disabled={submitting || otpDigits.join("").length !== 6}
              >
                {submitting ? "Verifying…" : "Verify Mobile OTP"}
              </Button>
            </form>
          ) : null}

          {/* Resend & navigation */}
          {otpSent && !successMessage ? (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => void sendOtp(activeMobile)}
                disabled={resending || cooldown > 0}
                className="flex items-center gap-1.5 text-sm font-semibold text-[#163B8B] disabled:opacity-50 hover:underline"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} />
                {resending
                  ? "Sending new code…"
                  : cooldown > 0
                  ? `Resend code in ${cooldown}s`
                  : "Resend SMS OTP"}
              </button>

              <button
                type="button"
                onClick={() => router.push("/onboarding/login")}
                className="text-sm font-medium text-slate-500 hover:text-slate-900"
              >
                Back to login
              </button>
            </div>
          ) : null}

          <Notice title="Twilio SMS Verification">
            This verification ensures your account is bound to your authorized mobile number.
          </Notice>
        </div>
      </div>
    </OnboardingShell>
  );
}
