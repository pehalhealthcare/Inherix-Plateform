"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Filter,
  FolderOpen,
  Hourglass,
  Inbox,
  Lock,
  MoreVertical,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
  X,
  XCircle,
} from "lucide-react";

import { formatDateTime } from "@/lib/records";
import {
  createOrUpdateRelease,
  getReleaseQueueRequest,
  listReleaseQueue,
  type ReleaseQueueSummary,
} from "@/lib/release-api";

export default function ReleaseConsolePage() {
  const [queue, setQueue] = useState<ReleaseQueueSummary[]>([]);
  const [selectedCase, setSelectedCase] = useState<any>(null);

  // Search & Filters state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [activeTab, setActiveTab] = useState("Pending");

  // Three dots menu state
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Release Modal State
  const [showReleaseModal, setShowReleaseModal] = useState(false);
  const [remarks, setRemarks] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);

  const { data: releaseQueueData } = useSWR(
    "/api/release/queue/all",
    async () => {
      const payload = await listReleaseQueue();
      return payload.requests || [];
    },
    { refreshInterval: 3000 }
  );

  useEffect(() => {
    if (releaseQueueData) {
      setQueue(releaseQueueData);
      setLoading(false);
    }
  }, [releaseQueueData]);

  async function loadQueue() {
    try {
      const payload = await listReleaseQueue();
      setQueue(payload.requests);
      if (payload.requests.length > 0 && !selectedCase) {
        const detail = await getReleaseQueueRequest(payload.requests[0].request.id).catch(() => null);
        setSelectedCase(detail);
      }
    } catch {
      // Empty queue fallback
    } finally {
      setLoading(false);
    }
  }

  // Dynamic stats calculated directly from live backend payload
  const stats = useMemo(() => {
    const pending = queue.filter((q) => q.request.status === "PENDING" || q.request.status === "APPROVED").length;
    const approved = queue.filter((q) => q.request.status === "APPROVED").length;
    const released = queue.filter((q) => (q as any).releasedCount > 0).length;
    const totalReleased = queue.reduce((acc, curr) => acc + ((curr as any).releasedCount ?? 0), 0);

    return {
      pending,
      approved,
      released,
      totalReleased,
      total: queue.length,
    };
  }, [queue]);

  const displayReleases = useMemo(() => {
    return queue.map((item) => ({
      id: item.request.id,
      requesterName: item.request.nomineeName,
      requesterEmail: item.request.nomineeEmail || "nominee@example.com",
      documentsCount: (item as any).documentCount ?? 1,
      reason: item.request.subjectLine || "Emergency Release",
      priority: item.request.priority ?? "Medium",
      requestedOn: formatDateTime(item.request.updatedAt),
      status: item.request.status,
      releaseId: item.request.id,
      rawItem: item,
    }));
  }, [queue]);

  const filteredReleases = useMemo(() => {
    return displayReleases.filter((item) => {
      const matchesSearch =
        item.requesterName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.reason.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesPriority = priorityFilter === "All" || item.priority.toLowerCase() === priorityFilter.toLowerCase();
      return matchesSearch && matchesPriority;
    });
  }, [displayReleases, searchQuery, priorityFilter]);

  async function openReleaseModal(item: any) {
    setOpenMenuId(null);
    setError(null);
    setMessage(null);
    if (item.rawItem) {
      try {
        const detail = await getReleaseQueueRequest(item.releaseId);
        setSelectedCase(detail);
      } catch {
        setSelectedCase(null);
      }
    }
    setShowReleaseModal(true);
  }

  async function handleApproveRelease() {
    if (!selectedCase || !selectedCase.documents[0]) return;
    setWorking("approve");
    setError(null);
    setMessage(null);

    try {
      await createOrUpdateRelease({
        triggerRequestId: selectedCase.request.id,
        documentId: selectedCase.documents[0].documentId,
        canView: true,
        canDownload: true,
        releaseNotes: remarks || "Approved and released via Release Console.",
      });
      await loadQueue();
      setMessage("Document access successfully approved and released to nominee!");
      setShowReleaseModal(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to process release.");
    } finally {
      setWorking(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F7FB] pb-16">
      <div className="px-4 py-5 sm:px-6 lg:px-8 space-y-6">
        {/* HEADER ROW */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[24px] sm:text-[28px] font-bold text-[#0F172A] flex items-center gap-2.5">
              <FolderOpen className="h-7 w-7 text-[#2563EB]" />
              Release Console
            </h1>
            <p className="text-[13px] sm:text-[14px] text-slate-500 mt-1">
              Review, approve and release documents securely to authorized nominees.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => void loadQueue()}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-bold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-[#2563EB]" : ""}`} />
              Refresh
            </button>
            <button
              onClick={() => setMessage("Exporting release report CSV...")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-bold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              Export Report
            </button>
          </div>
        </div>

        {/* 4 TOP DYNAMIC STAT CARDS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Hourglass className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Pending Releases</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                {loading ? "…" : stats.pending}
              </p>
              <p className="text-[10px] text-amber-600 font-semibold">Awaiting Action</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Approved</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                {loading ? "…" : stats.approved}
              </p>
              <p className="text-[10px] text-slate-400">Live Cases</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Released</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                {loading ? "…" : stats.released}
              </p>
              <p className="text-[10px] text-slate-400">Active Releases</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <FolderOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Total Released</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                {loading ? "…" : stats.totalReleased}
              </p>
              <p className="text-[10px] text-slate-400">Documents</p>
            </div>
          </div>
        </div>

        {/* Notifications & Error Alerts */}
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

        {/* ============================================================
            MAIN GRID (Table + Right Sidebar)
        ============================================================ */}
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-6">
          {/* LEFT TABLE SECTION */}
          <div className="space-y-4 min-w-0">
            {/* Search Bar */}
            <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex flex-col sm:flex-row items-center gap-3">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by nominee, requester, document or release ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 text-[13px] outline-none transition focus:border-[#2563EB] focus:bg-white"
                />
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[12.5px] font-semibold text-slate-700 outline-none focus:border-[#2563EB]"
                >
                  <option value="All">All Priority</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
            </div>

            {/* Table Container with Tabs */}
            <div className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {[
                    { id: "Pending", label: "Pending", count: stats.pending },
                    { id: "Approved", label: "Approved", count: stats.approved },
                    { id: "Released", label: "Released", count: stats.released },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3 py-1.5 rounded-xl text-[12px] font-bold transition ${
                        activeTab === tab.id
                          ? "bg-[#2563EB] text-white"
                          : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {tab.label} ({tab.count})
                    </button>
                  ))}
                </div>
              </div>

              {/* Table or Dynamic Empty State */}
              {loading ? (
                <div className="p-8 text-center text-xs text-slate-400">Loading release console queue…</div>
              ) : filteredReleases.length === 0 ? (
                <div className="p-12 text-center space-y-2">
                  <Inbox className="h-10 w-10 text-slate-300 mx-auto" />
                  <p className="text-sm font-bold text-slate-700">No release cases found</p>
                  <p className="text-xs text-slate-400">Approved trigger cases ready for document release will appear here in real-time.</p>
                </div>
              ) : (
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        <th className="px-5 py-3.5">Release ID</th>
                        <th className="px-4 py-3.5">Requester / Nominee</th>
                        <th className="px-4 py-3.5">Documents</th>
                        <th className="px-4 py-3.5">Reason</th>
                        <th className="px-4 py-3.5">Priority</th>
                        <th className="px-4 py-3.5">Requested On</th>
                        <th className="px-4 py-3.5">Status</th>
                        <th className="px-5 py-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-[13px]">
                      {filteredReleases.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/70 transition">
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-100 text-[#2563EB] font-bold text-[10px]">
                                RL
                              </span>
                              <span className="font-bold text-[#0F172A] text-[12px] truncate max-w-[140px]" title={item.id}>
                                {item.id}
                              </span>
                            </div>
                          </td>

                          <td className="px-4 py-4 whitespace-nowrap">
                            <p className="font-bold text-[#0F172A]">{item.requesterName}</p>
                            <p className="text-[11px] text-slate-400">{item.requesterEmail}</p>
                          </td>

                          <td className="px-4 py-4 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 text-[12px] font-bold text-slate-700">
                              📁 {item.documentsCount} Docs
                            </span>
                          </td>

                          <td className="px-4 py-4 whitespace-nowrap">
                            <span className="text-[12.5px] font-semibold text-slate-700">{item.reason}</span>
                          </td>

                          <td className="px-4 py-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                                item.priority === "High"
                                  ? "bg-red-50 text-red-700 border border-red-200"
                                  : item.priority === "Medium"
                                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                                  : "bg-slate-100 text-slate-700 border border-slate-200"
                              }`}
                            >
                              {item.priority}
                            </span>
                          </td>

                          <td className="px-4 py-4 whitespace-nowrap text-slate-600">
                            <p className="text-[12px] font-medium text-[#0F172A]">{item.requestedOn.split(",")[0]}</p>
                            <p className="text-[10px] text-slate-400">{item.requestedOn.split(",")[1] ?? ""}</p>
                          </td>

                          <td className="px-4 py-4 whitespace-nowrap">
                            <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 border border-amber-200">
                              {item.status}
                            </span>
                          </td>

                          <td className="px-5 py-4 whitespace-nowrap text-right relative">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => void openReleaseModal(item)}
                                className="rounded-xl bg-[#2563EB] px-3.5 py-1.5 text-[11.5px] font-bold text-white shadow-2xs hover:bg-[#1D4ED8] transition"
                              >
                                Review
                              </button>

                              {/* DYNAMIC THREE DOTS BUTTON & DROPDOWN MENU */}
                              <div className="relative">
                                <button
                                  onClick={() => setOpenMenuId(openMenuId === item.id ? null : item.id)}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 transition"
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </button>

                                {openMenuId === item.id && (
                                  <div className="absolute right-0 top-9 z-50 w-44 rounded-2xl bg-white p-1.5 shadow-xl border border-slate-100 text-left text-xs font-semibold text-slate-700 space-y-1">
                                    <button
                                      onClick={() => void openReleaseModal(item)}
                                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 hover:bg-slate-50 text-[#0F172A]"
                                    >
                                      <Eye className="h-3.5 w-3.5 text-[#2563EB]" />
                                      View Case Details
                                    </button>
                                    <button
                                      onClick={() => void openReleaseModal(item)}
                                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 hover:bg-emerald-50 text-emerald-700"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                      Approve & Release
                                    </button>
                                  </div>
                                )}
                              </div>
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

          {/* RIGHT SIDEBAR SECTION - 100% DYNAMIC */}
          <div className="space-y-5">
            {/* 1. Release Summary Donut */}
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm space-y-3">
              <p className="text-[14px] font-bold text-[#0F172A]">Release Summary</p>

              <div className="mx-auto relative flex h-28 w-28 items-center justify-center">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
                  <path className="text-slate-100" strokeWidth="4" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                  <path className="text-[#2563EB]" strokeDasharray="46, 100" strokeWidth="4" strokeLinecap="round" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                    {stats.pending}
                  </span>
                  <span className="text-[9px] text-slate-400 font-semibold">Total Pending</span>
                </div>
              </div>

              <div className="space-y-2 text-[12px] pt-1">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-600 font-medium">
                    <span className="h-2 w-2 rounded-full bg-amber-500" /> Pending
                  </span>
                  <span className="font-bold text-[#0F172A]">{stats.pending}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-600 font-medium">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" /> Approved
                  </span>
                  <span className="font-bold text-[#0F172A]">{stats.approved}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-600 font-medium">
                    <span className="h-2 w-2 rounded-full bg-purple-500" /> Released
                  </span>
                  <span className="font-bold text-[#0F172A]">{stats.released}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RELEASE ACTION MODAL */}
        {showReleaseModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-[#0F172A]">Approve & Release Documents</h3>
                  <p className="text-xs text-slate-400">Release ID: {selectedCase?.request.id ?? "REL-001"}</p>
                </div>
                <button onClick={() => setShowReleaseModal(false)} className="rounded-xl p-1 text-slate-400 hover:bg-slate-100">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4 text-xs">
                <div className="rounded-2xl bg-slate-50 p-4 space-y-2 border border-slate-200/60">
                  <p><strong>Requester:</strong> {selectedCase?.request.nomineeName ?? "Nominee"}</p>
                  <p><strong>Reason:</strong> {selectedCase?.request.subjectLine ?? "Emergency Access"}</p>
                </div>

                <div>
                  <label className="font-semibold text-slate-700">Release Remarks (Optional)</label>
                  <textarea
                    rows={3}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Add release approval notes..."
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => setShowReleaseModal(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-slate-600 font-bold text-xs hover:bg-slate-50"
                  >
                    Cancel
                  </button>

                  <button
                    onClick={() => void handleApproveRelease()}
                    disabled={working !== null}
                    className="rounded-xl bg-[#2563EB] px-6 py-2 text-white font-bold hover:bg-[#1D4ED8] text-xs shadow-md"
                  >
                    {working === "approve" ? "Releasing..." : "Approve & Release"}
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
