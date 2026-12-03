"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  FileCheck,
  FileText,
  HelpCircle,
  Info,
  Lock,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";

import { Badge } from "@/components/inherix/badge";
import { Button } from "@/components/inherix/button";
import { formatBytes, formatDateTime } from "@/lib/records";
import { inferAccountRole, type AccountRole } from "@/lib/account";
import {
  createTriggerRequest,
  deleteUnreviewedTriggerProof,
  getCurrentUser,
  getTriggerRequest,
  listEligibleDocumentRequests,
  listTriggerRequests,
  prepareTriggerProofUpload,
  submitTriggerRequest,
  type TriggerDetail,
  type TriggerEligibleDocument,
} from "@/lib/trigger-api";

// 6 Required Proof Document Types matching N_Upload_Proof.png
const PROOF_TYPES = [
  {
    id: "death_cert",
    title: "Death Certificate",
    desc: "Official death certificate issued by authority",
    required: true,
    icon: "📄",
    iconBg: "#FEE2E2",
  },
  {
    id: "govt_id",
    title: "Government ID",
    desc: "ID of the requester (Aadhaar, PAN, etc.)",
    required: true,
    icon: "🪪",
    iconBg: "#DBEAFE",
  },
  {
    id: "legal_heir",
    title: "Legal Heir Proof",
    desc: "Document proving your relationship",
    required: false,
    icon: "👥",
    iconBg: "#D1FAE5",
  },
  {
    id: "succession_cert",
    title: "Succession Certificate",
    desc: "Certificate issued by legal authority",
    required: false,
    icon: "📜",
    iconBg: "#FEF3C7",
  },
  {
    id: "police_fir",
    title: "Police Report / FIR",
    desc: "In case of missing person or accidental death",
    required: false,
    icon: "⚖️",
    iconBg: "#F3E8FF",
  },
  {
    id: "other_proof",
    title: "Other Supporting Proof",
    desc: "Any other document that supports your claim",
    required: false,
    icon: "📋",
    iconBg: "#EEF4FF",
  },
];

function UploadProofContent() {
  const searchParams = useSearchParams();
  const requestId = searchParams.get("requestId");
  const docId = searchParams.get("docId");

  const [role, setRole] = useState<AccountRole | null>(null);
  const [request, setRequest] = useState<TriggerDetail["request"] | null>(null);
  const [proofs, setProofs] = useState<TriggerDetail["proofs"]>([]);
  const [targetDoc, setTargetDoc] = useState<TriggerEligibleDocument | null>(null);
  const [loading, setLoading] = useState(true);

  // File Upload State
  const [file, setFile] = useState<File | null>(null);
  const [selectedProofType, setSelectedProofType] = useState<string>("death_cert");
  const [notes, setNotes] = useState("");
  const [declaration, setDeclaration] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [workflowNotice, setWorkflowNotice] = useState<string | null>(null);
  const [showLearnMoreModal, setShowLearnMoreModal] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const me = await getCurrentUser();
        setRole(inferAccountRole(me.user.role, me.permissions));

        let selectedRequestId = requestId;
        let loadedDetail = null;

        if (selectedRequestId) {
          loadedDetail = await getTriggerRequest(selectedRequestId).catch(() => null);
        }

        if (!loadedDetail) {
          const list = await listTriggerRequests().catch(() => ({ requests: [] }));
          if (list.requests.length > 0) {
            selectedRequestId = list.requests[0].id;
            loadedDetail = await getTriggerRequest(selectedRequestId).catch(() => null);
          }
        }

        if (!loadedDetail) {
          // Auto-create trigger request context for direct nominee proof upload
          const created = await createTriggerRequest({
            requestKind: "death",
            subjectLine: "Emergency Continuity Proof Upload",
            summary: "Proof uploaded by nominee for assigned continuity documents",
            priority: "High",
          }).catch(() => null);

          if (created?.request) {
            loadedDetail = await getTriggerRequest(created.request.id).catch(() => null);
          }
        }

        if (loadedDetail) {
          setRequest(loadedDetail.request);
          setProofs(loadedDetail.proofs);
        }

        // Fetch eligible documents list to resolve target document metadata
        const eligible = await listEligibleDocumentRequests().catch(() => ({ documents: [] }));
        const matchedDoc = eligible.documents?.find(
          (d) => (docId && d.documentId === docId) || (selectedRequestId && d.requestId === selectedRequestId)
        );
        if (matchedDoc) {
          setTargetDoc(matchedDoc);
        }
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Unable to load the proof workflow.");
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, [requestId, docId]);

  const canUpload = role === "CUSTOMER" || role === "NOMINEE";
  const isAlreadyUploaded = proofs.length > 0 && request?.status !== "REJECTED";

  const uploadProgress = useMemo(() => {
    if (proofs.length > 0) return 100;
    if (file) return 50;
    return 0;
  }, [proofs.length, file]);

  async function handleFileUploadSubmit(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setError(null);

    if (isAlreadyUploaded) {
      setError("Proof is already submitted and under review. Re-uploading is disabled unless requested by an officer.");
      return;
    }

    if (!file) {
      setError("Please choose a proof file to upload.");
      return;
    }

    if (!declaration) {
      setError("Please check the declaration box before submitting.");
      return;
    }

    setSubmitting(true);

    try {
      let activeRequest = request;

      if (!activeRequest) {
        const created = await createTriggerRequest({
          requestKind: "document-access",
          subjectLine: `Proof Upload for Access Claim`,
          summary: notes || `Submitted proof file ${file.name} for verification`,
          priority: "Medium",
        });

        await submitTriggerRequest(created.request.id);
        const detail = await getTriggerRequest(created.request.id);
        activeRequest = detail.request;
        setRequest(activeRequest);
      }

      const prepared = await prepareTriggerProofUpload({
        requestId: activeRequest.id,
        fileName: file.name,
        fileType: file.type || "application/octet-stream",
        fileSize: file.size,
        notes: notes || `Attached ${PROOF_TYPES.find((p) => p.id === selectedProofType)?.title || "Proof"}`,
      });

      // Hostinger VM relative URL fix: converts http://localhost:8080/api/v1/... to /api/v1/...
      let targetUploadUrl = prepared.upload.url;
      if (targetUploadUrl.includes("/api/v1/")) {
        targetUploadUrl = "/api/v1/" + targetUploadUrl.split("/api/v1/")[1];
      }

      const putHeaders = new Headers(prepared.upload.requiredHeaders ?? {});
      const putResponse = await fetch(targetUploadUrl, {
        method: "PUT",
        headers: putHeaders,
        body: file,
      });

      if (!putResponse.ok) {
        await deleteUnreviewedTriggerProof(activeRequest.id, prepared.proof.id).catch(() => undefined);
        throw new Error("File could not be stored to signed upload path.");
      }

      const detail = await getTriggerRequest(activeRequest.id);
      setRequest(detail.request);
      setProofs(detail.proofs);

      setFile(null);
      setNotes("");
      setWorkflowNotice("Proof uploaded successfully! Waiting for officer review.");
    } catch (uploadErr) {
      setError(uploadErr instanceof Error ? uploadErr.message : "Unable to upload proof file.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F7FB] pb-16">
      <div className="px-4 py-5 sm:px-6 lg:px-8 space-y-6">
        {/* ============================================================
            STEPPER HEADER ROW (4 Steps)
        ============================================================ */}
        <div className="space-y-4">
          <div>
            <h1 className="text-[24px] sm:text-[28px] font-bold text-[#0F172A]">Upload Proof</h1>
            <p className="text-[13px] sm:text-[14px] text-slate-500 mt-1">
              Submit supporting documents to verify your request for emergency access.
            </p>
          </div>

          {/* Nominee Step 3 Guidance Banner */}
          <div className="rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-[#F5F7FB] p-4 border border-emerald-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white font-bold text-sm shadow-xs">
                ✨
              </div>
              <div>
                <p className="text-[13.5px] font-bold text-[#0F172A]">
                  Nominee Workflow (Step 3 of 3): Upload Supporting Proof
                </p>
                <p className="text-[12px] text-slate-600 mt-0.5">
                  Upload supporting proof documents below (Death Certificate, Govt ID, Legal Heir Proof). Once submitted, the <strong className="text-[#163B8C]">Verification Officer</strong> and <strong className="text-[#163B8C]">Super Admin</strong> will review and release access.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/dashboard/released-documents"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#163B8C] px-3.5 py-2 text-[12px] font-bold text-white shadow-sm hover:bg-[#0F2B6B] transition"
              >
                Back to Assigned Documents ➔
              </Link>
            </div>
          </div>

          {/* Target Document Metadata Card (Always rendered so nominee knows what document proof is for) */}
          {targetDoc && (
            <div className="rounded-2xl bg-white border border-[#DCE3EC] p-4 sm:p-5 shadow-xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 font-bold border border-blue-200 text-lg shadow-xs">
                    📄
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">Target Document for Proof Upload</span>
                    <h2 className="text-[16px] sm:text-[18px] font-bold text-[#0F172A]">{targetDoc.documentTitle}</h2>
                  </div>
                </div>
                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#163B8C] border border-blue-200/60 w-fit">
                  📁 {targetDoc.categoryName || "Assigned Vault Record"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-600 pt-1">
                <div>
                  <span className="text-slate-400 font-medium block">Original File Name</span>
                  <strong className="text-slate-800 truncate block mt-0.5">{targetDoc.fileName || targetDoc.documentTitle}</strong>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Access Rule / Condition</span>
                  <strong className="text-slate-800 truncate block mt-0.5">{targetDoc.releaseCondition || "Nominee Verification Required"}</strong>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Claim Verification Status</span>
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-600 mt-0.5 uppercase">
                    🔒 {targetDoc.requestStatus || request?.status || "PROOF_REQUIRED"}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Proof Already Uploaded Persistent Banner */}
          {proofs.length > 0 && request?.status !== "REJECTED" && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 text-xs font-semibold text-emerald-900 flex items-start gap-3 shadow-xs">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-emerald-950 text-sm">Proof Already Uploaded ({proofs.length} file{proofs.length > 1 ? "s" : ""})</p>
                <p className="mt-0.5 text-emerald-800">
                  You have already submitted supporting proof for <strong className="text-emerald-950">&quot;{targetDoc?.documentTitle || request?.subjectLine || "this document"}&quot;</strong>. The Verification Officer &amp; Super Admin are currently inspecting your files.
                </p>
              </div>
            </div>
          )}

          {/* Dynamic 4-Step Stepper Component */}
          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm">
            <div className="flex items-center justify-between max-w-2xl mx-auto">
              {/* Step 1: Upload Proof */}
              <div className="flex flex-col items-center text-center space-y-1">
                <div className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold ${
                  proofs.length > 0 ? "bg-emerald-600 text-white ring-4 ring-emerald-100" : "bg-[#2563EB] text-white ring-4 ring-blue-100"
                }`}>
                  {proofs.length > 0 ? "✓" : "1"}
                </div>
                <span className="text-[12px] font-bold text-[#0F172A]">Upload Proof</span>
                <span className="text-[10px] text-slate-400">{proofs.length > 0 ? `${proofs.length} uploaded` : "Submit documents"}</span>
              </div>

              <div className={`flex-1 h-0.5 mx-3 mb-5 ${proofs.length > 0 ? "bg-emerald-500" : "bg-slate-200"}`} />

              {/* Step 2: Verification Officer Review */}
              <div className="flex flex-col items-center text-center space-y-1">
                <div className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold ${
                  request?.status === "PENDING_SUPER_ADMIN_APPROVAL" || request?.status === "APPROVED"
                    ? "bg-emerald-600 text-white ring-4 ring-emerald-100"
                    : request?.status === "PENDING" || request?.status === "UNDER_REVIEW"
                    ? "bg-amber-500 text-white ring-4 ring-amber-100"
                    : "bg-slate-100 border border-slate-300 text-slate-500"
                }`}>
                  {request?.status === "PENDING_SUPER_ADMIN_APPROVAL" || request?.status === "APPROVED" ? "✓" : "2"}
                </div>
                <span className="text-[12px] font-semibold text-slate-700">VO Verification</span>
                <span className="text-[10px] text-slate-400">
                  {request?.status === "PENDING_SUPER_ADMIN_APPROVAL" || request?.status === "APPROVED"
                    ? "Officer Approved"
                    : request?.status === "PENDING" || request?.status === "UNDER_REVIEW"
                    ? "In Review"
                    : "Awaiting Proof"}
                </span>
              </div>

              <div className={`flex-1 h-0.5 mx-3 mb-5 ${
                request?.status === "PENDING_SUPER_ADMIN_APPROVAL" || request?.status === "APPROVED" ? "bg-emerald-500" : "bg-slate-200"
              }`} />

              {/* Step 3: Super Admin Decision */}
              <div className="flex flex-col items-center text-center space-y-1">
                <div className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold ${
                  request?.status === "APPROVED"
                    ? "bg-emerald-600 text-white ring-4 ring-emerald-100"
                    : request?.status === "PENDING_SUPER_ADMIN_APPROVAL"
                    ? "bg-blue-600 text-white ring-4 ring-blue-100"
                    : request?.status === "REJECTED"
                    ? "bg-red-600 text-white ring-4 ring-red-100"
                    : "bg-slate-100 border border-slate-300 text-slate-500"
                }`}>
                  {request?.status === "APPROVED" ? "✓" : "3"}
                </div>
                <span className="text-[12px] font-semibold text-slate-700">Super Admin</span>
                <span className="text-[10px] text-slate-400">
                  {request?.status === "APPROVED"
                    ? "Approved & Released"
                    : request?.status === "PENDING_SUPER_ADMIN_APPROVAL"
                    ? "Pending SA Approval"
                    : request?.status === "REJECTED"
                    ? "Rejected"
                    : "Pending VO"}
                </span>
              </div>

              <div className={`flex-1 h-0.5 mx-3 mb-5 ${request?.status === "APPROVED" ? "bg-emerald-500" : "bg-slate-200"}`} />

              {/* Step 4: Vault Release */}
              <div className="flex flex-col items-center text-center space-y-1">
                <div className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold ${
                  request?.status === "APPROVED"
                    ? "bg-emerald-600 text-white ring-4 ring-emerald-100"
                    : "bg-slate-100 border border-slate-300 text-slate-500"
                }`}>
                  {request?.status === "APPROVED" ? "🔓" : "4"}
                </div>
                <span className="text-[12px] font-semibold text-slate-700">Vault Access</span>
                <span className="text-[10px] text-slate-400">
                  {request?.status === "APPROVED" ? "Unlocked for View" : "Locked"}
                </span>
              </div>
            </div>
          </div>

          {/* Dynamic Approval Lifecycle Status Card */}
          {request && (
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#0F172A] flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-blue-600" /> Live Verification & Release Status
                </h3>
                <Badge variant={
                  request.status === "APPROVED" ? "success" :
                  request.status === "REJECTED" ? "destructive" :
                  request.status === "PENDING_SUPER_ADMIN_APPROVAL" ? "default" : "warning"
                }>
                  {request.status === "APPROVED" ? "Fully Approved & Released" :
                   request.status === "REJECTED" ? "Request Rejected" :
                   request.status === "PENDING_SUPER_ADMIN_APPROVAL" ? "Awaiting Super Admin Approval" : "Under Officer Verification"}
                </Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
                {/* 1. Verification Officer Box */}
                <div className={`rounded-xl border p-3.5 space-y-1.5 ${
                  request.status === "PENDING_SUPER_ADMIN_APPROVAL" || request.status === "APPROVED"
                    ? "border-emerald-200 bg-emerald-50/50"
                    : request.status === "REJECTED"
                    ? "border-red-200 bg-red-50/50"
                    : "border-amber-200 bg-amber-50/50"
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">1. Verification Officer</span>
                    <span className={`text-[11px] font-bold ${
                      request.status === "PENDING_SUPER_ADMIN_APPROVAL" || request.status === "APPROVED" ? "text-emerald-700" : "text-amber-700"
                    }`}>
                      {request.status === "PENDING_SUPER_ADMIN_APPROVAL" || request.status === "APPROVED" ? "✓ Verified & Approved" : "⏳ Pending Review"}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-slate-600 leading-snug">
                    {request.status === "PENDING_SUPER_ADMIN_APPROVAL" || request.status === "APPROVED"
                      ? "Verification Officer has thoroughly inspected the submitted proof documents and forwarded to Super Admin."
                      : "The Verification Officer is currently evaluating your proof documents."}
                  </p>
                </div>

                {/* 2. Super Admin Box */}
                <div className={`rounded-xl border p-3.5 space-y-1.5 ${
                  request.status === "APPROVED"
                    ? "border-emerald-200 bg-emerald-50/50"
                    : request.status === "REJECTED"
                    ? "border-red-200 bg-red-50/50"
                    : "border-slate-200 bg-slate-50/50"
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">2. Super Admin Authorization</span>
                    <span className={`text-[11px] font-bold ${
                      request.status === "APPROVED" ? "text-emerald-700" : "text-slate-500"
                    }`}>
                      {request.status === "APPROVED" ? "✓ Approved & Released" : request.status === "PENDING_SUPER_ADMIN_APPROVAL" ? "⏳ Awaiting Final Signoff" : "🔒 Pending VO Approval"}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-slate-600 leading-snug">
                    {request.status === "APPROVED"
                      ? "Super Admin has authorized final vault release. Access keys are active."
                      : request.status === "PENDING_SUPER_ADMIN_APPROVAL"
                      ? "Proof is verified. Super Admin is reviewing final authorization."
                      : "Waiting for Verification Officer to complete initial proof review."}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ============================================================
            MAIN GRID (Form & Upload Zone + Right Sidebar)
        ============================================================ */}
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-6">
          {/* LEFT COLUMN */}
          <div className="space-y-6 min-w-0">
            {/* 1. Drag & Drop Upload Zone */}
            <div className={`rounded-3xl bg-white border border-slate-100 p-6 shadow-sm space-y-4 ${isAlreadyUploaded ? "opacity-75" : ""}`}>
              <div className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition ${
                isAlreadyUploaded
                  ? "border-emerald-200 bg-emerald-50/40 cursor-not-allowed"
                  : "border-[#BFDBFE] bg-[#F8FAFF] hover:border-[#2563EB] hover:bg-[#F0F5FF]"
              }`}>
                <input
                  type="file"
                  disabled={isAlreadyUploaded || submitting}
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className={`absolute inset-0 h-full w-full opacity-0 ${isAlreadyUploaded ? "cursor-not-allowed" : "cursor-pointer"}`}
                  accept=".jpg,.jpeg,.png,.pdf"
                />

                <div className={`flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-md mb-3 ${
                  isAlreadyUploaded ? "bg-emerald-600" : "bg-[#2563EB]"
                }`}>
                  {isAlreadyUploaded ? <FileCheck className="h-7 w-7" /> : <UploadCloud className="h-7 w-7" />}
                </div>

                <p className="text-[15px] font-bold text-[#0F172A]">
                  {isAlreadyUploaded ? "Proof Documents Submitted & Under Review" : "Drag & drop your files here"}
                </p>
                <p className="text-[12px] text-slate-400 mt-1">
                  {isAlreadyUploaded ? "Your proof has been received. File uploads are locked during review." : "or"}
                </p>

                <div className={`mt-2 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-[12.5px] font-bold text-white shadow-sm pointer-events-none ${
                  isAlreadyUploaded ? "bg-emerald-600" : "bg-[#2563EB]"
                }`}>
                  {isAlreadyUploaded ? "✓ Proof Submitted" : "Choose Files to Upload"}
                </div>

                <p className="text-[11px] text-slate-400 mt-3">
                  Supports: JPG, PNG, PDF | Maximum file size: 10MB per file
                </p>
              </div>

              {/* Selected File Card */}
              {file && !isAlreadyUploaded && (
                <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/60 p-3.5">
                  <div className="flex items-center gap-3">
                    <FileText className="h-6 w-6 text-[#2563EB]" />
                    <div>
                      <p className="text-[13px] font-bold text-[#0F172A]">{file.name}</p>
                      <p className="text-[11px] text-slate-500">{formatBytes(file.size)}</p>
                    </div>
                  </div>
                  <button onClick={() => setFile(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-200">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            {/* 2. Info Callout Banner */}
            <div className="rounded-2xl border border-blue-100 bg-[#EEF4FF] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                  <Info className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[12.5px] font-bold text-[#0F172A]">Why do we need proof?</p>
                  <p className="text-[11.5px] text-slate-600">
                    We require valid proof to ensure the security of your vault and protect your family&apos;s privacy.
                  </p>
                </div>
              </div>

              <button
                onClick={() => setShowLearnMoreModal(true)}
                className="rounded-xl border border-blue-200 bg-white px-3.5 py-1.5 text-[11.5px] font-bold text-[#2563EB] hover:bg-blue-50 transition shrink-0"
              >
                Learn More
              </button>
            </div>

            {/* 3. Required Proof Documents Grid (3x2) */}
            <div className="rounded-3xl bg-white border border-slate-100 p-6 shadow-sm space-y-4">
              <div>
                <h2 className="text-[16px] font-bold text-[#0F172A]">Required Proof Documents</h2>
                <p className="text-[12px] text-slate-500">Please upload at least one valid proof from the list below.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {PROOF_TYPES.map((pt) => {
                  const isSelected = selectedProofType === pt.id;
                  return (
                    <div
                      key={pt.id}
                      onClick={() => !isAlreadyUploaded && setSelectedProofType(pt.id)}
                      className={`rounded-2xl border p-4 transition-all ${
                        isAlreadyUploaded ? "cursor-not-allowed opacity-75 border-slate-100 bg-slate-50/50" :
                        isSelected ? "cursor-pointer border-[#2563EB] bg-[#F4F8FE] shadow-xs" : "cursor-pointer border-slate-100 bg-slate-50/50 hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div
                          className="flex h-9 w-9 items-center justify-center rounded-xl text-base"
                          style={{ background: pt.iconBg }}
                        >
                          {pt.icon}
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            pt.required ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"
                          }`}
                        >
                          {pt.required ? "Required" : "Optional"}
                        </span>
                      </div>

                      <h3 className="mt-3 text-[13px] font-bold text-[#0F172A]">{pt.title}</h3>
                      <p className="mt-1 text-[11px] text-slate-500 leading-snug">{pt.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4. Declaration & Submit */}
            <div className="rounded-3xl bg-white border border-slate-100 p-6 shadow-sm space-y-4">
              <label className={`flex items-start gap-3 ${isAlreadyUploaded ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}>
                <input
                  type="checkbox"
                  disabled={isAlreadyUploaded || submitting}
                  checked={declaration || isAlreadyUploaded}
                  onChange={(e) => setDeclaration(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                />
                <div className="text-[12px] text-slate-700 leading-snug">
                  <span className="font-bold">Declaration</span>
                  <p className="text-slate-500 mt-0.5">
                    I declare that the information provided is true and correct to the best of my knowledge. I understand that false information may lead to rejection of my request.
                  </p>
                </div>
              </label>

              {/* Action Error / Success Banner placed directly at the Declaration & Submit Action Area */}
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-700 flex items-center justify-between shadow-xs animate-in fade-in slide-in-from-top-1">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />
                    <span>{error}</span>
                  </div>
                  <button onClick={() => setError(null)} className="text-red-700 hover:text-red-900">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {workflowNotice && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-800 flex items-center justify-between shadow-xs animate-in fade-in slide-in-from-top-1">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>{workflowNotice}</span>
                  </div>
                  <button onClick={() => setWorkflowNotice(null)} className="text-emerald-600 hover:text-emerald-800">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              <div className="pt-2 space-y-2">
                <button
                  onClick={() => void handleFileUploadSubmit()}
                  disabled={isAlreadyUploaded || submitting}
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 text-[13.5px] font-bold shadow-md transition disabled:opacity-75 ${
                    isAlreadyUploaded
                      ? "bg-emerald-700 text-white cursor-not-allowed"
                      : "bg-[#2563EB] text-white hover:bg-[#1D4ED8] active:scale-98"
                  }`}
                >
                  <Lock className="h-4 w-4" />
                  {isAlreadyUploaded
                    ? "🔒 Proof Submitted (Under Officer Review)"
                    : submitting
                    ? "Uploading Proof..."
                    : "Submit Proof"}
                </button>

                <p className="text-[11px] text-slate-400 text-center flex items-center justify-center gap-1">
                  <span>🔒</span> Your documents are encrypted and securely stored.
                </p>
              </div>
            </div>
          </div>

          {/* RIGHT SIDEBAR */}
          <div className="space-y-5">
            {/* 1. Upload Progress Card */}
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm space-y-3 text-center">
              <p className="text-[13px] font-bold text-[#0F172A] text-left">Upload Progress</p>
              <div className="mx-auto relative flex h-24 w-24 items-center justify-center">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-slate-100"
                    strokeWidth="3.5"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="text-[#2563EB] transition-all duration-500"
                    strokeDasharray={`${uploadProgress}, 100`}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <span className="absolute text-[18px] font-black text-[#0F172A]">{uploadProgress}%</span>
              </div>
              <div>
                <p className="text-[13px] font-bold text-[#0F172A]">
                  {uploadProgress === 100 ? "Submitted" : uploadProgress === 50 ? "Ready to Submit" : "Not started"}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {uploadProgress === 100 ? "Your proof has been uploaded." : "Please upload your proof documents to continue."}
                </p>
              </div>
            </div>

            {/* 2. Tips for Faster Approval */}
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm space-y-3">
              <p className="text-[14px] font-bold text-[#0F172A]">Tips for Faster Approval</p>
              <div className="space-y-2.5 text-[11.5px] text-slate-600">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Upload clear and valid documents</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Ensure all required details are visible</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Submit at least one required document</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>We will notify you once reviewed</span>
                </div>
              </div>
            </div>

            {/* 3. Recent Uploads */}
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm space-y-3">
              <p className="text-[14px] font-bold text-[#0F172A]">Recent Uploads</p>
              {proofs.length > 0 ? (
                <div className="space-y-2">
                  {proofs.map((pr) => (
                    <div key={pr.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-2.5 text-[12px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="h-4 w-4 text-blue-600 shrink-0" />
                        <span className="font-semibold text-slate-800 truncate">{pr.fileName}</span>
                      </div>
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 shrink-0">
                        Uploaded
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center">
                  <FileText className="mx-auto h-8 w-8 text-slate-300" />
                  <p className="text-[11.5px] text-slate-400 mt-2">
                    No documents uploaded yet. Upload your proof documents to get started.
                  </p>
                </div>
              )}
            </div>

            {/* 4. Need Assistance? */}
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm text-center space-y-3">
              <p className="text-[13px] font-bold text-[#0F172A]">Need Assistance?</p>
              <p className="text-[11px] text-slate-400">Our support team is here to help you.</p>
              <Link
                href="/dashboard/profile/support"
                className="block w-full rounded-xl border border-slate-200 py-2.5 text-[12px] font-bold text-slate-700 hover:bg-slate-50 transition"
              >
                Contact Support
              </Link>
            </div>
          </div>
        </div>

        {/* Learn More Modal */}
        {showLearnMoreModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-lg font-bold text-[#0F172A]">Why Proof Verification is Required</h3>
                <button onClick={() => setShowLearnMoreModal(false)} className="rounded-xl p-1 text-slate-400 hover:bg-slate-100">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
                <p>
                  INHERIX enforces strict zero-trust security for digital vaults. Documents are released only after legitimate authorization.
                </p>
                <ul className="list-disc pl-4 space-y-1 text-slate-700">
                  <li>Protects vault content against unauthorized access.</li>
                  <li>Ensures verification officers evaluate proof before issuing keys.</li>
                  <li>Maintains immutable audit logging for all interactions.</li>
                </ul>
              </div>
              <button
                onClick={() => setShowLearnMoreModal(false)}
                className="w-full rounded-xl bg-[#2563EB] py-2.5 text-xs font-bold text-white"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function UploadProofPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading proof workflow...</div>}>
      <UploadProofContent />
    </Suspense>
  );
}
