"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Clock,
  Download,
  Lock,
  Mail,
  MoreVertical,
  Phone,
  Plus,
  RefreshCcw,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";

import { getErrorMessage, isAuthenticationError, isDatabaseUnavailableError } from "@/lib/dashboard-errors";
import { formatRelationship, getInvitationTone, getNomineeStatusTone } from "@/lib/records";
import { loadNominees, removeNominee, resendNomineeInvitation, type NomineeApiRecord } from "@/lib/nominees";

function getInitials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function getMemberBadge(nominee: NomineeApiRecord) {
  if (nominee.status === "ACTIVE") return { label: "Trusted", color: "#10B981", bg: "#D1FAE5" };
  if (nominee.status === "INVITED") {
    if (nominee.invitationStatus === "SENT" || nominee.invitationStatus === "PENDING") {
      return { label: "Invitation Sent", color: "#F59E0B", bg: "#FEF3C7" };
    }
    return { label: "Invited", color: "#F59E0B", bg: "#FEF3C7" };
  }
  if (nominee.status === "REMOVED") return { label: "Archived", color: "#6B7280", bg: "#F3F4F6" };
  return { label: "Family", color: "#163B8C", bg: "#EEF4FF" };
}

function getAccessLabel(nominee: NomineeApiRecord) {
  if (nominee.status === "ACTIVE") return { label: "Can request access", color: "#163B8C" };
  if (nominee.status === "INVITED") return { label: "Invitation pending", color: "#F59E0B" };
  return { label: "View only", color: "#6B7280" };
}

export default function FamilyPage() {
  const authHelpText = "Sign in to view nominee management.";
  const databaseHelpText = "The backend cannot reach PostgreSQL right now.";
  const [query, setQuery] = useState("");
  const [nominees, setNominees] = useState<NomineeApiRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ title: string; message: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<NomineeApiRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const payload = await loadNominees();
        if (!cancelled) {
          setNominees(payload.nominees);
          setError(null);
        }
      } catch (loadError) {
        if (!cancelled) {
          if (isAuthenticationError(loadError)) setError(authHelpText);
          else if (isDatabaseUnavailableError(loadError)) setError(databaseHelpText);
          else setError(getErrorMessage(loadError, "Unable to load nominees."));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    const interval = setInterval(load, 5000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const activeNominees = useMemo(() => nominees.filter((n) => n.status !== "REMOVED"), [nominees]);
  const trustedNominees = useMemo(() => nominees.filter((n) => n.status === "ACTIVE"), [nominees]);
  const pendingNominees = useMemo(() => nominees.filter((n) => n.status === "INVITED"), [nominees]);

  const visibleNominees = useMemo(
    () =>
      nominees
        .filter((n) => n.status !== "REMOVED")
        .filter((n) =>
          [n.fullName, n.email, n.mobile, formatRelationship(n.relationship as any, n.customRelationship ?? undefined)]
            .join(" ")
            .toLowerCase()
            .includes(query.trim().toLowerCase())
        )
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [nominees, query]
  );

  async function handleResend(nomineeId: string) {
    try {
      const payload = await resendNomineeInvitation(nomineeId);
      setNominees((current) => current.map((n) => (n.id === payload.nominee.id ? payload.nominee : n)));
      setToast({ title: "Invitation resent", message: `A fresh invite link was sent to ${payload.nominee.fullName}.` });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to resend the invitation."));
    }
  }

  async function executeRemove(nominee: NomineeApiRecord) {
    setError(null);
    setDeleting(true);
    try {
      const payload = await removeNominee(nominee.id);
      if (payload.requiresApproval) {
        setToast({
          title: "Deletion Request Sent",
          message: payload.message || `A deletion confirmation email has been sent to your email address and in-app notifications for verified nominee ${nominee.fullName}.`,
        });
      } else {
        setNominees((current) => current.filter((item) => item.id !== nominee.id));
        setToast({
          title: "Nominee Deleted",
          message: payload.message || `You successfully deleted nominee ${nominee.fullName}.`,
        });
      }
      setDeleteTarget(null);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to remove this nominee."));
    } finally {
      setDeleting(false);
    }
  }

  const stats = [
    { label: "Total Family Members", value: activeNominees.length, subtitle: "Members added", icon: <Users className="h-6 w-6 text-[#10B981]" />, bg: "#D1FAE5" },
    { label: "Trusted Members", value: trustedNominees.length, subtitle: "Can request access", icon: <ShieldCheck className="h-6 w-6 text-[#163B8C]" />, bg: "#EEF4FF" },
    { label: "Pending Invitations", value: pendingNominees.length, subtitle: "Waiting for response", icon: <Clock className="h-6 w-6 text-[#F59E0B]" />, bg: "#FEF3C7" },
    { label: "Family Groups", value: 0, subtitle: "Groups created", icon: <Users className="h-6 w-6 text-[#7C3AED]" />, bg: "#EDE9FE" },
  ];

  return (
    <div>
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-20 right-4 z-50 max-w-sm rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 shadow-lg xl:bottom-6 xl:right-6">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 text-emerald-700" />
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-emerald-950">{toast.title}</p>
              <p className="text-[12px] text-emerald-900/80 mt-0.5">{toast.message}</p>
            </div>
            <button onClick={() => setToast(null)} className="ml-auto text-emerald-600 hover:text-emerald-900">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600 border border-red-100">
              <Trash2 className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-[16px] font-bold text-slate-900">
                {deleteTarget.verificationStatus === "VERIFIED" ? "Request Deletion for Verified Nominee" : "Delete Family Member"}
              </h3>
              <p className="mt-2 text-[12px] leading-relaxed text-slate-600">
                {deleteTarget.verificationStatus === "VERIFIED"
                  ? `"${deleteTarget.fullName}" is verified. A deletion link will be sent to your email.`
                  : `Are you sure you want to remove "${deleteTarget.fullName}"? Their access will be revoked.`}
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                disabled={deleting}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-50"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                disabled={deleting}
                className="flex-1 rounded-xl bg-red-600 py-2.5 text-[13px] font-semibold text-white hover:bg-red-700 transition disabled:opacity-50"
                onClick={() => void executeRemove(deleteTarget)}
              >
                {deleting ? "Processing..." : deleteTarget.verificationStatus === "VERIFIED" ? "Send Deletion Link" : "Yes, Remove"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          MOBILE VIEW (hidden on xl+)
      ============================================================ */}
      <div className="xl:hidden min-h-screen bg-[#F5F7FB] pb-28">
        {/* Hero */}
        <div className="px-4 pt-4">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-[20px] font-bold text-[#0F172A]">My Family</h1>
            <Link
              href="/dashboard/family/invite"
              className="flex items-center gap-1.5 rounded-xl bg-[#163B8C] px-3 py-2 text-[12px] font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Member
            </Link>
          </div>

          {/* Continuity Step Guidance Banner (Mobile) */}
          <div className="mb-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-blue-50 to-[#F5F7FB] p-3.5 border border-emerald-200/80 shadow-xs space-y-2.5">
            <div className="flex items-start gap-2.5">
              <div className="flex h-8 px-2 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white font-bold text-[10px]">
                STEP 2
              </div>
              <div>
                <p className="text-[13px] font-bold text-[#0F172A]">Step 2 of 5: Add Trusted Beneficiaries</p>
                <p className="text-[11.5px] text-slate-600 mt-0.5">
                  Add family members above. Proceed to <strong className="text-[#163B8C]">Step 3: My Vault</strong> to upload records &amp; share document rules!
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/records"
              className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#163B8C] py-2 text-[12px] font-bold text-white shadow-sm hover:bg-[#0F2B6B] transition text-center"
            >
              Proceed to Step 3 (My Vault) ➔
            </Link>
          </div>

          {/* Stats */}
          <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-4 mb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Family Members</p>
                <p className="text-[32px] font-bold text-[#0F172A] leading-none mt-1">{loading ? "—" : activeNominees.length}</p>
                <p className="text-[11px] text-slate-400 mt-1">Members added</p>
              </div>
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#D1FAE5]">
                <Users className="h-7 w-7 text-[#10B981]" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 mb-4">
            {[
              { label: "Trusted", value: trustedNominees.length, sub: "Can Request", icon: <ShieldCheck className="h-5 w-5 text-[#10B981]" /> },
              { label: "Pending", value: pendingNominees.length, sub: "Waiting", icon: <Clock className="h-5 w-5 text-[#F59E0B]" /> },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl bg-white border border-slate-100 shadow-sm p-3">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-[11px] font-semibold text-slate-400">{s.label}</p>
                  {s.icon}
                </div>
                <p className="text-[22px] font-bold text-[#0F172A] leading-none">{loading ? "—" : s.value}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{s.sub}</p>
              </div>
            ))}
          </div>

          {/* Member list */}
          <p className="text-[13px] font-bold text-[#0F172A] mb-3">Family Members</p>
          {loading ? (
            <div className="rounded-2xl bg-white border border-slate-100 p-6 text-center text-[13px] text-slate-400">Loading...</div>
          ) : visibleNominees.length ? (
            <div className="space-y-2">
              {visibleNominees.map((nominee) => {
                const badge = getMemberBadge(nominee);
                const access = getAccessLabel(nominee);
                return (
                  <div key={nominee.id} className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden">
                    <Link href={`/dashboard/family/${nominee.id}`} className="flex items-center gap-3 px-4 py-3.5 active:bg-slate-50">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white" style={{ background: "linear-gradient(135deg, #163B8C, #2956B4)" }}>
                        {getInitials(nominee.fullName)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[13px] font-semibold text-[#0F172A]">{nominee.fullName}</span>
                          <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ background: badge.bg, color: badge.color }}>
                            {badge.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                          {formatRelationship(nominee.relationship as any, nominee.customRelationship ?? undefined)}
                          {nominee.email ? ` · ${nominee.email}` : ""}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-300 shrink-0" />
                    </Link>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-slate-100 p-8 text-center">
              <Users className="mx-auto h-10 w-10 text-slate-300 mb-3" />
              <p className="text-[14px] font-semibold text-slate-600">No family members yet</p>
              <p className="text-[12px] text-slate-400 mt-1">Invite your first trusted person to get started.</p>
            </div>
          )}
        </div>
      </div>

      {/* ============================================================
          DESKTOP VIEW (hidden on mobile)
      ============================================================ */}
      <div className="hidden xl:block bg-[#F5F7FB] min-h-screen">
        <div className="px-8 py-7">
          {/* Header */}
          <div className="flex items-start justify-between mb-6">
            <div>
              <h1 className="text-[26px] font-bold text-[#0F172A] flex items-center gap-2">
                My Family
                <span className="text-[24px]">👥</span>
              </h1>
              <p className="text-[13px] text-slate-500 mt-1">Add and manage your family members and loved ones.</p>
            </div>
            <Link
              href="/dashboard/family/invite"
              className="flex items-center gap-2 rounded-xl bg-[#163B8C] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#0F2B6B] shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Add Family Member
            </Link>
          </div>

          {error && (
            <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">{error}</div>
          )}

          {/* Next Step Instruction Banner */}
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-emerald-50 via-blue-50 to-[#F5F7FB] border border-emerald-200/80 p-4 mb-5 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="flex h-8 px-2.5 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white font-bold text-[11px]">
                NEXT STEP (Step 2 of 5)
              </div>
              <div>
                <p className="text-[13px] font-bold text-slate-900">Add trusted beneficiaries above</p>
                <p className="text-[12px] text-slate-600 mt-0.5">
                  Once added, proceed to <strong className="text-[#163B8C]">Step 3: My Vault</strong> to upload records & share document access rules!
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/records"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#163B8C] px-3.5 py-2 text-[12px] font-bold text-white shadow-sm hover:bg-[#0F2B6B] transition shrink-0"
            >
              Proceed to Step 3 (My Vault) ➔
            </Link>
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            {stats.map((stat) => (
              <div key={stat.label} className="flex items-center gap-4 rounded-2xl bg-white border border-slate-100 shadow-sm px-5 py-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ background: stat.bg }}>
                  {stat.icon}
                </div>
                <div>
                  <p className="text-[12px] text-slate-500 font-medium leading-tight">{stat.label}</p>
                  <p className="text-[24px] font-bold text-[#0F172A] leading-none mt-0.5">{loading ? "—" : stat.value}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{stat.subtitle}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Members Section */}
          <div className="rounded-2xl bg-white border border-slate-100 shadow-sm">
            {/* Section header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-50">
              <h2 className="text-[15px] font-bold text-[#0F172A]">Family Members</h2>
              <div className="flex items-center gap-2">
                <button className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-[12px] font-semibold text-slate-600 hover:bg-slate-50 transition">
                  <Users className="h-3.5 w-3.5" />
                  Family Groups
                </button>
                <button className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-[12px] font-semibold text-slate-600 hover:bg-slate-50 transition">
                  <Download className="h-3.5 w-3.5" />
                  Import Members
                </button>
              </div>
            </div>

            {/* Members list */}
            {loading ? (
              <div className="p-8 text-center text-[13px] text-slate-400">Loading family members...</div>
            ) : visibleNominees.length ? (
              visibleNominees.map((nominee, idx) => {
                const badge = getMemberBadge(nominee);
                const access = getAccessLabel(nominee);
                const isInvited = nominee.status === "INVITED";
                return (
                  <div
                    key={nominee.id}
                    className={`flex items-center gap-4 px-6 py-4 hover:bg-slate-50/50 transition relative ${idx < visibleNominees.length - 1 ? "border-b border-slate-50" : ""}`}
                  >
                    {/* Avatar */}
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white shadow-sm" style={{ background: "linear-gradient(135deg, #163B8C, #2956B4)" }}>
                      {getInitials(nominee.fullName)}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[14px] font-semibold text-[#0F172A]">
                          {nominee.fullName}
                          {" "}
                          <span className="font-normal text-slate-500">({formatRelationship(nominee.relationship as any, nominee.customRelationship ?? undefined)})</span>
                        </span>
                        <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold" style={{ background: badge.bg, color: badge.color }}>
                          {badge.label}
                        </span>
                      </div>
                      <p className="text-[12px] text-slate-400 mt-0.5">
                        {nominee.email && <span>{nominee.email}</span>}
                        {nominee.mobile && <span> · {nominee.mobile}</span>}
                      </p>
                    </div>

                    {/* Access */}
                    <div className="flex items-center gap-3">
                      {isInvited ? (
                        <>
                          <span className="text-[12px] font-medium" style={{ color: access.color }}>Invitation pending</span>
                          <button
                            onClick={() => void handleResend(nominee.id)}
                            className="rounded-xl border border-[#163B8C] px-3 py-1.5 text-[12px] font-semibold text-[#163B8C] hover:bg-[#EEF4FF] transition"
                          >
                            Resend
                          </button>
                        </>
                      ) : (
                        <span className="text-[12px] font-semibold" style={{ color: access.color }}>{access.label}</span>
                      )}

                      {/* 3-dot menu */}
                      <div className="relative">
                        <button
                          onClick={() => setOpenMenuId(openMenuId === nominee.id ? null : nominee.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 transition"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                        {openMenuId === nominee.id && (
                          <div className="absolute right-0 top-full mt-1 w-40 rounded-xl bg-white border border-slate-100 shadow-xl z-[90] py-1">
                            <Link href={`/dashboard/family/${nominee.id}`} className="flex items-center gap-2 px-3 py-2 text-[12px] font-medium text-slate-700 hover:bg-slate-50">
                              <ArrowRight className="h-3.5 w-3.5" /> View Details
                            </Link>
                            {!isInvited && (
                              <button onClick={() => void handleResend(nominee.id)} className="flex w-full items-center gap-2 px-3 py-2 text-[12px] font-medium text-slate-700 hover:bg-slate-50">
                                <RefreshCcw className="h-3.5 w-3.5" /> Resend Invite
                              </button>
                            )}
                            <button onClick={() => setDeleteTarget(nominee)} className="flex w-full items-center gap-2 px-3 py-2 text-[12px] font-medium text-red-600 hover:bg-red-50">
                              <Trash2 className="h-3.5 w-3.5" /> Remove
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-12 text-center">
                <Users className="mx-auto h-10 w-10 text-slate-300 mb-3" />
                <p className="text-[15px] font-semibold text-slate-600">No family members yet</p>
                <p className="text-[13px] text-slate-400 mt-1">Invite your first trusted person to protect your legacy.</p>
                <Link href="/dashboard/family/invite" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#163B8C] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#0F2B6B] transition">
                  <UserPlus className="h-4 w-4" /> Invite Now
                </Link>
              </div>
            )}
          </div>

          {/* Info banner */}
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-blue-100 bg-[#EEF4FF] px-5 py-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#163B8C]/10">
              <Lock className="h-4 w-4 text-[#163B8C]" />
            </div>
            <p className="text-[13px] text-[#0F172A] font-medium flex-1">
              Only trusted members can request access to your vault. You&apos;re in control.
            </p>
            <Link href="/dashboard/connections" className="shrink-0 rounded-xl border border-[#163B8C] px-3 py-1.5 text-[12px] font-semibold text-[#163B8C] hover:bg-white transition">
              Learn More
            </Link>
          </div>
        </div>
      </div>

      {/* Close menu on outside click */}
      {openMenuId && <div className="fixed inset-0 z-40" onClick={() => setOpenMenuId(null)} />}

      {/* Delete Nominee Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${deleteTarget.verificationStatus === "VERIFIED" ? "bg-amber-50 text-amber-600" : "bg-red-50 text-red-600"}`}>
              {deleteTarget.verificationStatus === "VERIFIED" ? <ShieldCheck className="h-6 w-6" /> : <Trash2 className="h-6 w-6" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">
                {deleteTarget.verificationStatus === "VERIFIED" ? "Verified Nominee Deletion Request" : "Delete Nominee"}
              </h3>
              {deleteTarget.verificationStatus === "VERIFIED" ? (
                <p className="text-[12px] text-slate-500 mt-2 leading-relaxed">
                  We received a request that you want to delete verified nominee <strong className="text-slate-800">{deleteTarget.fullName}</strong> for your document. As per security guidelines, a confirmation email and notification will be sent to your account. Click below to continue, or cancel to ignore.
                </p>
              ) : (
                <p className="text-[12px] text-slate-500 mt-2 leading-relaxed">
                  Are you sure you want to delete nominee <strong className="text-slate-800">{deleteTarget.fullName}</strong> from your account? Click OK to confirm or Cancel to quit.
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={() => void executeRemove(deleteTarget)}
                disabled={deleting}
                className={`flex-1 rounded-xl py-2.5 text-[12px] font-bold text-white transition disabled:opacity-50 ${
                  deleteTarget.verificationStatus === "VERIFIED" ? "bg-[#163B8C] hover:bg-[#0F2B6B]" : "bg-red-600 hover:bg-red-700"
                }`}
              >
                {deleting ? "Processing..." : deleteTarget.verificationStatus === "VERIFIED" ? "Send Confirmation Link" : "OK (Confirm Delete)"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
