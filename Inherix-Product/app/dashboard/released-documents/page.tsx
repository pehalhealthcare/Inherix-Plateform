"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import useSWR from "swr";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Edit3,
  Eye,
  FileCheck,
  FileSpreadsheet,
  FileText,
  Filter,
  Folder,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  Lock,
  Mail,
  Maximize2,
  MessageSquare,
  Minimize2,
  MoreVertical,
  Printer,
  RotateCw,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Type,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

import { getErrorMessage, isAuthenticationError } from "@/lib/dashboard-errors";
import { formatBytes, formatDateTime } from "@/lib/records";
import { UniversalDocumentViewer } from "@/components/dashboard/UniversalDocumentViewer";
import { listEligibleDocumentRequests } from "@/lib/trigger-api";
import { listReleasedDocuments, requestReleasedDocumentAccess } from "@/lib/release-api";
import { loadCurrentNominee } from "@/lib/nominees";

// Helper for file type icons & colors matching .pdf, .docx, .xlsx, .jpg, .png
function getFileTypeConfig(fileName?: string | null, fileType?: string | null) {
  const name = (fileName || "").toLowerCase();
  const type = (fileType || "").toLowerCase();

  if (name.endsWith(".pdf") || type.includes("pdf")) {
    return { label: "PDF", kind: "pdf" as const, bg: "#FEE2E2", color: "#EF4444", border: "#FCA5A5" };
  }
  if (name.endsWith(".docx") || name.endsWith(".doc") || type.includes("word") || type.includes("officedocument")) {
    return { label: "DOCX", kind: "docx" as const, bg: "#DBEAFE", color: "#2563EB", border: "#93C5FD" };
  }
  if (name.endsWith(".xlsx") || name.endsWith(".xls") || type.includes("sheet") || type.includes("excel")) {
    return { label: "XLSX", kind: "xlsx" as const, bg: "#D1FAE5", color: "#059669", border: "#6EE7B7" };
  }
  if (name.endsWith(".png") || type.includes("png")) {
    return { label: "PNG", kind: "image" as const, bg: "#D1FAE5", color: "#059669", border: "#6EE7B7" };
  }
  if (name.endsWith(".jpg") || name.endsWith(".jpeg") || type.includes("jpg") || type.includes("jpeg") || type.includes("image")) {
    return { label: "JPG", kind: "image" as const, bg: "#FEF3C7", color: "#D97706", border: "#FCD34D" };
  }
  return { label: "FILE", kind: "other" as const, bg: "#EEF4FF", color: "#163B8C", border: "#BFDBFE" };
}

export default function ReleasedDocumentsPage() {
  const authHelpText = "Sign in to view released documents.";
  const [ticketMessage, setTicketMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Universal Document Viewer Modal State
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerLoading, setViewerLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewBlobObject, setPreviewBlobObject] = useState<Blob | null>(null);
  const [previewFileName, setPreviewFileName] = useState<string>("");
  const [previewDocTitle, setPreviewDocTitle] = useState<string>("");
  const [previewCategory, setPreviewCategory] = useState<string>("");
  const [previewSize, setPreviewSize] = useState<number>(0);
  const [previewKind, setPreviewKind] = useState<"pdf" | "docx" | "xlsx" | "image" | "other">("pdf");
  const [previewReleasedBy, setPreviewReleasedBy] = useState<string>("Account Owner");

  // Viewer Interactive Controls
  const [zoomLevel, setZoomLevel] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [currentPageNum, setCurrentPageNum] = useState(1);
  const [totalPagesNum, setTotalPagesNum] = useState(1);
  const [isEditingMode, setIsEditingMode] = useState(false);

  // Filters state
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);

  const { data: documentsData, error: swrError } = useSWR(
    "/api/nominee/documents/combined",
    async () => {
      const nomineePayload = await loadCurrentNominee().catch(() => null);
      const [releasedPayload, eligiblePayload] = await Promise.all([
        listReleasedDocuments().catch(() => ({ releases: [] })),
        listEligibleDocumentRequests().catch(() => ({ documents: [] })),
      ]);
      return {
        releases: releasedPayload.releases || [],
        eligibleDocuments: eligiblePayload.documents || [],
        currentNominee: nomineePayload?.nominee ?? null,
      };
    },
    { refreshInterval: 5000 }
  );

  const releases = documentsData?.releases ?? [];
  const eligibleDocuments = documentsData?.eligibleDocuments ?? [];
  const currentNominee = documentsData?.currentNominee ?? null;

  // Suppress non-critical unlinked error messages
  if (swrError && !error) {
    const msg = getErrorMessage(swrError, "Unable to load released documents.");
    if (!msg.includes("No nominee assignment exists") && !msg.includes("NOMINEE_NOT_FOUND")) {
      setError(isAuthenticationError(swrError) ? authHelpText : msg);
    }
  }

  const [proofNoticeItem, setProofNoticeItem] = useState<any>(null);

  // Share Modal State
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareItem, setShareItem] = useState<any | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  function openShareModal(item: any) {
    setShareItem(item);
    setCopiedLink(false);
    setShowShareModal(true);
  }

  function handleCopyLink(url: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  }

  function handleNativeShare(title: string, url: string) {
    if (typeof navigator !== "undefined" && navigator.share) {
      navigator.share({ title, url }).catch(() => {});
    } else {
      handleCopyLink(url);
    }
  }

  // 100% REAL DYNAMIC DATA ONLY
  const displayItems = useMemo(() => {
    const items: any[] = [];

    if (releases.length > 0) {
      for (const rel of releases) {
        const isApproved = rel.releaseStatus === "RELEASED";
        const isPending = rel.releaseStatus === "PENDING";
        items.push({
          id: rel.id,
          documentId: rel.documentId,
          documentTitle: rel.documentTitle,
          fileName: rel.fileName ?? rel.documentTitle,
          fileSize: rel.fileSize ?? 0,
          categoryName: rel.categoryName ?? "General",
          releasedBy: currentNominee?.customerName ?? "Account Owner",
          releasedByRole: "Account Owner",
          releasedByInitials: (currentNominee?.customerName ?? "AO").split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase(),
          releasedOn: formatDateTime(rel.releasedAt ?? rel.createdAt),
          isLocked: !isApproved,
          status: isApproved ? "Active" : isPending ? "Proof Under Review" : "Proof Required",
          canView: isApproved && rel.canView,
          canDownload: isApproved && rel.canDownload,
          rawRelease: rel,
        });
      }
    }

    if (eligibleDocuments.length > 0) {
      for (const doc of eligibleDocuments) {
        if (items.some((i) => i.documentId === doc.documentId)) continue;

        const isApproved = doc.releaseStatus === "RELEASED" || doc.requestStatus === "APPROVED" || doc.latestProofStatus === "VERIFIED";
        const isPending = doc.requestStatus === "PENDING" || doc.requestStatus === "UNDER_REVIEW" || doc.latestProofStatus === "UPLOADED";

        items.push({
          id: doc.documentId,
          documentId: doc.documentId,
          documentTitle: doc.documentTitle,
          fileName: doc.fileName ?? doc.documentTitle,
          fileSize: doc.fileSize ?? 0,
          categoryName: doc.categoryName ?? "Vault Document",
          releasedBy: currentNominee?.customerName ?? "Account Owner",
          releasedByRole: "Account Owner",
          releasedByInitials: (currentNominee?.customerName ?? "AO").split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase(),
          releasedOn: formatDateTime(doc.latestActivityAt),
          isLocked: !isApproved,
          status: isApproved ? "Active" : isPending ? "Proof Under Review" : "Proof Required",
          canView: isApproved && doc.canView,
          canDownload: isApproved && doc.canDownload,
          rawRelease: null,
          rawDocument: doc,
        });
      }
    }

    const assignedDocs = currentNominee?.assignedDocuments ?? [];
    for (const assignedDoc of assignedDocs) {
      if (items.some((i) => i.documentId === assignedDoc.documentId)) continue;

      const isApproved = assignedDoc.releaseCondition === "IMMEDIATE" || assignedDoc.releaseCondition === "IMMEDIATELY";
      items.push({
        id: assignedDoc.documentId,
        documentId: assignedDoc.documentId,
        documentTitle: assignedDoc.documentTitle,
        fileName: assignedDoc.fileName ?? assignedDoc.documentTitle,
        fileSize: assignedDoc.fileSize ?? 0,
        categoryName: assignedDoc.categoryName ?? "Vault Document",
        releasedBy: currentNominee?.customerName ?? "Account Owner",
        releasedByRole: "Account Owner",
        releasedByInitials: (currentNominee?.customerName ?? "AO").split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase(),
        releasedOn: formatDateTime(assignedDoc.documentUpdatedAt),
        isLocked: !isApproved,
        status: isApproved ? "Active" : "Proof Required",
        canView: isApproved && assignedDoc.canView,
        canDownload: isApproved && assignedDoc.canDownload,
        rawRelease: null,
        rawDocument: null,
        rawAssignedDoc: assignedDoc,
      });
    }

    return items;
  }, [releases, eligibleDocuments, currentNominee]);

  // Filtered items
  const filteredItems = useMemo(() => {
    return displayItems.filter((item) => {
      const matchesSearch =
        item.documentTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.categoryName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.fileName.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = categoryFilter === "All" || item.categoryName.toLowerCase() === categoryFilter.toLowerCase();
      const matchesStatus = statusFilter === "All" || item.status.toLowerCase() === statusFilter.toLowerCase();
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [displayItems, searchQuery, categoryFilter, statusFilter]);

  // 100% Dynamic Category breakdown
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    displayItems.forEach((item) => {
      const cat = item.categoryName || "General";
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [displayItems]);

  const totalAssignedCount = displayItems.length;
  const categoriesCount = Object.keys(categoryCounts).length;
  const expiringCount = displayItems.filter((i) => i.status === "Expiring Soon").length;
  const downloadedCount = displayItems.filter((i) => i.canDownload).length;
  const recentlyAddedCount = displayItems.length;

  // Helper to trigger direct browser file download
  function downloadFileDirect(fileName: string, content: string | Blob, mimeType: string) {
    const blob = typeof content === "string" ? new Blob([content], { type: mimeType }) : content;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function closeViewerModal() {
    if (previewBlobUrl) {
      URL.revokeObjectURL(previewBlobUrl);
      setPreviewBlobUrl(null);
    }
    setPreviewBlobObject(null);
    setViewerOpen(false);
  }

  async function handleAccess(item: any, action: "view" | "download") {
    setError(null);
    setTicketMessage(null);

    if (item.isLocked) {
      setProofNoticeItem(item);
      return;
    }

    const typeConfig = getFileTypeConfig(item.fileName, item.fileType);

    if (action === "view") {
      setPreviewDocTitle(item.documentTitle);
      setPreviewFileName(item.fileName || item.documentTitle);
      setPreviewCategory(item.categoryName);
      setPreviewSize(item.fileSize);
      setPreviewKind(typeConfig.kind);
      setPreviewReleasedBy(item.releasedBy || "Account Owner");
      setZoomLevel(100);
      setRotation(0);
      setCurrentPageNum(1);
      setTotalPagesNum(1);
      setIsEditingMode(false);
      setViewerLoading(true);
      setViewerOpen(true);

      if (previewBlobUrl) {
        URL.revokeObjectURL(previewBlobUrl);
        setPreviewBlobUrl(null);
      }
      setPreviewBlobObject(null);

      try {
        const { buildBackendUrl } = await import("@/lib/backend-api");
        const res = await fetch(buildBackendUrl(`/documents/${encodeURIComponent(item.documentId)}/base64`));
        if (res.ok) {
          const json = await res.json();
          if (json?.data?.dataUrl) {
            const dataUrl = json.data.dataUrl;
            const mime = json.data.mimeType || "";
            let kind: "pdf" | "image" | "docx" | "xlsx" | "other" = typeConfig.kind;
            if (mime.includes("pdf")) kind = "pdf";
            else if (mime.includes("image")) kind = "image";
            else if (mime.includes("word") || mime.includes("officedocument.wordprocessingml")) kind = "docx";
            else if (mime.includes("sheet") || mime.includes("excel")) kind = "xlsx";

            setPreviewKind(kind);
            setPreviewUrl(dataUrl);
            setViewerLoading(false);
            return;
          }
        }
      } catch (err) {
        console.error("Base64 preview fetch error:", err);
      }

      const fallbackUrl = `/api/v1/documents/${encodeURIComponent(item.documentId)}/view`;
      setPreviewUrl(fallbackUrl);
      setViewerLoading(false);
      return;
    }

    // Action === "download" — trigger a direct anchor-click download through the proxy
    try {
      const downloadUrl = `/api/v1/documents/${encodeURIComponent(item.documentId)}/view`;
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = item.fileName || item.documentTitle || "document";
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTicketMessage(`Download started for ${item.fileName || item.documentTitle}.`);
    } catch (err) {
      console.error("Unable to download document:", err);
    }
  }

  function handleDownloadAll() {
    if (!displayItems.length) {
      setTicketMessage("No assigned documents available to download.");
      return;
    }
    displayItems.forEach((item, index) => {
      setTimeout(() => {
        void handleAccess(item, "download");
      }, index * 300);
    });
    setTicketMessage(`Batch download requested for ${totalAssignedCount} assigned documents.`);
  }

  return (
    <div className="min-h-screen bg-[#F5F7FB] pb-16">
      <div className="px-4 py-5 sm:px-6 lg:px-8 space-y-6">
        {/* ============================================================
            HEADER & TOP STATS ROW (100% Dynamic)
        ============================================================ */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[24px] sm:text-[28px] font-bold text-[#0F172A]">
              Assigned Documents (Released to You)
            </h1>
            <p className="text-[13px] sm:text-[14px] text-slate-500 mt-1">
              Documents that have been released and assigned to you by the account owner.
            </p>
          </div>

          <button
            onClick={handleDownloadAll}
            disabled={!displayItems.length}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-[13.5px] font-bold text-white shadow-md hover:bg-[#1D4ED8] active:scale-95 transition shrink-0 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Download All
          </button>
        </div>

        {/* Nominee Step 1 Guidance Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-[#EEF4FF] via-blue-50 to-[#F5F7FB] p-4 border border-blue-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#163B8C] text-white font-bold text-sm shadow-xs">
              💡
            </div>
            <div>
              <p className="text-[13.5px] font-bold text-[#0F172A]">
                Nominee Workflow (Step 1 of 3): Assigned Documents
              </p>
              <p className="text-[12px] text-slate-600 mt-0.5">
                Documents marked <strong className="text-emerald-700">Active</strong> can be viewed or downloaded immediately. For documents marked <strong className="text-amber-700">Proof Required</strong>, click 'Proof Required' or proceed to Step 2: Proof Request Desk.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/dashboard/released-documents/request"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#163B8C] px-3.5 py-2 text-[12px] font-bold text-white shadow-sm hover:bg-[#0F2B6B] transition"
            >
              Go to Proof Request Desk (Step 2) ➔
            </Link>
          </div>
        </div>

        {/* 5 Top Stat Cards Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <FolderOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Total Assigned</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">{totalAssignedCount}</p>
              <p className="text-[10px] text-slate-400">Documents</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Folder className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Categories</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">{categoriesCount}</p>
              <p className="text-[10px] text-slate-400">Types</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Recently Added</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">{recentlyAddedCount}</p>
              <p className="text-[10px] text-slate-400">This Month</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-500">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Expiring Soon</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">{expiringCount}</p>
              <p className="text-[10px] text-slate-400">Action Needed</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3 col-span-2 sm:col-span-1">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Download className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Downloaded</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">{downloadedCount}</p>
              <p className="text-[10px] text-slate-400">Documents</p>
            </div>
          </div>
        </div>

        {ticketMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>{ticketMessage}</span>
            </div>
            <button onClick={() => setTicketMessage(null)} className="text-emerald-600 hover:text-emerald-800">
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
            MAIN CONTENT AREA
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
                  placeholder="Search documents by name or category..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 text-[13px] outline-none transition focus:border-[#2563EB] focus:bg-white"
                />
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[12.5px] font-semibold text-slate-700 outline-none focus:border-[#2563EB]"
                >
                  <option value="All">All Categories</option>
                  {Object.keys(categoryCounts).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[12.5px] font-semibold text-slate-700 outline-none focus:border-[#2563EB]"
                >
                  <option value="All">All Status</option>
                  <option value="Active">Active</option>
                  <option value="Pending">Pending</option>
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setCategoryFilter("All");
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
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-[16px] font-bold text-[#0F172A]">Your Assigned Documents</h2>
                <span className="text-[12px] font-medium text-slate-400">{filteredItems.length} items</span>
              </div>

              {/* Desktop Table - Fits container cleanly without horizontal scrolling */}
              <div className="hidden md:block w-full overflow-hidden">
                <table className="w-full text-left border-collapse table-auto">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      <th className="px-4 py-3.5">Document</th>
                      <th className="px-3 py-3.5">Category</th>
                      <th className="px-3 py-3.5">Released By</th>
                      <th className="px-3 py-3.5">Released On</th>
                      <th className="px-3 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[13px]">
                    {filteredItems.length > 0 ? (
                      filteredItems.map((item) => {
                        const typeConfig = getFileTypeConfig(item.fileName);
                        return (
                          <tr key={item.id} className="hover:bg-slate-50/70 transition">
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-3 cursor-pointer" onClick={() => void handleAccess(item, "view")}>
                                <div
                                  className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl font-black text-[10px] shadow-xs"
                                  style={{ background: typeConfig.bg, color: typeConfig.color, border: `1px solid ${typeConfig.border}` }}
                                >
                                  <span>{typeConfig.label}</span>
                                </div>
                                <div className="min-w-0">
                                  <p className="font-bold text-[#0F172A] hover:text-[#2563EB] transition truncate max-w-[180px] lg:max-w-[240px]">
                                    {item.documentTitle}
                                  </p>
                                  <p className="text-[11px] text-slate-400 mt-0.5">
                                    {typeConfig.label} • {formatBytes(item.fileSize)}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="px-3 py-3.5">
                              <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 border border-blue-100/80">
                                {item.categoryName}
                              </span>
                            </td>

                            <td className="px-3 py-3.5">
                              <div className="flex items-center gap-2">
                                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-purple-100 text-purple-700 text-[9.5px] font-bold shrink-0">
                                  {item.releasedByInitials}
                                </div>
                                <span className="text-[12px] font-semibold text-[#0F172A] truncate max-w-[110px]">{item.releasedBy}</span>
                              </div>
                            </td>

                            <td className="px-3 py-3.5 text-slate-600 text-[12px]">
                              <p className="font-medium text-[#0F172A]">{item.releasedOn.split(",")[0]}</p>
                            </td>

                            <td className="px-3 py-3.5">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                  item.isLocked
                                    ? item.status === "Proof Under Review"
                                      ? "bg-blue-50 text-blue-700 border border-blue-200"
                                      : "bg-amber-50 text-amber-700 border border-amber-200"
                                    : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                }`}
                              >
                                {item.isLocked ? <Lock className="h-3 w-3 shrink-0" /> : <ShieldCheck className="h-3 w-3 shrink-0 text-emerald-600" />}
                                {item.status}
                              </span>
                            </td>

                            <td className="px-4 py-3.5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {item.isLocked ? (
                                  item.status === "Proof Under Review" ? (
                                    <Link
                                      href={`/dashboard/emergency/upload-proof?docId=${encodeURIComponent(item.id)}`}
                                      title="Proof Under Review - View Status"
                                      className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-[11.5px] font-bold text-blue-700 hover:bg-blue-100 transition shadow-xs whitespace-nowrap"
                                    >
                                      <Clock className="h-3.5 w-3.5" />
                                      <span>Proof Under Review ➔</span>
                                    </Link>
                                  ) : (
                                    <Link
                                      href={`/dashboard/released-documents/request?docId=${encodeURIComponent(item.id)}`}
                                      title="Proof Verification Required - Open Proof Request Desk"
                                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 py-1.5 text-[11.5px] font-extrabold text-white shadow-sm hover:from-amber-600 hover:to-orange-600 transition whitespace-nowrap"
                                    >
                                      <Lock className="h-3.5 w-3.5 text-white" />
                                      <span>Proof Required ➔</span>
                                    </Link>
                                  )
                                ) : (
                                  <>
                                    <button
                                      onClick={() => void handleAccess(item, "view")}
                                      title="View Document"
                                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition"
                                    >
                                      <Eye className="h-4 w-4" />
                                    </button>

                                    <button
                                      onClick={() => void handleAccess(item, "download")}
                                      title="Download Document"
                                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-emerald-50 hover:text-emerald-600 transition"
                                    >
                                      <Download className="h-4 w-4" />
                                    </button>

                                    <button
                                      onClick={() => openShareModal(item)}
                                      title="Share Document"
                                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-purple-50 hover:text-purple-600 transition"
                                    >
                                      <Share2 className="h-4 w-4 text-purple-600" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr className="border-b border-slate-100">
                        <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                          <FolderOpen className="mx-auto h-10 w-10 text-slate-300 mb-2" />
                          <p className="text-sm font-bold text-slate-700">No assigned documents found</p>
                          <p className="text-xs text-slate-400 mt-1">
                            When documents are released to you by the account owner, they will appear here dynamically.
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile View - Rich Cards with Prominent Action Button */}
              <div className="md:hidden divide-y divide-slate-100">
                {filteredItems.length > 0 ? (
                  filteredItems.map((item) => {
                    const typeConfig = getFileTypeConfig(item.fileName);
                    return (
                      <div key={item.id} className="p-4 space-y-3 bg-white">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div
                              className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl font-black text-[10px] shadow-xs"
                              style={{ background: typeConfig.bg, color: typeConfig.color, border: `1px solid ${typeConfig.border}` }}
                            >
                              <span>{typeConfig.label}</span>
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-[#0F172A] text-[14px] line-clamp-1">{item.documentTitle}</p>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 border border-blue-100">
                                  {item.categoryName}
                                </span>
                                <span className="text-[11px] text-slate-400">{formatBytes(item.fileSize)}</span>
                              </div>
                            </div>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                              item.isLocked
                                ? item.status === "Proof Under Review"
                                  ? "bg-blue-50 text-blue-700 border border-blue-200"
                                  : "bg-amber-50 text-amber-700 border border-amber-200"
                                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }`}
                          >
                            {item.isLocked ? <Lock className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3 text-emerald-600" />}
                            {item.status}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-50">
                          <div><span className="text-slate-400">Owner:</span> <strong className="text-slate-700">{item.releasedBy}</strong></div>
                          <div><span className="text-slate-400">Date:</span> <strong className="text-slate-700">{item.releasedOn.split(",")[0]}</strong></div>
                        </div>

                        {/* Action Row for Mobile Cards */}
                        <div className="pt-1">
                          {item.isLocked ? (
                            item.status === "Proof Under Review" ? (
                              <Link
                                href={`/dashboard/emergency/upload-proof?docId=${encodeURIComponent(item.id)}`}
                                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-[12.5px] font-bold text-white shadow-sm hover:bg-blue-700 transition text-center"
                              >
                                <Clock className="h-4 w-4" />
                                <span>Proof Under Review ➔ View Status</span>
                              </Link>
                            ) : (
                              <Link
                                href={`/dashboard/released-documents/request?docId=${encodeURIComponent(item.id)}`}
                                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-2.5 text-[12.5px] font-extrabold text-white shadow-sm hover:from-amber-600 hover:to-orange-600 transition text-center"
                              >
                                <Lock className="h-4 w-4" />
                                <span>Proof Required ➔ Upload Proof</span>
                              </Link>
                            )
                          ) : (
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => void handleAccess(item, "view")}
                                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 py-2 text-[12px] font-semibold text-slate-700 hover:bg-slate-100 transition text-center"
                              >
                                View Document
                              </button>
                              <button
                                onClick={() => void handleAccess(item, "download")}
                                className="flex-1 rounded-xl bg-[#2563EB] py-2 text-[12px] font-bold text-white hover:bg-[#1D4ED8] transition text-center"
                              >
                                Download
                              </button>
                              <button
                                onClick={() => openShareModal(item)}
                                className="flex items-center justify-center h-9 w-9 rounded-xl border border-purple-200 bg-purple-50 text-purple-600 hover:bg-purple-100 transition shrink-0"
                                title="Share Document"
                              >
                                <Share2 className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-8 text-center text-slate-400">
                    <FolderOpen className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                    <p className="text-xs font-bold text-slate-600">No documents found</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT SIDEBAR SECTION */}
          <div className="space-y-5">
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm space-y-3 text-center">
              <p className="text-[13px] font-bold text-[#0F172A] text-left">Access Summary</p>
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-blue-50 text-[#2563EB]">
                <ShieldCheck className="h-9 w-9 text-[#2563EB]" />
              </div>
              <div>
                <p className="text-[11px] text-slate-400">You have access to</p>
                <p className="text-[28px] font-black text-[#2563EB] leading-tight">{totalAssignedCount} Documents</p>
                <p className="text-[11px] text-slate-400">released by the account owner.</p>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm space-y-3">
              <p className="text-[14px] font-bold text-[#0F172A]">Document Categories</p>
              <div className="space-y-2">
                {Object.keys(categoryCounts).length > 0 ? (
                  Object.entries(categoryCounts).map(([name, count]) => (
                    <div key={name} className="flex items-center justify-between text-[12.5px] p-1.5 rounded-lg hover:bg-slate-50 transition">
                      <span className="flex items-center gap-2 text-slate-700 font-medium">
                        📁 {name}
                      </span>
                      <span className="font-bold text-[#0F172A]">{count}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400">No categories loaded yet.</p>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-[#EEF4FF] to-[#F5F0FF] border border-[#E0EAFF] p-5 text-center space-y-2">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#163B8C] text-white shadow-sm">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <p className="text-[12.5px] font-bold text-[#0F172A] leading-tight">
                Use documents responsibly and keep your family&apos;s trust secure.
              </p>
            </div>
          </div>
        </div>

        {/* FULLSCREEN RELEASED DOCUMENT VIEWER */}
        {viewerOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/85 backdrop-blur-md p-1 sm:p-4">
            <div className="w-full max-w-6xl rounded-2xl sm:rounded-3xl bg-[#0F172A] shadow-2xl overflow-hidden flex flex-col h-[95vh] sm:h-[94vh]">
              <UniversalDocumentViewer
                url={previewUrl}
                blobUrl={previewBlobUrl}
                fileName={previewFileName}
                title={previewDocTitle}
                categoryName={previewCategory}
                loading={viewerLoading}
                onClose={closeViewerModal}
              />
            </div>
          </div>
        )}

        {/* PROOF VERIFICATION REQUIRED MODAL */}
        {proofNoticeItem && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 border border-amber-200">
                <Lock className="h-6 w-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-[#0F172A]">Proof Verification Required</h3>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    {proofNoticeItem.status}
                  </span>
                </div>
                <p className="text-[12.5px] text-slate-600 mt-2 leading-relaxed">
                  Document <strong className="text-slate-900">&quot;{proofNoticeItem.documentTitle}&quot;</strong> has been assigned to you by account owner <strong className="text-slate-900">{proofNoticeItem.releasedBy}</strong>.
                </p>
                <div className="mt-3 rounded-2xl bg-slate-50 p-3.5 border border-slate-100 text-[12px] text-slate-600 space-y-1.5">
                  <p className="font-semibold text-slate-800">🔒 Zero-Trust Access Policy:</p>
                  <p>To protect security and legal compliance, assigned documents remain locked until you submit your proof of identity/claim and it is approved by both the <strong className="text-[#163B8C]">Verification Officer</strong> and <strong className="text-[#163B8C]">Super Admin</strong>.</p>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-2">
                <button
                  onClick={() => setProofNoticeItem(null)}
                  className="flex-1 rounded-xl border border-slate-200 py-2.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <Link
                  href={`/dashboard/released-documents/request?docId=${encodeURIComponent(proofNoticeItem.id)}`}
                  className="flex-1 rounded-xl bg-[#163B8C] py-2.5 text-[12px] font-bold text-white text-center hover:bg-[#0F2B6B] transition shadow-sm"
                >
                  Submit Proof Now ➔
                </Link>
              </div>
            </div>
          </div>
        )}
        {/* SHARE RELEASED DOCUMENT MODAL */}
        {showShareModal && shareItem && (() => {
          const shareUrl = typeof window !== "undefined"
            ? `${window.location.origin}/dashboard/released-documents?docId=${encodeURIComponent(shareItem?.documentId ?? shareItem?.id ?? "")}`
            : "";
          const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(`Access released document "${shareItem?.documentTitle ?? "Document"}" on INHERIX Vault Platform:\n${shareUrl}`)}`;
          const mailtoUrl = `mailto:?subject=${encodeURIComponent(`INHERIX Vault: Released Document - ${shareItem?.documentTitle ?? "Document"}`)}&body=${encodeURIComponent(`Here is the direct link to access ${shareItem?.documentTitle} on the INHERIX Vault Platform:\n\n${shareUrl}\n\nNote: Access is subject to platform security rules.`)}`;

          return (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
              <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-100 text-purple-600">
                      <Share2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#0F172A]">Share Released Document</h3>
                      <p className="text-[11px] text-slate-400">Share secure document access link</p>
                    </div>
                  </div>
                  <button onClick={() => setShowShareModal(false)} className="rounded-xl p-1 text-slate-400 hover:bg-slate-100">
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* Document Info Card */}
                <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5 flex items-center gap-3">
                  <FileText className="h-6 w-6 text-[#2563EB] shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#0F172A] truncate">{shareItem.documentTitle}</p>
                    <p className="text-[10.5px] text-slate-400">{shareItem.categoryName} • {formatBytes(shareItem.fileSize)}</p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 shrink-0">
                    Active
                  </span>
                </div>

                {/* Share Options */}
                <div className="space-y-3">
                  <p className="text-xs font-bold text-slate-700">Select Share Platform</p>

                  <div className="grid grid-cols-2 gap-2.5">
                    {/* WhatsApp Button */}
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-3.5 py-3 text-xs font-bold text-white shadow-xs hover:bg-[#20bd5a] transition"
                    >
                      <MessageSquare className="h-4 w-4" />
                      <span>WhatsApp</span>
                    </a>

                    {/* Email Button */}
                    <a
                      href={mailtoUrl}
                      className="flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-3.5 py-3 text-xs font-bold text-white shadow-xs hover:bg-[#1D4ED8] transition"
                    >
                      <Mail className="h-4 w-4" />
                      <span>Email</span>
                    </a>
                  </div>

                  {/* Copy Link */}
                  <div className="space-y-1.5 pt-1">
                    <label className="text-[11px] font-semibold text-slate-500">Direct Document Link</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={shareUrl}
                        className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-700 outline-none select-all"
                      />
                      <button
                        onClick={() => handleCopyLink(shareUrl)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white transition shadow-xs ${
                          copiedLink ? "bg-emerald-600" : "bg-[#0F172A] hover:bg-slate-800"
                        }`}
                      >
                        {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedLink ? "Copied!" : "Copy"}</span>
                      </button>
                    </div>
                  </div>

                  {/* Native Share Fallback */}
                  <button
                    onClick={() => handleNativeShare(shareItem.documentTitle, shareUrl)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition mt-2"
                  >
                    <Share2 className="h-4 w-4 text-purple-600" />
                    <span>More Share Options...</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
