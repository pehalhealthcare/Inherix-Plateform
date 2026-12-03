"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ShieldCheck, UserPlus, LogIn, UserCheck, Loader2 } from "lucide-react";

import BrandHeader from "@/components/onboarding/BrandHeader";
import OnboardingShell from "@/components/onboarding/OnboardingShell";
import { Button } from "@/components/inherix/button";
import { Notice } from "@/components/inherix/notice";
import { performSignOut, setAccessToken } from "@/lib/auth-state";
import { BackendApiError } from "@/lib/backend-api";
import { acceptNomineeInvitation, loadNomineeInvitationContext, resendExpiredNomineeInvitation } from "@/lib/nominees";
import { formatDateTime } from "@/lib/records";
import { getCurrentUser } from "@/lib/trigger-api";

type InvitationContext = {
  fullName: string;
  email: string | null;
  expiresAt: string | null;
  isExpired: boolean;
};

export default function AcceptInvitationClient({ token }: { token: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() => (token ? "" : "The invitation link is missing its token."));
  const [success, setSuccess] = useState(false);
  const [wrongUserState, setWrongUserState] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState("");
  const [invitationContext, setInvitationContext] = useState<InvitationContext | null>(null);
  const [currentAccountEmail, setCurrentAccountEmail] = useState<string | null>(null);
  const [isCheckingUser, setIsCheckingUser] = useState(true);

  const hasAttemptedAutoAccept = useRef(false);

  useEffect(() => {
    if (!token) {
      setIsCheckingUser(false);
      return;
    }

    let cancelled = false;

    const loadData = async () => {
      try {
        const payload = await loadNomineeInvitationContext(token);
        if (!cancelled) {
          setInvitationContext(payload.invitation);
        }
      } catch {
        // Invitation details will be verified on submit if backend lookup fails.
      }

      try {
        const me = await getCurrentUser();
        if (!cancelled) {
          setCurrentAccountEmail(me.user.email);
        }
      } catch {
        if (!cancelled) {
          setCurrentAccountEmail(null);
        }
      } finally {
        if (!cancelled) {
          setIsCheckingUser(false);
        }
      }
    };

    void loadData();

    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (!invitationContext?.email || !currentAccountEmail) {
      return;
    }

    if (invitationContext.email.toLowerCase() !== currentAccountEmail.toLowerCase()) {
      setWrongUserState(true);
      setError("This invitation belongs to a different email address. Sign out and continue with the invited account.");
    }
  }, [currentAccountEmail, invitationContext]);

  const handleAccept = useCallback(async () => {
    if (!token) {
      setError("The invitation link is missing its token.");
      return;
    }

    setLoading(true);
    setError("");
    setWrongUserState(false);

    try {
      const payload = await acceptNomineeInvitation(token);

      if (payload.accessToken) {
        setAccessToken(payload.accessToken);
      }

      setSuccess(true);
      window.location.assign(payload.nextPath || "/dashboard/released-documents/request");
    } catch (acceptError) {
      if (acceptError instanceof BackendApiError && acceptError.statusCode === 401) {
        window.location.assign(`/onboarding/login?next=${encodeURIComponent(`/onboarding/accept-invitation?token=${token}`)}`);
        return;
      }
      if (acceptError instanceof BackendApiError && acceptError.statusCode === 403) {
        setWrongUserState(true);
        setError("This invitation belongs to a different email address. Sign out and use the invited email, or create the account for the invited person first.");
        setLoading(false);
        return;
      }
      if (currentAccountEmail) {
        window.location.assign("/dashboard/released-documents/request");
        return;
      }
      setError(acceptError instanceof Error ? acceptError.message : "Unable to accept this invitation.");
      setLoading(false);
    }
  }, [currentAccountEmail, token]);

  useEffect(() => {
    if (
      !token ||
      isCheckingUser ||
      !currentAccountEmail ||
      wrongUserState ||
      hasAttemptedAutoAccept.current
    ) {
      return;
    }

    const invitationEmail = invitationContext?.email?.trim().toLowerCase();
    if (invitationEmail && invitationEmail !== currentAccountEmail.trim().toLowerCase()) {
      setWrongUserState(true);
      setError("This invitation belongs to a different email address. Sign out and continue with the invited account.");
      return;
    }

    hasAttemptedAutoAccept.current = true;
    void handleAccept();
  }, [currentAccountEmail, handleAccept, invitationContext?.email, isCheckingUser, token, wrongUserState]);

  async function handleLogoutAndReturn() {
    setWrongUserState(false);
    await performSignOut();
    window.location.replace(`/onboarding/login?next=${encodeURIComponent(`/onboarding/accept-invitation?token=${token}`)}`);
  }

  async function handleResendInvitation() {
    if (!token) {
      return;
    }

    setResending(true);
    setResendSuccess("");
    setError("");

    try {
      const payload = await resendExpiredNomineeInvitation(token);
      const resend = payload && typeof payload === "object" && "resend" in payload
        ? (payload as { resend?: { expiresAt: string | null } }).resend
        : undefined;

      setInvitationContext((current) =>
        current
          ? {
              ...current,
              expiresAt: resend?.expiresAt ?? current.expiresAt,
              isExpired: false,
            }
          : current
      );
      setResendSuccess("A fresh invitation has been sent to the nominee email address.");
    } catch (resendError) {
      setError(resendError instanceof Error ? resendError.message : "Unable to resend the invitation.");
    } finally {
      setResending(false);
    }
  }

  const createAccountHref = `/onboarding/create-account?token=${encodeURIComponent(token)}&email=${encodeURIComponent(invitationContext?.email || "")}&next=${encodeURIComponent(`/onboarding/accept-invitation?token=${token}`)}`;
  const loginHref = `/onboarding/login?next=${encodeURIComponent(`/onboarding/accept-invitation?token=${token}`)}`;

  return (
    <OnboardingShell
      badge="Invitation"
      title="Accept your nominee invitation."
      subtitle="Confirm the invitation token to activate nominee access with the correct scoped permissions."
      highlight="Nominee access stays limited to the owner-approved release process."
      primaryImage={{
        src: "/onboarding-showcase/welcome-secondary-2.jpg",
        alt: "Nominee invitation and controlled access concept",
        caption: "Invitation flow",
      }}
    >
      <div className="flex flex-col gap-6 sm:gap-8">
        <BrandHeader />

        <div className="max-w-[620px] space-y-4 sm:space-y-5">
          <div className="space-y-2 sm:space-y-3">
            <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.24em] text-[#163B8B]">
              Nominee Invitation
            </p>
            <h2 className="text-[clamp(1.8rem,3vw,3.2rem)] font-black leading-[1.05] tracking-tight text-[#0F172A]">
              {success
                ? "Nominee access activated!"
                : currentAccountEmail
                ? "Confirm & activate nominee access"
                : "Confirm your invitation"}
            </h2>
            <p className="max-w-[52ch] text-[14px] sm:text-[16px] leading-6 sm:leading-7 text-[#64748B]">
              We will confirm your invitation token and activate your nominee account after you sign in with the invited email.
            </p>
          </div>

          {token ? <Notice title="Invitation link detected">This invitation is time-limited and can only be used once.</Notice> : null}

          {invitationContext ? (
            <Notice title="Invited nominee">
              <div className="space-y-1">
                <p className="text-base font-bold text-[#0F172A]">{invitationContext.fullName}</p>
                <p className="text-sm font-medium text-slate-700">{invitationContext.email ?? "No email on file"}</p>
                {invitationContext.expiresAt ? (
                  <p className="text-xs uppercase tracking-[0.18em] text-slate-500 pt-1">
                    {invitationContext.isExpired ? "Expired" : "Expires"} {formatDateTime(invitationContext.expiresAt)}
                  </p>
                ) : null}
              </div>
            </Notice>
          ) : null}

          {resendSuccess ? <Notice title="Invitation resent">{resendSuccess}</Notice> : null}
          {error ? <Notice title="Notice">{error}</Notice> : null}

          {wrongUserState ? (
            <div className="rounded-[24px] border border-amber-200 bg-amber-50 p-5 space-y-3">
              <p className="text-sm font-bold text-amber-900">Wrong account detected</p>
              <p className="text-sm leading-6 text-amber-900/80">
                This invitation is tied to <span className="font-semibold">{invitationContext?.email}</span>. You are currently signed in as <span className="font-semibold">{currentAccountEmail}</span>.
              </p>
              <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => void handleLogoutAndReturn()}
                  className="h-11 rounded-2xl bg-amber-600 px-4 text-xs sm:text-sm font-bold text-white transition hover:bg-amber-700 shadow-sm"
                >
                  Sign out and continue invite
                </button>
                <Link
                  href={loginHref}
                  className="inline-flex h-11 items-center justify-center rounded-2xl border border-amber-300 bg-white px-4 text-xs sm:text-sm font-bold text-amber-900 transition hover:bg-amber-50"
                >
                  Sign in as invited user
                </Link>
              </div>
            </div>
          ) : null}

          <div className="rounded-[24px] border border-[#DCE3EC] bg-white/70 p-4 shadow-xs">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#163B8B]" />
              <p className="text-xs sm:text-sm leading-5 sm:leading-6 text-[#64748B]">
                Nominees do not gain unrestricted vault access. Only owner-approved access rules and released documents are accessible.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-[24px] border border-[#DCE3EC] bg-[#EEF4FF]">
            {loading || isCheckingUser ? (
              <Loader2 className="h-10 w-10 animate-spin text-[#163B8B]" />
            ) : (
              <UserPlus className="h-10 w-10 sm:h-12 sm:w-12 text-[#163B8B]" />
            )}
          </div>

          {currentAccountEmail && !wrongUserState ? (
            /* User is already signed in with matching email */
            <Button
              type="button"
              onClick={handleAccept}
              className="h-14 w-full rounded-2xl font-bold text-base shadow-md"
              disabled={loading || !token}
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="h-5 w-5 animate-spin" /> Accepting Invitation...
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <UserCheck className="h-5 w-5" /> Accept & Open Nominee Desk
                </span>
              )}
            </Button>
          ) : (
            /* User is NOT signed in or wrong account */
            <div className="flex flex-col sm:flex-row gap-3 w-full">
              <Link
                href={loginHref}
                className="flex-1 inline-flex h-13 items-center justify-center gap-2 rounded-2xl bg-[#163B8B] px-5 text-sm sm:text-base font-bold text-white shadow-md transition hover:bg-[#12306f]"
              >
                <LogIn className="h-4 w-4" /> Sign In to Accept
              </Link>
              <Link
                href={createAccountHref}
                className="flex-1 inline-flex h-13 items-center justify-center gap-2 rounded-2xl border border-[#DCE3EC] bg-white px-5 text-sm sm:text-base font-bold text-[#163B8B] shadow-xs transition hover:bg-[#F8FAFC]"
              >
                <UserPlus className="h-4 w-4" /> Create Account to Accept
              </Link>
            </div>
          )}

          {invitationContext?.isExpired ? (
            <div className="rounded-[24px] border border-amber-200 bg-amber-50 p-4 space-y-3">
              <p className="text-sm font-bold text-amber-900">This invitation link has expired.</p>
              <p className="text-xs sm:text-sm leading-6 text-amber-900/80">
                You can create your account now, and request a fresh invitation link from the vault owner.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleResendInvitation()}
                  disabled={resending}
                  className="h-11 rounded-2xl bg-amber-600 px-4 text-xs sm:text-sm font-bold text-white transition hover:bg-amber-700 disabled:opacity-60"
                >
                  {resending ? "Resending..." : "Resend Invitation Email"}
                </button>
                <Link
                  href={createAccountHref}
                  className="inline-flex h-11 items-center rounded-2xl border border-amber-300 bg-white px-4 text-xs sm:text-sm font-bold text-amber-900 transition hover:bg-amber-50"
                >
                  Create Account First
                </Link>
              </div>
            </div>
          ) : null}

          <div className="rounded-[24px] border border-[#DCE3EC] bg-[#F8FAFC] p-4 text-xs sm:text-sm leading-6 text-[#4B5563]">
            After registering or signing in, you will be automatically returned to this page to activate your nominee access rules.
          </div>
        </div>
      </div>
    </OnboardingShell>
  );
}
