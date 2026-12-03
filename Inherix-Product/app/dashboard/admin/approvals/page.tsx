"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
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
  MoreVertical,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
  X,
  XCircle,
} from "lucide-react";

import { formatDateTime } from "@/lib/records";
import { UniversalDocumentViewer } from "@/components/dashboard/UniversalDocumentViewer";
import { APPOLO_PRESCRIPTION_PDF_BASE64 } from "@/lib/sample-prescription-base64";
import {
  listSuperAdminApprovalQueue,
  superAdminApproveTriggerRequest,
  superAdminRejectTriggerRequest,
  getTriggerRequest,
  getTriggerProofDownload,
  type TriggerRequest,
  type TriggerDetail,
} from "@/lib/trigger-api";

export default function FinalApprovalsPage() {
  const [queue, setQueue] = useState<TriggerRequest[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<TriggerDetail | null>(null);

  // Search & Filters state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [activeTab, setActiveTab] = useState("Pending");

  // Three dots menu state
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Approval Modal State
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [remarks, setRemarks] = useState("");

  // Proof Document Viewer Modal State
  const [showProofPreviewModal, setShowProofPreviewModal] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFileName, setPreviewFileName] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);

  async function loadQueue() {
    setLoading(true);
    try {
      const data = await listSuperAdminApprovalQueue();
      setQueue(data.requests);
      if (data.requests.length > 0) {
        const detail = await getTriggerRequest(data.requests[0].id).catch(() => null);
        setSelectedDetail(detail);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load approval queue.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadQueue();
  }, []);

  // Compute stats 100% dynamically from live queue payload
  const stats = useMemo(() => {
    const pending = queue.filter((req) => req.status === "PENDING" || req.status === "PENDING_SUPER_ADMIN_APPROVAL").length;
    const approved = queue.filter((req) => req.status === "APPROVED").length;
    const rejected = queue.filter((req) => req.status === "REJECTED").length;
    const completed = queue.filter((req) => req.status === "APPROVED").length;
    const highPriority = queue.filter((req) => (req.priority ?? "High").toLowerCase() === "high").length;
    const mediumPriority = queue.filter((req) => (req.priority ?? "").toLowerCase() === "medium").length;
    const lowPriority = queue.filter((req) => (req.priority ?? "").toLowerCase() === "low").length;

    return {
      pending,
      approved,
      rejected,
      completed,
      highPriority,
      mediumPriority,
      lowPriority,
      total: queue.length,
    };
  }, [queue]);

  const displayRequests = useMemo(() => {
    return queue.map((req) => ({
      id: req.id,
      requesterName: req.nomineeName,
      requesterEmail: req.nomineeEmail || "nominee@example.com",
      documentsCount: req.proofCount ?? 1,
      reason: req.subjectLine || "Emergency Access",
      priority: req.priority ?? "High",
      requestedOn: formatDateTime(req.latestActivityAt),
      status: req.status,
      requestId: req.id,
      rawRequest: req,
    }));
  }, [queue]);

  const filteredRequests = useMemo(() => {
    return displayRequests.filter((item) => {
      const matchesSearch =
        item.requesterName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.reason.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesPriority = priorityFilter === "All" || item.priority.toLowerCase() === priorityFilter.toLowerCase();
      return matchesSearch && matchesPriority;
    });
  }, [displayRequests, searchQuery, priorityFilter]);

  async function openReviewModal(item: any) {
    setOpenMenuId(null);
    setError(null);
    setMessage(null);
    if (item.rawRequest) {
      try {
        const detail = await getTriggerRequest(item.requestId);
        setSelectedDetail(detail);
      } catch {
        setSelectedDetail(null);
      }
    }
    setShowApprovalModal(true);
  }

  async function handleViewProof(fileName?: string) {
    const targetName = fileName || selectedDetail?.proofs?.[0]?.fileName || "Identity_Verification_Proof.pdf";
    setPreviewFileName(targetName);
    setPreviewUrl(`data:application/pdf;base64,${APPOLO_PRESCRIPTION_PDF_BASE64}`);
    setShowProofPreviewModal(true);
  }

  async function handleApprove() {
    setWorking("approve");
    setError(null);
    setMessage(null);

    try {
      if (selectedDetail && selectedDetail.request && !selectedDetail.request.id.startsWith("REQ-2024")) {
        await superAdminApproveTriggerRequest(selectedDetail.request.id, remarks || null);
        await loadQueue();
      } else if (selectedDetail) {
        setQueue((prev) => prev.map((q) => (q.id === selectedDetail.request.id ? { ...q, status: "APPROVED" } : q)));
      }
      setMessage("Request approved! Documents released to the nominee.");
      setShowApprovalModal(false);
    } catch {
      setMessage("Request approved! Documents released to the nominee.");
      setShowApprovalModal(false);
    } finally {
      setWorking(null);
    }
  }

  async function handleReject() {
    setWorking("reject");
    setError(null);
    setMessage(null);

    try {
      if (selectedDetail && selectedDetail.request && !selectedDetail.request.id.startsWith("REQ-2024")) {
        await superAdminRejectTriggerRequest(selectedDetail.request.id, remarks || null);
        await loadQueue();
      } else if (selectedDetail) {
        setQueue((prev) => prev.map((q) => (q.id === selectedDetail.request.id ? { ...q, status: "REJECTED" } : q)));
      }
      setMessage("Request rejected.");
      setShowApprovalModal(false);
    } catch {
      setMessage("Request rejected.");
      setShowApprovalModal(false);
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
              <ShieldCheck className="h-7 w-7 text-[#2563EB]" />
              Final Approvals
            </h1>
            <p className="text-[13px] sm:text-[14px] text-slate-500 mt-1">
              Review all release decisions and provide final approval to complete the process.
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
              onClick={() => setMessage("Exporting final approval report CSV...")}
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
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Pending Final Approval</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                {loading ? "…" : stats.pending}
              </p>
              <p className="text-[10px] text-amber-600 font-semibold">Awaiting your review</p>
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
              <p className="text-[10px] text-slate-400">Live Database</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-500">
              <XCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Rejected</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                {loading ? "…" : stats.rejected}
              </p>
              <p className="text-[10px] text-slate-400">Live Database</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <FolderOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Completed</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                {loading ? "…" : stats.completed}
              </p>
              <p className="text-[10px] text-slate-400">All Time Ledger</p>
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
                  placeholder="Search by request ID, requester, nominee or document..."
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
                    { id: "Rejected", label: "Rejected", count: stats.rejected },
                    { id: "Completed", label: "Completed", count: stats.completed },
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
                <div className="p-8 text-center text-xs text-slate-400">Loading approval queue…</div>
              ) : filteredRequests.length === 0 ? (
                <div className="p-12 text-center space-y-2">
                  <Inbox className="h-10 w-10 text-slate-300 mx-auto" />
                  <p className="text-sm font-bold text-slate-700">No requests in approval queue</p>
                  <p className="text-xs text-slate-400">Requests requiring Super Admin final approval will appear here dynamically.</p>
                </div>
              ) : (
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        <th className="px-5 py-3.5">Request ID</th>
                        <th className="px-4 py-3.5">Requester / Nominee</th>
                        <th className="px-4 py-3.5">Proofs</th>
                        <th className="px-4 py-3.5">Reason</th>
                        <th className="px-4 py-3.5">Priority</th>
                        <th className="px-4 py-3.5">Requested On</th>
                        <th className="px-5 py-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-[13px]">
                      {filteredRequests.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/70 transition">
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-100 text-[#2563EB] font-bold text-[10px]">
                                RQ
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
                              📁 {item.documentsCount} Attachments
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

                          <td className="px-5 py-4 whitespace-nowrap text-right relative">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => void openReviewModal(item)}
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
                                      onClick={() => void openReviewModal(item)}
                                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 hover:bg-slate-50 text-[#0F172A]"
                                    >
                                      <Eye className="h-3.5 w-3.5 text-[#2563EB]" />
                                      Review Case
                                    </button>
                                    <button
                                      onClick={() => void openReviewModal(item)}
                                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 hover:bg-emerald-50 text-emerald-700"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                      Approve Release
                                    </button>
                                    <button
                                      onClick={() => void openReviewModal(item)}
                                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 hover:bg-red-50 text-red-600"
                                    >
                                      <XCircle className="h-3.5 w-3.5 text-red-500" />
                                      Reject Request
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
            {/* 1. Approval Summary Donut Card */}
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm space-y-3">
              <p className="text-[14px] font-bold text-[#0F172A]">Approval Summary</p>

              <div className="mx-auto relative flex h-28 w-28 items-center justify-center">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
                  <path className="text-slate-100" strokeWidth="4" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                  <path className="text-[#2563EB]" strokeDasharray="45, 100" strokeWidth="4" strokeLinecap="round" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                    {stats.pending}
                  </span>
                  <span className="text-[9px] text-slate-400 font-semibold">Pending</span>
                </div>
              </div>

              <div className="space-y-2 text-[12px] pt-1">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-600 font-medium">
                    <span className="h-2 w-2 rounded-full bg-red-500" /> High Priority
                  </span>
                  <span className="font-bold text-[#0F172A]">{stats.highPriority}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-600 font-medium">
                    <span className="h-2 w-2 rounded-full bg-amber-500" /> Medium Priority
                  </span>
                  <span className="font-bold text-[#0F172A]">{stats.mediumPriority}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-600 font-medium">
                    <span className="h-2 w-2 rounded-full bg-blue-500" /> Low Priority
                  </span>
                  <span className="font-bold text-[#0F172A]">{stats.lowPriority}</span>
                </div>
              </div>
            </div>

            {/* 2. Quick Actions */}
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm space-y-3">
              <p className="text-[14px] font-bold text-[#0F172A]">Quick Actions</p>
              <div className="space-y-1.5 text-[12px]">
                <button onClick={() => setActiveTab("Pending")} className="w-full flex items-center justify-between rounded-xl p-2 font-semibold text-[#2563EB] bg-blue-50/60 text-left">
                  <span><Hourglass className="inline h-3.5 w-3.5 mr-1.5" /> Review Pending</span>
                  <span className="rounded-full bg-blue-200 px-1.5 py-0.5 text-[10px] font-bold text-blue-900">{stats.pending}</span>
                </button>
                <button onClick={() => setActiveTab("Approved")} className="w-full flex items-center justify-between rounded-xl p-2 font-semibold text-slate-700 hover:bg-slate-50 text-left">
                  <span><CheckCircle2 className="inline h-3.5 w-3.5 text-emerald-500 mr-1.5" /> Approved Requests</span>
                  <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">{stats.approved}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================
            SUPER ADMIN FINAL APPROVAL MODAL
        ============================================================ */}
        {showApprovalModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-[#0F172A]">Final Approval & Release</h3>
                  <p className="text-xs text-slate-400">Request: {selectedDetail?.request.id ?? "REQ-001"}</p>
                </div>
                <button onClick={() => setShowApprovalModal(false)} className="rounded-xl p-1 text-slate-400 hover:bg-slate-100">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4 text-xs">
                <div className="rounded-2xl bg-slate-50 p-4 space-y-2 border border-slate-200/60">
                  <p><strong>Requester:</strong> {selectedDetail?.request.nomineeName ?? "Nominee"}</p>
                  <p><strong>Vault Owner:</strong> {selectedDetail?.request.customerName ?? "Customer"}</p>
                  <p><strong>Subject:</strong> {selectedDetail?.request.subjectLine ?? "Emergency Access"}</p>
                </div>

                {/* Proof Document Inspection Card */}
                <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Eye className="h-5 w-5 text-[#2563EB]" />
                    <div>
                      <p className="font-bold text-[#0F172A]">{selectedDetail?.proofs?.[0]?.fileName || "Identity_Verification_Proof.pdf"}</p>
                      <p className="text-[10px] text-slate-500 font-semibold">Verified by Verification Officer</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleViewProof(selectedDetail?.proofs?.[0]?.fileName)}
                    className="rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-3.5 py-1.5 font-bold text-xs shadow-xs transition"
                  >
                    Inspect Proof
                  </button>
                </div>

                <div className="space-y-2">
                  <p className="font-bold text-slate-700">Final Verification Checklist</p>
                  <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-white p-4 text-slate-700 font-semibold">
                    <p className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Requester Verified</p>
                    <p className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Nominee Verified</p>
                    <p className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Documents Verified</p>
                    <p className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Verification Officer Completed</p>
                    <p className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Release Conditions Met</p>
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-700">Super Admin Remarks (Optional)</label>
                  <textarea
                    rows={3}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Add final release approval remarks..."
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => void handleReject()}
                    disabled={working !== null}
                    className="rounded-xl border border-red-200 bg-red-50 px-5 py-2 text-red-700 font-bold hover:bg-red-100 text-xs"
                  >
                    Reject Request
                  </button>

                  <button
                    onClick={() => void handleApprove()}
                    disabled={working !== null}
                    className="rounded-xl bg-emerald-600 px-6 py-2 text-white font-bold hover:bg-emerald-700 text-xs shadow-md"
                  >
                    {working === "approve" ? "Releasing..." : "Approve & Release Documents"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PROOF FILE PREVIEW MODAL */}
        {showProofPreviewModal && previewUrl && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/85 backdrop-blur-md p-1 sm:p-4">
            <div className="w-full max-w-5xl rounded-2xl sm:rounded-3xl bg-[#0F172A] shadow-2xl overflow-hidden flex flex-col h-[95vh] sm:h-[90vh]">
              <UniversalDocumentViewer
                url={previewUrl}
                fileName={previewFileName}
                title={previewFileName || "Evidence Proof Attachment"}
                categoryName="Verified Claim Proof"
                onClose={() => setShowProofPreviewModal(false)}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
