"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  Coins,
  CreditCard,
  Eye,
  FileText,
  Gavel,
  Globe,
  Home,
  Key,
  LayoutGrid,
  Lock,
  Plus,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  User,
  Users,
} from "lucide-react";

import { useRecordsStore } from "@/components/dashboard/RecordsProvider";
import { formatBytes, formatRelativeDate } from "@/lib/records";
import { backendJsonFetch } from "@/lib/auth-state";
import { DocumentPreviewModal, type DocumentItem } from "@/components/dashboard/DocumentPreviewModal";

type AssetTab = "all" | "financial" | "property" | "intellectual" | "legal";

export default function DigitalAssetsTasksPage() {
  const { records, vaults, nominees, accessRules, dashboardStats } = useRecordsStore();
  const [activeTab, setActiveTab] = useState<AssetTab>("all");
  const [apiDocs, setApiDocs] = useState<DocumentItem[]>([]);
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);

  useEffect(() => {
    async function fetchDocs() {
      try {
        const res = await backendJsonFetch("/documents");
        if (res.ok) {
          const json = await res.json();
          const docs = (json.data?.documents ?? []) as DocumentItem[];
          setApiDocs(docs);
        }
      } catch {
        // Silently fallback to store records
      }
    }
    void fetchDocs();
  }, []);

  const activeRecords = useMemo(() => {
    const list: any[] = [...records.filter((r) => !r.softDeleted)];
    for (const d of apiDocs) {
      if (!list.some((r) => r.id === d.id)) {
        list.push({
          id: d.id,
          title: d.documentTitle,
          documentTitle: d.documentTitle,
          description: d.documentDescription,
          fileName: d.originalFileName,
          originalFileName: d.originalFileName,
          fileType: d.fileMimeType || "application/pdf",
          fileMimeType: d.fileMimeType || "application/pdf",
          fileSize: d.fileSize || 1024,
          status: d.status || "ACTIVE",
          categorySlug: d.categoryName || "Business Records",
          categoryName: d.categoryName || "Business Records",
          uploadedAt: d.uploadedAt,
          updatedAt: d.updatedAt,
        });
      }
    }
    return list;
  }, [records, apiDocs]);

  const verifiedNominees = useMemo(() => nominees.filter((n) => n.status === "ACTIVE"), [nominees]);
  const activeRules = useMemo(() => accessRules.filter((r) => (r as any).status === "ACTIVE" || (r as any).isActive), [accessRules]);

  // Asset Categories derived from records
  const financialRecords = activeRecords.filter((r) => (r.categorySlug || "").toLowerCase().includes("financial") || (r.categoryName || "").toLowerCase().includes("financial"));
  const propertyRecords = activeRecords.filter((r) => (r.categorySlug || "").toLowerCase().includes("property") || (r.categorySlug || "").toLowerCase().includes("asset") || (r.categoryName || "").toLowerCase().includes("property"));
  const legalRecords = activeRecords.filter((r) => (r.categorySlug || "").toLowerCase().includes("legal") || (r.categoryName || "").toLowerCase().includes("legal"));
  const identityRecords = activeRecords.filter((r) => (r.categorySlug || "").toLowerCase().includes("personal") || (r.categorySlug || "").toLowerCase().includes("identity") || (r.categoryName || "").toLowerCase().includes("identity"));

  const filteredRecords = useMemo(() => {
    if (activeTab === "financial") return financialRecords;
    if (activeTab === "property") return propertyRecords;
    if (activeTab === "legal") return legalRecords;
    if (activeTab === "intellectual") return identityRecords;
    return activeRecords;
  }, [activeTab, activeRecords, financialRecords, propertyRecords, legalRecords, identityRecords]);

  const coveragePercent = activeRecords.length > 0 ? Math.min(100, Math.round((activeRules.length / activeRecords.length) * 100)) : 0;

  const tasksList = [
    { title: "Assign Nominees to Financial Assets", desc: "Map your bank and investment records to verified family nominees.", done: financialRecords.some((r) => activeRules.some((ar) => ar.documentId === r.id)), href: "/dashboard/connections" },
    { title: "Upload Property Documents", desc: "Add land deeds, house ownership papers, and registration files.", done: propertyRecords.length > 0, href: "/dashboard/records" },
    { title: "Set Emergency Access Trigger", desc: "Define inactivity period to automatically grant access in an emergency.", done: (dashboardStats?.activeRulesCount ?? 0) > 0, href: "/dashboard/emergency" },
    { title: "Complete Profile Information", desc: "Verify email and mobile details for multi-channel notifications.", done: true, href: "/dashboard/profile" },
  ];

  return (
    <div>
      {/* ============================================================
          MOBILE MY DIGITAL ASSETS (hidden on xl+)
      ============================================================ */}
      <div className="xl:hidden min-h-screen bg-[#F5F7FB] pb-28">
        <div className="px-4 pt-4">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-[20px] font-bold text-[#0F172A]">My Digital Assets</h1>
            <Link href="/dashboard/records" className="flex items-center gap-1.5 rounded-xl bg-[#163B8C] px-3 py-2 text-[12px] font-semibold text-white">
              <Plus className="h-3.5 w-3.5" /> Add Asset
            </Link>
          </div>

          {/* Continuity Step Guidance Banner (Mobile) */}
          <div className="mb-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-[#F5F7FB] p-3.5 border border-emerald-200/80 shadow-xs space-y-2.5">
            <div className="flex items-start gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white font-bold text-xs shadow-xs">
                ✨
              </div>
              <div>
                <p className="text-[13px] font-bold text-[#0F172A]">Step 4 of 5 Completed: Reviewing Digital Assets</p>
                <p className="text-[11.5px] text-slate-600 mt-0.5">
                  All uploaded assets are categorized here. Proceed to <strong className="text-[#163B8C]">Step 5: Digital Instructions</strong> to check access rules &amp; live nominee status!
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/connections"
              className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#163B8C] py-2 text-[12px] font-bold text-white shadow-sm hover:bg-[#0F2B6B] transition text-center"
            >
              Digital Instructions (Step 5) ➔
            </Link>
          </div>

          {/* Stats Card */}
          <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-4 mb-4">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Digital Assets</p>
            <p className="text-[32px] font-bold text-[#0F172A] leading-none mt-1">{activeRecords.length}</p>
            <p className="text-[11px] text-slate-400 mt-1">{coveragePercent}% assigned to access rules</p>
          </div>

          {/* Category Tabs */}
          <div className="flex gap-1 mb-4 overflow-x-auto pb-1">
            {[
              { key: "all", label: "All Assets", count: activeRecords.length },
              { key: "financial", label: "Financial", count: financialRecords.length },
              { key: "property", label: "Property", count: propertyRecords.length },
              { key: "legal", label: "Legal", count: legalRecords.length },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as AssetTab)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-semibold transition ${activeTab === tab.key ? "bg-[#163B8C] text-white" : "bg-white border border-slate-200 text-slate-600"}`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>

          {/* Asset List */}
          {filteredRecords.length ? (
            <div className="space-y-2 mb-4">
              {filteredRecords.map((r) => (
                <div key={r.id} className="flex items-center gap-3 rounded-2xl bg-white border border-slate-100 shadow-sm px-4 py-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF4FF] text-[#163B8C]">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold text-[#0F172A] truncate">{r.title ?? (r as any).documentTitle}</p>
                    <p className="text-[11px] text-slate-400 truncate">{(r.categorySlug ?? (r as any).categoryName ?? "").replace(/-/g, " ")} · {r.fileSize ? formatBytes(r.fileSize) : "—"}</p>
                  </div>
                  <button
                    onClick={() => {
                      const docToPreview: DocumentItem = {
                        id: r.id,
                        documentTitle: r.title || (r as any).documentTitle || "Digital Asset Document",
                        documentDescription: r.description || null,
                        originalFileName: r.fileName || (r as any).originalFileName || null,
                        fileMimeType: r.fileType || (r as any).fileMimeType || "application/pdf",
                        fileSize: r.fileSize || 1024,
                        status: r.status || "ACTIVE",
                        categoryName: ((r as any).categoryName || r.categorySlug || "Business Records").replace(/-/g, " "),
                        vaultName: "Primary Vault",
                        uploadedAt: r.uploadedAt || new Date().toISOString(),
                        updatedAt: r.updatedAt || new Date().toISOString(),
                      };
                      setPreviewDoc(docToPreview);
                    }}
                    className="shrink-0 text-[11px] font-bold text-[#163B8C] bg-[#EEF4FF] px-2.5 py-1 rounded-xl border border-blue-200/60 flex items-center gap-1"
                  >
                    <Eye className="h-3 w-3" />
                    View
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-slate-100 p-8 text-center text-[12px] text-slate-400 mb-4">
              No digital assets in this category yet.
            </div>
          )}

          {/* Action Tasks */}
          <p className="text-[13px] font-bold text-[#0F172A] mb-3">Asset Protection Tasks</p>
          <div className="space-y-2">
            {tasksList.map((task) => (
              <Link key={task.title} href={task.href} className="flex items-center gap-3 rounded-2xl bg-white border border-slate-100 shadow-sm px-4 py-3 active:bg-slate-50">
                <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${task.done ? "bg-[#D1FAE5] text-[#10B981]" : "bg-amber-50 text-amber-500"}`}>
                  {task.done ? "✓" : "!"}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-semibold text-[#0F172A] truncate">{task.title}</p>
                  <p className="text-[10px] text-slate-400 truncate">{task.desc}</p>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-300 shrink-0" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* ============================================================
          DESKTOP MY DIGITAL ASSETS (hidden on mobile)
      ============================================================ */}
      <div className="hidden xl:block bg-[#F5F7FB] min-h-screen">
        <div className="px-8 py-7">
          {/* Header */}
          <div className="flex items-start justify-between mb-6">
            <div>
              <h1 className="text-[26px] font-bold text-[#0F172A] flex items-center gap-2">
                My Digital Assets
                <span className="text-[24px]">💼</span>
              </h1>
              <p className="text-[13px] text-slate-500 mt-1">Track, organize and protect your digital assets and continuity tasks.</p>
            </div>
            <Link
              href="/dashboard/records"
              className="flex items-center gap-2 rounded-xl bg-[#163B8C] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#0F2B6B] transition shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Add Digital Asset
            </Link>
          </div>

          {/* Continuity Step Guidance Banner */}
          <div className="mb-6 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-[#F5F7FB] p-4 border border-emerald-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white font-bold text-sm shadow-xs">
                ✨
              </div>
              <div>
                <p className="text-[13.5px] font-bold text-[#0F172A]">
                  Step 4 of 5 Completed: Reviewing Digital Assets
                </p>
                <p className="text-[12px] text-slate-600 mt-0.5">
                  All uploaded assets are categorized here. Proceed to <strong className="text-[#163B8C]">Step 5: Digital Instructions</strong> to check access rules & live nominee verification status.
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/connections"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#163B8C] px-3.5 py-2 text-[12px] font-bold text-white shadow-sm hover:bg-[#0F2B6B] transition shrink-0"
            >
              Digital Instructions (Step 5) ➔
            </Link>
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            {[
              { label: "Total Digital Assets", value: activeRecords.length, sub: `${vaults.length} vaults`, icon: <LayoutGrid className="h-6 w-6 text-[#163B8C]" />, bg: "#EEF4FF" },
              { label: "Rule Coverage", value: `${coveragePercent}%`, sub: `${activeRules.length} assigned rules`, icon: <ShieldCheck className="h-6 w-6 text-[#10B981]" />, bg: "#D1FAE5" },
              { label: "Asset Categories", value: "6 Categories", sub: "Identity, Financial, Legal...", icon: <Briefcase className="h-6 w-6 text-[#F59E0B]" />, bg: "#FEF3C7" },
              { label: "Pending Tasks", value: tasksList.filter((t) => !t.done).length, sub: "Action required", icon: <Clock className="h-6 w-6 text-[#7C3AED]" />, bg: "#EDE9FE" },
            ].map((stat) => (
              <div key={stat.label} className="flex items-center gap-4 rounded-2xl bg-white border border-slate-100 shadow-sm px-5 py-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ background: stat.bg }}>
                  {stat.icon}
                </div>
                <div>
                  <p className="text-[12px] text-slate-500 font-medium leading-tight">{stat.label}</p>
                  <p className="text-[22px] font-bold text-[#0F172A] leading-none mt-0.5">{stat.value}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{stat.sub}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-[1fr_360px] gap-6">
            {/* LEFT COLUMN: Assets List */}
            <div className="space-y-4">
              {/* Category Filter Tabs */}
              <div className="flex items-center gap-2">
                {[
                  { key: "all", label: "All Assets", count: activeRecords.length },
                  { key: "financial", label: "Financial", count: financialRecords.length },
                  { key: "property", label: "Property & Vehicles", count: propertyRecords.length },
                  { key: "legal", label: "Legal & Credentials", count: legalRecords.length },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key as AssetTab)}
                    className={`rounded-full px-4 py-2 text-[12px] font-semibold transition ${
                      activeTab === tab.key
                        ? "bg-[#163B8C] text-white"
                        : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </button>
                ))}
              </div>

              {/* Assets Table/List */}
              <div className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-50">
                  <h2 className="text-[15px] font-bold text-[#0F172A]">Asset Directory</h2>
                  <Link href="/dashboard/records" className="text-[12px] font-semibold text-[#163B8C] hover:underline">Manage Records</Link>
                </div>

                {filteredRecords.length ? (
                  filteredRecords.map((item, idx) => (
                    <div key={item.id} className={`flex items-center gap-4 px-6 py-4 hover:bg-slate-50/50 transition ${idx < filteredRecords.length - 1 ? "border-b border-slate-50" : ""}`}>
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF4FF] text-[#163B8C]">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-semibold text-[#0F172A] truncate">{item.title ?? (item as any).documentTitle}</p>
                        <p className="text-[12px] text-slate-400 mt-0.5">{(item.categorySlug ?? (item as any).categoryName ?? "").replace(/-/g, " ")} · {item.fileSize ? formatBytes(item.fileSize) : "—"}</p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-600">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Protected
                      </span>
                      <button
                        onClick={() => {
                          const docToPreview: DocumentItem = {
                            id: item.id,
                            documentTitle: item.title || (item as any).documentTitle || "Digital Asset Document",
                            documentDescription: item.description || null,
                            originalFileName: item.fileName || (item as any).originalFileName || null,
                            fileMimeType: item.fileType || (item as any).fileMimeType || "application/pdf",
                            fileSize: item.fileSize || 1024,
                            status: item.status || "ACTIVE",
                            categoryName: ((item as any).categoryName || item.categorySlug || "Business Records").replace(/-/g, " "),
                            vaultName: "Primary Vault",
                            uploadedAt: item.uploadedAt || new Date().toISOString(),
                            updatedAt: item.updatedAt || new Date().toISOString(),
                          };
                          setPreviewDoc(docToPreview);
                        }}
                        className="text-[12px] font-bold text-[#163B8C] hover:underline shrink-0 flex items-center gap-1 cursor-pointer bg-[#EEF4FF] px-3 py-1.5 rounded-xl border border-blue-200/60 transition hover:bg-blue-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="p-12 text-center">
                    <Briefcase className="mx-auto h-10 w-10 text-slate-300 mb-3" />
                    <p className="text-[14px] font-semibold text-slate-600">No assets in this category</p>
                    <p className="text-[12px] text-slate-400 mt-1">Upload records to protect your digital assets.</p>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: Tasks Checklist */}
            <div className="space-y-4">
              <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-[15px] font-bold text-[#0F172A]">Protection Tasks</h2>
                  <span className="text-[11px] font-bold text-[#163B8C] bg-[#EEF4FF] px-2.5 py-0.5 rounded-full">
                    {tasksList.filter((t) => t.done).length}/{tasksList.length} Done
                  </span>
                </div>
                <div className="space-y-3">
                  {tasksList.map((t) => (
                    <Link key={t.title} href={t.href} className="flex items-start gap-3 rounded-xl p-2.5 hover:bg-slate-50 transition">
                      <div className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${t.done ? "bg-[#D1FAE5] text-[#10B981]" : "bg-amber-50 text-amber-500"}`}>
                        {t.done ? "✓" : "!"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-[12px] font-bold ${t.done ? "text-slate-500 line-through" : "text-[#0F172A]"}`}>{t.title}</p>
                        <p className="text-[11px] text-slate-400 leading-snug">{t.desc}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Security Promo */}
              <div className="rounded-2xl bg-gradient-to-br from-[#EEF4FF] to-[#F5F0FF] border border-[#E0EAFF] p-5">
                <div className="flex items-center gap-3 mb-2">
                  <ShieldCheck className="h-5 w-5 text-[#163B8C]" />
                  <p className="text-[14px] font-bold text-[#0F172A]">Asset Security Guaranteed</p>
                </div>
                <p className="text-[12px] text-slate-500 leading-relaxed mb-3">
                  All digital assets are encrypted and backed by audit trails.
                </p>
                <Link href="/dashboard/connections" className="flex items-center justify-center gap-1.5 rounded-xl bg-[#163B8C] py-2.5 text-[12px] font-semibold text-white hover:bg-[#0F2B6B] transition">
                  Assign Access Rules
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* Document Previewer Modal */}
      {previewDoc && (
        <DocumentPreviewModal
          doc={previewDoc}
          onClose={() => setPreviewDoc(null)}
        />
      )}
    </div>
  );
}
