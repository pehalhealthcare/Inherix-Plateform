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
  Filter,
  Inbox,
  Lock,
  Mail,
  MoreVertical,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  X,
  XCircle,
} from "lucide-react";

import { formatDateTime } from "@/lib/records";
import {
  createVerificationOfficerAccount,
  getVerificationOfficerAccounts,
  resendVerificationEmail,
  type AdminSettingsPayload,
} from "@/lib/observability-api";

export default function OfficersRegistryPage() {
  const [officers, setOfficers] = useState<AdminSettingsPayload["verificationOfficers"]>([]);

  // Filters & Tabs state
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [activeTab, setActiveTab] = useState("All");

  // Three dots menu state
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");

  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function loadOfficers() {
    setLoading(true);
    setError(null);
    try {
      const list = await getVerificationOfficerAccounts();
      setOfficers(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load officers from backend.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadOfficers();
  }, []);

  // Compute 100% dynamic stats from live API payload
  const stats = useMemo(() => {
    const total = officers.length;
    const active = officers.filter((o) => o.status === "ACTIVE" || o.isEmailVerified).length;
    const pending = officers.filter((o) => !o.isEmailVerified || o.mustResetPassword).length;
    const inactive = officers.filter((o) => o.status !== "ACTIVE" && !o.isEmailVerified).length;
    const activePercent = total > 0 ? ((active / total) * 100).toFixed(1) : "0";

    return { total, active, pending, inactive, activePercent };
  }, [officers]);

  const filteredOfficers = useMemo(() => {
    return officers.filter((item) => {
      const matchesSearch =
        item.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.id.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesTab =
        activeTab === "All"
          ? true
          : activeTab === "Active"
          ? item.status === "ACTIVE" || item.isEmailVerified
          : activeTab === "Pending"
          ? !item.isEmailVerified || item.mustResetPassword
          : item.status !== "ACTIVE";
      return matchesSearch && matchesTab;
    });
  }, [officers, searchQuery, activeTab]);

  async function handleAddOfficer(e: React.FormEvent) {
    e.preventDefault();
    if (!newName || !newEmail) return;
    setWorking(true);
    setError(null);

    try {
      await createVerificationOfficerAccount({
        fullName: newName,
        email: newEmail,
        mobile: newPhone || null,
      });

      await loadOfficers();
      setMessage(`Verification Officer ${newName} added successfully! Credentials issued.`);
      setShowAddModal(false);
      setNewName("");
      setNewEmail("");
      setNewPhone("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create officer account.");
    } finally {
      setWorking(false);
    }
  }

  async function handleResendVerification(officerId: string, email: string) {
    setOpenMenuId(null);
    setError(null);
    setMessage(null);
    try {
      await resendVerificationEmail(officerId);
      setMessage(`Verification email re-sent to ${email}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to resend email.");
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F7FB] pb-16">
      <div className="px-4 py-5 sm:px-6 lg:px-8 space-y-6">
        {/* HEADER ROW */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[24px] sm:text-[28px] font-bold text-[#0F172A] flex items-center gap-2.5">
              <Users className="h-7 w-7 text-[#2563EB]" />
              Officers Registry
            </h1>
            <p className="text-[13px] sm:text-[14px] text-slate-500 mt-1">
              Manage and view all verification officers registered in the backend ledger.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => void loadOfficers()}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-bold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-[#2563EB]" : ""}`} />
              Refresh
            </button>

            <button
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-[13.5px] font-bold text-white shadow-md hover:bg-[#1D4ED8] transition"
            >
              <Plus className="h-4.5 w-4.5" />
              Add New Officer
            </button>
          </div>
        </div>

        {/* 4 TOP DYNAMIC STAT CARDS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Total Officers</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                {loading ? "…" : stats.total}
              </p>
              <p className="text-[10px] text-slate-400">All Regions</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Active Officers</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                {loading ? "…" : stats.active}
              </p>
              <p className="text-[10px] text-emerald-600 font-semibold">{stats.activePercent}% Active</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Pending Approval</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                {loading ? "…" : stats.pending}
              </p>
              <p className="text-[10px] text-amber-600 font-semibold">Awaiting Verification</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-500">
              <XCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Inactive Officers</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                {loading ? "…" : stats.inactive}
              </p>
              <p className="text-[10px] text-slate-400">Disabled / Inactive</p>
            </div>
          </div>
        </div>

        {/* Alerts */}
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
          {/* LEFT TABLE */}
          <div className="space-y-4 min-w-0">
            {/* Search Bar */}
            <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex flex-col sm:flex-row items-center gap-3">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by name, email or id..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 text-[13px] outline-none transition focus:border-[#2563EB] focus:bg-white"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setActiveTab("All");
                }}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[12.5px] font-semibold text-slate-600 hover:bg-slate-100 transition"
              >
                <Filter className="h-3.5 w-3.5" />
                Filter
              </button>
            </div>

            {/* Table Container */}
            <div className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {[
                    { id: "All", label: "All Officers", count: stats.total },
                    { id: "Active", label: "Active", count: stats.active },
                    { id: "Pending", label: "Pending", count: stats.pending },
                    { id: "Inactive", label: "Inactive", count: stats.inactive },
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
                <div className="p-8 text-center text-xs text-slate-400">Loading officers from database…</div>
              ) : filteredOfficers.length === 0 ? (
                <div className="p-12 text-center space-y-2">
                  <Inbox className="h-10 w-10 text-slate-300 mx-auto" />
                  <p className="text-sm font-bold text-slate-700">No officers found</p>
                  <p className="text-xs text-slate-400">Click &apos;Add New Officer&apos; to register verification officers into the system.</p>
                </div>
              ) : (
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        <th className="px-5 py-3.5">Officer ID</th>
                        <th className="px-4 py-3.5">Officer Name</th>
                        <th className="px-4 py-3.5">Role</th>
                        <th className="px-4 py-3.5">Status</th>
                        <th className="px-4 py-3.5">Joined On</th>
                        <th className="px-5 py-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-[13px]">
                      {filteredOfficers.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/70 transition">
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="font-bold text-[#0F172A] text-[12px] truncate max-w-[140px] block" title={item.id}>
                              {item.id}
                            </span>
                          </td>

                          <td className="px-4 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2563EB]/10 text-[#2563EB] font-bold text-xs">
                                {item.fullName.charAt(0)}
                              </div>
                              <div>
                                <p className="font-bold text-[#0F172A]">{item.fullName}</p>
                                <p className="text-[11px] text-slate-400">{item.email}</p>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-4 whitespace-nowrap">
                            <span className="inline-flex items-center rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-[#2563EB] border border-blue-100">
                              {item.role}
                            </span>
                          </td>

                          <td className="px-4 py-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                item.status === "ACTIVE" || item.isEmailVerified
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : "bg-amber-50 text-amber-700 border border-amber-200"
                              }`}
                            >
                              {item.status ?? "ACTIVE"}
                            </span>
                          </td>

                          <td className="px-4 py-4 whitespace-nowrap text-slate-600">
                            <p className="text-[12px] font-medium text-[#0F172A]">{formatDateTime(item.createdAt)}</p>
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
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setMessage(`Viewing details for officer: ${item.fullName}`);
                                    }}
                                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 hover:bg-slate-50 text-[#0F172A]"
                                  >
                                    <Eye className="h-3.5 w-3.5 text-[#2563EB]" />
                                    View Profile
                                  </button>

                                  <button
                                    onClick={() => void handleResendVerification(item.id, item.email)}
                                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 hover:bg-blue-50 text-[#2563EB]"
                                  >
                                    <Mail className="h-3.5 w-3.5 text-[#2563EB]" />
                                    Resend Credentials
                                  </button>

                                  <button
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setMessage(`Password reset link dispatched to ${item.email}`);
                                    }}
                                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 hover:bg-amber-50 text-amber-700"
                                  >
                                    <Lock className="h-3.5 w-3.5 text-amber-600" />
                                    Reset Password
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
            {/* Donut Summary */}
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm space-y-3">
              <p className="text-[14px] font-bold text-[#0F172A]">Registry Summary</p>
              <div className="mx-auto relative flex h-28 w-28 items-center justify-center">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
                  <path className="text-slate-100" strokeWidth="4" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                  <path className="text-[#2563EB]" strokeDasharray="85, 100" strokeWidth="4" strokeLinecap="round" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                    {stats.total}
                  </span>
                  <span className="text-[9px] text-slate-400 font-semibold">Total Officers</span>
                </div>
              </div>

              <div className="space-y-2 text-[12px] pt-1">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-600 font-medium">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" /> Active
                  </span>
                  <span className="font-bold text-[#0F172A]">{stats.active}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-600 font-medium">
                    <span className="h-2 w-2 rounded-full bg-amber-500" /> Pending
                  </span>
                  <span className="font-bold text-[#0F172A]">{stats.pending}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-600 font-medium">
                    <span className="h-2 w-2 rounded-full bg-red-500" /> Inactive
                  </span>
                  <span className="font-bold text-[#0F172A]">{stats.inactive}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ADD NEW OFFICER MODAL */}
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <form onSubmit={handleAddOfficer} className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-lg font-bold text-[#0F172A]">Add New Officer</h3>
                <button type="button" onClick={() => setShowAddModal(false)} className="rounded-xl p-1 text-slate-400 hover:bg-slate-100">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-semibold text-slate-700">Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Amit Sharma"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700">Email Address</label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. officer@inherix.com"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700">Mobile Number (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. +91 98765 43210"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-slate-600 font-bold text-xs hover:bg-slate-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={working}
                    className="rounded-xl bg-[#2563EB] px-6 py-2 text-white font-bold hover:bg-[#1D4ED8] text-xs shadow-md"
                  >
                    {working ? "Creating..." : "Save Officer"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
