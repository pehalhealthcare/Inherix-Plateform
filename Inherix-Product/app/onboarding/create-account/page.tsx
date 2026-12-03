"use client";

import { useMemo, useRef, useState, useEffect } from "react";
import type { FormEvent, KeyboardEvent as ReactKeyboardEvent } from "react";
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
} from "lucide-react";

import BrandHeader from "@/components/onboarding/BrandHeader";
import { Button } from "@/components/inherix/button";
import { Input } from "@/components/inherix/input";
import { Checkbox } from "@/components/inherix/checkbox";
import { Notice } from "@/components/inherix/notice";
import { FieldHint, FieldLabel, FormField } from "@/components/inherix/field";
import { backendJsonFetch } from "@/lib/auth-state";
import { loadNomineeInvitationContext } from "@/lib/nominees";
import OnboardingShell from "@/components/onboarding/OnboardingShell";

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

// Mobile OTP state machine
type MobileOtpState = "idle" | "sending" | "waiting" | "verifying" | "verified";

const initialState: FormState = {
  fullName: "",
  email: "",
  mobile: "",
  password: "",
  confirmPassword: "",
  consent: false,
};

export default function CreateAccountScreen() {
  const router = useRouter();
  const [search] = useState(() => (typeof window !== "undefined" ? window.location.search : ""));
  const [form, setForm] = useState<FormState>(initialState);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [nextPath, setNextPath] = useState<string | null>(null);
  const [invitationToken, setInvitationToken] = useState<string | null>(null);
  const [invitationContext, setInvitationContext] = useState<{ fullName: string; email: string | null; expiresAt: string | null; isExpired: boolean } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const invitationFlowActive = Boolean(invitationToken && (Boolean(invitationToken) || nextPath?.startsWith("/onboarding/accept-invitation")));

  // ── Mobile OTP inline state ──────────────────────────────────────────
  const [mobileOtpState, setMobileOtpState] = useState<MobileOtpState>("idle");
  const [mobileOtpDigits, setMobileOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [mobileOtpError, setMobileOtpError] = useState("");
  const [mobileOtpCooldown, setMobileOtpCooldown] = useState(0);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (mobileOtpCooldown > 0) {
      const t = setTimeout(() => setMobileOtpCooldown(mobileOtpCooldown - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [mobileOtpCooldown]);

  // Reset OTP state if mobile number changes
  useEffect(() => {
    if (mobileOtpState === "verified" || mobileOtpState === "waiting") {
      setMobileOtpState("idle");
      setMobileOtpDigits(["", "", "", "", "", ""]);
      setMobileOtpError("");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.mobile]);

  useEffect(() => {
    if (error && typeof window !== "undefined") {
      const errorEl = document.getElementById("notice-error-container");
      if (errorEl) {
        errorEl.scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  }, [error]);

  function resolveInvitationToken(search: URLSearchParams, inviteNextPath: string | null) {
    const directToken = search.get("token");
    if (directToken) return directToken;
    if (!inviteNextPath) return null;
    try {
      const nextUrl = new URL(inviteNextPath, window.location.origin);
      if (nextUrl.pathname !== "/onboarding/accept-invitation") return null;
      return nextUrl.searchParams.get("token");
    } catch {
      return null;
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(search);
    const inviteNextPath = params.get("next");
    const resolvedToken = resolveInvitationToken(params, inviteNextPath);
    setNextPath(inviteNextPath);
    setInvitationToken(resolvedToken);
    const inviteEmail = params.get("email");
    if (inviteEmail) {
      setForm((current) => (current.email ? current : { ...current, email: inviteEmail }));
    }
    if (!resolvedToken) return;
    let cancelled = false;
    const loadInvitation = async () => {
      try {
        const payload = await loadNomineeInvitationContext(resolvedToken);
        if (cancelled) return;
        setInvitationContext(payload.invitation);
        setForm((current) => ({
          ...current,
          fullName: current.fullName || payload.invitation.fullName,
          email: current.email || payload.invitation.email || "",
        }));
      } catch {
        // Fallback to the email query param if invitation lookup is unavailable
      }
    };
    void loadInvitation();
    return () => { cancelled = true; };
  }, [search]);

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
    const digitsOnly = value.replace(/\D/g, "");
    if (!digitsOnly) {
      const next = [...mobileOtpDigits]; next[index] = ""; setMobileOtpDigits(next); return;
    }
    if (digitsOnly.length > 1) {
      const pasted = digitsOnly.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      for (let i = 0; i < 6; i++) next[i] = pasted[i] || "";
      setMobileOtpDigits(next);
      otpRefs.current[Math.min(pasted.length, 5)]?.focus();
      return;
    }
    const next = [...mobileOtpDigits]; next[index] = digitsOnly.slice(-1); setMobileOtpDigits(next);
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
      setError("Please verify your mobile number with the OTP before creating your account.");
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
        // Tell the backend mobile is already verified inline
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

      // Mobile was verified inline — go straight to email verification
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
        caption: "Account setup",
      }}
    >
      <div className="flex flex-col gap-10">
        <BrandHeader />

        <div className="max-w-[620px] space-y-6">
          <div className="space-y-3">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[#163B8B]">
              Create your continuity account
            </p>
            <h2 className="text-[clamp(2.2rem,3.6vw,3.45rem)] font-black leading-[0.98] tracking-tight text-[#0F172A]">
              Create your account and begin the continuity plan.
            </h2>
            <p className="max-w-[56ch] text-[16px] leading-7 text-[#64748B]">
              Start building your Family Continuity Plan and securely organize the
              records, contacts, and instructions you want protected.
            </p>
            {invitationContext ? (
              <Notice title="Invite-only account loaded">
                <span className="block font-semibold text-[#0F172A]">{invitationContext.fullName}</span>
                {invitationContext.email ? <span className="block text-slate-600">{invitationContext.email}</span> : null}
                {invitationContext.expiresAt ? (
                  <span className="block text-xs uppercase tracking-[0.22em] text-slate-500">
                    Expires {new Date(invitationContext.expiresAt).toLocaleString()}
                  </span>
                ) : null}
              </Notice>
            ) : null}
            {invitationFlowActive && !invitationToken ? (
              <Notice title="Invitation token required">
                This invite flow needs the original invitation token to keep the account bound to the nominee record.
              </Notice>
            ) : null}
            {invitationFlowActive ? (
              <Notice title="Invitation flow detected">
                After registration and email verification, we will send you back to the invitation screen so you can accept the nominee invite.
              </Notice>
            ) : null}
          </div>

          {error ? (
            <div id="notice-error-container">
              <Notice title="Account Setup Notice">
                <span>{error}</span>
                {error.toLowerCase().includes("already exists") || error.toLowerCase().includes("registered") ? (
                  <div className="mt-2">
                    <Link
                      href={`/onboarding/login?email=${encodeURIComponent(form.email.trim())}&next=${encodeURIComponent(nextPath || (invitationToken ? `/onboarding/accept-invitation?token=${invitationToken}` : "/dashboard"))}`}
                      className="inline-flex items-center gap-1 text-[#163B8B] font-bold underline hover:text-[#0F2B6B]"
                    >
                      Sign in with your email now ➔
                    </Link>
                  </div>
                ) : null}
              </Notice>
            </div>
          ) : null}

          <form className="space-y-4" onSubmit={onSubmit}>
            {/* Full Name */}
            <FormField>
              <FieldLabel htmlFor="fullName">Full Name</FieldLabel>
              <div className="relative">
                <User className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <Input
                  id="fullName"
                  value={form.fullName}
                  onChange={(event) => handleChange("fullName", event.target.value)}
                  onBlur={() => handleBlur("fullName")}
                  placeholder="Full Name"
                  className="pl-12"
                  readOnly={nameLocked}
                />
              </div>
              {nameLocked ? <FieldHint>Loaded from the invitation and locked to this nominee account.</FieldHint> : null}
              {touched.fullName && fieldErrors.fullName ? <FieldHint className="text-red-600">{fieldErrors.fullName}</FieldHint> : null}
            </FormField>

            {/* Email */}
            <FormField>
              <FieldLabel htmlFor="email">Email Address</FieldLabel>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <Input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={(event) => handleChange("email", event.target.value)}
                  onBlur={() => handleBlur("email")}
                  placeholder="Email Address"
                  className="pl-12"
                  readOnly={emailLocked}
                />
              </div>
              {emailLocked ? <FieldHint>Must match the invited nominee email.</FieldHint> : null}
              {touched.email && fieldErrors.email ? <FieldHint className="text-red-600">{fieldErrors.email}</FieldHint> : null}
            </FormField>

            {/* ── Mobile Number + Inline OTP ── */}
            <FormField>
              <FieldLabel htmlFor="mobile">Mobile Number</FieldLabel>

              {/* Number + button — stacks to column on very small screens */}
              <div className="flex flex-col gap-2 sm:flex-row">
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
                  <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-700 shrink-0">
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
                <div className="flex items-center gap-2 text-sm text-emerald-700 font-medium">
                  <CheckCircle2 className="h-4 w-4" />
                  Mobile number verified via SMS OTP ✓
                </div>
              ) : (
                <FieldHint>We use this only for security and continuity communications.</FieldHint>
              )}

              {touched.mobile && fieldErrors.mobile && mobileOtpState !== "verified" ? (
                <FieldHint className="text-red-600">{fieldErrors.mobile}</FieldHint>
              ) : null}

              {/* Always show API errors from OTP send/verify */}
              {mobileOtpError && mobileOtpState !== "waiting" && mobileOtpState !== "verifying" ? (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3">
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

                  {/* Error from OTP verification */}
                  {mobileOtpError ? (
                    <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3">
                      <span className="mt-0.5 shrink-0 text-red-500">⚠</span>
                      <p className="text-sm text-red-700 font-medium">{mobileOtpError}</p>
                    </div>
                  ) : null}

                  {/* 6 digit boxes — responsive */}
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
                        className="h-10 sm:h-12 w-full text-center text-base sm:text-lg font-bold text-slate-900 bg-white border border-slate-200 rounded-xl focus:border-[#163B8B] focus:outline-none focus:ring-2 focus:ring-[#163B8B]/20 transition-all"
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
                      className="flex items-center gap-1 text-sm font-medium text-[#163B8B] disabled:opacity-50 hover:underline"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      {mobileOtpCooldown > 0 ? `${mobileOtpCooldown}s` : "Resend"}
                    </button>
                  </div>
                </div>
              ) : null}
            </FormField>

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
                  className="pl-12 pr-12"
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
                  className="pl-12 pr-12"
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
            <label className="flex items-start gap-3 rounded-2xl border border-[#DCE3EC] bg-[#F8FAFD] p-4">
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

            {/* Submit — locked until mobile is verified */}
            {mobileOtpState !== "verified" ? (
              <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <Smartphone className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-sm text-amber-800 font-medium">
                  Please verify your mobile number with an SMS OTP before creating your account.
                </p>
              </div>
            ) : null}

            <Button
              type="submit"
              className="flex h-[60px] w-full items-center justify-center"
              disabled={submitting || Boolean(invitationFlowActive && !invitationToken) || mobileOtpState !== "verified"}
            >
              <ShieldCheck className="h-5 w-5" />
              <span className="flex-1 text-center text-sm font-semibold">
                {submitting ? "Creating Account..." : invitationFlowActive ? "Create Invited Account" : "Start Continuity Setup"}
              </span>
              <ArrowRight className="h-5 w-5" />
            </Button>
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
