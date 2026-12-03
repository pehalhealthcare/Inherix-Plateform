"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, KeyRound, RefreshCw, Smartphone } from "lucide-react";

import BrandHeader from "@/components/onboarding/BrandHeader";
import OnboardingShell from "@/components/onboarding/OnboardingShell";
import { Button } from "@/components/inherix/button";
import { Input } from "@/components/inherix/input";
import { Notice } from "@/components/inherix/notice";
import { backendJsonFetch, setAccessToken } from "@/lib/auth-state";
import { getCurrentUser } from "@/lib/trigger-api";

type OtpStep = "pending" | "sending" | "verified" | "skipped";

export default function ForceResetPasswordClient() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [userMobile, setUserMobile] = useState<string | null>(null);

  // ── Step 1: Mobile OTP ─────────────────────────────────────────────
  const [otpStep, setOtpStep] = useState<OtpStep>("pending");
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [otpError, setOtpError] = useState("");
  const [otpSubmitting, setOtpSubmitting] = useState(false);
  const [otpResending, setOtpResending] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [maskedMobile, setMaskedMobile] = useState<string | null>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  // ── Step 2: New password ───────────────────────────────────────────
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ password?: string; confirmPassword?: string }>({});
  const [touched, setTouched] = useState<{ password?: boolean; confirmPassword?: boolean }>({});

  // Cooldown timer
  useEffect(() => {
    if (otpCooldown > 0) {
      const t = setTimeout(() => setOtpCooldown(otpCooldown - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [otpCooldown]);

  // On mount: load current user; if they have a mobile, send OTP
  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const me = await getCurrentUser();
        if (!active) return;

        if (!me.user.mustResetPassword) {
          router.replace(me.nextPath ?? "/dashboard");
          return;
        }

        const mobile = (me.user as Record<string, unknown>).mobile as string | null | undefined;
        setUserMobile(mobile ?? null);

        if (mobile) {
          // Send the Twilio OTP
          setOtpStep("sending");
          try {
            const res = await backendJsonFetch("/auth/mobile-otp/send", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ mobile }),
            });
            const payload = await res.json().catch(() => null);
            if (res.ok && payload?.data?.maskedMobile) {
              setMaskedMobile(payload.data.maskedMobile as string);
            } else {
              // Derive masked from raw
              const digits = (mobile || "").replace(/\D/g, "");
              if (digits.length >= 10) {
                setMaskedMobile(`+${digits.slice(0, 2)} XXXXX XX${digits.slice(-3)}`);
              }
            }
          } catch {
            // OTP send failed — still show form so user can try
          }
          setOtpStep("pending");
          setOtpCooldown(45);
        } else {
          // No mobile — skip OTP step
          setOtpStep("skipped");
        }
      } catch {
        if (active) {
          router.replace("/onboarding/login");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => { active = false; };
  }, [router]);

  // ── OTP handlers ────────────────────────────────────────────────────
  const handleDigitChange = (index: number, value: string) => {
    const digitsOnly = value.replace(/\D/g, "");
    if (!digitsOnly) {
      const next = [...otpDigits]; next[index] = ""; setOtpDigits(next); return;
    }
    if (digitsOnly.length > 1) {
      const pasted = digitsOnly.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      for (let i = 0; i < 6; i++) next[i] = pasted[i] || "";
      setOtpDigits(next);
      inputRefs.current[Math.min(pasted.length, 5)]?.focus();
      return;
    }
    const next = [...otpDigits]; next[index] = digitsOnly.slice(-1); setOtpDigits(next);
    if (index < 5) inputRefs.current[index + 1]?.focus();
  };

  const handleKeyDown = (index: number, event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleResendOtp = async () => {
    if (otpResending || otpCooldown > 0 || !userMobile) return;
    setOtpResending(true); setOtpError("");
    try {
      const res = await backendJsonFetch("/auth/mobile-otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile: userMobile }),
      });
      if (!res.ok) {
        const p = await res.json().catch(() => null);
        throw new Error(p?.message ?? "Unable to resend OTP.");
      }
      setOtpCooldown(60);
      setOtpDigits(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : "Unexpected error.");
    } finally {
      setOtpResending(false);
    }
  };

  const submitOtpStep = async () => {
    const code = otpDigits.join("");
    if (code.length !== 6) { setOtpError("Please enter the complete 6-digit OTP."); return; }
    setOtpSubmitting(true); setOtpError("");
    try {
      const res = await backendJsonFetch("/auth/mobile-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile: userMobile, code }),
      });
      if (!res.ok) {
        const p = await res.json().catch(() => null);
        throw new Error(p?.message ?? "The OTP is invalid or expired.");
      }
      setOtpStep("verified");
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : "Unexpected error.");
    } finally {
      setOtpSubmitting(false);
    }
  };

  const validatePassword = (value: string) => {
    if (value.length < 8) return "Password must be at least 8 characters.";
    if (!/[A-Z]/.test(value)) return "Password must include at least one uppercase letter.";
    if (!/[a-z]/.test(value)) return "Password must include at least one lowercase letter.";
    if (!/\d/.test(value)) return "Password must include at least one number.";
    return "";
  };

  const submit = async () => {
    setError("");
    setTouched({ password: true, confirmPassword: true });
    const passwordError = validatePassword(password);
    const confirmError = password === confirmPassword ? "" : "Passwords do not match.";
    setFieldErrors({ password: passwordError || undefined, confirmPassword: confirmError || undefined });
    if (passwordError || confirmError) { setError("Please fix the highlighted fields."); return; }

    setSaving(true);
    try {
      const mobileOtp = otpStep === "verified" ? otpDigits.join("") : undefined;
      const response = await backendJsonFetch("/auth/force-reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, mobileOtp }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        // If mobile OTP is suddenly required, go back to step 1
        if (payload?.errorCode === "MOBILE_OTP_REQUIRED" || payload?.errorCode === "INVALID_MOBILE_OTP") {
          setOtpStep("pending");
          setOtpDigits(["", "", "", "", "", ""]);
          setOtpError(payload.message ?? "Mobile OTP verification required.");
          return;
        }
        throw new Error(payload?.message ?? "Unable to update your password.");
      }

      const payload = await response.json().catch(() => null);
      if (payload?.data?.accessToken) {
        setAccessToken(payload.data.accessToken as string);
      }
      const destination = (payload?.data?.nextPath as string) || "/dashboard";
      window.location.assign(destination);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update your password.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <OnboardingShell badge="First sign-in" title="Loading…" subtitle="" highlight=""
        primaryImage={{ src: "/onboarding-showcase/login-secondary-2.jpg", alt: "", caption: "" }}>
        <div className="flex items-center justify-center h-40">
          <div className="h-8 w-8 rounded-full border-4 border-[#163B8B] border-t-transparent animate-spin" />
        </div>
      </OnboardingShell>
    );
  }

  return (
    <OnboardingShell
      badge="First sign-in"
      title="Set your permanent password."
      subtitle="Your temporary credential is only for the initial sign-in. Complete this step before continuing."
      highlight="This keeps privileged accounts locked until the reset is finished."
      primaryImage={{
        src: "/onboarding-showcase/login-secondary-2.jpg",
        alt: "Password reset workflow",
        caption: "Secure handoff",
      }}
    >
      <div className="flex flex-col gap-8">
        <BrandHeader />

        <div className="max-w-[560px] space-y-5">
          <div className="space-y-3">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[#163B8B]">Reset password</p>
            <h2 className="text-[clamp(2.1rem,3.5vw,3.3rem)] font-black leading-[0.98] tracking-tight text-[#0F172A]">
              {otpStep === "pending" ? "Step 1 — Verify your mobile OTP." : "Choose a permanent password."}
            </h2>
            <p className="max-w-[52ch] text-[16px] leading-7 text-[#64748B]">
              {otpStep === "pending"
                ? `Enter the 6-digit code sent to ${maskedMobile ?? "your mobile"} to confirm your identity.`
                : "This account was created by the super admin and must be finalized before any operational access is granted."}
            </p>
          </div>

          {/* ── Mobile OTP Step ── */}
          {otpStep === "pending" ? (
            <>
              <div className="flex items-start gap-4 rounded-3xl border border-[#C7D2FE] bg-[#EEF4FF] p-5 shadow-sm">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#163B8B] text-white shadow-md">
                  <Smartphone className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-[#0F172A]">Mobile OTP Required</h3>
                  <p className="text-sm leading-6 text-slate-600">
                    A 6-digit OTP was sent to{" "}
                    <strong className="text-slate-900">{maskedMobile ?? "your mobile number"}</strong>
                    {" "}via Twilio SMS.
                  </p>
                </div>
              </div>

              {otpError ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-700 flex items-start gap-3">
                  <KeyRound className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                  <p className="text-sm font-medium">{otpError}</p>
                </div>
              ) : null}

              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-[#163B8B]" />
                  <span className="text-sm font-bold uppercase tracking-wider text-slate-700">Enter 6-Digit SMS Code</span>
                </div>
                <div className="flex gap-2 sm:gap-3">
                  {otpDigits.map((digit, index) => (
                    <input
                      key={index}
                      ref={(el) => { inputRefs.current[index] = el; }}
                      type="text" inputMode="numeric" maxLength={1}
                      value={digit}
                      onChange={(e) => handleDigitChange(index, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(index, e)}
                      className="h-12 sm:h-14 w-full text-center text-lg sm:text-xl font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:border-[#163B8B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#163B8B]/20 transition-all"
                      disabled={otpSubmitting}
                    />
                  ))}
                </div>
                <Button className="h-[52px] w-full" onClick={submitOtpStep}
                  disabled={otpSubmitting || otpDigits.join("").length !== 6}>
                  {otpSubmitting ? "Verifying…" : "Verify OTP & Continue"}
                </Button>
              </div>

              <div className="flex items-center justify-between gap-3">
                <button type="button" onClick={handleResendOtp}
                  disabled={otpResending || otpCooldown > 0}
                  className="flex items-center gap-1.5 text-sm font-semibold text-[#163B8B] disabled:opacity-50 hover:underline">
                  <RefreshCw className={`h-3.5 w-3.5 ${otpResending ? "animate-spin" : ""}`} />
                  {otpCooldown > 0 ? `Resend in ${otpCooldown}s` : "Resend OTP"}
                </button>
                <button type="button" onClick={() => router.push("/onboarding/login")}
                  className="text-sm font-medium text-slate-500 hover:text-slate-900">Back to login</button>
              </div>
            </>
          ) : null}

          {/* ── Password Step (after OTP verified/skipped) ── */}
          {(otpStep === "verified" || otpStep === "skipped") ? (
            <>
              {otpStep === "verified" ? (
                <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-emerald-900">Mobile OTP Verified ✓</p>
                    <p className="text-sm text-emerald-700 mt-0.5">Identity confirmed. Set your permanent password below.</p>
                  </div>
                </div>
              ) : null}

              {error ? <Notice title="Password issue">{error}</Notice> : null}

              <div className="space-y-4">
                <Input type="password" placeholder="New password" value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setFieldErrors((current) => ({
                      ...current,
                      password: validatePassword(event.target.value) || undefined,
                      confirmPassword: confirmPassword && event.target.value !== confirmPassword ? "Passwords do not match." : undefined,
                    }));
                  }}
                  onBlur={() => setTouched((current) => ({ ...current, password: true }))}
                />
                {touched.password && fieldErrors.password ? <p className="text-sm text-red-600">{fieldErrors.password}</p> : null}
                <Input type="password" placeholder="Confirm new password" value={confirmPassword}
                  onChange={(event) => {
                    setConfirmPassword(event.target.value);
                    setFieldErrors((current) => ({
                      ...current,
                      confirmPassword: event.target.value === password ? undefined : "Passwords do not match.",
                    }));
                  }}
                  onBlur={() => setTouched((current) => ({ ...current, confirmPassword: true }))}
                />
                {touched.confirmPassword && fieldErrors.confirmPassword ? <p className="text-sm text-red-600">{fieldErrors.confirmPassword}</p> : null}
                <Button type="button" className="h-14 w-full rounded-2xl" onClick={submit} disabled={saving}>
                  <span className="flex-1 text-center">{saving ? "Saving..." : "Set password"}</span>
                </Button>
                <button type="button" onClick={() => router.push("/onboarding/login")}
                  className="w-full text-[15px] text-[#64748B]">
                  Back to login
                </button>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </OnboardingShell>
  );
}
