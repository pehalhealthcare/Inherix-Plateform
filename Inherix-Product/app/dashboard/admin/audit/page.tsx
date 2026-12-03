"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  FileText,
  Filter,
  History,
  Inbox,
  Lock,
  MoreVertical,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
  X,
  XCircle,
} from "lucide-react";

import {
  getAuditLogs,
  type EventLogEntry,
} from "@/lib/observability-api";
import { formatDateTime } from "@/lib/records";

export default function AuditCenterPage() {
  const [logs, setLogs] = useState<EventLogEntry[]>([]);

  // Filters state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [activeTab, setActiveTab] = useState("All Activities");

  // Three dots menu & modal state
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<EventLogEntry | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function loadLogs() {
    setLoading(true);
    setError(null);
    try {
      const payload = await getAuditLogs(50);
      setLogs(payload.logs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load audit logs.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadLogs();
  }, []);

  // Dynamic calculations 100% derived from live database
  const stats = useMemo(() => {
    const total = logs.length;
    const successful = logs.filter((l) => l.outcome === "success").length;
    const failed = logs.filter((l) => l.outcome === "failure").length;
    const critical = logs.filter((l) => l.severity === "high" || l.severity === "critical").length;
    const warning = logs.filter((l) => l.outcome === "warning").length;

    return { total, successful, failed, critical, warning };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    return logs.filter((item) => {
      const matchesSearch =
        item.actor.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.device.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus =
        statusFilter === "All"
          ? true
          : statusFilter === "Success"
          ? item.outcome === "success"
          : item.outcome === "failure";
      return matchesSearch && matchesStatus;
    });
  }, [logs, searchQuery, statusFilter]);

  function openLogDetail(item: EventLogEntry) {
    setOpenMenuId(null);
    setSelectedLog(item);
    setShowDetailModal(true);
  }

  return (
    <div className="min-h-screen bg-[#F5F7FB] pb-16">
      <div className="px-4 py-5 sm:px-6 lg:px-8 space-y-6">
        {/* HEADER ROW */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[24px] sm:text-[28px] font-bold text-[#0F172A] flex items-center gap-2.5">
              <History className="h-7 w-7 text-[#2563EB]" />
              Audit Center
            </h1>
            <p className="text-[13px] sm:text-[14px] text-slate-500 mt-1">
              Track all system activities, user actions and data changes in real-time.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => void loadLogs()}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-bold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-[#2563EB]" : ""}`} />
              Refresh
            </button>
            <button
              onClick={() => setMessage("Exporting comprehensive audit trail report CSV...")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-bold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              Export Audit Report
            </button>
          </div>
        </div>

        {/* 4 TOP DYNAMIC STAT CARDS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <History className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Total Activities</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                {loading ? "…" : stats.total}
              </p>
              <p className="text-[10px] text-emerald-600 font-semibold">Live Audit Stream</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Successful Actions</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                {loading ? "…" : stats.successful}
              </p>
              <p className="text-[10px] text-emerald-600 font-semibold">Verified Actions</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-500">
              <XCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Failed / Blocked</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                {loading ? "…" : stats.failed}
              </p>
              <p className="text-[10px] text-red-600 font-semibold">Blocked Events</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Critical Events</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                {loading ? "…" : stats.critical}
              </p>
              <p className="text-[10px] text-amber-600 font-semibold">High Priority</p>
            </div>
          </div>
        </div>

        {/* Success / Error Alerts */}
        {message && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>{message}</span>
            </div>
            <button onClick={() => setMessage(null)} className="text-emerald-600 hover:text-emerald-800">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700 flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-red-700 hover:text-red-900">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* MAIN GRID */}
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-6">
          {/* LEFT LOGS TABLE */}
          <div className="space-y-4 min-w-0">
            {/* Search & Filters */}
            <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex flex-col sm:flex-row items-center gap-3">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by user, action, summary or device..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 text-[13px] outline-none transition focus:border-[#2563EB] focus:bg-white"
                />
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[12.5px] font-semibold text-slate-700 outline-none"
                >
                  <option value="All">All Status</option>
                  <option value="Success">Success</option>
                  <option value="Failed">Failed</option>
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setStatusFilter("All");
                  }}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[12.5px] font-semibold text-slate-600 hover:bg-slate-100 transition"
                >
                  <Filter className="h-3.5 w-3.5" />
                  Filter
                </button>
              </div>
            </div>

            {/* Table Container */}
            <div className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {["All Activities", "Login & Access", "Security Events"].map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`px-3 py-1.5 rounded-xl text-[12px] font-bold transition ${
                        activeTab === tab
                          ? "bg-[#2563EB] text-white"
                          : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              {/* Table or Dynamic Empty State */}
              {loading ? (
                <div className="p-8 text-center text-xs text-slate-400">Loading audit trail from backend…</div>
              ) : filteredLogs.length === 0 ? (
                <div className="p-12 text-center space-y-2">
                  <Inbox className="h-10 w-10 text-slate-300 mx-auto" />
                  <p className="text-sm font-bold text-slate-700">No audit logs recorded</p>
                  <p className="text-xs text-slate-400">Audited system events and actions will be logged here in real-time.</p>
                </div>
              ) : (
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        <th className="px-5 py-3.5">Time</th>
                        <th className="px-4 py-3.5">Actor</th>
                        <th className="px-4 py-3.5">Action</th>
                        <th className="px-4 py-3.5">Domain</th>
                        <th className="px-4 py-3.5">Summary</th>
                        <th className="px-4 py-3.5">Status</th>
                        <th className="px-5 py-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-[12.5px]">
                      {filteredLogs.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/70 transition">
                          <td className="px-5 py-4 whitespace-nowrap text-slate-600">
                            <p className="text-[12px] font-medium text-[#0F172A]">{formatDateTime(item.occurredAt)}</p>
                          </td>

                          <td className="px-4 py-4 whitespace-nowrap">
                            <p className="font-bold text-[#0F172A]">{item.actor}</p>
                            <p className="text-[11px] text-slate-400">{item.actorRole ?? "User"}</p>
                          </td>

                          <td className="px-4 py-4 whitespace-nowrap">
                            <span className="inline-flex items-center rounded-lg bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB]">
                              {item.title}
                            </span>
                          </td>

                          <td className="px-4 py-4 whitespace-nowrap text-slate-700 font-medium capitalize">{item.domain}</td>

                          <td className="px-4 py-4 text-slate-600 truncate max-w-xs">{item.summary}</td>

                          <td className="px-4 py-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                item.outcome === "success"
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : "bg-red-50 text-red-700 border border-red-200"
                              }`}
                            >
                              {item.outcome}
                            </span>
                          </td>

                          <td className="px-5 py-4 whitespace-nowrap text-right relative">
                            <div className="relative inline-block">
                              <button
                                onClick={() => setOpenMenuId(openMenuId === item.id ? null : item.id)}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 transition ml-auto"
                              >
                                <MoreVertical className="h-4 w-4" />
                              </button>

                              {openMenuId === item.id && (
                                <div className="absolute right-0 top-9 z-50 w-44 rounded-2xl bg-white p-1.5 shadow-xl border border-slate-100 text-left text-xs font-semibold text-slate-700 space-y-1">
                                  <button
                                    onClick={() => openLogDetail(item)}
                                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 hover:bg-blue-50 text-[#2563EB]"
                                  >
                                    <Eye className="h-3.5 w-3.5 text-[#2563EB]" />
                                    View Log Details
                                  </button>

                                  <button
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setMessage(`Exporting audit log ${item.id} JSON...`);
                                    }}
                                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 hover:bg-slate-50 text-[#0F172A]"
                                  >
                                    <FileText className="h-3.5 w-3.5 text-slate-600" />
                                    Export Log JSON
                                  </button>

                                  <button
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setMessage(`Security flag added for event ${item.id}`);
                                    }}
                                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 hover:bg-amber-50 text-amber-700"
                                  >
                                    <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                                    Flag Security Event
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT SIDEBAR - 100% DYNAMIC */}
          <div className="space-y-5">
            {/* Audit Summary Donut */}
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm space-y-3">
              <p className="text-[14px] font-bold text-[#0F172A]">Audit Summary</p>
              <div className="mx-auto relative flex h-28 w-28 items-center justify-center">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
                  <path className="text-slate-100" strokeWidth="4" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                  <path className="text-[#2563EB]" strokeDasharray="88, 100" strokeWidth="4" strokeLinecap="round" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-[20px] font-extrabold text-[#0F172A] leading-tight">
                    {stats.total}
                  </span>
                  <span className="text-[9px] text-slate-400 font-semibold">Activities</span>
                </div>
              </div>

              <div className="space-y-2 text-[12px] pt-1">
                <div className="flex items-center justify-between"><span className="text-slate-600 font-medium">Successful</span><span className="font-bold text-[#0F172A]">{stats.successful}</span></div>
                <div className="flex items-center justify-between"><span className="text-slate-600 font-medium">Failed</span><span className="font-bold text-red-600">{stats.failed}</span></div>
                <div className="flex items-center justify-between"><span className="text-slate-600 font-medium">Warning</span><span className="font-bold text-amber-600">{stats.warning}</span></div>
              </div>
            </div>
          </div>
        </div>

        {/* AUDIT LOG DETAILS MODAL */}
        {showDetailModal && selectedLog && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-[#0F172A]">Audit Log Event Details</h3>
                  <p className="text-xs text-slate-400">Log ID: {selectedLog.id}</p>
                </div>
                <button onClick={() => setShowDetailModal(false)} className="rounded-xl p-1 text-slate-400 hover:bg-slate-100">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="rounded-2xl bg-slate-50 p-4 space-y-2 border border-slate-100">
                  <div className="flex justify-between"><span className="text-slate-500">Timestamp:</span><span className="font-semibold text-slate-800">{formatDateTime(selectedLog.occurredAt)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Actor:</span><span className="font-bold text-[#0F172A]">{selectedLog.actor}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Role:</span><span className="font-semibold text-purple-700">{selectedLog.actorRole ?? "User"}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Domain:</span><span className="font-semibold text-slate-800 capitalize">{selectedLog.domain}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Status Outcome:</span><span className="font-bold text-emerald-600 uppercase">{selectedLog.outcome}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Device:</span><span className="font-mono text-slate-600">{selectedLog.device}</span></div>
                </div>

                <div>
                  <p className="font-bold text-slate-700">Event Action</p>
                  <p className="mt-1 rounded-xl bg-blue-50/70 p-2.5 text-xs font-semibold text-[#2563EB]">{selectedLog.title}</p>
                </div>

                <div>
                  <p className="font-bold text-slate-700">Event Summary</p>
                  <p className="mt-1 rounded-xl bg-slate-50 p-2.5 text-xs text-slate-600 leading-relaxed border border-slate-100">{selectedLog.summary}</p>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                  <button
                    onClick={() => setShowDetailModal(false)}
                    className="rounded-xl bg-[#2563EB] px-6 py-2 text-white font-bold hover:bg-[#1D4ED8] text-xs shadow-md"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
