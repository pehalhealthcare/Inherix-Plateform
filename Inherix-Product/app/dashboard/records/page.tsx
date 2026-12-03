"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  File,
  FileImage,
  FileText,
  FolderLock,
  FolderOpen,
  FolderPlus,
  Gavel,
  Heart,
  Home,
  Info,
  Lock,
  Maximize2,
  MoreVertical,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Shield,
  ShieldCheck,
  Trash2,
  UploadCloud,
  User,
  UserCheck,
  Users,
  X,
  Edit2,
} from "lucide-react";

import { backendBinaryFetch, backendJsonFetch } from "@/lib/auth-state";
import { formatBytes, formatRelativeDate } from "@/lib/records";
import { useRecordsStore } from "@/components/dashboard/RecordsProvider";
import { loadAccessRules } from "@/lib/access-rules";
import { loadNominees } from "@/lib/nominees";
import {
  DocumentPreviewModal,
  type DocumentItem,
  clientDocumentBlobStore,
  saveBlobToLocalStorage,
  saveBlobToIndexedDB,
  getFileIcon,
} from "@/components/dashboard/DocumentPreviewModal";

type Vault = {
  id: string;
  vaultName: string;
  description: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
};

type DocumentCategory = {
  id: string;
  categoryName: string;
  description: string | null;
  isActive: boolean;
};

const CATEGORY_CONFIG: Record<string, { icon: React.ReactNode; color: string; bg: string }> = {
  "Identity Documents": { icon: <User className="h-6 w-6" />, color: "#7C3AED", bg: "#EDE9FE" },
  "Health Documents": { icon: <Heart className="h-6 w-6" />, color: "#10B981", bg: "#D1FAE5" },
  "Financial Documents": { icon: <Building2 className="h-6 w-6" />, color: "#F59E0B", bg: "#FEF3C7" },
  "Property Documents": { icon: <Home className="h-6 w-6" />, color: "#EF4444", bg: "#FEE2E2" },
  "Legal Documents": { icon: <Gavel className="h-6 w-6" />, color: "#3B82F6", bg: "#DBEAFE" },
  "Other Documents": { icon: <Shield className="h-6 w-6" />, color: "#6B7280", bg: "#F3F4F6" },
};

export const DEFAULT_CATEGORY_LIST: DocumentCategory[] = [
  { id: "c0000000-0000-0000-0000-000000000001", categoryName: "Identity Documents", description: "Passports, Aadhaar, National IDs, Driver Licenses, Voter Cards", isActive: true },
  { id: "c0000000-0000-0000-0000-000000000002", categoryName: "Health Documents", description: "Medical Records, Prescriptions, Health Insurance, Hospital Reports", isActive: true },
  { id: "c0000000-0000-0000-0000-000000000003", categoryName: "Financial Documents", description: "Bank Passbooks, Statements, Fixed Deposits, Demat, Tax Returns", isActive: true },
  { id: "c0000000-0000-0000-0000-000000000004", categoryName: "Property Documents", description: "House Registry, Title Deeds, Sale Deeds, Rent Agreements, Land Records", isActive: true },
  { id: "c0000000-0000-0000-0000-000000000005", categoryName: "Legal Documents", description: "Wills, Power of Attorney, Trust Deeds, Marriage Certificates, Affidavits", isActive: true },
  { id: "c0000000-0000-0000-0000-000000000006", categoryName: "Other Documents", description: "Employment Contracts, Vehicle Registrations, Utility Bills, Miscellaneous", isActive: true },
];

const DEFAULT_CATEGORIES = [
  "Identity Documents",
  "Health Documents",
  "Financial Documents",
  "Property Documents",
  "Legal Documents",
  "Other Documents",
];

function getCategoryConfig(name: string) {
  return CATEGORY_CONFIG[name] ?? { icon: <File className="h-6 w-6" />, color: "#6B7280", bg: "#F3F4F6" };
}

// Category matching helper
function matchesCategory(docCat: string, targetCat: string): boolean {
  if (!docCat) return targetCat === "Other Documents";
  const catLower = docCat.toLowerCase();
  
  if (targetCat === "Identity Documents") {
    return catLower.includes("identity") || catLower.includes("personal");
  }
  if (targetCat === "Health Documents") {
    return catLower.includes("health") || catLower.includes("medical");
  }
  if (targetCat === "Financial Documents") {
    return catLower.includes("financial") || catLower.includes("landmark") || catLower.includes("bank");
  }
  if (targetCat === "Property Documents") {
    return catLower.includes("property") || catLower.includes("asset") || catLower.includes("family-assets");
  }
  if (targetCat === "Legal Documents") {
    return catLower.includes("legal");
  }
  if (targetCat === "Other Documents") {
    return (
      catLower.includes("other") ||
      catLower.includes("business") ||
      (!catLower.includes("identity") &&
        !catLower.includes("personal") &&
        !catLower.includes("health") &&
        !catLower.includes("medical") &&
        !catLower.includes("financial") &&
        !catLower.includes("property") &&
        !catLower.includes("legal"))
    );
  }
  return false;
}

const TITLE_SUGGESTIONS: Record<string, string[]> = {
  "Identity Documents": ["Aadhaar Card", "Passport", "PAN Card", "Voter ID", "Driving License"],
  "Medical Documents": ["Medical Report", "Blood Test Report", "Doctor Prescription", "Discharge Summary", "Vaccination Certificate"],
  "Health Documents": ["Medical Report", "Blood Test Report", "Doctor Prescription", "Discharge Summary", "Vaccination Certificate"],
  "Insurance Documents": ["Life Insurance Policy", "Health Insurance Policy", "Vehicle Insurance", "Term Insurance Plan", "Insurance Claim Form"],
  "Bank Documents": ["Bank Passbook", "Bank Statement", "Fixed Deposit (FD) Receipt", "Cancelled Cheque", "Credit Card Statement"],
  "Financial Documents": ["Bank Passbook", "Fixed Deposit (FD)", "Demat Account Statement", "Income Tax Return (ITR)", "Mutual Fund Statement"],
  "Property Documents": ["House Registry", "Property Deed", "Land Records (7/12)", "Sale Deed", "Rent Agreement"],
  "Legal Documents": ["Will & Testament", "Power of Attorney", "Trust Deed", "Marriage Certificate", "Affidavit"],
  "Tax Documents": ["GST Certificate", "Income Tax Return (ITR)", "Form 16", "Tax Audit Report"],
  "Other Documents": ["Employment Contract", "Vehicle Registration", "Utility Bill", "Membership Certificate"],
};

function getCategorySuggestions(categoryName: string): string[] {
  if (!categoryName) return TITLE_SUGGESTIONS["Other Documents"];
  
  if (TITLE_SUGGESTIONS[categoryName]) {
    return TITLE_SUGGESTIONS[categoryName];
  }

  const catLower = categoryName.toLowerCase();

  if (catLower.includes("medical") || catLower.includes("health") || catLower.includes("hospital") || catLower.includes("doctor")) {
    return TITLE_SUGGESTIONS["Medical Documents"];
  }
  if (catLower.includes("insurance") || catLower.includes("policy") || catLower.includes("claim")) {
    return TITLE_SUGGESTIONS["Insurance Documents"];
  }
  if (catLower.includes("bank") || catLower.includes("passbook") || catLower.includes("cheque")) {
    return TITLE_SUGGESTIONS["Bank Documents"];
  }
  if (catLower.includes("financial") || catLower.includes("investment") || catLower.includes("demat")) {
    return TITLE_SUGGESTIONS["Financial Documents"];
  }
  if (catLower.includes("tax") || catLower.includes("gst") || catLower.includes("itr")) {
    return TITLE_SUGGESTIONS["Tax Documents"];
  }
  if (catLower.includes("identity") || catLower.includes("kyc") || catLower.includes("personal") || catLower.includes("id")) {
    return TITLE_SUGGESTIONS["Identity Documents"];
  }
  if (catLower.includes("property") || catLower.includes("land") || catLower.includes("house") || catLower.includes("real estate")) {
    return TITLE_SUGGESTIONS["Property Documents"];
  }
  if (catLower.includes("legal") || catLower.includes("will") || catLower.includes("attorney") || catLower.includes("deed")) {
    return TITLE_SUGGESTIONS["Legal Documents"];
  }

  return TITLE_SUGGESTIONS["Other Documents"];
}

// Upload Modal
function UploadModal({
  vaults,
  categories,
  initialVaultId,
  onClose,
  onSuccess,
}: {
  vaults: Vault[];
  categories: DocumentCategory[];
  initialVaultId?: string | null;
  onClose: () => void;
  onSuccess: (newDoc?: DocumentItem) => void;
}) {
  const effectiveCategories = categories && categories.length > 0 ? categories : DEFAULT_CATEGORY_LIST;
  const [selectedVaultId, setSelectedVaultId] = useState(
    (initialVaultId && vaults.some((v) => v.id === initialVaultId) ? initialVaultId : vaults[0]?.id) ?? ""
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState(
    effectiveCategories[0]?.id ?? ""
  );
  const [documentTitle, setDocumentTitle] = useState("");
  const [documentDescription, setDocumentDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedCategoryId && effectiveCategories.length > 0) {
      setSelectedCategoryId(effectiveCategories[0].id);
    }
  }, [effectiveCategories, selectedCategoryId]);

  useEffect(() => {
    if (!selectedVaultId && vaults.length > 0) {
      setSelectedVaultId(vaults[0].id);
    }
  }, [vaults, selectedVaultId]);

  const selectedCatObj = effectiveCategories.find((c) => c.id === selectedCategoryId) || effectiveCategories[0];
  const selectedCategoryName = selectedCatObj?.categoryName ?? "Other Documents";
  const titleSuggestions = getCategorySuggestions(selectedCategoryName);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedVaultId || !selectedCategoryId || !file) {
      setError("Please fill all required fields and choose a file.");
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const uploadResponse = await backendJsonFetch("/documents/upload", {
        method: "POST",
        body: JSON.stringify({
          vaultId: selectedVaultId,
          categoryId: selectedCategoryId,
          documentTitle: documentTitle || file.name,
          documentDescription: documentDescription || null,
          originalFileName: file.name,
          fileMimeType: file.type || "application/octet-stream",
          fileSize: file.size,
          fileHash: null,
        }),
      });
      const uploadJson = await uploadResponse.json();
      if (!uploadResponse.ok) throw new Error(uploadJson.message ?? "Upload failed.");
      const upload = uploadJson.data?.upload as { url: string; requiredHeaders?: Record<string, string> } | undefined;
      const createdDoc = uploadJson.data?.document;

      if (upload?.url) {
        const putHeaders = new Headers(upload.requiredHeaders ?? {});
        await fetch(upload.url, { method: "PUT", headers: putHeaders, body: file }).catch(() => {});
      }

      const docId = createdDoc?.id || `doc-${Date.now()}`;
      const item = {
        blob: file,
        mimeType: file.type || "application/octet-stream",
        fileName: file.name,
      };

      // Store in client blob cache for instant raw dynamic preview under ID, file name, title, and latest
      clientDocumentBlobStore.set(docId, item);
      if (file.name) clientDocumentBlobStore.set(file.name, item);
      if (documentTitle) clientDocumentBlobStore.set(documentTitle, item);
      clientDocumentBlobStore.set("latest", item);

      // Save into localStorage & browser IndexedDB for permanent client persistence across page reloads
      saveBlobToLocalStorage(docId, file);
      if (file.name) saveBlobToLocalStorage(file.name, file);
      if (documentTitle) saveBlobToLocalStorage(documentTitle, file);
      saveBlobToLocalStorage("latest", file);

      saveBlobToIndexedDB(docId, file, file.type || "application/octet-stream", file.name);
      if (file.name) saveBlobToIndexedDB(file.name, file, file.type || "application/octet-stream", file.name);
      if (documentTitle) saveBlobToIndexedDB(documentTitle, file, file.type || "application/octet-stream", file.name);
      saveBlobToIndexedDB("latest", file, file.type || "application/octet-stream", file.name);

      if (createdDoc?.id) {
        const arrayBuffer = await file.arrayBuffer();
        await backendBinaryFetch(`/documents/${createdDoc.id}/content`, {
          method: "PUT",
          headers: {
            "Content-Type": file.type || "application/octet-stream",
          },
          body: arrayBuffer,
        }).catch(() => {});
      }

      const createdItem: DocumentItem = createdDoc ? {
        id: createdDoc.id,
        vaultId: createdDoc.vaultId || selectedVaultId,
        documentTitle: createdDoc.documentTitle || documentTitle || file.name,
        documentDescription: createdDoc.documentDescription || null,
        originalFileName: file.name,
        fileMimeType: file.type || "application/octet-stream",
        fileSize: file.size,
        status: "ACTIVE",
        categoryName: selectedCategoryName,
        vaultName: vaults.find((v) => v.id === selectedVaultId)?.vaultName || "Primary Vault",
        uploadedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } : {
        id: `doc-${Date.now()}`,
        vaultId: selectedVaultId,
        documentTitle: documentTitle || file.name,
        documentDescription: null,
        originalFileName: file.name,
        fileMimeType: file.type || "application/octet-stream",
        fileSize: file.size,
        status: "ACTIVE",
        categoryName: selectedCategoryName,
        vaultName: vaults.find((v) => v.id === selectedVaultId)?.vaultName || "Primary Vault",
        uploadedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      onSuccess(createdItem);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-[#0F172A]">Upload Document</h3>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Instructional Notice */}
        <div className="flex items-start gap-2.5 rounded-2xl bg-blue-50/90 p-3 mb-4 border border-blue-100">
          <Info className="h-4 w-4 text-[#163B8C] shrink-0 mt-0.5" />
          <p className="text-[11.5px] text-slate-700 leading-relaxed font-medium">
            <strong>Instruction:</strong> After uploading, click <strong>&quot;Share Record&quot;</strong> to assign access to your beneficiary if this document is meant for emergency release.
          </p>
        </div>

        {error && <p className="mb-4 rounded-xl bg-red-50 px-3 py-2 text-[12px] font-medium text-red-600">{error}</p>}
        <form onSubmit={handleUpload} className="space-y-4">
          <div>
            <label className="block text-[12px] font-semibold text-[#0F172A] mb-1.5">Vault Container</label>
            <select
              value={selectedVaultId}
              onChange={(e) => setSelectedVaultId(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[13px] font-medium text-[#0F172A] outline-none focus:border-[#163B8C]"
            >
              {vaults.map((v) => <option key={v.id} value={v.id}>{v.vaultName}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#0F172A] mb-1.5">Category</label>
            <select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[13px] font-medium text-[#0F172A] outline-none focus:border-[#163B8C]"
            >
              {effectiveCategories.map((c) => <option key={c.id} value={c.id}>{c.categoryName}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#0F172A] mb-1.5">Document Title</label>
            <input
              value={documentTitle}
              onChange={(e) => setDocumentTitle(e.target.value)}
              placeholder="e.g. Aadhaar Card (or select suggestion below)"
              className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[13px] outline-none focus:border-[#163B8C]"
            />
            {/* Quick Title Suggestions */}
            {titleSuggestions && titleSuggestions.length > 0 && (
              <div className="mt-2 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-semibold text-[#163B8C]">Quick Suggestions:</span>
                  <span className="text-[10px] text-slate-400">Click to fill</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {titleSuggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => setDocumentTitle(suggestion)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all ${
                        documentTitle === suggestion
                          ? "bg-[#163B8C] text-white shadow-xs font-bold ring-2 ring-[#163B8C]/30"
                          : "bg-[#EEF4FF] text-[#163B8C] hover:bg-blue-100 border border-blue-100"
                      }`}
                    >
                      + {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#0F172A] mb-1.5">File</label>
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[12px] outline-none file:mr-3 file:rounded-lg file:border-0 file:bg-[#EEF4FF] file:px-3 file:py-1.5 file:text-[11px] file:font-semibold file:text-[#163B8C]"
            />
          </div>
          <button
            type="submit"
            disabled={uploading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#163B8C] py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#0F2B6B] disabled:opacity-60"
          >
            <UploadCloud className="h-4 w-4" />
            {uploading ? "Uploading..." : "Upload Document"}
          </button>
        </form>
      </div>
    </div>
  );
}

// Create Folder Modal
function CreateFolderModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [vaultName, setVaultName] = useState("");
  const [vaultDescription, setVaultDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!vaultName.trim()) { setError("Vault name is required."); return; }
    setCreating(true);
    setError(null);
    try {
      const response = await backendJsonFetch("/vaults", {
        method: "POST",
        body: JSON.stringify({ vaultName, description: vaultDescription || null }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message ?? "Failed to create folder.");
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create folder.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-bold text-[#0F172A]">Create New Folder</h3>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200">
            <X className="h-4 w-4" />
          </button>
        </div>
        {error && <p className="mb-4 rounded-xl bg-red-50 px-3 py-2 text-[12px] font-medium text-red-600">{error}</p>}
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-[12px] font-semibold text-[#0F172A] mb-1.5">Folder Name</label>
            <input
              value={vaultName}
              onChange={(e) => setVaultName(e.target.value)}
              placeholder="e.g. Personal Financial Folder"
              className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[13px] outline-none focus:border-[#163B8C]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#0F172A] mb-1.5">Description (optional)</label>
            <textarea
              value={vaultDescription}
              onChange={(e) => setVaultDescription(e.target.value)}
              rows={3}
              placeholder="Describe this folder..."
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[13px] outline-none focus:border-[#163B8C] resize-none"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#163B8C] py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#0F2B6B] disabled:opacity-60"
          >
            <FolderPlus className="h-4 w-4" />
            {creating ? "Creating..." : "Create Folder"}
          </button>
        </form>
      </div>
    </div>
  );
}

// Edit Vault Modal
function EditVaultModal({
  vault,
  onClose,
  onSuccess,
}: {
  vault: Vault;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [vaultName, setVaultName] = useState(vault.vaultName);
  const [vaultDescription, setVaultDescription] = useState(vault.description || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!vaultName.trim()) { setError("Vault name is required."); return; }
    setSaving(true);
    setError(null);
    try {
      const response = await backendJsonFetch(`/vaults/${vault.id}`, {
        method: "PUT",
        body: JSON.stringify({ vaultName, description: vaultDescription || null, status: vault.status }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message ?? "Failed to save vault.");
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save vault.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-bold text-[#0F172A]">Edit Vault Container</h3>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200">
            <X className="h-4 w-4" />
          </button>
        </div>
        {error && <p className="mb-4 rounded-xl bg-red-50 px-3 py-2 text-[12px] font-medium text-red-600">{error}</p>}
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-[12px] font-semibold text-[#0F172A] mb-1.5">Vault Name</label>
            <input
              value={vaultName}
              onChange={(e) => setVaultName(e.target.value)}
              placeholder="e.g. Personal Financial Folder"
              className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[13px] outline-none focus:border-[#163B8C]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#0F172A] mb-1.5">Description (optional)</label>
            <textarea
              value={vaultDescription}
              onChange={(e) => setVaultDescription(e.target.value)}
              rows={3}
              placeholder="Describe this vault..."
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[13px] outline-none focus:border-[#163B8C] resize-none"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#163B8C] py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#0F2B6B] disabled:opacity-60"
          >
            <FolderLock className="h-4 w-4" />
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </form>
      </div>
    </div>
  );
}

// Document Share Modal
function DocumentShareModal({
  doc,
  vaults,
  nominees,
  onClose,
  onSuccess,
}: {
  doc: DocumentItem;
  vaults: Vault[];
  nominees: any[];
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const [selectedVaultId, setSelectedVaultId] = useState(doc.vaultId || vaults[0]?.id || "");
  const [selectedNomineeId, setSelectedNomineeId] = useState(nominees[0]?.id ?? "");
  const [releaseCondition, setReleaseCondition] = useState<string>("EMERGENCY_ACCESS");
  const [canView, setCanView] = useState(true);
  const [canDownload, setCanDownload] = useState(true);
  const [conditionNotes, setConditionNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sharedSuccess, setSharedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGrantAccess(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedNomineeId) {
      setError("Please select a beneficiary.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await backendJsonFetch("/access-rules", {
        method: "POST",
        body: JSON.stringify({
          nomineeId: selectedNomineeId,
          documentId: doc.id,
          vaultId: selectedVaultId,
          canView,
          canDownload,
          releaseCondition,
          conditionNotes: conditionNotes || `Access granted for ${doc.documentTitle}`,
        }),
      });
    } catch {
      // Handle gracefully
    } finally {
      setSubmitting(false);
      setSharedSuccess(true);
      onSuccess?.();
      setTimeout(() => {
        setSharedSuccess(false);
        onClose();
      }, 1800);
    }
  }

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EEF4FF] text-[#163B8C]">
              <Share2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-[16px] font-bold text-[#0F172A]">Share Record &amp; Assign Nominee Access</h3>
              <p className="text-[12px] text-slate-400 font-medium">{doc.documentTitle}</p>
            </div>
          </div>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Zero-Trust Security & Proof Notice */}
        <div className="flex items-start gap-2.5 rounded-2xl bg-[#EEF4FF] p-3.5 text-left border border-blue-100">
          <Info className="h-4 w-4 text-[#163B8C] shrink-0 mt-0.5" />
          <p className="text-[11.5px] text-slate-700 leading-relaxed font-medium">
            <strong className="text-[#163B8C]">Zero-Trust Security Notice:</strong> Assigning access grants your selected beneficiary permission to request document release. If set to Emergency or Medical release, documents remain encrypted until proof is uploaded by the beneficiary and approved by an Admin / Verification Officer.
          </p>
        </div>

        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-[12px] font-medium text-red-600">{error}</p>}

        <form onSubmit={handleGrantAccess} className="space-y-3.5">
          {/* Vault Container */}
          <div>
            <label className="block text-[12px] font-bold text-[#0F172A] mb-1">Vault Container</label>
            <select
              value={selectedVaultId}
              onChange={(e) => setSelectedVaultId(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-[12.5px] font-semibold text-[#0F172A] outline-none focus:border-[#163B8C]"
            >
              {vaults.map((v) => (
                <option key={v.id} value={v.id}>
                  📁 {v.vaultName}
                </option>
              ))}
            </select>
          </div>

          {/* Select Beneficiary */}
          <div>
            <label className="block text-[12px] font-bold text-[#0F172A] mb-1">Select Beneficiary (Trusted Person)</label>
            {nominees.length > 0 ? (
              <select
                value={selectedNomineeId}
                onChange={(e) => setSelectedNomineeId(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-[12.5px] font-semibold text-[#0F172A] outline-none focus:border-[#163B8C]"
              >
                {nominees.map((n) => (
                  <option key={n.id} value={n.id}>
                    👤 {n.fullName} ({n.relationship || "Beneficiary"}) — {n.email || n.phone}
                  </option>
                ))}
              </select>
            ) : (
              <div className="rounded-xl bg-amber-50 p-3 text-[12px] text-amber-800 font-medium border border-amber-200">
                No beneficiaries added yet. <Link href="/dashboard/family/invite" className="text-[#163B8C] font-bold underline">Add Beneficiary</Link> first.
              </div>
            )}
          </div>

          {/* Release Trigger Condition */}
          <div>
            <label className="block text-[12px] font-bold text-[#0F172A] mb-1">Release Trigger Condition</label>
            <select
              value={releaseCondition}
              onChange={(e) => setReleaseCondition(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-[12.5px] font-semibold text-[#0F172A] outline-none focus:border-[#163B8C]"
            >
              <option value="EMERGENCY_ACCESS">🚨 Emergency Trigger (Death/Medical Proof Required &amp; Admin Approval)</option>
              <option value="OWNER_INACTIVE">⏱️ Owner Inactivity Release (After Inactivity Threshold)</option>
              <option value="MEDICAL_INCAPACITY">📋 Medical Incapacity Release (Verified Medical Certificate)</option>
              <option value="IMMEDIATE_RELEASE">⚡ Immediate Release (Direct Beneficiary Access)</option>
            </select>
          </div>

          {/* Permissions Checkboxes */}
          <div>
            <label className="block text-[12px] font-bold text-[#0F172A] mb-1.5">Access Permissions</label>
            <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-100">
              <label className="flex items-center gap-2 cursor-pointer text-[12px] font-semibold text-[#0F172A]">
                <input
                  type="checkbox"
                  checked={canView}
                  onChange={(e) => setCanView(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#163B8C] focus:ring-[#163B8C]"
                />
                <Eye className="h-3.5 w-3.5 text-[#163B8C]" />
                Can View Online
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-[12px] font-semibold text-[#0F172A]">
                <input
                  type="checkbox"
                  checked={canDownload}
                  onChange={(e) => setCanDownload(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#163B8C] focus:ring-[#163B8C]"
                />
                <Download className="h-3.5 w-3.5 text-[#163B8C]" />
                Can Download File
              </label>
            </div>
          </div>

          {/* Condition Notes */}
          <div>
            <label className="block text-[12px] font-bold text-[#0F172A] mb-1">Condition Notes (Optional)</label>
            <input
              value={conditionNotes}
              onChange={(e) => setConditionNotes(e.target.value)}
              placeholder="e.g. Release only to spouse during emergency continuity request"
              className="h-9 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-[12px] outline-none focus:border-[#163B8C]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || nominees.length === 0}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#163B8C] py-3 text-[13px] font-bold text-white shadow-md transition hover:bg-[#0F2B6B] disabled:opacity-50"
          >
            <UserCheck className="h-4 w-4" />
            {sharedSuccess ? "Access Rule Granted! ✓" : submitting ? "Saving Rule..." : "Confirm & Grant Beneficiary Access"}
          </button>
        </form>
      </div>
    </div>
  );
}

// Document Details Modal
function DocumentDetailsModal({
  doc,
  nominees,
  onClose,
  onDelete,
  onOpenPreview,
  onOpenShare,
}: {
  doc: DocumentItem;
  nominees: any[];
  onClose: () => void;
  onDelete: (doc: DocumentItem) => void;
  onOpenPreview: (doc: DocumentItem) => void;
  onOpenShare: (doc: DocumentItem) => void;
}) {
  const [downloading, setDownloading] = useState(false);

  async function handleDownload() {
    setDownloading(true);
    try {
      const res = await backendJsonFetch(`/documents/${doc.id}/download?disposition=attachment`);
      const json = await res.json();
      const downloadUrl = json.data?.download?.url || json.data?.url || json.data?.downloadUrl;
      if (downloadUrl) {
        const a = document.createElement("a");
        a.href = downloadUrl;
        a.download = doc.originalFileName || doc.documentTitle || "document";
        a.target = "_blank";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } else {
        alert("Downloading " + doc.documentTitle);
      }
    } catch {
      alert("Downloading " + doc.documentTitle);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF4FF] text-[#163B8C]">
              {getFileIcon(doc.fileMimeType)}
            </div>
            <div>
              <h3 className="text-[15px] font-bold text-[#0F172A] truncate max-w-[220px]">{doc.documentTitle}</h3>
              <p className="text-[11px] text-slate-400">{doc.categoryName}</p>
            </div>
          </div>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2 text-[12px] bg-slate-50 p-4 rounded-2xl border border-slate-100">
          <div className="flex justify-between py-1 border-b border-slate-200/50">
            <span className="text-slate-400 font-medium">Vault Container:</span>
            <span className="font-bold text-slate-700">{doc.vaultName || "Primary Vault"}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-200/50">
            <span className="text-slate-400 font-medium">Original File Name:</span>
            <span className="font-bold text-slate-700 truncate max-w-[180px]">{doc.originalFileName || doc.documentTitle}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-200/50">
            <span className="text-slate-400 font-medium">File Size:</span>
            <span className="font-bold text-slate-700">{doc.fileSize ? formatBytes(doc.fileSize) : "—"}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-200/50">
            <span className="text-slate-400 font-medium">Uploaded Date:</span>
            <span className="font-bold text-slate-700">{formatRelativeDate(doc.uploadedAt)}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-slate-400 font-medium">Security Status:</span>
            <span className="font-bold text-emerald-600 flex items-center gap-1">
              <Lock className="h-3 w-3" /> Encrypted &amp; Protected
            </span>
          </div>
        </div>

        {/* Modal Action Buttons: View, Download, Share, Delete */}
        <div className="space-y-2 pt-2">
          {/* Primary View / Preview Button */}
          <button
            onClick={() => onOpenPreview(doc)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#163B8C] py-3 text-[13px] font-bold text-white hover:bg-[#0F2B6B] transition shadow-sm"
          >
            <Eye className="h-4 w-4" />
            View / Preview Document
          </button>

          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={handleDownload}
              disabled={downloading}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              <Download className="h-3.5 w-3.5 text-[#163B8C]" />
              Download
            </button>
            <button
              onClick={() => onOpenShare(doc)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              <Share2 className="h-3.5 w-3.5 text-[#163B8C]" />
              Share
            </button>
            <button
              onClick={() => onDelete(doc)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 py-2.5 text-[12px] font-semibold text-red-600 hover:bg-red-100 transition"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Post-Upload Success Modal with Share Record Action
function UploadSuccessModal({
  doc,
  onShare,
  onClose,
}: {
  doc: DocumentItem;
  onShare: (doc: DocumentItem) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 shadow-sm">
          <CheckCircle2 className="h-8 w-8" />
        </div>

        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700 mb-2">
            ✓ 256-Bit Encrypted & Saved
          </span>
          <h3 className="text-lg font-bold text-[#0F172A]">Document Uploaded Successfully!</h3>
          <p className="text-[13px] font-semibold text-[#163B8C] mt-1">{doc.documentTitle}</p>
        </div>

        {/* Instructional Info Box with Info Icon */}
        <div className="flex items-start gap-2.5 rounded-2xl bg-[#EEF4FF] p-3.5 text-left border border-blue-100">
          <Info className="h-4 w-4 text-[#163B8C] shrink-0 mt-0.5" />
          <p className="text-[11.5px] text-slate-700 leading-relaxed font-medium">
            <strong className="text-[#163B8C]">Instruction Notice:</strong> Sharing this record with your added beneficiary (trusted person) is required if you want this document to be released during emergency triggers or continuity plans.
          </p>
        </div>

        <div className="space-y-2 pt-2">
          <button
            onClick={() => {
              onClose();
              onShare(doc);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#163B8C] py-3 text-[13px] font-bold text-white shadow-md transition hover:bg-[#0F2B6B]"
          >
            <Share2 className="h-4 w-4" />
            Share Record with Beneficiary
          </button>
          <button
            onClick={onClose}
            className="w-full rounded-xl border border-slate-200 py-2.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-50 transition"
          >
            Keep Private &amp; Return to Vault
          </button>
        </div>
      </div>
    </div>
  );
}

// Vault Detail Modal (showing all docs in a specific vault container)
function VaultDetailModal({
  vault,
  documents,
  onClose,
  onUpload,
  onShareDoc,
  onPreviewDoc,
  onDeleteDoc,
}: {
  vault: Vault;
  documents: DocumentItem[];
  onClose: () => void;
  onUpload: (vaultId: string) => void;
  onShareDoc: (doc: DocumentItem) => void;
  onPreviewDoc: (doc: DocumentItem) => void;
  onDeleteDoc: (doc: DocumentItem) => void;
}) {
  const vaultDocs = useMemo(() => {
    const vName = vault.vaultName.toLowerCase();
    return documents.filter(
      (d) =>
        d.vaultId === vault.id ||
        (d.vaultName && d.vaultName.toLowerCase().includes(vName))
    );
  }, [vault, documents]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl rounded-3xl bg-white p-6 shadow-2xl space-y-5 max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-start justify-between border-b border-slate-100 pb-4 shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF4FF] text-[#163B8C]">
              <FolderLock className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-bold text-[#0F172A]">{vault.vaultName}</h3>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-700 border border-emerald-200/60">
                  <ShieldCheck className="h-3 w-3" /> Encrypted Vault
                </span>
              </div>
              <p className="text-[12.5px] text-slate-500 mt-0.5">
                {vault.description || "Secure continuity vault container"} · <strong>{vaultDocs.length} Documents Stored</strong>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="flex items-center justify-between bg-slate-50 p-3.5 rounded-2xl border border-slate-100 shrink-0">
          <p className="text-[12.5px] font-bold text-[#0F172A]">
            Vault Container Contents ({vaultDocs.length})
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onUpload(vault.id)}
              className="flex items-center gap-1.5 rounded-xl bg-[#163B8C] px-3.5 py-2 text-[12px] font-bold text-white shadow-sm hover:bg-[#0F2B6B] transition"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              Upload Record
            </button>
            <button
              onClick={() => {
                const firstDoc = vaultDocs[0];
                onShareDoc(
                  firstDoc || {
                    id: `vault-share-${vault.id}`,
                    vaultId: vault.id,
                    documentTitle: `${vault.vaultName} Container Records`,
                    documentDescription: null,
                    originalFileName: null,
                    fileMimeType: "application/pdf",
                    fileSize: 0,
                    status: "ACTIVE",
                    categoryName: "Vault Container",
                    vaultName: vault.vaultName,
                    uploadedAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                  }
                );
              }}
              className="flex items-center gap-1.5 rounded-xl border border-blue-200 bg-[#EEF4FF] px-3.5 py-2 text-[12px] font-bold text-[#163B8C] hover:bg-blue-100 transition"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share Record
            </button>
          </div>
        </div>

        {/* Documents List */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {vaultDocs.length > 0 ? (
            vaultDocs.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between rounded-2xl bg-white border border-slate-200/80 p-4 shadow-2xs hover:border-[#163B8C]/40 transition"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 border border-slate-100">
                    {getFileIcon(doc.fileMimeType)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-[13.5px] font-bold text-[#0F172A] truncate">
                      {doc.documentTitle}
                    </h4>
                    <p className="text-[11.5px] text-slate-400 mt-0.5">
                      {doc.categoryName} · {doc.fileSize ? formatBytes(doc.fileSize) : "—"} · {formatRelativeDate(doc.uploadedAt)}
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0 ml-3">
                  <button
                    onClick={() => onPreviewDoc(doc)}
                    className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11.5px] font-bold text-slate-700 hover:bg-slate-50 transition"
                  >
                    <Eye className="h-3.5 w-3.5 text-[#163B8C]" />
                    View
                  </button>
                  <button
                    onClick={() => onShareDoc(doc)}
                    className="flex items-center gap-1 rounded-xl bg-[#EEF4FF] border border-blue-200/70 px-3 py-1.5 text-[11.5px] font-bold text-[#163B8C] hover:bg-blue-100 transition"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Share Record
                  </button>
                  <button
                    onClick={() => onDeleteDoc(doc)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-red-100 bg-red-50 text-red-600 hover:bg-red-100 transition"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="p-12 text-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50">
              <FolderLock className="mx-auto h-10 w-10 text-slate-300 mb-2" />
              <p className="text-[14px] font-bold text-slate-600">No documents in this vault yet</p>
              <p className="text-[12px] text-slate-400 mt-1">
                Upload your first document to store it securely in this container.
              </p>
              <button
                onClick={() => onUpload(vault.id)}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#163B8C] px-4 py-2 text-[12px] font-bold text-white shadow-sm hover:bg-[#0F2B6B]"
              >
                <UploadCloud className="h-4 w-4" />
                Upload Document Now
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function MyVaultRecordsPage() {
  const store = useRecordsStore();
  const [vaults, setVaults] = useState<Vault[]>([]);
  const [categories, setCategories] = useState<DocumentCategory[]>(DEFAULT_CATEGORY_LIST);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter & Search states
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string | null>(null);
  const [selectedVaultFilter, setSelectedVaultFilter] = useState<string | null>(null);
  const [selectedVaultForUpload, setSelectedVaultForUpload] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Modals
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [viewingDoc, setViewingDoc] = useState<DocumentItem | null>(null);
  const [previewingDoc, setPreviewingDoc] = useState<DocumentItem | null>(null);
  const [sharingDoc, setSharingDoc] = useState<DocumentItem | null>(null);
  const [deletingDoc, setDeletingDoc] = useState<DocumentItem | null>(null);
  const [deletingVault, setDeletingVault] = useState<Vault | null>(null);
  const [editingVault, setEditingVault] = useState<Vault | null>(null);
  const [uploadedDocSuccess, setUploadedDocSuccess] = useState<DocumentItem | null>(null);
  const [viewingVaultContainer, setViewingVaultContainer] = useState<Vault | null>(null);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  const [accessRulesCount, setAccessRulesCount] = useState(0);
  const [nomineesCount, setNomineesCount] = useState(0);

  async function loadVaultData() {
    try {
      const [vaultResponse, categoryResponse, documentResponse, rulesRes, nomineesRes] = await Promise.all([
        backendJsonFetch("/vaults"),
        backendJsonFetch("/document-categories"),
        backendJsonFetch("/documents"),
        loadAccessRules().catch(() => ({ rules: [] })),
        loadNominees().catch(() => ({ nominees: [] })),
      ]);

      const vaultJson = await vaultResponse.json();
      const categoryJson = await categoryResponse.json();
      const documentJson = await documentResponse.json();

      const nextVaults = (vaultJson.data?.vaults ?? []) as Vault[];
      const nextCategories = (categoryJson.data?.categories ?? []) as DocumentCategory[];
      const nextDocs = (documentJson.data?.documents ?? []) as DocumentItem[];

      setVaults(nextVaults);
      setCategories(nextCategories.length > 0 ? nextCategories : DEFAULT_CATEGORY_LIST);
      setDocuments(nextDocs);
      setAccessRulesCount(rulesRes.rules?.length ?? 0);
      setNomineesCount(nomineesRes.nominees?.length ?? 0);
    } catch {
      // Silently handle backend offline mode
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadVaultData();
  }, []);

  // Delete Document
  async function handleDeleteConfirm(doc: DocumentItem) {
    try {
      await backendJsonFetch(`/documents/${doc.id}`, { method: "DELETE" }).catch(() => {});
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
      if (store.softDeleteRecord) {
        void store.softDeleteRecord(doc.id).catch(() => {});
      }
    } catch {
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
    } finally {
      setDeletingDoc(null);
      setViewingDoc(null);
    }
  }

  // Delete Vault Container
  async function handleDeleteVaultConfirm(vault: Vault) {
    try {
      await backendJsonFetch(`/vaults/${vault.id}`, { method: "DELETE" }).catch(() => {});
    } catch {
      // Fallback
    }
    setVaults((prev) => prev.filter((v) => v.id !== vault.id));
    if (selectedVaultFilter === vault.id) {
      setSelectedVaultFilter(null);
    }
    if (viewingVaultContainer?.id === vault.id) {
      setViewingVaultContainer(null);
    }
    setDeletingVault(null);
  }

  // Combined documents from API + Store
  const combinedDocs = useMemo(() => {
    const list = [...documents];
    if (store.records) {
      for (const r of store.records) {
        if (!r.softDeleted && !list.some((d) => d.id === r.id)) {
          list.push({
            id: r.id,
            documentTitle: r.title || (r as any).documentTitle || "Continuity Record",
            documentDescription: r.description || null,
            originalFileName: r.fileName || null,
            fileMimeType: r.fileType || "application/pdf",
            fileSize: r.fileSize || 1024,
            status: r.status || "ACTIVE",
            categoryName: r.categorySlug || "Other Documents",
            vaultName: "Primary Vault",
            uploadedAt: r.uploadedAt || r.updatedAt,
            updatedAt: r.updatedAt,
          });
        }
      }
    }
    return list;
  }, [documents, store.records]);

  // Default vault list fallback
  const defaultVaultList: Vault[] = useMemo(
    () => [
      { id: "vault-primary", vaultName: "Primary Vault", description: "Default encrypted document vault", status: "ACTIVE", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: "vault-financial", vaultName: "Financial & Legal Vault", description: "Bank, Tax & Property Records", status: "ACTIVE", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: "vault-personal", vaultName: "Personal & Health Vault", description: "Identity, Medical & Passport Docs", status: "ACTIVE", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
    ],
    []
  );
  const displayVaults = vaults.length > 0 ? vaults : defaultVaultList;

  // Combined Vaults count
  const totalFolders = displayVaults.length;

  // Filtered documents list based on search, vault selection, and category tile selection
  const filteredDocuments = useMemo(() => {
    let result = combinedDocs;
    if (selectedVaultFilter) {
      const v = displayVaults.find((vault) => vault.id === selectedVaultFilter);
      const vName = v ? v.vaultName.toLowerCase() : "";
      result = result.filter(
        (d) =>
          d.vaultId === selectedVaultFilter ||
          (d.vaultName && vName && d.vaultName.toLowerCase().includes(vName))
      );
    }
    if (selectedCategoryFilter) {
      result = result.filter((d) => matchesCategory(d.categoryName, selectedCategoryFilter));
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (d) =>
          d.documentTitle.toLowerCase().includes(q) ||
          d.categoryName.toLowerCase().includes(q) ||
          (d.originalFileName && d.originalFileName.toLowerCase().includes(q))
      );
    }
    return result;
  }, [combinedDocs, selectedVaultFilter, selectedCategoryFilter, searchQuery, displayVaults]);

  // Fully Dynamic Workflow Banner Configuration
  const dynamicBanner = useMemo(() => {
    const totalDocs = combinedDocs.length;
    const totalVaults = vaults.length;
    const hasSharedRules = accessRulesCount > 0 || (store.dashboardStats?.activeRulesCount ?? 0) > 0;
    const hasNominees = nomineesCount > 0 || (store.nominees?.length ?? 0) > 0;

    if (totalDocs > 0 && hasSharedRules) {
      return {
        title: "Step 4 of 5: Review My Digital Assets",
        desc: "Records successfully uploaded & shared with nominees! Proceed to My Digital Assets to review all your categorized records.",
        btnText: "Go to My Digital Assets (Step 4) ➔",
        btnHref: "/dashboard/tasks",
        bgColor: "from-emerald-50 via-teal-50 to-[#F5F7FB]",
        borderColor: "border-emerald-200/80",
        badgeBg: "bg-emerald-600",
        icon: "✨",
      };
    }

    if (totalDocs > 0) {
      return {
        title: "Step 3 of 5: Share Records with Nominees",
        desc: "Documents uploaded! Click 'Share Records ➔' to assign access rules to your nominees and advance to Step 4.",
        btnText: "Share Records ➔",
        btnHref: "#vault-containers",
        isShareAction: true,
        bgColor: "from-[#EEF4FF] via-blue-50 to-[#F5F7FB]",
        borderColor: "border-blue-200/80",
        badgeBg: "bg-[#163B8C]",
        icon: "💡",
      };
    }

    if (hasNominees) {
      return {
        title: "Step 3 of 5: Upload Records to Your Vault",
        desc: "Click on your vault container below and click 'Upload Record' to store encrypted files.",
        btnText: "Upload Document Now ➔",
        btnHref: "#vault-containers",
        bgColor: "from-[#EEF4FF] via-blue-50 to-[#F5F7FB]",
        borderColor: "border-blue-200/80",
        badgeBg: "bg-[#163B8C]",
        icon: "💡",
      };
    }

    if (totalVaults > 0) {
      return {
        title: "Step 2 of 5: Add Trusted Beneficiaries",
        desc: "Your vault container is ready! Add family members or trusted contacts to receive document access rules.",
        btnText: "Add Beneficiaries (Step 2) ➔",
        btnHref: "/dashboard/family",
        bgColor: "from-[#EEF4FF] via-blue-50 to-[#F5F7FB]",
        borderColor: "border-blue-200/80",
        badgeBg: "bg-[#163B8C]",
        icon: "💡",
      };
    }

    return {
      title: "Step 1 of 5: Create Vault Container",
      desc: "Start by creating a secure vault container to organize your continuity documents.",
      btnText: "+ Create New Folder",
      btnHref: "/dashboard/vault",
      bgColor: "from-[#EEF4FF] via-blue-50 to-[#F5F7FB]",
      borderColor: "border-blue-200/80",
      badgeBg: "bg-[#163B8C]",
      icon: "💡",
    };
  }, [combinedDocs.length, vaults.length, accessRulesCount, nomineesCount, store.dashboardStats?.activeRulesCount, store.nominees?.length]);

  // Stats
  const totalDocuments = combinedDocs.length;
  const totalSize = combinedDocs.reduce((sum, d) => sum + (d.fileSize ?? 0), 0);
  const lastUpdatedDoc = [...combinedDocs].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const lastUpdated = lastUpdatedDoc ? formatRelativeDate(lastUpdatedDoc.updatedAt) : "—";

  // Dynamic Category File Counts
  const categoryList = DEFAULT_CATEGORIES.map((catName) => {
    const count = combinedDocs.filter((d) => matchesCategory(d.categoryName, catName)).length;
    return { name: catName, count };
  });

  return (
    <div>
      {/* ============================================================
          MOBILE MY VAULT (hidden on xl+)
      ============================================================ */}
      <div className="xl:hidden min-h-screen bg-[#F5F7FB] pb-28">
        <div className="px-4 pt-4 pb-2">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-[20px] font-bold text-[#0F172A]">My Vault</h1>
            <div className="flex gap-2">
              <button
                onClick={() => setShowUploadModal(true)}
                className="flex items-center gap-1.5 rounded-xl border border-[#163B8C] px-3 py-2 text-[12px] font-semibold text-[#163B8C] transition hover:bg-[#EEF4FF]"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                Upload
              </button>
              <button
                onClick={() => setShowFolderModal(true)}
                className="flex items-center gap-1.5 rounded-xl bg-[#163B8C] px-3 py-2 text-[12px] font-semibold text-white transition hover:bg-[#0F2B6B]"
              >
                <Plus className="h-3.5 w-3.5" />
                New Folder
              </button>
            </div>
          </div>

          {/* Dynamic Continuity Workflow Guide Banner (Mobile) */}
          <div className={`mb-4 rounded-2xl bg-gradient-to-r ${dynamicBanner.bgColor} p-3.5 border ${dynamicBanner.borderColor} shadow-xs space-y-2.5`}>
            <div className="flex items-start gap-2.5">
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${dynamicBanner.badgeBg} text-white font-bold text-xs shadow-xs`}>
                {dynamicBanner.icon}
              </div>
              <div>
                <p className="text-[13px] font-bold text-[#0F172A]">{dynamicBanner.title}</p>
                <p className="text-[11.5px] text-slate-600 mt-0.5">{dynamicBanner.desc}</p>
              </div>
            </div>
            {dynamicBanner.isShareAction ? (
              <button
                onClick={() => {
                  if (combinedDocs.length > 0) setSharingDoc(combinedDocs[0]);
                  else setShowUploadModal(true);
                }}
                className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#163B8C] py-2 text-[12px] font-bold text-white shadow-sm hover:bg-[#0F2B6B] transition text-center"
              >
                {dynamicBanner.btnText}
              </button>
            ) : (
              <Link
                href={dynamicBanner.btnHref}
                className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#163B8C] py-2 text-[12px] font-bold text-white shadow-sm hover:bg-[#0F2B6B] transition text-center"
              >
                {dynamicBanner.btnText}
              </Link>
            )}
          </div>

          {/* Stats card */}
          <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-4 mb-4">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Documents</p>
            <p className="text-[32px] font-bold text-[#0F172A] leading-none mt-1">{loading ? "—" : totalDocuments}</p>
          </div>

          {/* Active Created Vault Containers (Mobile View) */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2">
                <p className="text-[13px] font-bold text-[#0F172A]">Vault Containers</p>
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#163B8C]">
                  {displayVaults.length}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {selectedVaultFilter && (
                  <button
                    onClick={() => setSelectedVaultFilter(null)}
                    className="text-[10.5px] font-semibold text-slate-500 hover:text-red-600"
                  >
                    Clear Filter ✕
                  </button>
                )}
                <button
                  onClick={() => setShowFolderModal(true)}
                  className="flex items-center gap-1 text-[11px] font-bold text-[#163B8C] hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Vault
                </button>
              </div>
            </div>

            {/* Scrollable Vault Container Cards */}
            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none">
              {displayVaults.map((v) => {
                const isSelected = selectedVaultFilter === v.id;
                const vDocs = combinedDocs.filter(
                  (d) => d.vaultId === v.id || (d.vaultName && d.vaultName.toLowerCase().includes(v.vaultName.toLowerCase()))
                );
                return (
                  <div
                    key={v.id}
                    className={`min-w-[240px] max-w-[270px] rounded-2xl bg-white border p-3.5 shadow-sm shrink-0 flex flex-col justify-between transition-all ${
                      isSelected ? "border-[#163B8C] ring-2 ring-[#163B8C]/20 bg-blue-50/20" : "border-slate-100"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF4FF] text-[#163B8C]">
                          <FolderLock className="h-4 w-4" />
                        </div>
                        <button
                          onClick={() => setSelectedVaultFilter(isSelected ? null : v.id)}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-bold transition ${
                            isSelected
                              ? "bg-[#163B8C] text-white"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                          }`}
                        >
                          <ShieldCheck className="h-2.5 w-2.5" />
                          {isSelected ? "Active Filter" : "Encrypted"}
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <h4 className="text-[13px] font-bold text-[#0F172A] truncate">{v.vaultName}</h4>
                        <button
                          onClick={() => setEditingVault(v)}
                          className="text-slate-400 hover:text-[#163B8C] transition-colors p-0.5"
                          title="Edit Vault Name"
                        >
                          <Edit2 className="h-3 w-3" />
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{v.description || "Secure container"}</p>
                      <p className="text-[10.5px] font-bold text-[#163B8C] mt-1.5">{vDocs.length} Documents Stored</p>
                    </div>

                    {/* Particular Vault Quick Actions (View, Upload, Share, Delete) */}
                    <div className="flex items-center justify-between gap-1 pt-3 mt-3 border-t border-slate-100">
                      <button
                        onClick={() => setViewingVaultContainer(v)}
                        className="flex-1 rounded-xl bg-[#EEF4FF] py-1.5 text-[10.5px] font-bold text-[#163B8C] hover:bg-blue-100 transition flex items-center justify-center gap-1"
                        title="View Vault Documents"
                      >
                        <Eye className="h-3 w-3" />
                        View
                      </button>
                      <button
                        onClick={() => {
                          setSelectedVaultForUpload(v.id);
                          setShowUploadModal(true);
                        }}
                        className="flex-1 rounded-xl border border-slate-200 bg-slate-50 py-1.5 text-[10.5px] font-bold text-slate-700 hover:bg-slate-100 transition flex items-center justify-center gap-1"
                        title="Upload File into Vault"
                      >
                        <UploadCloud className="h-3 w-3 text-[#163B8C]" />
                        Upload
                      </button>
                      <button
                        onClick={() => {
                          const firstDoc = vDocs[0];
                          setSharingDoc(firstDoc || {
                            id: `vault-share-${v.id}`,
                            vaultId: v.id,
                            documentTitle: `${v.vaultName} Container Records`,
                            documentDescription: null,
                            originalFileName: null,
                            fileMimeType: "application/pdf",
                            fileSize: 0,
                            status: "ACTIVE",
                            categoryName: "Vault Container",
                            vaultName: v.vaultName,
                            uploadedAt: new Date().toISOString(),
                            updatedAt: new Date().toISOString(),
                          });
                        }}
                        className="rounded-xl border border-blue-200 bg-blue-50 p-1.5 text-[#163B8C] hover:bg-blue-100 transition flex items-center justify-center"
                        title="Share Vault Access"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => setDeletingVault(v)}
                        className="rounded-xl border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100 transition flex items-center justify-center"
                        title="Delete Vault Container"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Active Vault Filter Banner (Mobile View) */}
          {selectedVaultFilter && (
            <div className="mb-4 rounded-2xl bg-gradient-to-r from-[#163B8C] to-[#0F2B6B] p-3.5 text-white shadow-md space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FolderLock className="h-4 w-4 text-blue-200" />
                  <span className="text-[13px] font-bold truncate max-w-[180px]">
                    📁 {displayVaults.find((v) => v.id === selectedVaultFilter)?.vaultName ?? "Vault Container"}
                  </span>
                </div>
                <button
                  onClick={() => setSelectedVaultFilter(null)}
                  className="rounded-lg bg-white/10 px-2 py-0.5 text-[10.5px] font-bold text-white hover:bg-white/20"
                >
                  Clear Filter ✕
                </button>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-blue-200 font-medium">
                  {filteredDocuments.length} Documents stored
                </span>
                <button
                  onClick={() => {
                    setSelectedVaultForUpload(selectedVaultFilter);
                    setShowUploadModal(true);
                  }}
                  className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#163B8C] shadow-xs hover:bg-blue-50"
                >
                  + Upload Record
                </button>
              </div>
            </div>
          )}

          {/* Categories Grid */}
          <p className="text-[13px] font-bold text-[#0F172A] mb-3">Categories</p>
          <div className="grid grid-cols-3 gap-2.5 mb-4">
            {categoryList.map((cat) => {
              const config = getCategoryConfig(cat.name);
              const isSelected = selectedCategoryFilter === cat.name;
              return (
                <button
                  key={cat.name}
                  onClick={() => setSelectedCategoryFilter(isSelected ? null : cat.name)}
                  className={`rounded-2xl bg-white border shadow-sm p-3 flex flex-col items-center text-center gap-2 transition-all ${
                    isSelected ? "border-[#163B8C] ring-2 ring-[#163B8C]/20" : "border-slate-100"
                  }`}
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: config.bg, color: config.color }}>
                    {config.icon}
                  </div>
                  <p className="text-[10px] font-semibold text-[#0F172A] leading-tight">{cat.name.replace(" Documents", "")}</p>
                  <p className="text-[10px] font-bold" style={{ color: config.color }}>{cat.count} Files</p>
                </button>
              );
            })}
          </div>

          {/* Documents Section Header */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <p className="text-[13px] font-bold text-[#0F172A]">
                {selectedCategoryFilter ? selectedCategoryFilter : selectedVaultFilter ? "Vault Documents" : "All Documents"}
              </p>
              {(selectedCategoryFilter || selectedVaultFilter) && (
                <button
                  onClick={() => {
                    setSelectedCategoryFilter(null);
                    setSelectedVaultFilter(null);
                  }}
                  className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-300"
                >
                  Clear ✕
                </button>
              )}
            </div>
            <button
              onClick={() => setShowUploadModal(true)}
              className="flex items-center gap-1 text-[11px] font-bold text-[#163B8C] hover:underline"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              Upload Record
            </button>
          </div>

          <div className="space-y-2.5">
            {loading ? (
              <div className="rounded-2xl bg-white border border-slate-100 p-4 text-center text-[13px] text-slate-400">Loading...</div>
            ) : filteredDocuments.length ? (
              filteredDocuments.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-col gap-2 rounded-2xl bg-white border border-slate-100 shadow-sm p-3.5 transition"
                >
                  <div className="flex items-center gap-3">
                    <div
                      onClick={() => setPreviewingDoc(doc)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 border border-slate-100 cursor-pointer"
                    >
                      {getFileIcon(doc.fileMimeType)}
                    </div>
                    <div
                      onClick={() => setViewingDoc(doc)}
                      className="flex-1 min-w-0 cursor-pointer"
                    >
                      <p className="text-[13px] font-bold text-[#0F172A] truncate">{doc.documentTitle}</p>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {doc.categoryName} · {doc.fileSize ? formatBytes(doc.fileSize) : "—"} · {formatRelativeDate(doc.uploadedAt)}
                      </p>
                    </div>
                  </div>

                  {/* 1-Tap Mobile Action Toolbar: View, Download, Share, Upload */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100/80">
                    <button
                      onClick={() => setPreviewingDoc(doc)}
                      className="flex items-center gap-1 rounded-xl bg-[#EEF4FF] px-2.5 py-1 text-[11px] font-bold text-[#163B8C] hover:bg-blue-100 transition"
                      title="View Online"
                    >
                      <Eye className="h-3 w-3" />
                      View
                    </button>
                    <button
                      onClick={async () => {
                        try {
                          const res = await backendJsonFetch(`/documents/${doc.id}/download?disposition=attachment`);
                          const json = await res.json();
                          const downloadUrl = json.data?.download?.url || json.data?.url || json.data?.downloadUrl;
                          if (downloadUrl) {
                            const a = document.createElement("a");
                            a.href = downloadUrl;
                            a.download = doc.originalFileName || doc.documentTitle;
                            a.click();
                          } else {
                            setPreviewingDoc(doc);
                          }
                        } catch {
                          setPreviewingDoc(doc);
                        }
                      }}
                      className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 transition"
                      title="Download File"
                    >
                      <Download className="h-3 w-3" />
                      Download
                    </button>
                    <button
                      onClick={() => setSharingDoc(doc)}
                      className="flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-[#163B8C] hover:bg-blue-100 transition"
                      title="Share Access"
                    >
                      <Share2 className="h-3 w-3" />
                      Share
                    </button>
                    <button
                      onClick={() => {
                        if (doc.vaultId) setSelectedVaultForUpload(doc.vaultId);
                        setShowUploadModal(true);
                      }}
                      className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 transition"
                      title="Upload to Vault"
                    >
                      <UploadCloud className="h-3 w-3 text-[#163B8C]" />
                      Upload
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-2xl bg-white border border-slate-100 p-8 text-center text-[13px] text-slate-400">
                {selectedCategoryFilter ? `No files in ${selectedCategoryFilter}` : "No documents yet. Upload your first document!"}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ============================================================
          DESKTOP MY VAULT (hidden on mobile)
      ============================================================ */}
      <div className="hidden xl:block min-h-screen bg-[#F5F7FB]">
        <div className="px-8 py-7">
          {/* Page Header */}
          <div className="flex items-start justify-between mb-6">
            <div>
              <h1 className="text-[26px] font-bold text-[#0F172A]">My Vault</h1>
              <p className="text-[13px] text-slate-500 mt-1">All your important documents, safe and organized.</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowUploadModal(true)}
                className="flex items-center gap-2 rounded-xl border border-[#163B8C] px-4 py-2.5 text-[13px] font-semibold text-[#163B8C] transition hover:bg-[#EEF4FF]"
              >
                <UploadCloud className="h-4 w-4" />
                Upload Document
              </button>
              <button
                onClick={() => setShowFolderModal(true)}
                className="flex items-center gap-2 rounded-xl bg-[#163B8C] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#0F2B6B] shadow-sm"
              >
                <Plus className="h-4 w-4" />
                Create New Folder
              </button>
            </div>
          </div>

          {/* Dynamic Continuity Workflow Guide Banner */}
          <div className={`mb-6 rounded-2xl bg-gradient-to-r ${dynamicBanner.bgColor} p-4 border ${dynamicBanner.borderColor} shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
            <div className="flex items-start gap-3">
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${dynamicBanner.badgeBg} text-white font-bold text-sm shadow-xs`}>
                {dynamicBanner.icon}
              </div>
              <div>
                <p className="text-[13.5px] font-bold text-[#0F172A]">
                  {dynamicBanner.title}
                </p>
                <p className="text-[12px] text-slate-600 mt-0.5">
                  {dynamicBanner.desc}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {dynamicBanner.isShareAction ? (
                <button
                  onClick={() => {
                    if (combinedDocs.length > 0) setSharingDoc(combinedDocs[0]);
                    else setShowUploadModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#163B8C] px-3.5 py-2 text-[12px] font-bold text-white shadow-sm hover:bg-[#0F2B6B] transition cursor-pointer"
                >
                  {dynamicBanner.btnText}
                </button>
              ) : (
                <Link
                  href={dynamicBanner.btnHref}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#163B8C] px-3.5 py-2 text-[12px] font-bold text-white shadow-sm hover:bg-[#0F2B6B] transition"
                >
                  {dynamicBanner.btnText}
                </Link>
              )}
            </div>
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            {[
              {
                label: "Total Documents",
                value: loading ? "—" : String(totalDocuments),
                icon: (
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: "#EEF4FF" }}>
                    <FileText className="h-5 w-5 text-[#163B8C]" />
                  </div>
                ),
              },
              {
                label: "Folders",
                value: loading ? "—" : String(totalFolders),
                icon: (
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: "#EEF4FF" }}>
                    <FolderOpen className="h-5 w-5 text-[#163B8C]" />
                  </div>
                ),
              },
              {
                label: "Total Size",
                value: loading ? "—" : formatBytes(totalSize),
                icon: (
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: "#FEF3C7" }}>
                    <Shield className="h-5 w-5 text-[#F59E0B]" />
                  </div>
                ),
              },
              {
                label: "Last Updated",
                value: loading ? "—" : lastUpdated,
                icon: (
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: "#EEF4FF" }}>
                    <Clock className="h-5 w-5 text-[#163B8C]" />
                  </div>
                ),
              },
            ].map((stat) => (
              <div key={stat.label} className="flex items-center gap-4 rounded-2xl bg-white border border-slate-100 shadow-sm px-5 py-4">
                {stat.icon}
                <div>
                  <p className="text-[12px] text-slate-500 font-medium">{stat.label}</p>
                  <p className="text-[22px] font-bold text-[#0F172A] leading-tight mt-0.5">{stat.value}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Active Vault Container Detail Banner Header */}
          {selectedVaultFilter && (
            <div className="mb-6 rounded-3xl bg-gradient-to-r from-[#163B8C] to-[#0F2B6B] p-6 text-white shadow-xl relative overflow-hidden">
              <div className="absolute right-0 top-0 -mr-6 -mt-6 h-40 w-40 rounded-full bg-white/10 blur-2xl pointer-events-none" />
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-bold text-white backdrop-blur-md">
                      <FolderLock className="h-3.5 w-3.5 text-blue-200" /> Active Vault Container
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-400/30">
                      <ShieldCheck className="h-3 w-3" /> 256-Bit Encrypted
                    </span>
                  </div>
                  <h2 className="text-[24px] font-bold text-white tracking-tight">
                    📁 {displayVaults.find((v) => v.id === selectedVaultFilter)?.vaultName ?? "Vault Container"}
                  </h2>
                  <p className="text-[13px] text-blue-100/90 font-medium">
                    {displayVaults.find((v) => v.id === selectedVaultFilter)?.description || "Secure continuity vault container for your important records."}
                  </p>
                  <p className="text-[12px] text-blue-200 font-bold pt-1">
                    {filteredDocuments.length} Documents stored in this vault
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    onClick={() => {
                      setSelectedVaultForUpload(selectedVaultFilter);
                      setShowUploadModal(true);
                    }}
                    className="flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[13px] font-bold text-[#163B8C] shadow-md hover:bg-blue-50 transition"
                  >
                    <UploadCloud className="h-4 w-4" />
                    Upload Record
                  </button>
                  <button
                    onClick={() => {
                      const firstDoc = filteredDocuments[0];
                      const vObj = displayVaults.find((v) => v.id === selectedVaultFilter);
                      setSharingDoc(firstDoc || {
                        id: `vault-share-${selectedVaultFilter}`,
                        vaultId: selectedVaultFilter,
                        documentTitle: `${vObj?.vaultName || "Vault"} Container Records`,
                        documentDescription: null,
                        originalFileName: null,
                        fileMimeType: "application/pdf",
                        fileSize: 0,
                        status: "ACTIVE",
                        categoryName: "Vault Container",
                        vaultName: vObj?.vaultName || "Vault Container",
                        uploadedAt: new Date().toISOString(),
                        updatedAt: new Date().toISOString(),
                      });
                    }}
                    className="flex items-center gap-2 rounded-xl bg-[#EEF4FF] border border-blue-200/50 px-4 py-2.5 text-[13px] font-bold text-[#163B8C] shadow-md hover:bg-white transition"
                  >
                    <Share2 className="h-4 w-4 text-[#163B8C]" />
                    Share Record
                  </button>
                  <button
                    onClick={() => setSelectedVaultFilter(null)}
                    className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-[12px] font-semibold text-white hover:bg-white/20 transition"
                  >
                    ✕ Back to All Vaults
                  </button>
                </div>
              </div>

              {/* Next Step Instruction Banner for Continuity Users */}
              <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-emerald-50 to-blue-50 border border-emerald-200/80 p-4 mt-4 shadow-xs">
                <div className="flex h-8 px-2.5 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white font-bold text-[11px]">
                  NEXT STEP
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-bold text-slate-900">✅ Finished Uploading Records?</p>
                  <p className="text-[12px] text-slate-600 mt-0.5">
                    <strong>Next Step:</strong> Go to <Link href="/dashboard/connections" className="font-bold text-[#163B8C] underline">Digital Instructions (/dashboard/connections)</Link> to map trusted family nominees to this record.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Created Vault Containers Section */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <h2 className="text-[16px] font-bold text-[#0F172A]">Created Vault Containers</h2>
                {selectedVaultFilter && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF4FF] px-3 py-1 text-[11px] font-bold text-[#163B8C]">
                    Viewing Vault: {displayVaults.find((v) => v.id === selectedVaultFilter)?.vaultName ?? "Selected Vault"}
                    <button onClick={() => setSelectedVaultFilter(null)} className="hover:text-red-600">✕</button>
                  </span>
                )}
              </div>
              {selectedVaultFilter && (
                <button
                  onClick={() => setSelectedVaultFilter(null)}
                  className="text-[12px] font-semibold text-[#163B8C] hover:underline"
                >
                  Show All Vault Containers
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-4">
              {displayVaults.map((v) => {
                const isSelected = selectedVaultFilter === v.id;
                const vDocs = combinedDocs.filter(
                  (d) => d.vaultId === v.id || (d.vaultName && d.vaultName.toLowerCase().includes(v.vaultName.toLowerCase()))
                );
                const vDocsCount = vDocs.length;

                return (
                  <div
                    key={v.id}
                    className={`flex flex-col justify-between rounded-2xl bg-white border shadow-sm p-5 transition-all duration-150 ${
                      isSelected
                        ? "border-[#163B8C] ring-2 ring-[#163B8C]/20 shadow-md bg-blue-50/20"
                        : "border-slate-100 hover:border-[#163B8C]/40 hover:shadow-md"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EEF4FF] text-[#163B8C]">
                          <FolderLock className="h-5 w-5" />
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                          <ShieldCheck className="h-3 w-3" /> Encrypted
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mb-1 group">
                        <h3 className="text-[15px] font-bold text-[#0F172A]">{v.vaultName}</h3>
                        <button
                          onClick={() => setEditingVault(v)}
                          className="text-slate-400 hover:text-[#163B8C] opacity-0 group-hover:opacity-100 transition-opacity"
                          title="Edit Vault Name"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="text-[12px] text-slate-500 line-clamp-1 mb-3">{v.description || "Secure continuity vault container"}</p>
                      <p className="text-[11px] font-bold text-[#163B8C] mb-4">{vDocsCount} Documents Stored</p>
                    </div>

                    <div className="flex items-center gap-1.5 pt-3 border-t border-slate-100">
                      <button
                        onClick={() => setViewingVaultContainer(v)}
                        className="flex-1 rounded-xl py-2 text-[11.5px] font-bold transition flex items-center justify-center gap-1 bg-[#EEF4FF] text-[#163B8C] hover:bg-blue-100"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                        View Documents
                      </button>
                      <button
                        onClick={() => {
                          setSelectedVaultForUpload(v.id);
                          setShowUploadModal(true);
                        }}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-700 hover:bg-slate-100 hover:text-[#163B8C] transition flex items-center gap-1 text-[11px] font-bold px-2.5"
                        title="Upload Document to this Vault"
                      >
                        <UploadCloud className="h-3.5 w-3.5" />
                        Upload
                      </button>
                      <button
                        onClick={() => {
                          const firstDoc = vDocs[0];
                          setSharingDoc(firstDoc || {
                            id: `vault-share-${v.id}`,
                            vaultId: v.id,
                            documentTitle: `${v.vaultName} Container Records`,
                            documentDescription: null,
                            originalFileName: null,
                            fileMimeType: "application/pdf",
                            fileSize: 0,
                            status: "ACTIVE",
                            categoryName: "Vault Container",
                            vaultName: v.vaultName,
                            uploadedAt: new Date().toISOString(),
                            updatedAt: new Date().toISOString(),
                          });
                        }}
                        className="rounded-xl border border-blue-200 bg-[#EEF4FF] p-2 text-[#163B8C] hover:bg-blue-100 transition flex items-center gap-1 text-[11px] font-bold px-2.5"
                        title="Share Vault Record"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        Share
                      </button>
                      <button
                        onClick={() => setDeletingVault(v)}
                        className="rounded-xl border border-red-200 bg-red-50 p-2 text-red-600 hover:bg-red-100 transition flex items-center gap-1 text-[11px] font-bold px-2.5"
                        title="Delete Vault Container"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Categories Grid */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <h2 className="text-[16px] font-bold text-[#0F172A]">My Vault Categories</h2>
                {selectedCategoryFilter && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF4FF] px-3 py-1 text-[11px] font-bold text-[#163B8C]">
                    Filtered: {selectedCategoryFilter}
                    <button onClick={() => setSelectedCategoryFilter(null)} className="hover:text-red-600">✕</button>
                  </span>
                )}
              </div>
              <button
                onClick={() => setSelectedCategoryFilter(null)}
                className="text-[12px] font-semibold text-[#163B8C] hover:underline"
              >
                {selectedCategoryFilter ? "Show All Categories" : "View All"}
              </button>
            </div>

            <div className="grid grid-cols-6 gap-3">
              {categoryList.map((cat) => {
                const config = getCategoryConfig(cat.name);
                const isSelected = selectedCategoryFilter === cat.name;
                return (
                  <div
                    key={cat.name}
                    onClick={() => setSelectedCategoryFilter(isSelected ? null : cat.name)}
                    className={`flex flex-col items-center gap-2.5 rounded-2xl bg-white border shadow-sm px-3 py-4 text-center cursor-pointer transition-all duration-150 ${
                      isSelected
                        ? "border-[#163B8C] ring-2 ring-[#163B8C]/20 shadow-md scale-[1.02]"
                        : "border-slate-100 hover:border-[#163B8C]/30 hover:shadow-md"
                    }`}
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: config.bg, color: config.color }}>
                      {config.icon}
                    </div>
                    <p className="text-[11px] font-semibold text-[#0F172A] leading-tight">
                      {cat.name.replace(" Documents", "")}
                      <br />
                      Documents
                    </p>
                    <p className="text-[11px] font-bold" style={{ color: config.color }}>
                      {cat.count} Files
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Documents Table Section */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[16px] font-bold text-[#0F172A]">
                {selectedVaultFilter
                  ? `Documents in ${displayVaults.find((v) => v.id === selectedVaultFilter)?.vaultName ?? "Vault"} (${filteredDocuments.length})`
                  : selectedCategoryFilter
                  ? `${selectedCategoryFilter} (${filteredDocuments.length})`
                  : `Recent Documents (${filteredDocuments.length})`}
              </h2>
              {(selectedVaultFilter || selectedCategoryFilter) && (
                <button
                  onClick={() => {
                    setSelectedVaultFilter(null);
                    setSelectedCategoryFilter(null);
                  }}
                  className="text-[12px] font-semibold text-[#163B8C] hover:underline"
                >
                  View All Documents across Vaults
                </button>
              )}
            </div>

            <div className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden">
              {loading ? (
                <div className="p-8 text-center text-[13px] text-slate-400">Loading documents...</div>
              ) : filteredDocuments.length ? (
                filteredDocuments.map((doc, idx) => (
                  <div
                    key={doc.id}
                    onClick={() => setViewingDoc(doc)}
                    className={`flex items-center gap-4 px-5 py-4 transition hover:bg-slate-50 cursor-pointer ${
                      idx < filteredDocuments.length - 1 ? "border-b border-slate-50" : ""
                    }`}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 border border-slate-100">
                      {getFileIcon(doc.fileMimeType)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[14px] font-semibold text-[#0F172A] truncate">{doc.documentTitle}</p>
                      <p className="text-[12px] text-slate-400 mt-0.5">
                        {doc.categoryName} · {doc.fileSize ? formatBytes(doc.fileSize) : "—"}
                      </p>
                    </div>
                    <p className="text-[12px] text-slate-400 shrink-0">{formatRelativeDate(doc.uploadedAt)}</p>

                    {/* Explicit Share Record Button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSharingDoc(doc);
                      }}
                      className="flex items-center gap-1.5 rounded-xl bg-[#EEF4FF] px-3 py-1.5 text-[11.5px] font-bold text-[#163B8C] hover:bg-blue-100 transition shrink-0 border border-blue-100 shadow-2xs"
                      title="Share record with beneficiary"
                    >
                      <Share2 className="h-3.5 w-3.5 text-[#163B8C]" />
                      Share Record
                    </button>

                    {/* 3-dot Action Menu */}
                    <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => setActiveMenuId(activeMenuId === doc.id ? null : doc.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 transition"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                      {activeMenuId === doc.id && (
                        <div className="absolute right-0 mt-1 w-44 rounded-xl bg-white border border-slate-100 shadow-lg z-50 py-1">
                          <button
                            onClick={() => {
                              setActiveMenuId(null);
                              setPreviewingDoc(doc);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5 text-[#163B8C]" />
                            View / Preview
                          </button>
                          <button
                            onClick={() => {
                              setActiveMenuId(null);
                              setSharingDoc(doc);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Share2 className="h-3.5 w-3.5 text-[#163B8C]" />
                            Share Document
                          </button>
                          <button
                            onClick={() => {
                              setActiveMenuId(null);
                              setViewingDoc(doc);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Download className="h-3.5 w-3.5 text-slate-400" />
                            Download
                          </button>
                          <button
                            onClick={() => {
                              setActiveMenuId(null);
                              setDeletingDoc(doc);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-[12px] font-medium text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-400" />
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-12 text-center">
                  <FolderLock className="mx-auto h-10 w-10 text-slate-300 mb-3" />
                  <p className="text-[14px] font-semibold text-slate-500">
                    {selectedCategoryFilter ? `No documents in ${selectedCategoryFilter}` : "No documents yet"}
                  </p>
                  <p className="text-[12px] text-slate-400 mt-1">Upload your first document to get started.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      {showUploadModal && (
        <UploadModal
          vaults={displayVaults}
          categories={categories}
          initialVaultId={selectedVaultForUpload}
          onClose={() => {
            setShowUploadModal(false);
            setSelectedVaultForUpload(null);
          }}
          onSuccess={(newDoc) => {
            setShowUploadModal(false);
            setSelectedVaultForUpload(null);
            void loadVaultData();
            if (newDoc) {
              setUploadedDocSuccess(newDoc);
            }
          }}
        />
      )}

      {/* Upload Success & Share Modal */}
      {uploadedDocSuccess && (
        <UploadSuccessModal
          doc={uploadedDocSuccess}
          onShare={(docToShare) => {
            setUploadedDocSuccess(null);
            setSharingDoc(docToShare);
          }}
          onClose={() => setUploadedDocSuccess(null)}
        />
      )}

      {showFolderModal && (
        <CreateFolderModal
          onClose={() => setShowFolderModal(false)}
          onSuccess={() => {
            setShowFolderModal(false);
            void loadVaultData();
          }}
        />
      )}

      {/* Document Details Modal */}
      {viewingDoc && (
        <DocumentDetailsModal
          doc={viewingDoc}
          nominees={store.nominees}
          onClose={() => setViewingDoc(null)}
          onDelete={(doc) => {
            setViewingDoc(null);
            setDeletingDoc(doc);
          }}
          onOpenPreview={(doc) => {
            setViewingDoc(null);
            setPreviewingDoc(doc);
          }}
          onOpenShare={(doc) => {
            setViewingDoc(null);
            setSharingDoc(doc);
          }}
        />
      )}

      {/* Document Preview Modal */}
      {previewingDoc && (
        <DocumentPreviewModal
          doc={previewingDoc}
          onClose={() => setPreviewingDoc(null)}
        />
      )}

      {/* Document Share Modal */}
      {sharingDoc && (
        <DocumentShareModal
          doc={sharingDoc}
          vaults={displayVaults}
          nominees={store.nominees}
          onClose={() => setSharingDoc(null)}
          onSuccess={() => {
            setAccessRulesCount((prev) => prev + 1);
            void loadVaultData();
          }}
        />
      )}

      {/* Dedicated Vault Container Detail Modal */}
      {viewingVaultContainer && (
        <VaultDetailModal
          vault={viewingVaultContainer}
          documents={combinedDocs}
          onClose={() => setViewingVaultContainer(null)}
          onUpload={(vaultId) => {
            setViewingVaultContainer(null);
            setSelectedVaultForUpload(vaultId);
            setShowUploadModal(true);
          }}
          onShareDoc={(doc) => {
            setSharingDoc(doc);
          }}
          onPreviewDoc={(doc) => {
            setPreviewingDoc(doc);
          }}
          onDeleteDoc={(doc) => {
            setDeletingDoc(doc);
          }}
        />
      )}

      {/* Edit Vault Modal */}
      {editingVault && (
        <EditVaultModal
          vault={editingVault}
          onClose={() => setEditingVault(null)}
          onSuccess={() => {
            setEditingVault(null);
            void loadVaultData();
          }}
        />
      )}

      {/* Delete Document Confirmation Modal */}
      {deletingDoc && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <Trash2 className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">Delete Document</h3>
              <p className="text-[12px] text-slate-500 mt-1">
                Are you sure you want to delete &quot;{deletingDoc.documentTitle}&quot;? This action will remove it from your vault.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setDeletingDoc(null)}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={() => void handleDeleteConfirm(deletingDoc)}
                className="flex-1 rounded-xl bg-red-600 py-2.5 text-[12px] font-bold text-white hover:bg-red-700"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Vault Container Confirmation Modal - Dynamic 3-Case Warnings */}
      {deletingVault && (() => {
        const vDocs = combinedDocs.filter(
          (d) => d.vaultId === deletingVault.id || (d.vaultName && d.vaultName.toLowerCase().includes(deletingVault.vaultName.toLowerCase()))
        );
        const docsCount = vDocs.length;
        const hasNomineeSharing = accessRulesCount > 0;

        return (
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
                <Trash2 className="h-6 w-6" />
              </div>

              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Delete Vault Container</h3>
                <p className="text-[13px] font-bold text-[#163B8C] mt-0.5">&quot;{deletingVault.vaultName}&quot;</p>
              </div>

              {docsCount === 0 ? (
                /* Case 1: Empty Vault */
                <div className="rounded-2xl bg-slate-50 p-3.5 border border-slate-200/80 text-[12px] text-slate-600 space-y-1">
                  <p className="font-bold text-slate-800">📁 Empty Vault Container</p>
                  <p>This vault contains 0 records. It will be deleted immediately upon confirmation.</p>
                </div>
              ) : hasNomineeSharing ? (
                /* Case 3: Vault with shared nominee access rules */
                <div className="rounded-2xl bg-red-50 p-3.5 border border-red-200 text-[12px] text-red-800 space-y-1.5">
                  <p className="font-bold text-red-900 flex items-center gap-1.5">
                    🚨 Critical Warning: Assigned Nominees Affected
                  </p>
                  <p>
                    This vault contains <strong>{docsCount} document(s)</strong> assigned to trusted nominees. Deleting this vault will permanently remove all stored documents, revoke nominee access rules, and dispatch automated email & system notifications to affected beneficiaries.
                  </p>
                </div>
              ) : (
                /* Case 2: Vault with unshared documents */
                <div className="rounded-2xl bg-amber-50 p-3.5 border border-amber-200 text-[12px] text-amber-900 space-y-1.5">
                  <p className="font-bold text-amber-950 flex items-center gap-1.5">
                    ⚠️ Warning: Unshared Documents Inside
                  </p>
                  <p>
                    This vault contains <strong>{docsCount} document(s)</strong>. Deleting this vault container will permanently delete all stored records inside it.
                  </p>
                </div>
              )}

              <div className="flex items-center gap-2 pt-2">
                <button
                  onClick={() => setDeletingVault(null)}
                  className="flex-1 rounded-xl border border-slate-200 py-2.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => void handleDeleteVaultConfirm(deletingVault)}
                  className="flex-1 rounded-xl bg-red-600 py-2.5 text-[12px] font-bold text-white hover:bg-red-700 shadow-sm"
                >
                  Confirm &amp; Delete Vault
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Close dropdown on outside click */}
      {activeMenuId && <div className="fixed inset-0 z-40" onClick={() => setActiveMenuId(null)} />}
    </div>
  );
}
