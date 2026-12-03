"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Bell,
  BellOff,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Edit,
  Eye,
  Lock,
  MoreVertical,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
  Zap,
} from "lucide-react";

import { getErrorMessage, isAuthenticationError } from "@/lib/dashboard-errors";
import { getAccountLabel, inferAccountRole, type AccountRole } from "@/lib/account";
import { formatDateTime } from "@/lib/records";
import { getCurrentUser, listTriggerRequests, type TriggerRequest } from "@/lib/trigger-api";
import { loadNominees, removeNominee, type NomineeApiRecord } from "@/lib/nominees";
import { formatRelationship } from "@/lib/records";

function getInitials(name: string) {
  return name.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();
}

function formatRelativeDate(dateStr: string) {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return `Today, ${date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  if (diffDays === 1) return `Yesterday, ${date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

const FLOW_STEPS = [
  { icon: <ShieldAlert className="h-6 w-6" />, label: "1. Inactivity Detected", desc: "System detects no login for 30 days", color: "#EF4444", bg: "#FEE2E2" },
  { icon: <Bell className="h-6 w-6" />, label: "2. Notify Trusted People", desc: "Trusted members are notified immediately", color: "#F59E0B", bg: "#FEF3C7" },
  { icon: <Clock className="h-6 w-6" />, label: "3. Waiting Period", desc: "They will wait for the confirmation period", color: "#7C3AED", bg: "#EDE9FE" },
  { icon: <Lock className="h-6 w-6" />, label: "4. Access Granted", desc: "Access is given as per your access plan", color: "#10B981", bg: "#D1FAE5" },
];

export default function EmergencyDashboardPage() {
  const authHelpText = "Sign in to view the trigger workflow.";
  const [userRole, setUserRole] = useState<AccountRole | null>(null);
  const [requests, setRequests] = useState<TriggerRequest[]>([]);
  const [nominees, setNominees] = useState<NomineeApiRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<NomineeApiRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [mutedMap, setMutedMap] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<{ title: string; message: string } | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [me, triggerData, nomineeData] = await Promise.all([
          getCurrentUser(),
          listTriggerRequests(),
          loadNominees(),
        ]);
        setUserRole(inferAccountRole(me.user.role, me.permissions));
        setRequests(triggerData.requests);
        setNominees(nomineeData.nominees.filter((n) => n.status === "ACTIVE" || n.status === "INVITED"));
      } catch (loadError) {
        setError(isAuthenticationError(loadError) ? authHelpText : getErrorMessage(loadError, "Unable to load trigger data."));
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  async function executeRemove(nominee: NomineeApiRecord) {
    setError(null);
    setDeleting(true);
    try {
      const payload = await removeNominee(nominee.id);
      if (payload.requiresApproval) {
        setToast({
          title: "Deletion Request Sent",
          message: payload.message || `A deletion confirmation email has been sent for verified nominee ${nominee.fullName}.`,
        });
      } else {
        setNominees((current) => current.filter((item) => item.id !== nominee.id));
        setToast({
          title: "Emergency Contact Removed",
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

  const latestRequest = useMemo(
    () => [...requests].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null,
    [requests]
  );

  const canCreate = userRole === "CUSTOMER";
  const emergencyStatus = requests.length > 0 ? "Active" : "Not Set";
  const isActive = emergencyStatus === "Active";
  const inactivityPeriod = "30 Days"; // configurable in future
  const peopleNotified = nominees.length;
  const autoAccessPlan = requests.length > 0 ? "Enabled" : "Disabled";
  const lastLogin = formatRelativeDate(new Date().toISOString()); // use actual last login if available

  const notifyPeople = nominees.slice(0, 5);

  const statCards = [
    {
      label: "Emergency Status",
      value: emergencyStatus,
      subtitle: isActive ? "Your plan is ready" : "Set up required",
      icon: <ShieldAlert className="h-7 w-7" />,
      iconColor: isActive ? "#EF4444" : "#6B7280",
      iconBg: isActive ? "#FEE2E2" : "#F3F4F6",
    },
    {
      label: "Inactivity Period",
      value: inactivityPeriod,
      subtitle: "No login trigger",
      icon: <Clock className="h-7 w-7" />,
      iconColor: "#10B981",
      iconBg: "#D1FAE5",
    },
    {
      label: "People Notified",
      value: String(peopleNotified),
      subtitle: "On activation",
      icon: <Users className="h-7 w-7" />,
      iconColor: "#F59E0B",
      iconBg: "#FEF3C7",
    },
    {
      label: "Auto Access Plan",
      value: autoAccessPlan,
      subtitle: "According to plan",
      icon: <ShieldCheck className="h-7 w-7" />,
      iconColor: autoAccessPlan === "Enabled" ? "#163B8C" : "#6B7280",
      iconBg: autoAccessPlan === "Enabled" ? "#EEF4FF" : "#F3F4F6",
    },
  ];

  return (
    <div>
      {/* ============================================================
          MOBILE VIEW (hidden on xl+)
      ============================================================ */}
      <div className="xl:hidden min-h-screen bg-[#F5F7FB] pb-28">
        <div className="px-4 pt-4">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-[20px] font-bold text-[#0F172A]">Emergency</h1>
            <Link
              href={canCreate ? "/dashboard/emergency/request" : "/dashboard/released-documents/request"}
              className="flex items-center gap-1.5 rounded-xl bg-[#163B8C] px-3 py-2 text-[12px] font-semibold text-white"
            >
              + Set Up Emergency
            </Link>
          </div>

          {/* Status card */}
          <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-4 mb-4">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Emergency Status</p>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[22px] font-bold" style={{ color: isActive ? "#0F172A" : "#6B7280" }}>{emergencyStatus}</p>
                <p className="text-[12px] text-slate-400 mt-0.5">{isActive ? "Your plan is ready" : "Configure your plan"}</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: isActive ? "#FEE2E2" : "#F3F4F6" }}>
                <ShieldAlert className="h-6 w-6" style={{ color: isActive ? "#EF4444" : "#6B7280" }} />
              </div>
            </div>
          </div>

          {/* Mini stats */}
          <div className="grid grid-cols-2 gap-2.5 mb-4">
            {[
              { label: "Inactivity Period", value: inactivityPeriod, icon: <Clock className="h-4 w-4 text-[#10B981]" /> },
              { label: "People Notified", value: String(peopleNotified), icon: <Users className="h-4 w-4 text-[#F59E0B]" /> },
              { label: "Auto Access Plan", value: autoAccessPlan, icon: <ShieldCheck className="h-4 w-4 text-[#163B8C]" /> },
              { label: "Last Login", value: "Today, 10:30 AM", icon: <Check className="h-4 w-4 text-[#10B981]" /> },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl bg-white border border-slate-100 shadow-sm p-3">
                <div className="flex items-center justify-between mb-1">{s.icon}</div>
                <p className="text-[13px] font-bold text-[#0F172A]">{s.value}</p>
                <p className="text-[10px] text-slate-400">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Inactivity trigger */}
          <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-4 mb-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[13px] font-bold text-[#0F172A]">Inactivity Trigger</p>
              <Link href="/dashboard/emergency/request" className="text-[12px] font-semibold text-[#163B8C] border border-[#163B8C] rounded-lg px-2 py-1">Edit</Link>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[10px] text-slate-400 font-medium">Inactivity Period</p>
                <p className="text-[14px] font-bold text-[#0F172A] mt-0.5">{inactivityPeriod}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-medium">Last Login</p>
                <p className="text-[14px] font-bold text-[#0F172A] mt-0.5">Today, 10:30 AM</p>
              </div>
            </div>
            <div className="mt-2">
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-600">
                Active
              </span>
            </div>
          </div>

          {/* What Happens Next */}
          <p className="text-[13px] font-bold text-[#0F172A] mb-3">What Happens Next</p>
          <div className="flex items-center gap-1 mb-4 overflow-x-auto pb-1">
            {FLOW_STEPS.map((step, idx) => (
              <div key={step.label} className="flex items-center gap-1 shrink-0">
                <div className="flex flex-col items-center gap-1 w-16">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ background: step.bg, color: step.color }}>
                    {step.icon}
                  </div>
                </div>
                {idx < FLOW_STEPS.length - 1 && <ArrowRight className="h-3 w-3 text-slate-300 shrink-0" />}
              </div>
            ))}
          </div>

          {/* People to notify */}
          <div className="flex items-center justify-between mb-3">
            <p className="text-[13px] font-bold text-[#0F172A]">People to Notify</p>
            <Link href="/dashboard/family" className="text-[11px] font-semibold text-[#163B8C]">Manage</Link>
          </div>
          {notifyPeople.map((n) => (
            <div key={n.id} className="flex items-center gap-3 rounded-2xl bg-white border border-slate-100 shadow-sm px-4 py-3 mb-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-white" style={{ background: "linear-gradient(135deg, #163B8C, #2956B4)" }}>
                {getInitials(n.fullName)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-[#0F172A] truncate">{n.fullName}</p>
                <p className="text-[11px] text-slate-400 truncate">{n.email}</p>
              </div>
              <span className="text-[11px] font-semibold text-[#10B981]">Will be notified</span>
            </div>
          ))}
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
                Emergency Trigger
                <span className="text-[24px]">🚨</span>
              </h1>
              <p className="text-[13px] text-slate-500 mt-1">Set up what happens and who gets access in an emergency.</p>
            </div>
            <Link
              href={canCreate ? "/dashboard/emergency/request" : "/dashboard/released-documents/request"}
              className="flex items-center gap-2 rounded-xl bg-[#163B8C] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#0F2B6B] shadow-sm"
            >
              + Set Up Emergency
            </Link>
          </div>

          {error && (
            <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">{error}</div>
          )}

          {/* Stats Row */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            {statCards.map((stat) => (
              <div key={stat.label} className="flex items-center gap-4 rounded-2xl bg-white border border-slate-100 shadow-sm px-5 py-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ background: stat.iconBg, color: stat.iconColor }}>
                  {stat.icon}
                </div>
                <div>
                  <p className="text-[12px] text-slate-500 font-medium leading-tight">{stat.label}</p>
                  <p className="text-[20px] font-bold text-[#0F172A] leading-none mt-0.5">{loading ? "—" : stat.value}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{stat.subtitle}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Inactivity Trigger Card */}
          <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-5 mb-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-50">
                <Clock className="h-6 w-6 text-red-500" />
              </div>
              <div className="flex-1">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-[15px] font-bold text-[#0F172A]">Inactivity Trigger</h3>
                    <p className="text-[12px] text-slate-500 mt-0.5">
                      If you don&apos;t log in to INHERIX for the selected period, your plan will be activated.
                    </p>
                  </div>
                  <Link
                    href="/dashboard/emergency/request"
                    className="shrink-0 rounded-xl border border-slate-200 px-3 py-1.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-50 transition"
                  >
                    Edit
                  </Link>
                </div>
                <div className="mt-3 flex items-center gap-8">
                  <div>
                    <p className="text-[11px] text-slate-400 font-medium">Inactivity Period</p>
                    <p className="text-[16px] font-bold text-[#0F172A] mt-0.5">{inactivityPeriod}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400 font-medium">Last Login</p>
                    <p className="text-[16px] font-bold text-[#0F172A] mt-0.5">Today, 10:30 AM</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Active
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* What Happens Next */}
          <div className="mb-6">
            <h2 className="text-[15px] font-bold text-[#0F172A] mb-4">What Happens Next</h2>
            <div className="flex items-stretch gap-3">
              {FLOW_STEPS.map((step, idx) => (
                <div key={step.label} className="flex flex-1 items-center gap-3">
                  <div className="flex flex-1 flex-col items-center rounded-2xl bg-white border border-slate-100 shadow-sm p-4 text-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: step.bg, color: step.color }}>
                      {step.icon}
                    </div>
                    <p className="text-[12px] font-bold text-[#0F172A] leading-tight">{step.label}</p>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{step.desc}</p>
                  </div>
                  {idx < FLOW_STEPS.length - 1 && (
                    <ArrowRight className="h-4 w-4 text-slate-300 shrink-0" />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* People to Notify */}
          <div className="rounded-2xl bg-white border border-slate-100 shadow-sm">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-50">
              <h2 className="text-[15px] font-bold text-[#0F172A]">People to Notify</h2>
              <Link href="/dashboard/family" className="text-[12px] font-semibold text-[#163B8C] hover:underline">
                Manage
              </Link>
            </div>

            {loading ? (
              <div className="p-8 text-center text-[13px] text-slate-400">Loading...</div>
            ) : notifyPeople.length ? (
              notifyPeople.map((n, idx) => {
                const isPrimary = idx < 2;
                const isMuted = Boolean(mutedMap[n.id]);
                return (
                  <div key={n.id} className={`flex items-center gap-4 px-6 py-4 hover:bg-slate-50/50 transition relative ${idx < notifyPeople.length - 1 ? "border-b border-slate-50" : ""}`}>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white shadow-sm" style={{ background: "linear-gradient(135deg, #163B8C, #2956B4)" }}>
                      {getInitials(n.fullName)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[14px] font-semibold text-[#0F172A]">{n.fullName}</span>
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${isPrimary ? "bg-[#EEF4FF] text-[#163B8C]" : "bg-slate-100 text-slate-500"}`}>
                          {isPrimary ? "Primary Contact" : "Secondary Contact"}
                        </span>
                      </div>
                      <p className="text-[12px] text-slate-400 mt-0.5">
                        {n.email}
                        {n.mobile ? ` · ${n.mobile}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-[12px] font-semibold ${isMuted ? "text-slate-400" : "text-[#10B981]"}`}>
                        {isMuted ? "Muted" : "Will be notified"}
                      </span>
                      {isMuted ? <BellOff className="h-4 w-4 text-slate-400" /> : <CheckCircle2 className="h-4 w-4 text-[#10B981]" />}
                    </div>

                    {/* 3-dot dropdown menu */}
                    <div className="relative">
                      <button
                        onClick={() => setOpenMenuId(openMenuId === n.id ? null : n.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 transition"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                      {openMenuId === n.id && (
                        <div className="absolute right-0 top-full mt-1 w-44 rounded-xl bg-white border border-slate-100 shadow-xl z-[90] py-1">
                          <Link
                            href={`/dashboard/family/${n.id}`}
                            className="flex items-center gap-2 px-3 py-2 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5 text-[#163B8C]" /> View Details
                          </Link>
                          <button
                            onClick={() => {
                              setOpenMenuId(null);
                              setMutedMap((prev) => ({ ...prev, [n.id]: !prev[n.id] }));
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {isMuted ? <Bell className="h-3.5 w-3.5 text-amber-500" /> : <BellOff className="h-3.5 w-3.5 text-slate-400" />}
                            {isMuted ? "Unmute Contact" : "Mute Notification"}
                          </button>
                          <button
                            onClick={() => {
                              setOpenMenuId(null);
                              setDeleteTarget(n);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-[12px] font-medium text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-400" /> Remove Contact
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-12 text-center">
                <Users className="mx-auto h-10 w-10 text-slate-300 mb-3" />
                <p className="text-[14px] font-semibold text-slate-600">No people to notify yet</p>
                <p className="text-[12px] text-slate-400 mt-1">Add trusted family members who will be notified in an emergency.</p>
                <Link href="/dashboard/family/invite" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#163B8C] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#0F2B6B] transition">
                  <Users className="h-4 w-4" /> Add Family Member
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 shadow-lg">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-[13px] font-bold text-emerald-900">{toast.title}</p>
              <p className="text-[12px] text-emerald-700 mt-0.5">{toast.message}</p>
            </div>
            <button onClick={() => setToast(null)} className="text-emerald-500 hover:text-emerald-700 ml-auto">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Delete Contact Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${deleteTarget.verificationStatus === "VERIFIED" ? "bg-amber-50 text-amber-600" : "bg-red-50 text-red-600"}`}>
              {deleteTarget.verificationStatus === "VERIFIED" ? <ShieldCheck className="h-6 w-6" /> : <Trash2 className="h-6 w-6" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">
                {deleteTarget.verificationStatus === "VERIFIED" ? "Verified Contact Deletion Request" : "Remove Emergency Contact"}
              </h3>
              {deleteTarget.verificationStatus === "VERIFIED" ? (
                <p className="text-[12px] text-slate-500 mt-2 leading-relaxed">
                  We received a request that you want to delete verified contact <strong className="text-slate-800">{deleteTarget.fullName}</strong>. As per security policies, an email with a confirmation link will be sent to your registered email address and in-app notifications. Click below to continue, or cancel to ignore.
                </p>
              ) : (
                <p className="text-[12px] text-slate-500 mt-2 leading-relaxed">
                  Are you sure you want to delete emergency contact <strong className="text-slate-800">{deleteTarget.fullName}</strong>? Click OK to confirm or Cancel to quit.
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

      {/* Close menu backdrop */}
      {openMenuId && <div className="fixed inset-0 z-40" onClick={() => setOpenMenuId(null)} />}
    </div>
  );
}
