"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Filter,
  Lock,
  MoreVertical,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  X,
  XCircle,
} from "lucide-react";

import { getErrorMessage, isAuthenticationError } from "@/lib/dashboard-errors";
import { inferAccountRole, type AccountRole } from "@/lib/account";
import { formatBytes, formatDateTime } from "@/lib/records";
import { loadCurrentNominee } from "@/lib/nominees";
import {
  createTriggerRequest,
  getCurrentUser,
  getTriggerRequest,
  listEligibleDocumentRequests,
  submitTriggerRequest,
  type TriggerRequest,
  type TriggerEligibleDocument,
  type TriggerRequestPriority,
} from "@/lib/trigger-api";
import { triggerRequestPriorities } from "@/lib/trigger-workflow";

// Helper for file type badges
function getFileTypeConfig(fileName?: string | null) {
  const name = (fileName || "").toLowerCase();
  if (name.endsWith(".pdf")) return { label: "PDF", bg: "#FEE2E2", color: "#EF4444", border: "#FCA5A5" };
  if (name.endsWith(".docx") || name.endsWith(".doc")) return { label: "DOCX", bg: "#DBEAFE", color: "#2563EB", border: "#93C5FD" };
  if (name.endsWith(".xlsx") || name.endsWith(".xls")) return { label: "XLSX", bg: "#D1FAE5", color: "#059669", border: "#6EE7B7" };
  if (name.endsWith(".jpg") || name.endsWith(".jpeg") || name.endsWith(".png")) return { label: "JPG", bg: "#FEF3C7", color: "#D97706", border: "#FCD34D" };
  return { label: "FILE", bg: "#EEF4FF", color: "#163B8C", border: "#BFDBFE" };
}

export default function EligibleDocumentRequestPage() {
  const authHelpText = "Sign in as the invited nominee to request document access.";
  const router = useRouter();

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);

  // New Request Modal State
  const [showNewRequestModal, setShowNewRequestModal] = useState(false);
  const [selectedDocumentId, setSelectedDocumentId] = useState("");
  const [priority, setPriority] = useState<TriggerRequestPriority>("Medium");
  const [subjectLine, setSubjectLine] = useState("");
  const [summary, setSummary] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const { data: requestData, error: swrError } = useSWR(
    "/api/nominee/request/combined",
    async () => {
      const me = await getCurrentUser();
      const nextRole = inferAccountRole(me.user.role, me.permissions);
      const nomineePayload = await loadCurrentNominee().catch(() => null);
      const payload = await listEligibleDocumentRequests().catch(() => ({ documents: [] }));

      return {
        role: nextRole,
        documents: payload.documents || [],
        currentNominee: nomineePayload?.nominee ?? null,
      };
    },
    { refreshInterval: 5000 }
  );

  const documents = requestData?.documents ?? [];
  const currentNominee = requestData?.currentNominee ?? null;

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const docId = params.get("docId");
      if (docId && documents.length > 0) {
        const matched = documents.find((d) => d.documentId === docId);
        if (matched?.requestId) {
          // Trigger request ALREADY exists for this document!
          // Automatically redirect to proof upload directly without showing popup modal or error!
          setMessage("Access request already created for this document. Redirecting to proof upload...");
          router.replace(`/dashboard/emergency/upload-proof?requestId=${encodeURIComponent(matched.requestId)}&docId=${encodeURIComponent(docId)}`);
          return;
        }

        setSelectedDocumentId(docId);
        setShowNewRequestModal(true);
        if (matched) {
          setSubjectLine(`Request access to ${matched.documentTitle}`);
          setSummary(`Submitting proof for ${matched.documentTitle}.`);
        }
      }
    }
  }, [documents, router]);

  // Suppress non-critical unlinked error message
  if (swrError && !error) {
    const msg = getErrorMessage(swrError, "Unable to load requests.");
    if (!msg.includes("No nominee assignment exists") && !msg.includes("NOMINEE_NOT_FOUND")) {
      setError(isAuthenticationError(swrError) ? authHelpText : msg);
    }
  }

  // 100% REAL DYNAMIC DATA ONLY - NO MOCK DATA
  const displayRequests = useMemo(() => {
    if (documents.length > 0) {
      return documents.map((doc) => ({
        id: doc.requestId || doc.documentId,
        nomineeName: currentNominee?.fullName || "Nominee Account",
        nomineeEmail: currentNominee?.email || "",
        nomineeAvatar: "👤",
        documentTitle: doc.documentTitle,
        fileName: doc.fileName || doc.documentTitle,
        fileSize: doc.fileSize || 0,
        requestedOn: formatDateTime(doc.latestActivityAt),
        accessPurpose: doc.releaseCondition || "Emergency Access",
        purposeSub: doc.conditionNotes || "For vault continuity",
        status:
          doc.requestStatus === "APPROVED"
            ? "Approved"
            : doc.requestStatus === "REJECTED"
            ? "Declined"
            : doc.requestStatus === "UNDER_REVIEW" || doc.requestStatus === "PENDING"
            ? "Pending"
            : "Eligible",
        requestId: doc.requestId || doc.documentId,
        documentId: doc.documentId,
        rawDocument: doc,
      }));
    }

    return [];
  }, [documents, currentNominee]);

  // Filtered requests
  const filteredRequests = useMemo(() => {
    return displayRequests.filter((req) => {
      const matchesSearch =
        req.nomineeName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        req.documentTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        req.accessPurpose.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === "All" || req.status.toLowerCase() === statusFilter.toLowerCase();
      return matchesSearch && matchesStatus;
    });
  }, [displayRequests, searchQuery, statusFilter]);

  // 100% Dynamic Stat Counters
  const totalRequestsCount = displayRequests.length;
  const pendingReviewCount = displayRequests.filter((r) => r.status === "Pending").length;
  const approvedCount = displayRequests.filter((r) => r.status === "Approved").length;
  const declinedCount = displayRequests.filter((r) => r.status === "Declined").length;
  const expiredCount = displayRequests.filter((r) => r.status === "Expired").length;

  // 100% Dynamic Top Requesters List
  const topRequesters = useMemo(() => {
    const counts: Record<string, number> = {};
    displayRequests.forEach((req) => {
      const name = req.nomineeName || "Nominee";
      counts[name] = (counts[name] || 0) + 1;
    });
    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, [displayRequests]);

  async function handleStartRequest() {
    if (!selectedDocumentId) {
      setError("Choose an eligible document first.");
      return;
    }

    if (!subjectLine.trim() || !summary.trim()) {
      setError("Subject line and summary are required.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const created = await createTriggerRequest({
        documentId: selectedDocumentId,
        requestKind: "document-access",
        subjectLine,
        summary,
        priority,
      });

      const requestId = created.request.id;
      await submitTriggerRequest(requestId);
      setMessage(`Request submitted successfully! Redirecting to proof upload...`);
      setTimeout(() => {
        setShowNewRequestModal(false);
        router.push(`/dashboard/emergency/upload-proof?requestId=${encodeURIComponent(requestId)}&docId=${encodeURIComponent(selectedDocumentId)}`);
      }, 500);
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Unable to create the document request.";
      if (msg.includes("already exists") || msg.includes("TRIGGER_REQUEST_ALREADY_OPEN")) {
        const matched = documents.find((d) => d.documentId === selectedDocumentId);
        const reqId = matched?.requestId;
        setMessage("Access request already created for this document. Redirecting to proof upload...");
        setTimeout(() => {
          setShowNewRequestModal(false);
          router.push(`/dashboard/emergency/upload-proof?${reqId ? `requestId=${encodeURIComponent(reqId)}&` : ""}docId=${encodeURIComponent(selectedDocumentId)}`);
        }, 800);
        return;
      }
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F7FB] pb-16">
      <div className="px-4 py-5 sm:px-6 lg:px-8 space-y-6">
        {/* ============================================================
            HEADER ROW
        ============================================================ */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[24px] sm:text-[28px] font-bold text-[#0F172A]">
              Assigned Documents Requests
            </h1>
            <p className="text-[13px] sm:text-[14px] text-slate-500 mt-1">
              Requests from nominees to access documents. Review and respond.
            </p>
          </div>

          <button
            onClick={() => {
              setShowNewRequestModal(true);
              setError(null);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-[13.5px] font-bold text-white shadow-md hover:bg-[#1D4ED8] active:scale-95 transition shrink-0"
          >
            <Plus className="h-4 w-4" />
            New Access Request
          </button>
        </div>

        {/* Nominee Step 2 Guidance Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-[#EEF4FF] via-blue-50 to-[#F5F7FB] p-4 border border-blue-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#163B8C] text-white font-bold text-sm shadow-xs">
              💡
            </div>
            <div>
              <p className="text-[13.5px] font-bold text-[#0F172A]">
                Nominee Workflow (Step 2 of 3): Proof Request Desk
              </p>
              <p className="text-[12px] text-slate-600 mt-0.5">
                Raise an emergency continuity access request for your assigned documents. Once submitted, proceed to <strong className="text-[#163B8C]">Step 3: Proof Upload</strong> to submit verification proof files.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/dashboard/emergency/upload-proof"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#163B8C] px-3.5 py-2 text-[12px] font-bold text-white shadow-sm hover:bg-[#0F2B6B] transition"
            >
              Proceed to Proof Upload (Step 3) ➔
            </Link>
          </div>
        </div>

        {/* 5 Top Stat Cards Row (100% Dynamic) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Total Requests</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">{totalRequestsCount}</p>
              <p className="text-[10px] text-slate-400">All time</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Pending Review</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">{pendingReviewCount}</p>
              <p className="text-[10px] text-slate-400">Awaiting action</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Approved</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">{approvedCount}</p>
              <p className="text-[10px] text-slate-400">Requests approved</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-500">
              <XCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Declined</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">{declinedCount}</p>
              <p className="text-[10px] text-slate-400">Requests declined</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3 col-span-2 sm:col-span-1">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Expired</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">{expiredCount}</p>
              <p className="text-[10px] text-slate-400">Expired requests</p>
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
            {/* Search & Filter Bar */}
            <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex flex-col sm:flex-row items-center gap-3">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by nominee or document..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 text-[13px] outline-none transition focus:border-[#2563EB] focus:bg-white"
                />
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[12.5px] font-semibold text-slate-700 outline-none focus:border-[#2563EB]"
                >
                  <option value="All">All Status</option>
                  <option value="Pending">Pending</option>
                  <option value="Approved">Approved</option>
                  <option value="Declined">Declined</option>
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setStatusFilter("All");
                    setCategoryFilter("All");
                  }}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[12.5px] font-semibold text-slate-600 hover:bg-slate-100 transition"
                >
                  <Filter className="h-3.5 w-3.5" />
                  Filter
                </button>
              </div>
            </div>

            {/* Document Requests Table */}
            <div className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-[16px] font-bold text-[#0F172A]">Document Requests</h2>
                <span className="text-[12px] font-medium text-slate-400">{filteredRequests.length} items</span>
              </div>

              {/* Desktop Table (hidden on mobile) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      <th className="px-5 py-3.5">Request Details</th>
                      <th className="px-4 py-3.5">Document(s)</th>
                      <th className="px-4 py-3.5">Requested On</th>
                      <th className="px-4 py-3.5">Access Purpose</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[13px]">
                    {filteredRequests.length > 0 ? (
                      filteredRequests.map((req) => {
                        const typeConfig = getFileTypeConfig(req.fileName);
                        return (
                          <tr key={req.id} className="hover:bg-slate-50/70 transition">
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-800 font-bold text-xs">
                                  {req.nomineeName.slice(0, 1)}
                                </div>
                                <div className="min-w-0">
                                  <p className="font-bold text-[#0F172A]">{req.nomineeName}</p>
                                  <p className="text-[11px] text-slate-400">{req.nomineeEmail}</p>
                                </div>
                              </div>
                            </td>

                            <td className="px-4 py-4">
                              <div className="flex items-center gap-2.5">
                                <div
                                  className="flex h-8 w-8 shrink-0 flex-col items-center justify-center rounded-lg text-[9px] font-black"
                                  style={{ background: typeConfig.bg, color: typeConfig.color, border: `1px solid ${typeConfig.border}` }}
                                >
                                  {typeConfig.label}
                                </div>
                                <div>
                                  <p className="font-bold text-[#0F172A] text-[12.5px]">{req.documentTitle}</p>
                                  <p className="text-[10px] text-slate-400">{typeConfig.label} • {formatBytes(req.fileSize)}</p>
                                </div>
                              </div>
                            </td>

                            <td className="px-4 py-4 whitespace-nowrap text-slate-600">
                              <p className="text-[12.5px] font-medium text-[#0F172A]">{req.requestedOn.split(",")[0]}</p>
                              <p className="text-[10.5px] text-slate-400">{req.requestedOn.split(",")[1] ?? ""}</p>
                            </td>

                            <td className="px-4 py-4">
                              <p className="text-[12.5px] font-bold text-[#0F172A]">{req.accessPurpose}</p>
                              <p className="text-[10.5px] text-slate-400">{req.purposeSub}</p>
                            </td>

                            <td className="px-4 py-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  req.status === "Approved"
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                    : req.status === "Declined"
                                    ? "bg-red-50 text-red-700 border border-red-200"
                                    : "bg-amber-50 text-amber-700 border border-amber-200"
                                }`}
                              >
                                {req.status}
                              </span>
                            </td>

                            <td className="px-5 py-4 whitespace-nowrap text-right">
                              <div className="flex items-center justify-end gap-2">
                                <Link
                                  href={`/dashboard/emergency/upload-proof?requestId=${encodeURIComponent(req.requestId)}${req.documentId ? `&docId=${encodeURIComponent(req.documentId)}` : ""}`}
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#163B8C] px-3.5 py-1.5 text-[11.5px] font-bold text-white shadow-sm hover:bg-[#0F2B6B] transition"
                                >
                                  <UploadCloud className="h-3.5 w-3.5" />
                                  <span>Upload Proof ➔</span>
                                </Link>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr className="border-b border-slate-100">
                        <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                          <FileText className="mx-auto h-10 w-10 text-slate-300 mb-2" />
                          <p className="text-sm font-bold text-slate-700">No document requests found</p>
                          <p className="text-xs text-slate-400 mt-1">
                            Click &quot;+ New Access Request&quot; above to create a document request dynamically.
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile Requests List */}
              <div className="md:hidden divide-y divide-slate-100">
                {filteredRequests.length > 0 ? (
                  filteredRequests.map((req) => (
                    <div key={req.id} className="p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-blue-700 font-bold text-xs">
                            {req.nomineeName.slice(0, 1)}
                          </div>
                          <div>
                            <p className="font-bold text-[#0F172A] text-[13px]">{req.nomineeName}</p>
                            <p className="text-[10px] text-slate-400">{req.nomineeEmail}</p>
                          </div>
                        </div>
                        <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold bg-amber-50 text-amber-700">
                          {req.status}
                        </span>
                      </div>

                      <Link
                        href={`/dashboard/emergency/upload-proof?requestId=${encodeURIComponent(req.requestId)}${req.documentId ? `&docId=${encodeURIComponent(req.documentId)}` : ""}`}
                        className="flex items-center justify-center gap-1.5 w-full rounded-xl bg-[#163B8C] py-2 text-center text-[12px] font-bold text-white shadow-xs hover:bg-[#0F2B6B] transition"
                      >
                        <UploadCloud className="h-4 w-4" />
                        <span>Upload Proof Now ➔</span>
                      </Link>
                    </div>
                  ))
                ) : (
                  <div className="p-8 text-center text-slate-400">
                    <FileText className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                    <p className="text-xs font-bold text-slate-600">No requests found</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT SIDEBAR SECTION */}
          <div className="space-y-5">
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm space-y-3 text-center">
              <p className="text-[13px] font-bold text-[#0F172A] text-left">Request Summary</p>
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-blue-50 text-[#2563EB]">
                <ShieldCheck className="h-9 w-9 text-[#2563EB]" />
              </div>
              <div>
                <p className="text-[11px] text-slate-400">You have</p>
                <p className="text-[28px] font-black text-[#2563EB] leading-tight">{pendingReviewCount}</p>
                <p className="text-[11px] text-slate-400">requests pending review.</p>
              </div>
              <Link
                href="/dashboard/emergency/upload-proof"
                className="mt-2 block w-full rounded-xl bg-[#2563EB] py-2.5 text-[12px] font-bold text-white hover:bg-[#1D4ED8] transition"
              >
                Review Pending
              </Link>
            </div>

            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm space-y-3">
              <p className="text-[14px] font-bold text-[#0F172A]">Requests by Status</p>
              <div className="space-y-2 text-[12.5px]">
                <div className="flex items-center justify-between p-1.5 rounded-lg hover:bg-slate-50">
                  <span className="flex items-center gap-2 text-slate-700 font-medium">
                    <span className="h-2 w-2 rounded-full bg-amber-500" /> Pending Review
                  </span>
                  <span className="font-bold text-[#0F172A]">{pendingReviewCount}</span>
                </div>

                <div className="flex items-center justify-between p-1.5 rounded-lg hover:bg-slate-50">
                  <span className="flex items-center gap-2 text-slate-700 font-medium">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" /> Approved
                  </span>
                  <span className="font-bold text-[#0F172A]">{approvedCount}</span>
                </div>

                <div className="flex items-center justify-between p-1.5 rounded-lg hover:bg-slate-50">
                  <span className="flex items-center gap-2 text-slate-700 font-medium">
                    <span className="h-2 w-2 rounded-full bg-red-500" /> Declined
                  </span>
                  <span className="font-bold text-[#0F172A]">{declinedCount}</span>
                </div>

                <div className="flex items-center justify-between p-1.5 rounded-lg hover:bg-slate-50">
                  <span className="flex items-center gap-2 text-slate-700 font-medium">
                    <span className="h-2 w-2 rounded-full bg-slate-300" /> Expired
                  </span>
                  <span className="font-bold text-[#0F172A]">{expiredCount}</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm space-y-3">
              <p className="text-[14px] font-bold text-[#0F172A]">Top Requesters</p>
              <div className="space-y-2">
                {topRequesters.length > 0 ? (
                  topRequesters.map((req) => (
                    <div key={req.name} className="flex items-center justify-between text-[12px] p-1.5 rounded-lg hover:bg-slate-50">
                      <span className="flex items-center gap-2 font-medium text-slate-700">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-[9px] font-bold text-blue-800">
                          {req.name.slice(0, 1)}
                        </span>
                        {req.name}
                      </span>
                      <span className="font-bold text-[#0F172A]">{req.count}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400">No requests submitted yet.</p>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-[#EEF4FF] to-[#F5F0FF] border border-[#E0EAFF] p-5 text-center space-y-2">
              <p className="text-[13px] font-bold text-[#0F172A]">Need a document not in your vault?</p>
              <p className="text-[11px] text-slate-500">You can request a new access for any document.</p>
              <button
                onClick={() => setShowNewRequestModal(true)}
                className="mt-2 w-full rounded-xl bg-[#2563EB] py-2.5 text-[12px] font-bold text-white hover:bg-[#1D4ED8] transition"
              >
                Request Now
              </button>
            </div>
          </div>
        </div>

        {/* NEW ACCESS REQUEST MODAL */}
        {showNewRequestModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-lg font-bold text-[#0F172A]">New Access Request</h3>
                <button onClick={() => setShowNewRequestModal(false)} className="rounded-xl p-1 text-slate-400 hover:bg-slate-100">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4 text-xs">
                <div>
                  <label className="font-semibold text-slate-700">Select Document</label>
                  <select
                    value={selectedDocumentId}
                    onChange={(e) => {
                      setSelectedDocumentId(e.target.value);
                      const matched = documents.find((d) => d.documentId === e.target.value);
                      if (matched) {
                        setSubjectLine(`Request access to ${matched.documentTitle}`);
                        setSummary(`Requesting document access for ${matched.documentTitle}.`);
                      }
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs outline-none focus:border-[#2563EB]"
                  >
                    <option value="">-- Choose Assigned Document --</option>
                    {documents.map((doc) => (
                      <option key={doc.documentId} value={doc.documentId}>
                        {doc.documentTitle} ({doc.categoryName})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TriggerRequestPriority)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs outline-none focus:border-[#2563EB]"
                  >
                    {triggerRequestPriorities.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700">Subject Line</label>
                  <input
                    type="text"
                    value={subjectLine}
                    onChange={(e) => setSubjectLine(e.target.value)}
                    placeholder="e.g. Request access to Aadhaar Card"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700">Summary / Purpose</label>
                  <textarea
                    rows={3}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="Explain why this document is requested and what proof will be submitted."
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs outline-none focus:border-[#2563EB]"
                  />
                </div>

                {error && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-700 font-semibold text-xs flex items-center gap-2">
                    <XCircle className="h-4 w-4 shrink-0 text-red-500" />
                    <span>{error}</span>
                  </div>
                )}

                {message && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-800 font-semibold text-xs flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{message}</span>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    onClick={() => setShowNewRequestModal(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-slate-600 font-semibold hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => void handleStartRequest()}
                    disabled={submitting}
                    className="rounded-xl bg-[#2563EB] px-5 py-2 text-white font-bold hover:bg-[#1D4ED8] disabled:opacity-50"
                  >
                    {submitting ? "Submitting..." : "Submit & Continue to Proof"}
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
