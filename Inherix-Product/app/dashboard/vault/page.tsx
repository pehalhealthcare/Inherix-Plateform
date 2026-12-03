"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  FolderLock,
  FolderOpen,
  FolderPlus,
  Lock,
  Plus,
  Shield,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";

import { backendJsonFetch } from "@/lib/auth-state";
import { formatBytes, formatRelativeDate } from "@/lib/records";

type Vault = {
  id: string;
  vaultName: string;
  description: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export default function CreateVaultProfilePage() {
  const [vaults, setVaults] = useState<Vault[]>([]);
  const [loading, setLoading] = useState(true);

  // Form states
  const [vaultName, setVaultName] = useState("");
  const [description, setDescription] = useState("");
  const [securityLevel, setSecurityLevel] = useState("ENCRYPTED_STANDARD");
  const [accessPolicy, setAccessPolicy] = useState("OWNER_ONLY");
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function loadVaults() {
    try {
      const response = await backendJsonFetch("/vaults");
      const json = await response.json();
      if (response.ok) {
        setVaults(json.data?.vaults ?? []);
      }
    } catch {
      // silently catch
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadVaults();
  }, []);

  async function handleCreateVault(e: React.FormEvent) {
    e.preventDefault();
    if (!vaultName.trim()) {
      setMessage({ type: "error", text: "Vault name is required." });
      return;
    }
    setCreating(true);
    setMessage(null);
    try {
      const response = await backendJsonFetch("/vaults", {
        method: "POST",
        body: JSON.stringify({ vaultName, description: description || null }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message ?? "Failed to create vault.");
      setMessage({ type: "success", text: `Vault "${vaultName}" created successfully!` });
      setVaultName("");
      setDescription("");
      void loadVaults();
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Creation failed." });
    } finally {
      setCreating(false);
    }
  }

  return (
    <div>
      {/* ============================================================
          MOBILE CREATE VAULT PROFILE (hidden on xl+)
      ============================================================ */}
      <div className="xl:hidden min-h-screen bg-[#F5F7FB] pb-28">
        <div className="px-4 pt-4">
          <h1 className="text-[20px] font-bold text-[#0F172A] mb-1">Create Vault Profile</h1>
          <p className="text-[12px] text-slate-500 mb-3">Add a private continuity container before uploading records.</p>

          {/* Continuity Setup Guide Banner (Mobile) */}
          <div className="mb-4 rounded-2xl bg-gradient-to-r from-[#EEF4FF] via-blue-50 to-[#F5F7FB] p-3.5 border border-blue-200/80 shadow-xs space-y-2.5">
            <div className="flex items-start gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#163B8C] text-white font-bold text-xs shadow-xs">
                💡
              </div>
              <div>
                <p className="text-[13px] font-bold text-[#0F172A]">
                  Continuity Setup Guide (Step 1 of 5): Create Vault Container
                </p>
                <p className="text-[11.5px] text-slate-600 mt-0.5">
                  Create your continuity container below. Once created, proceed to <strong className="text-[#163B8C]">Step 2: Add Beneficiaries</strong> to designate trusted contacts.
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/family"
              className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#163B8C] py-2 text-[12px] font-bold text-white shadow-sm hover:bg-[#0F2B6B] transition text-center"
            >
              Go to Beneficiaries (Step 2) ➔
            </Link>
          </div>

          {/* Form Card */}
          <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-4 mb-4">
            <h2 className="text-[14px] font-bold text-[#0F172A] mb-3">New Vault Container</h2>
            <form onSubmit={handleCreateVault} className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Vault Name *</label>
                <input
                  value={vaultName}
                  onChange={(e) => setVaultName(e.target.value)}
                  placeholder="e.g. Primary Continuity Vault"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-[12px] outline-none focus:border-[#163B8C]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Purpose / Description</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="Encrypted space for family continuity records"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-[12px] outline-none focus:border-[#163B8C] resize-none"
                />
              </div>

              {/* Inline Action Alerts directly above Submit button */}
              {message && message.type === "success" && (
                <div className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 p-3.5 text-white shadow-sm space-y-2">
                  <p className="text-[13px] font-bold">🎉 {message.text}</p>
                  <p className="text-[11.5px] text-emerald-100">NEXT STEP (Step 2 of 5): Add Beneficiaries (Nominees) to receive document access.</p>
                  <Link
                    href="/dashboard/family"
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-[11.5px] font-bold text-[#163B8C]"
                  >
                    Go to Beneficiaries (Step 2) ➔
                  </Link>
                </div>
              )}
              {message && message.type === "error" && (
                <div className="rounded-xl bg-red-50 p-3 text-[12px] font-semibold text-red-700 border border-red-200">
                  {message.text}
                </div>
              )}

              <button
                type="submit"
                disabled={creating}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#163B8C] py-2.5 text-[13px] font-semibold text-white hover:bg-[#0F2B6B] transition disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {creating ? "Creating..." : "Create Vault Container"}
              </button>
            </form>
          </div>

          {/* Existing Vaults */}
          <p className="text-[13px] font-bold text-[#0F172A] mb-3">Active Vault Containers</p>
          {loading ? (
            <div className="rounded-2xl bg-white border border-slate-100 p-4 text-center text-[12px] text-slate-400">Loading vaults...</div>
          ) : vaults.length ? (
            <div className="space-y-2">
              {vaults.map((v) => (
                <div key={v.id} className="flex items-center gap-3 rounded-2xl bg-white border border-slate-100 shadow-sm p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF4FF] text-[#163B8C]">
                    <FolderLock className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold text-[#0F172A] truncate">{v.vaultName}</p>
                    <p className="text-[11px] text-slate-400 truncate">{v.description ?? "No description"}</p>
                  </div>
                  <Link href="/dashboard/records" className="text-[11px] font-semibold text-[#163B8C] border border-[#163B8C] rounded-lg px-2.5 py-1">View</Link>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-slate-100 p-6 text-center text-[12px] text-slate-400">No vault containers created yet.</div>
          )}
        </div>
      </div>

      {/* ============================================================
          DESKTOP CREATE VAULT PROFILE (hidden on mobile)
      ============================================================ */}
      <div className="hidden xl:block bg-[#F5F7FB] min-h-screen">
        <div className="px-8 py-7">
          {/* Header */}
          <div className="flex items-start justify-between mb-6">
            <div>
              <h1 className="text-[26px] font-bold text-[#0F172A] flex items-center gap-2">
                Create Vault Profile
                <span className="text-[24px]">🔒</span>
              </h1>
              <p className="text-[13px] text-slate-500 mt-1">Add a private continuity container before uploading records.</p>
            </div>
            <Link
              href="/dashboard/records"
              className="flex items-center gap-2 rounded-xl bg-[#163B8C] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#0F2B6B] transition shadow-sm"
            >
              <FolderOpen className="h-4 w-4" />
              Go to My Vault
            </Link>
          </div>

          {/* Continuity Setup Guide Banner */}
          <div className="mb-6 rounded-2xl bg-gradient-to-r from-[#EEF4FF] via-blue-50 to-[#F5F7FB] p-4 border border-blue-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#163B8C] text-white font-bold text-sm shadow-xs">
                💡
              </div>
              <div>
                <p className="text-[13.5px] font-bold text-[#0F172A]">
                  Continuity Setup Guide (Step 1 of 5): Create Vault Container
                </p>
                <p className="text-[12px] text-slate-600 mt-0.5">
                  Create your continuity container below. Once created, proceed to <strong className="text-[#163B8C]">Step 2: Add Beneficiaries</strong> to designate your trusted contacts.
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/family"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#163B8C] px-3.5 py-2 text-[12px] font-bold text-white shadow-sm hover:bg-[#0F2B6B] transition shrink-0"
            >
              Go to Beneficiaries (Step 2) ➔
            </Link>
          </div>

          <div className="grid grid-cols-[1fr_360px] gap-6">
            {/* LEFT COLUMN: Form */}
            <div className="space-y-6">
              <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-6">
                <div className="flex items-center gap-3 mb-5 pb-4 border-b border-slate-50">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF4FF] text-[#163B8C]">
                    <FolderPlus className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-[16px] font-bold text-[#0F172A]">Create New Vault Container</h2>
                    <p className="text-[12px] text-slate-400 mt-0.5">Containers keep your continuity files organized by category and access policy.</p>
                  </div>
                </div>

                <form onSubmit={handleCreateVault} className="space-y-4">
                  <div>
                    <label className="block text-[12px] font-bold text-[#0F172A] mb-1.5">Vault Name *</label>
                    <input
                      value={vaultName}
                      onChange={(e) => setVaultName(e.target.value)}
                      placeholder="e.g. Primary Continuity Vault"
                      className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 text-[13px] outline-none focus:border-[#163B8C] focus:bg-white transition"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] font-bold text-[#0F172A] mb-1.5">Purpose / Description</label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={3}
                      placeholder="Encrypted space for family continuity records, medical records, financial assets..."
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-[13px] outline-none focus:border-[#163B8C] focus:bg-white transition resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[12px] font-bold text-[#0F172A] mb-1.5">Security Encryption Level</label>
                      <select
                        value={securityLevel}
                        onChange={(e) => setSecurityLevel(e.target.value)}
                        className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-[13px] outline-none focus:border-[#163B8C]"
                      >
                        <option value="ENCRYPTED_STANDARD">AES-256 (Standard Encrypted)</option>
                        <option value="ENCRYPTED_HIGH">AES-256 + Zero Knowledge</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[12px] font-bold text-[#0F172A] mb-1.5">Default Access Policy</label>
                      <select
                        value={accessPolicy}
                        onChange={(e) => setAccessPolicy(e.target.value)}
                        className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-[13px] outline-none focus:border-[#163B8C]"
                      >
                        <option value="OWNER_ONLY">Owner Only (Default Locked)</option>
                        <option value="NOMINEE_BY_TRIGGER">Nominee (Controlled Release)</option>
                      </select>
                    </div>
                  </div>

                  {/* Inline Action Alerts directly above Submit button */}
                  {message && message.type === "success" && (
                    <div className="rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 p-4 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20 text-white text-lg font-bold">
                          🎉
                        </div>
                        <div>
                          <p className="text-[14px] font-bold">
                            {message.text}
                          </p>
                          <p className="text-[12.5px] text-emerald-100 mt-0.5 font-medium">
                            NEXT STEP (Step 2 of 5): Add Beneficiaries (Nominees) to receive document access.
                          </p>
                        </div>
                      </div>
                      <Link
                        href="/dashboard/family"
                        className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-[12.5px] font-bold text-[#163B8C] shadow-sm hover:bg-emerald-50 transition shrink-0"
                      >
                        Go to Beneficiaries (Step 2) ➔
                      </Link>
                    </div>
                  )}

                  {message && message.type === "error" && (
                    <div className="rounded-xl bg-red-50 p-3 text-[13px] font-semibold text-red-700 border border-red-200">
                      {message.text}
                    </div>
                  )}

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={creating}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#163B8C] py-3 text-[14px] font-bold text-white transition hover:bg-[#0F2B6B] disabled:opacity-60 shadow-sm"
                    >
                      <Plus className="h-4 w-4" />
                      {creating ? "Creating Vault..." : "+ Create Vault Container"}
                    </button>
                  </div>
                </form>
              </div>

              {/* Security features */}
              <div className="grid grid-cols-3 gap-4">
                {[
                  { title: "Signed Access Only", desc: "No public URLs. All files require temporary signed access tokens.", icon: <Lock className="h-5 w-5 text-[#163B8C]" /> },
                  { title: "Zero Database Exposure", desc: "Raw file contents are never stored in the database.", icon: <Shield className="h-5 w-5 text-[#10B981]" /> },
                  { title: "Full Audit Logging", desc: "Every view, download and rule update is recorded in audit history.", icon: <ShieldCheck className="h-5 w-5 text-[#7C3AED]" /> },
                ].map((feat) => (
                  <div key={feat.title} className="rounded-2xl bg-white border border-slate-100 shadow-sm p-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 mb-3">
                      {feat.icon}
                    </div>
                    <p className="text-[13px] font-bold text-[#0F172A]">{feat.title}</p>
                    <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{feat.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* RIGHT COLUMN: Active Vaults List */}
            <div className="space-y-4">
              <div className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-5 py-4 border-b border-slate-50">
                  <h2 className="text-[15px] font-bold text-[#0F172A]">Active Vault Containers</h2>
                  <span className="text-[11px] font-bold text-[#163B8C] bg-[#EEF4FF] px-2.5 py-0.5 rounded-full">
                    {vaults.length} Vault{vaults.length !== 1 ? "s" : ""}
                  </span>
                </div>

                {loading ? (
                  <div className="p-6 text-center text-[13px] text-slate-400">Loading containers...</div>
                ) : vaults.length ? (
                  vaults.map((v, idx) => (
                    <div key={v.id} className={`flex items-center gap-3 px-5 py-4 ${idx < vaults.length - 1 ? "border-b border-slate-50" : ""}`}>
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF4FF] text-[#163B8C]">
                        <FolderLock className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-bold text-[#0F172A] truncate">{v.vaultName}</p>
                        <p className="text-[11px] text-slate-400 truncate">{v.description ?? "No description"}</p>
                      </div>
                      <Link href="/dashboard/records" className="text-[12px] font-semibold text-[#163B8C] hover:underline shrink-0">
                        Open Vault
                      </Link>
                    </div>
                  ))
                ) : (
                  <div className="p-8 text-center">
                    <FolderLock className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                    <p className="text-[13px] font-semibold text-slate-500">No vault containers yet</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Use the form on the left to create your first container.</p>
                  </div>
                )}
              </div>

              {/* Promo Banner */}
              <div className="rounded-2xl bg-gradient-to-br from-[#EEF4FF] to-[#F5F0FF] border border-[#E0EAFF] p-5">
                <div className="flex items-center gap-3 mb-2">
                  <Sparkles className="h-5 w-5 text-[#163B8C]" />
                  <p className="text-[14px] font-bold text-[#0F172A]">Need help organizing?</p>
                </div>
                <p className="text-[12px] text-slate-500 leading-relaxed mb-3">
                  Upload records by category: Identity, Financial, Property, Legal & Health.
                </p>
                <Link href="/dashboard/records" className="flex items-center justify-center gap-1.5 rounded-xl bg-[#163B8C] py-2.5 text-[12px] font-semibold text-white hover:bg-[#0F2B6B] transition">
                  Upload Records Now
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
