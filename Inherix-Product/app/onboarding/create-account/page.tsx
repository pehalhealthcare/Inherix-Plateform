"use client";

import { useId, useMemo, useRef, useState, useEffect } from "react";
import type { FormEvent, ReactNode, KeyboardEvent as ReactKeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  User,
  Sparkles,
} from "lucide-react";

import BrandHeader from "@/components/onboarding/BrandHeader";
import OnboardingShell from "@/components/onboarding/OnboardingShell";
import { Button } from "@/components/inherix/button";
import { Checkbox } from "@/components/inherix/checkbox";
import { Input } from "@/components/inherix/input";
import { Notice } from "@/components/inherix/notice";
import { backendJsonFetch } from "@/lib/auth-state";
import { loadNomineeInvitationContext } from "@/lib/nominees";

type FormState = {
  fullName: string;
  email: string;
  mobile: string;
  password: string;
  confirmPassword: string;
  consent: boolean;
};

type FieldName = keyof FormState;
type FieldErrors = Partial<Record<FieldName, string>>;
type TouchedState = Partial<Record<FieldName, boolean>>;
type MobileOtpState = "idle" | "sending" | "waiting" | "verifying" | "verified";

function FormField({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`space-y-2 ${className}`}>{children}</div>;
}

function FieldLabel({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="block text-sm font-semibold text-[#0F172A]">
      {children}
    </label>
  );
}

function FieldHint({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`text-xs leading-5 text-[#64748B] ${className}`}>{children}</p>;
}

export default function CreateAccountPage() {
  const router = useRouter();
  const search = typeof window !== "undefined" ? window.location.search : "";
  const [form, setForm] = useState<FormState>({
    fullName: "",
    email: "",
    mobile: "",
    password: "",
    confirmPassword: "",
    consent: false,
  });

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<TouchedState>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // ── Mobile inline OTP state ────────────────────────────────────────
  const [mobileOtpState, setMobileOtpState] = useState<MobileOtpState>("idle");
  const [mobileOtpCooldown, setMobileOtpCooldown] = useState(0);
  const [mobileOtpDigits, setMobileOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [mobileOtpError, setMobileOtpError] = useState("");
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  const formId = useId();

  // Cooldown timer
  useEffect(() => {
    if (mobileOtpCooldown <= 0) return;
    const t = setTimeout(() => setMobileOtpCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [mobileOtpCooldown]);

  useEffect(() => {
    if (error && typeof window !== "undefined") {
      const errorEl = document.getElementById("create-account-error-container") || document.getElementById("notice-error-container");
      if (errorEl) {
        errorEl.scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  }, [error]);

  const [invitationContext, setInvitationContext] = useState<{
    fullName: string;
    email: string | null;
    expiresAt: string | null;
    isExpired: boolean;
    invitationStatus: string;
  } | null>(null);

  const searchParams = new URLSearchParams(search);
  const invitationTokenFromQuery = searchParams.get("token");
  const nextPath = searchParams.get("next");
  const invitationTokenFromNext = nextPath?.includes("/onboarding/accept-invitation")
    ? new URLSearchParams(nextPath.split("?")[1] ?? "").get("token")
    : null;
  const invitationToken = (invitationTokenFromQuery ?? invitationTokenFromNext)?.trim() || null;
  const invitationFlowActive = Boolean(invitationToken || nextPath?.startsWith("/onboarding/accept-invitation"));

  useEffect(() => {
    if (!invitationToken) {
      setInvitationContext(null);
      return;
    }

    let cancelled = false;

    const loadInvitation = async () => {
      try {
        const payload = await loadNomineeInvitationContext(invitationToken);
        if (cancelled) return;
        setInvitationContext(payload.invitation);
        setForm((current) => ({
          ...current,
          fullName: payload.invitation.fullName || current.fullName,
          email: payload.invitation.email || current.email,
        }));
      } catch {
        if (!cancelled) setInvitationContext(null);
      }
    };

    void loadInvitation();
    return () => { cancelled = true; };
  }, [invitationToken]);

  const passwordScore = useMemo(() => {
    const checks = [
      form.password.length >= 8,
      /[A-Z]/.test(form.password),
      /[a-z]/.test(form.password),
      /\d/.test(form.password),
    ];
    return checks.filter(Boolean).length;
  }, [form.password]);

  const validateField = (name: FieldName, value: FormState[FieldName], current: FormState = form) => {
    switch (name) {
      case "fullName":
        return typeof value === "string" && value.trim() ? "" : "Full name is required.";
      case "email":
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim()) ? "" : "Enter a valid email address.";
      case "mobile": {
        const cleaned = String(value).replace(/\D/g, "").slice(-10);
        return /^[6-9]\d{9}$/.test(cleaned)
          ? ""
          : "Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.";
      }
      case "password": {
        const password = String(value);
        if (password.length < 8) return "Password must be at least 8 characters.";
        if (!/[A-Z]/.test(password)) return "Password must include at least one uppercase letter.";
        if (!/[a-z]/.test(password)) return "Password must include at least one lowercase letter.";
        if (!/\d/.test(password)) return "Password must include at least one number.";
        return "";
      }
      case "confirmPassword":
        return current.password === value ? "" : "Passwords do not match.";
      case "consent":
        return value ? "" : "Please accept the terms and privacy policy.";
      default:
        return "";
    }
  };

  const validateForm = (current: FormState = form) => {
    const nextErrors: FieldErrors = {
      fullName: validateField("fullName", current.fullName, current),
      email: validateField("email", current.email, current),
      mobile: validateField("mobile", current.mobile, current),
      password: validateField("password", current.password, current),
      confirmPassword: validateField("confirmPassword", current.confirmPassword, current),
      consent: validateField("consent", current.consent, current),
    };
    for (const key of Object.keys(nextErrors) as FieldName[]) {
      if (!nextErrors[key]) delete nextErrors[key];
    }
    setFieldErrors(nextErrors);
    setTouched({ fullName: true, email: true, mobile: true, password: true, confirmPassword: true, consent: true });
    return nextErrors;
  };

  const handleChange = <K extends FieldName>(name: K, value: FormState[K]) => {
    setForm((current) => {
      const next = { ...current, [name]: value } as FormState;
      const errorMessage = validateField(name, value, next);
      setFieldErrors((currentErrors) => ({ ...currentErrors, [name]: errorMessage || undefined }));
      if (name === "password" || name === "confirmPassword") {
        const confirmError = validateField("confirmPassword", next.confirmPassword, next);
        setFieldErrors((currentErrors) => ({ ...currentErrors, confirmPassword: confirmError || undefined }));
      }
      return next;
    });
  };

  const handleBlur = <K extends FieldName>(name: K) => {
    setTouched((current) => ({ ...current, [name]: true }));
    setFieldErrors((currentErrors) => ({
      ...currentErrors,
      [name]: validateField(name, form[name], form) || undefined,
    }));
  };

  // ── Mobile OTP handlers ────────────────────────────────────────────
  const mobileE164 = form.mobile ? `+91${form.mobile.replace(/\D/g, "").slice(-10)}` : "";
  const mobileValid = /^[6-9]\d{9}$/.test(form.mobile.replace(/\D/g, "").slice(-10));

  const sendMobileOtp = async () => {
    if (!mobileValid) {
      setMobileOtpError("Please enter a valid 10-digit Indian mobile number first.");
      return;
    }
    setMobileOtpState("sending");
    setMobileOtpError("");
    try {
      const res = await backendJsonFetch("/auth/mobile-otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile: mobileE164 }),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        throw new Error(payload?.message ?? "Failed to send OTP. Please try again.");
      }
      setMobileOtpState("waiting");
      setMobileOtpCooldown(45);
      setMobileOtpDigits(["", "", "", "", "", ""]);
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } catch (err) {
      setMobileOtpState("idle");
      setMobileOtpError(err instanceof Error ? err.message : "Failed to send OTP.");
    }
  };

  const handleOtpDigitChange = (index: number, value: string) => {
    const clean = value.replace(/\D/g, "");
    if (!clean) {
      const next = [...mobileOtpDigits];
      next[index] = "";
      setMobileOtpDigits(next);
      return;
    }

    if (clean.length > 1) {
      const pasted = clean.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      for (let i = 0; i < 6; i++) next[i] = pasted[i] || "";
      setMobileOtpDigits(next);
      const nextFocus = Math.min(pasted.length, 5);
      otpRefs.current[nextFocus]?.focus();
      return;
    }

    const next = [...mobileOtpDigits];
    next[index] = clean.slice(-1);
    setMobileOtpDigits(next);
    if (index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index: number, event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !mobileOtpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const verifyMobileOtp = async () => {
    const code = mobileOtpDigits.join("");
    if (code.length !== 6) { setMobileOtpError("Please enter the complete 6-digit OTP."); return; }
    setMobileOtpState("verifying");
    setMobileOtpError("");
    try {
      const res = await backendJsonFetch("/auth/mobile-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile: mobileE164, code }),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        throw new Error(payload?.message ?? "Invalid OTP. Please check and try again.");
      }
      setMobileOtpState("verified");
    } catch (err) {
      setMobileOtpState("waiting");
      setMobileOtpError(err instanceof Error ? err.message : "Invalid OTP.");
    }
  };

  const invitationEmail = invitationContext?.email ?? "";
  const invitationName = invitationContext?.fullName ?? "";
  const emailLocked = Boolean(invitationFlowActive && invitationEmail);
  const nameLocked = Boolean(invitationFlowActive && invitationName);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    // Block form submission until mobile OTP is verified
    if (mobileOtpState !== "verified") {
      setError("Please verify your mobile number with the SMS OTP before creating your account.");
      return;
    }

    const validation = validateForm();
    if (Object.keys(validation).length > 0) {
      setError("Please fix the highlighted fields.");
      return;
    }

    setSubmitting(true);
    setError("");

    const response = await backendJsonFetch("/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        mobile: mobileE164,
        fullName: emailLocked ? invitationName || form.fullName : form.fullName,
        email: emailLocked ? invitationEmail || form.email : form.email,
        invitationToken,
        mobileAlreadyVerified: true,
      }),
    });

    setSubmitting(false);

    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      setError(payload?.message ?? "Unable to create account right now.");
      return;
    }

    const payload = await response.json().catch(() => null);
    if (payload?.success) {
      if (typeof window !== "undefined") {
        try { localStorage.setItem("inherix_just_registered", "true"); } catch { /* ignore */ }
      }

      // Only carry invitation next-path if this was a genuine nominee invitation flow
      const hasValidInvitation = Boolean(invitationToken && nextPath?.startsWith("/onboarding/accept-invitation") && nextPath.includes("token="));
      const verifyEmailUrl = hasValidInvitation
        ? `/onboarding/verify-email?email=${encodeURIComponent(form.email.trim())}&next=${encodeURIComponent(nextPath!)}`
        : `/onboarding/verify-email?email=${encodeURIComponent(form.email.trim())}`;

      router.push(verifyEmailUrl);
      return;
    }

    setError(payload?.message ?? "Unable to create account right now.");
  };

  return (
    <OnboardingShell
      badge="Create your continuity account"
      title="Create your continuity account."
      subtitle="Start building your Family Continuity Plan and securely organize the records, contacts, and instructions you want protected."
      highlight="Use your account to begin organizing continuity details with trusted access and clear control."
      primaryImage={{
        src: "/onboarding-showcase/create-hero.jpg",
        alt: "Family using a secure digital continuity workspace",
        caption: "Family continuity workspace",
      }}
    >
      <div className="flex flex-col gap-8 sm:gap-10">
        <BrandHeader />

        <div className="w-full max-w-[560px] space-y-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[#163B8B]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#163B8B]">
                {mobileOtpState === "verified" ? "Step 2 of 2 — Set Password" : "Step 1 of 2 — Identity Verification"}
              </span>
            </div>
            <h2 className="text-[clamp(2rem,3.5vw,3.3rem)] font-black leading-[0.98] tracking-tight text-[#0F172A]">
              {mobileOtpState === "verified" ? "Create your password." : "Create your continuity account."}
            </h2>
            <p className="max-w-[52ch] text-[15px] leading-7 text-[#64748B]">
              {mobileOtpState === "verified"
                ? "Your mobile number is verified. Now choose a secure password to protect your account."
                : "Enter your contact details and verify your mobile number with an SMS OTP to begin."}
            </p>
          </div>

          {invitationFlowActive ? (
            <div className="rounded-[24px] border border-[#C7D2FE] bg-[#EEF4FF] p-4">
              <div className="flex items-center gap-2 text-[#163B8B]">
                <ShieldCheck className="h-5 w-5 shrink-0" />
                <span className="text-sm font-semibold uppercase tracking-[0.16em]">Nominee Invitation Active</span>
              </div>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                {invitationContext
                  ? `Creating invited account for ${invitationContext.fullName}${invitationContext.email ? ` (${invitationContext.email})` : ""}.`
                  : "Creating account with nominee invitation access."}
              </p>
            </div>
          ) : null}

          {error ? (
            <div id="create-account-error-container" className="scroll-mt-6">
              <Notice title="Account Setup Issue" className="border-red-200 bg-red-50 [&>svg]:text-red-600">
                <span className="text-red-900 font-medium">{error}</span>
              </Notice>
            </div>
          ) : null}

          <form className="space-y-5" onSubmit={onSubmit} noValidate id={formId}>

            {/* ── STEP 1: Full Name, Email, and Mobile Number ────────── */}
            <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Contact Details</span>
                {mobileOtpState === "verified" ? (
                  <span className="flex items-center gap-1 text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Mobile Verified
                  </span>
                ) : null}
              </div>

              {/* Full Name */}
              <FormField>
                <FieldLabel htmlFor="fullName">Full Name</FieldLabel>
                <div className="relative">
                  <User className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="fullName"
                    autoComplete="name"
                    value={form.fullName}
                    onChange={(event) => handleChange("fullName", event.target.value)}
                    onBlur={() => handleBlur("fullName")}
                    placeholder="e.g. Vikram Sharma"
                    className="pl-12"
                    disabled={nameLocked || mobileOtpState === "verified"}
                  />
                </div>
                {touched.fullName && fieldErrors.fullName ? <FieldHint className="text-red-600">{fieldErrors.fullName}</FieldHint> : null}
              </FormField>

              {/* Email Address */}
              <FormField>
                <FieldLabel htmlFor="email">Email Address</FieldLabel>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(event) => handleChange("email", event.target.value)}
                    onBlur={() => handleBlur("email")}
                    placeholder="name@example.com"
                    className="pl-12"
                    disabled={emailLocked || mobileOtpState === "verified"}
                  />
                </div>
                {touched.email && fieldErrors.email ? <FieldHint className="text-red-600">{fieldErrors.email}</FieldHint> : null}
              </FormField>

              {/* Mobile Number with Inline OTP verification */}
              <FormField>
                <FieldLabel htmlFor="mobile">Mobile Number (SMS OTP Verification)</FieldLabel>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <div className="pointer-events-none absolute left-3.5 top-1/2 flex -translate-y-1/2 items-center gap-1.5 font-bold text-[#0F172A] select-none text-sm border-r border-slate-300 pr-2.5">
                      <span className="text-base">🇮🇳</span>
                      <span>+91</span>
                    </div>
                    <Input
                      id="mobile"
                      inputMode="tel"
                      autoComplete="tel"
                      value={form.mobile}
                      onChange={(event) => {
                        const raw = event.target.value;
                        let cleaned = raw.replace(/\D/g, "");
                        if (cleaned.startsWith("91") && cleaned.length > 10) cleaned = cleaned.slice(2);
                        else if (cleaned.startsWith("0") && cleaned.length === 11) cleaned = cleaned.slice(1);
                        cleaned = cleaned.slice(0, 10);
                        handleChange("mobile", cleaned);
                      }}
                      onBlur={() => handleBlur("mobile")}
                      placeholder="XXXXX XXXXX"
                      className="pl-24"
                      disabled={mobileOtpState === "verified"}
                    />
                  </div>

                  {/* Verified badge or Send OTP button */}
                  {mobileOtpState === "verified" ? (
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-700 shrink-0">
                      <CheckCircle2 className="h-4 w-4" />
                      Verified
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={sendMobileOtp}
                      disabled={!mobileValid || mobileOtpState === "sending" || mobileOtpState === "verifying" || mobileOtpCooldown > 0}
                      className="shrink-0 rounded-xl border border-[#163B8B] bg-[#163B8B] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1E40AF] disabled:opacity-50 disabled:cursor-not-allowed transition-all whitespace-nowrap flex items-center justify-center gap-2"
                    >
                      <Smartphone className="h-4 w-4" />
                      {mobileOtpState === "sending"
                        ? "Sending…"
                        : mobileOtpCooldown > 0
                        ? `Resend in ${mobileOtpCooldown}s`
                        : mobileOtpState === "waiting"
                        ? "Resend OTP"
                        : "Send OTP"}
                    </button>
                  )}
                </div>

                {mobileOtpState === "verified" ? (
                  <div className="flex items-center gap-2 text-sm text-emerald-700 font-medium pt-1">
                    <CheckCircle2 className="h-4 w-4" />
                    Mobile number verified via Twilio SMS OTP ✓
                  </div>
                ) : (
                  <FieldHint>We send a 6-digit SMS OTP to verify your mobile number.</FieldHint>
                )}

                {touched.mobile && fieldErrors.mobile && mobileOtpState !== "verified" ? (
                  <FieldHint className="text-red-600">{fieldErrors.mobile}</FieldHint>
                ) : null}

                {/* API errors from OTP send/verify */}
                {mobileOtpError && mobileOtpState !== "waiting" && mobileOtpState !== "verifying" ? (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 mt-2">
                    <span className="mt-0.5 h-4 w-4 shrink-0 text-red-500">⚠</span>
                    <p className="text-sm text-red-700 font-medium">{mobileOtpError}</p>
                  </div>
                ) : null}

                {/* Inline OTP input — shown after Send OTP is clicked */}
                {(mobileOtpState === "waiting" || mobileOtpState === "verifying") ? (
                  <div className="mt-3 space-y-3 rounded-2xl border border-[#C7D2FE] bg-[#EEF4FF] p-4">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Phone className="h-4 w-4 text-[#163B8B] shrink-0" />
                      <span className="text-sm font-bold text-[#163B8B]">
                        Enter the 6-digit SMS code sent to +91&nbsp;{form.mobile}
                      </span>
                    </div>

                    {mobileOtpError ? (
                      <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3">
                        <span className="mt-0.5 shrink-0 text-red-500">⚠</span>
                        <p className="text-sm text-red-700 font-medium">{mobileOtpError}</p>
                      </div>
                    ) : null}

                    {/* 6 digit input boxes */}
                    <div className="flex gap-1.5 sm:gap-2">
                      {mobileOtpDigits.map((digit, index) => (
                        <input
                          key={index}
                          ref={(el) => { otpRefs.current[index] = el; }}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={digit}
                          onChange={(e) => handleOtpDigitChange(index, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(index, e)}
                          className="h-11 sm:h-12 w-full text-center text-base sm:text-lg font-bold text-slate-900 bg-white border border-slate-200 rounded-xl focus:border-[#163B8B] focus:outline-none focus:ring-2 focus:ring-[#163B8B]/20 transition-all"
                          disabled={mobileOtpState === "verifying"}
                          aria-label={`OTP digit ${index + 1}`}
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        onClick={verifyMobileOtp}
                        disabled={mobileOtpState === "verifying" || mobileOtpDigits.join("").length !== 6}
                        className="h-10 flex-1 rounded-xl text-sm font-bold"
                      >
                        {mobileOtpState === "verifying" ? "Verifying…" : "Verify OTP"}
                      </Button>
                      <button
                        type="button"
                        onClick={sendMobileOtp}
                        disabled={mobileOtpCooldown > 0}
                        className="flex items-center gap-1 text-sm font-medium text-[#163B8B] disabled:opacity-50 hover:underline px-2 py-1"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        {mobileOtpCooldown > 0 ? `${mobileOtpCooldown}s` : "Resend"}
                      </button>
                    </div>
                  </div>
                ) : null}
              </FormField>
            </div>

            {/* ── STEP 2: Password and Submit (REVEALED ONLY AFTER MOBILE IS VERIFIED) ── */}
            {mobileOtpState === "verified" ? (
              <div className="space-y-4 rounded-3xl border border-emerald-200 bg-emerald-50/40 p-5 sm:p-6 shadow-sm transition-all">
                <div className="flex items-center gap-2 text-emerald-800">
                  <Sparkles className="h-4 w-4 text-emerald-600" />
                  <span className="text-xs font-bold uppercase tracking-wider">Step 2: Choose Password</span>
                </div>

                {/* Password */}
                <FormField>
                  <FieldLabel htmlFor="password">Create Password</FieldLabel>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={form.password}
                      onChange={(event) => handleChange("password", event.target.value)}
                      onBlur={() => handleBlur("password")}
                      placeholder="Create Password"
                      className="pl-12 pr-12 bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-[#163B8B]"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                  <FieldHint>
                    Use 8+ characters with a mix of upper-case, lower-case, and numbers. Score:
                    {` ${passwordScore}/4`}
                  </FieldHint>
                  {touched.password && fieldErrors.password ? <FieldHint className="text-red-600">{fieldErrors.password}</FieldHint> : null}
                </FormField>

                {/* Confirm Password */}
                <FormField>
                  <FieldLabel htmlFor="confirmPassword">Confirm Password</FieldLabel>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      value={form.confirmPassword}
                      onChange={(event) => handleChange("confirmPassword", event.target.value)}
                      onBlur={() => handleBlur("confirmPassword")}
                      placeholder="Confirm Password"
                      className="pl-12 pr-12 bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((value) => !value)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-[#163B8B]"
                      aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                    >
                      {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                  {touched.confirmPassword && fieldErrors.confirmPassword ? <FieldHint className="text-red-600">{fieldErrors.confirmPassword}</FieldHint> : null}
                </FormField>

                {/* Consent */}
                <label className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 cursor-pointer">
                  <Checkbox
                    checked={form.consent}
                    onChange={(event) => handleChange("consent", event.target.checked)}
                    className="mt-1"
                  />
                  <span className="text-[13px] leading-6 text-[#4B5563]">
                    I agree to the{" "}
                    <span className="font-semibold text-[#2453A6]">Terms & Privacy Policy</span>{" "}
                    and{" "}
                    <span className="font-semibold text-[#2453A6]">Consent Policy</span>
                  </span>
                </label>
                {touched.consent && fieldErrors.consent ? <FieldHint className="text-red-600">{fieldErrors.consent}</FieldHint> : null}

                <Button
                  type="submit"
                  className="flex h-[56px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold mt-2"
                  disabled={submitting || Boolean(invitationFlowActive && !invitationToken)}
                >
                  <ShieldCheck className="h-5 w-5" />
                  <span className="flex-1 text-center font-bold">
                    {submitting ? "Creating Account..." : invitationFlowActive ? "Create Invited Account" : "Start Continuity Setup"}
                  </span>
                  <ArrowRight className="h-5 w-5" />
                </Button>
              </div>
            ) : (
              /* Informational banner when mobile is not yet verified */
              <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-[#EEF4FF] p-4 text-[#163B8B]">
                <Smartphone className="h-5 w-5 shrink-0 mt-0.5 text-[#163B8B]" />
                <p className="text-sm font-medium leading-6">
                  Verify your mobile number with the SMS OTP above to unlock the password setup step.
                </p>
              </div>
            )}
          </form>

          <div className="text-sm text-[#64748B]">
            Already have an account?{" "}
            <Link href="/onboarding/login" className="font-semibold text-[#2453A6] hover:text-[#1E40AF]">
              Sign In
            </Link>
          </div>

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
