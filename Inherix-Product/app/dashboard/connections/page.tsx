"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Edit,
  Eye,
  Lock,
  MoreVertical,
  Plus,
  Shield,
  ShieldCheck,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from "lucide-react";

import { formatDateTime, formatRelationship } from "@/lib/records";
import { loadAccessRules, type AccessRuleRecord } from "@/lib/access-rules";
import { loadNominees, removeNominee, type NomineeApiRecord } from "@/lib/nominees";
import { getErrorMessage } from "@/lib/dashboard-errors";

type ConnectionRow = {
  id: string;
  name: string;
  initials: string;
  relation: string;
  contactType: string;
  phone?: string;
  status: "trusted" | "pending" | "inactive";
  accessDesc: string;
  tone: "default" | "secondary" | "success" | "warning" | "destructive";
  updatedAt: string;
  nomineeRecord: NomineeApiRecord;
};

type FilterTab = "all" | "trusted" | "pending" | "inactive";

function getContactTypeLabel(status: string): string {
  if (status === "ACTIVE") return "Trusted";
  if (status === "INVITED") return "Pending";
  return "Inactive";
}

function getBadgeStyle(type: string) {
  if (type === "Trusted") return { bg: "#D1FAE5", color: "#059669" };
  if (type === "Pending") return { bg: "#FEF3C7", color: "#D97706" };
  return { bg: "#F1F5F9", color: "#64748B" };
}

function getStatusBadge(status: "trusted" | "pending" | "inactive") {
  if (status === "trusted") return { label: "Connected", color: "#10B981", bg: "#D1FAE5" };
  if (status === "pending") return { label: "Pending", color: "#F59E0B", bg: "#FEF3C7" };
  return { label: "Inactive", color: "#6B7280", bg: "#F3F4F6" };
}

export default function ConnectionsPage() {
  const [nominees, setNominees] = useState<NomineeApiRecord[]>([]);
  const [rules, setRules] = useState<AccessRuleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [sortOpen, setSortOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<NomineeApiRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedDetails, setSelectedDetails] = useState<ConnectionRow | null>(null);
  const [toast, setToast] = useState<{ title: string; message: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [nomineePayload, rulesPayload] = await Promise.all([loadNominees(), loadAccessRules()]);
        if (!cancelled) {
          setNominees(nomineePayload.nominees);
          setRules(rulesPayload.rules);
        }
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Unable to load connections.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => { cancelled = true; };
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
          title: "Connection Removed",
          message: payload.message || `You successfully deleted nominee ${nominee.fullName}.`,
        });
      }
      setDeleteTarget(null);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to remove this connection."));
    } finally {
      setDeleting(false);
    }
  }

  const rows = useMemo<ConnectionRow[]>(() => {
    const ruleMap = new Map<string, AccessRuleRecord[]>();
    for (const rule of rules) {
      const current = ruleMap.get(rule.nomineeId) ?? [];
      current.push(rule);
      ruleMap.set(rule.nomineeId, current);
    }
    return nominees
      .filter((n) => n.status !== "REMOVED")
      .map((nominee) => {
        const nomineeRules = ruleMap.get(nominee.id) ?? [];
        const activeRuleCount = nomineeRules.filter((rule) => rule.status === "ACTIVE").length;
        const relation = formatRelationship(nominee.relationship as any, nominee.customRelationship ?? undefined);
        const words = nominee.fullName.split(" ").filter(Boolean);
        const initials = words.length >= 2 ? (words[0][0] + words[words.length - 1][0]).toUpperCase() : nominee.fullName.slice(0, 2).toUpperCase();
        const status: ConnectionRow["status"] = nominee.status === "ACTIVE" ? "trusted" : nominee.status === "INVITED" ? "pending" : "inactive";
        return {
          id: nominee.id,
          name: nominee.fullName,
          initials,
          relation,
          contactType: getContactTypeLabel(nominee.status),
          phone: nominee.mobile ?? undefined,
          status,
          accessDesc: activeRuleCount
            ? `Can access: ${activeRuleCount} document${activeRuleCount === 1 ? "" : "s"}`
            : nominee.status === "INVITED"
            ? "Requesting access to documents"
            : "Access revoked",
          tone: (nominee.status === "ACTIVE" ? "success" : nominee.status === "INVITED" ? "warning" : "secondary") as ConnectionRow["tone"],
          updatedAt: nominee.updatedAt,
          nomineeRecord: nominee,
        };
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [nominees, rules]);

  const stats = useMemo(() => ({
    total: rows.length,
    active: rows.filter((r) => r.status === "trusted").length,
    pending: rows.filter((r) => r.status === "pending").length,
    recentActivity: rows.length,
  }), [rows]);

  const filteredRows = useMemo(() => {
    if (activeTab === "all") return rows;
    return rows.filter((r) => r.status === activeTab);
  }, [rows, activeTab]);

  const tabs: { key: FilterTab; label: string; count: number }[] = [
    { key: "all", label: "All Connections", count: stats.total },
    { key: "trusted", label: "Trusted", count: stats.active },
    { key: "pending", label: "Pending", count: stats.pending },
    { key: "inactive", label: "Inactive", count: rows.filter((r) => r.status === "inactive").length },
  ];

  return (
    <div>
      {/* ============================================================
          MOBILE VIEW
      ============================================================ */}
      <div className="xl:hidden min-h-screen bg-[#F5F7FB] pb-28">
        <div className="px-4 pt-4">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-[20px] font-bold text-[#0F172A]">Connections</h1>
            <Link href="/dashboard/family/invite" className="flex items-center gap-1.5 rounded-xl bg-[#163B8C] px-3 py-2 text-[12px] font-semibold text-white">
              <Plus className="h-3.5 w-3.5" /> Add
            </Link>
          </div>

          {/* Continuity Step Guidance Banner (Mobile) */}
          <div className="mb-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-[#F5F7FB] p-3.5 border border-emerald-200/80 shadow-xs space-y-2.5">
            <div className="flex items-start gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white font-bold text-xs shadow-xs">
                ✨
              </div>
              <div>
                <p className="text-[13px] font-bold text-[#0F172A]">Step 5 of 6: Digital Instructions &amp; Verification</p>
                <p className="text-[11.5px] text-slate-600 mt-0.5">
                  Inspect assigned access rules and live verification status. Configure <strong className="text-[#163B8C]">Emergency Trigger (Step 6)</strong> for inactivity safety!
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/emergency"
              className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#163B8C] py-2 text-[12px] font-bold text-white shadow-sm hover:bg-[#0F2B6B] transition text-center"
            >
              Configure Emergency Trigger (Step 6) ➔
            </Link>
          </div>

          {/* Stats */}
          <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-4 mb-4">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Connections</p>
            <p className="text-[32px] font-bold text-[#0F172A] mt-1 leading-none">{loading ? "—" : stats.total}</p>
            <p className="text-[11px] text-slate-400 mt-1">All connections</p>
          </div>

          <div className="grid grid-cols-3 gap-2 mb-4">
            {[
              { label: "Active", value: stats.active, icon: <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" /> },
              { label: "Pending", value: stats.pending, icon: <Shield className="h-3.5 w-3.5 text-[#F59E0B]" /> },
              { label: "Recent", value: stats.recentActivity, icon: <Activity className="h-3.5 w-3.5 text-[#163B8C]" /> },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl bg-white border border-slate-100 shadow-sm p-3">
                {s.icon}
                <p className="text-[14px] font-bold text-[#0F172A] mt-1">{loading ? "—" : s.value}</p>
                <p className="text-[10px] text-slate-400">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Tabs */}
          <div className="flex gap-1 mb-3 overflow-x-auto pb-1">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${activeTab === tab.key ? "bg-[#163B8C] text-white" : "bg-white border border-slate-200 text-slate-600"}`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>

          {/* Connection list */}
          {loading ? (
            <div className="rounded-2xl bg-white border border-slate-100 p-6 text-center text-[13px] text-slate-400">Loading...</div>
          ) : filteredRows.length ? (
            <div className="space-y-2">
              {filteredRows.map((item) => {
                const badge = getBadgeStyle(item.contactType);
                const status = getStatusBadge(item.status);
                return (
                  <Link key={item.id} href={`/dashboard/family/${item.id}`} className="flex items-center gap-3 rounded-2xl bg-white border border-slate-100 shadow-sm px-4 py-3 active:bg-slate-50">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-white" style={{ background: "linear-gradient(135deg, #163B8C, #2956B4)" }}>
                      {item.initials}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[13px] font-semibold text-[#0F172A] truncate">{item.name}</span>
                        <span className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[9px] font-semibold shrink-0" style={{ background: badge.bg, color: badge.color }}>{item.contactType}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5 truncate">{item.accessDesc}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-300 shrink-0" />
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-slate-100 p-8 text-center">
              <Users className="mx-auto h-9 w-9 text-slate-300 mb-2" />
              <p className="text-[13px] font-semibold text-slate-500">No connections found</p>
            </div>
          )}

          {/* Add Connection CTA */}
          <Link
            href="/dashboard/family/invite"
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#163B8C] py-3.5 text-[13px] font-bold text-white shadow-sm"
          >
            <Plus className="h-4 w-4" /> Add Connection
          </Link>
        </div>
      </div>

      {/* ============================================================
          DESKTOP VIEW
      ============================================================ */}
      <div className="hidden xl:block bg-[#F5F7FB] min-h-screen">
        <div className="px-8 py-7">
          {/* Header */}
          <div className="flex items-start justify-between mb-6">
            <div>
              <h1 className="text-[26px] font-bold text-[#0F172A] flex items-center gap-2">
                Connections
                <span className="text-[24px]">👥</span>
              </h1>
              <p className="text-[13px] text-slate-500 mt-1">Manage and monitor your trusted connections securely.</p>
            </div>
            <Link
              href="/dashboard/family/invite"
              className="flex items-center gap-2 rounded-xl bg-[#163B8C] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#0F2B6B] shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Add Connection
            </Link>
          </div>

          {error && (
            <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">{error}</div>
          )}

          {/* Continuity Step Guidance Banner */}
          <div className="mb-6 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-[#F5F7FB] p-4 border border-emerald-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white font-bold text-sm shadow-xs">
                ✨
              </div>
              <div>
                <p className="text-[13.5px] font-bold text-[#0F172A]">
                  Step 5 of 6: Digital Instructions & Nominee Verification
                </p>
                <p className="text-[12px] text-slate-600 mt-0.5">
                  Inspect assigned access rules and live verification status below. Click <strong className="text-[#163B8C]">Emergency Trigger</strong> to configure inactivity safety timers.
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/emergency"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#163B8C] px-3.5 py-2 text-[12px] font-bold text-white shadow-sm hover:bg-[#0F2B6B] transition shrink-0"
            >
              Configure Emergency Trigger (Step 6) ➔
            </Link>
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            {[
              { label: "Total Connections", value: stats.total, subtitle: "All connections", icon: <Users className="h-6 w-6 text-[#163B8C]" />, bg: "#EEF4FF" },
              { label: "Active Connections", value: stats.active, subtitle: "Active now", icon: <CheckCircle2 className="h-6 w-6 text-[#10B981]" />, bg: "#D1FAE5" },
              { label: "Pending Requests", value: stats.pending, subtitle: "Awaiting approval", icon: <Shield className="h-6 w-6 text-[#F59E0B]" />, bg: "#FEF3C7" },
              { label: "Recent Activity", value: stats.recentActivity, subtitle: "This week", icon: <Activity className="h-6 w-6 text-[#7C3AED]" />, bg: "#EDE9FE" },
            ].map((stat) => (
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

          {/* Filter tabs + sort */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-1">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`rounded-full px-4 py-2 text-[12px] font-semibold transition ${
                    activeTab === tab.key
                      ? "bg-[#163B8C] text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              ))}
            </div>
            <div className="relative">
              <button
                onClick={() => setSortOpen(!sortOpen)}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[12px] font-semibold text-slate-600 hover:bg-slate-50 transition"
              >
                Sort by: Recently Added
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {sortOpen && (
                <div className="absolute right-0 mt-1 w-44 rounded-xl bg-white border border-slate-100 shadow-lg z-50 py-1">
                  <button onClick={() => setSortOpen(false)} className="flex w-full px-3 py-2 text-[12px] font-medium text-slate-700 hover:bg-slate-50">Recently Added</button>
                  <button onClick={() => setSortOpen(false)} className="flex w-full px-3 py-2 text-[12px] font-medium text-slate-700 hover:bg-slate-50">Name A–Z</button>
                  <button onClick={() => setSortOpen(false)} className="flex w-full px-3 py-2 text-[12px] font-medium text-slate-700 hover:bg-slate-50">Status</button>
                </div>
              )}
            </div>
          </div>

          {/* Connections list */}
          <div className="rounded-2xl bg-white border border-slate-100 shadow-sm mb-4">
            {loading ? (
              <div className="p-8 text-center text-[13px] text-slate-400">Loading connections...</div>
            ) : filteredRows.length ? (
              filteredRows.map((item, idx) => {
                const badge = getBadgeStyle(item.contactType);
                const status = getStatusBadge(item.status);
                return (
                  <div
                    key={item.id}
                    className={`flex items-center gap-4 px-6 py-4 hover:bg-slate-50/50 transition relative ${idx < filteredRows.length - 1 ? "border-b border-slate-50" : ""}`}
                  >
                    {/* Avatar */}
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white shadow-sm" style={{ background: "linear-gradient(135deg, #163B8C, #2956B4)" }}>
                      {item.initials}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[14px] font-semibold text-[#0F172A]">{item.name}</span>
                        <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold" style={{ background: badge.bg, color: badge.color }}>
                          {item.contactType}
                        </span>
                      </div>
                      <p className="text-[12px] text-slate-400 mt-0.5">{item.accessDesc}</p>
                    </div>

                    {/* Status + Date */}
                    <div className="flex items-center gap-4">
                      <span className="text-[12px] font-semibold" style={{ color: status.color }}>{status.label}</span>
                      <p className="text-[12px] text-slate-400">{formatDateTime(item.updatedAt)}</p>
                    </div>

                    {/* 3-dot */}
                    <div className="relative">
                      <button
                        onClick={() => setOpenMenuId(openMenuId === item.id ? null : item.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 transition"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                      {openMenuId === item.id && (
                        <div className="absolute right-0 top-full mt-1 w-44 rounded-xl bg-white border border-slate-100 shadow-xl z-[90] py-1">
                          <button
                            onClick={() => {
                              setOpenMenuId(null);
                              setSelectedDetails(item);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5 text-[#163B8C]" /> View Access Details
                          </button>
                          <Link
                            href={`/dashboard/family/${item.id}`}
                            className="flex items-center gap-2 px-3 py-2 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Edit className="h-3.5 w-3.5 text-slate-400" /> Edit Profile & Rule
                          </Link>
                          <button
                            onClick={() => {
                              setOpenMenuId(null);
                              setDeleteTarget(item.nomineeRecord);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-[12px] font-medium text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-400" /> Remove Connection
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
                <p className="text-[14px] font-semibold text-slate-600">No connections found</p>
                <p className="text-[12px] text-slate-400 mt-1">Add trusted family members to manage access.</p>
              </div>
            )}
          </div>

          {/* Bottom Banner */}
          <div className="flex items-center gap-4 rounded-2xl bg-gradient-to-r from-[#EEF4FF] to-[#F5F0FF] border border-[#E0EAFF] p-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#163B8C]/10">
              <Lock className="h-5 w-5 text-[#163B8C]" />
            </div>
            <div className="flex-1">
              <p className="text-[14px] font-bold text-[#0F172A]">Strong Connections, Safer Tomorrow</p>
              <p className="text-[12px] text-slate-500 mt-0.5">You control who can access your important information and when.</p>
            </div>
            <Link
              href="/dashboard/connections/access"
              className="shrink-0 rounded-xl bg-[#163B8C] px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-[#0F2B6B]"
            >
              Learn More
            </Link>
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

      {/* Access Details Modal */}
      {selectedDetails && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full text-[13px] font-bold text-white shadow-sm" style={{ background: "linear-gradient(135deg, #163B8C, #2956B4)" }}>
                  {selectedDetails.initials}
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">{selectedDetails.name}</h3>
                  <p className="text-[12px] text-slate-400">{selectedDetails.relation} · {selectedDetails.contactType}</p>
                </div>
              </div>
              <button onClick={() => setSelectedDetails(null)} className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-[13px] text-slate-600">
              <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100 space-y-2">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Access Status</p>
                <p className="font-semibold text-[#0F172A]">{selectedDetails.accessDesc}</p>
                <p className="text-[12px] text-slate-500">Contact Email: {selectedDetails.nomineeRecord.email || "N/A"}</p>
                {selectedDetails.phone && <p className="text-[12px] text-slate-500">Contact Mobile: {selectedDetails.phone}</p>}
                <p className="text-[12px] text-slate-500">
                  Verification:{" "}
                  <span
                    className={`font-bold ${
                      selectedDetails.nomineeRecord.status === "ACTIVE" || selectedDetails.nomineeRecord.verificationStatus === "VERIFIED"
                        ? "text-emerald-600"
                        : "text-amber-600"
                    }`}
                  >
                    {selectedDetails.nomineeRecord.status === "ACTIVE" || selectedDetails.nomineeRecord.verificationStatus === "VERIFIED"
                      ? "ACCEPTED / VERIFIED"
                      : selectedDetails.nomineeRecord.verificationStatus || "PENDING"}
                  </span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setSelectedDetails(null)}
                className="flex-1 rounded-xl bg-[#163B8C] py-2.5 text-[12px] font-bold text-white hover:bg-[#0F2B6B]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Nominee / Connection Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${deleteTarget.verificationStatus === "VERIFIED" ? "bg-amber-50 text-amber-600" : "bg-red-50 text-red-600"}`}>
              {deleteTarget.verificationStatus === "VERIFIED" ? <ShieldCheck className="h-6 w-6" /> : <Trash2 className="h-6 w-6" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">
                {deleteTarget.verificationStatus === "VERIFIED" ? "Verified Connection Deletion Request" : "Remove Connection"}
              </h3>
              {deleteTarget.verificationStatus === "VERIFIED" ? (
                <p className="text-[12px] text-slate-500 mt-2 leading-relaxed">
                  We received a request that you want to delete verified nominee <strong className="text-slate-800">{deleteTarget.fullName}</strong> for your document. As per platform security requirements, an email with a secure confirmation link will be sent to your registered email address and in-app notifications. Click below to continue, or cancel to ignore.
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

      {/* Close menu on outside click */}
      {(openMenuId || sortOpen) && <div className="fixed inset-0 z-40" onClick={() => { setOpenMenuId(null); setSortOpen(false); }} />}
    </div>
  );
}
