"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Mail, ShieldCheck } from "lucide-react";

import BrandHeader from "@/components/onboarding/BrandHeader";
import OnboardingShell from "@/components/onboarding/OnboardingShell";

function ResetSentContent() {
  const searchParams = useSearchParams();
  const email = searchParams.get("email") ?? "your email address";

  return (
    <div className="max-w-[620px] space-y-6">
      <div className="space-y-3">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[#163B8B]">
          Almost there
        </p>
        <h2 className="text-[clamp(2.1rem,3.5vw,3.3rem)] font-black leading-[0.98] tracking-tight text-[#0F172A]">
          Check your inbox to finish the reset.
        </h2>
        <p className="max-w-[52ch] text-[16px] leading-7 text-[#64748B]">
          Your mobile has been verified. We sent a secure password reset link to{" "}
          <strong className="text-slate-900">{email}</strong>. Click that link to choose a new password.
        </p>
      </div>

      {/* Mobile verified badge */}
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
        <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-bold text-emerald-900">Mobile OTP Verified ✓</p>
          <p className="text-sm text-emerald-700 mt-0.5">
            Your identity has been confirmed. Check your email for the reset link.
          </p>
        </div>
      </div>

      {/* Email check card */}
      <div className="flex items-start gap-4 rounded-3xl border border-[#C7D2FE] bg-[#EEF4FF] p-5 shadow-sm">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#163B8B] text-white shadow-md">
          <Mail className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-bold text-[#0F172A]">Check your email inbox</h3>
          <p className="text-sm leading-6 text-slate-600">
            Open the email sent to <strong className="text-slate-900">{email}</strong> and click the &ldquo;Reset Password&rdquo; button to continue. The link expires in <strong>15 minutes</strong>.
          </p>
        </div>
      </div>

      <div className="text-sm text-[#64748B]">
        Didn&apos;t get the email?{" "}
        <Link
          href="/onboarding/forgot-password"
          className="font-semibold text-[#2453A6] hover:text-[#1E40AF]"
        >
          Request a new reset link
        </Link>
      </div>

      <div className="flex items-start gap-3 rounded-[24px] border border-[#DCE3EC] bg-white/70 p-4 shadow-[0_12px_28px_rgba(15,23,42,0.04)]">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#163B8B]" />
        <p className="text-sm leading-6 text-[#4B5563]">
          Your information is encrypted and accessible only through a structured release process.
        </p>
      </div>
    </div>
  );
}

export default function ResetSentPage() {
  return (
    <OnboardingShell
      badge="Check your email"
      title="Mobile verified — now check your email."
      subtitle="Your mobile number has been verified. Click the reset link we sent to your email to set a new password."
      highlight="Reset links expire in 15 minutes and are single-use for your security."
      primaryImage={{
        src: "/onboarding-showcase/login-secondary-1.jpg",
        alt: "Secure email and mobile verification confirmation",
        caption: "Identity confirmed",
      }}
    >
      <div className="flex flex-col gap-8">
        <BrandHeader />
        <Suspense fallback={<div className="p-6 text-slate-500 font-medium">Loading reset confirmation…</div>}>
          <ResetSentContent />
        </Suspense>
      </div>
    </OnboardingShell>
  );
}
