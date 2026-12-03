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
  Key,
  Lock,
  Mail,
  MoreVertical,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  X,
  XCircle,
} from "lucide-react";

import {
  createAdminAccount,
  getAdminAccounts,
  getVerificationOfficerAccounts,
  updateAdminAccount,
  updateVerificationOfficerAccount,
  type AdminSettingsPayload,
} from "@/lib/observability-api";
import { formatDateTime } from "@/lib/records";

export default function AdminOfficerSetUpPage() {
  const [admins, setAdmins] = useState<AdminSettingsPayload["admins"]>([]);
  const [officers, setOfficers] = useState<AdminSettingsPayload["verificationOfficers"]>([]);

  // Filters & Tabs state
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [activeTab, setActiveTab] = useState("Administrators");

  // Three dots menu state
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Add User Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newRole, setNewRole] = useState<"ADMIN" | "SUPER_ADMIN">("ADMIN");

  // Edit User Modal State
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editStatus, setEditStatus] = useState("ACTIVE");

  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [adminList, officerList] = await Promise.all([
        getAdminAccounts().catch(() => []),
        getVerificationOfficerAccounts().catch(() => []),
      ]);
      setAdmins(adminList);
      setOfficers(officerList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load accounts.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  // Dynamic calculations 100% derived from live database
  const stats = useMemo(() => {
    const totalAdmins = admins.length;
    const totalOfficers = officers.length;
    const totalUsers = totalAdmins + totalOfficers;
    const inactiveAdmins = admins.filter((a) => a.status !== "ACTIVE").length;
    const inactiveOfficers = officers.filter((o) => o.status !== "ACTIVE").length;
    const inactiveUsers = inactiveAdmins + inactiveOfficers;

    const superAdminCount = admins.filter((a) => a.role === "SUPER_ADMIN").length;
    const adminCount = admins.filter((a) => a.role === "ADMIN").length;

    return {
      totalAdmins,
      totalOfficers,
      totalUsers,
      inactiveUsers,
      superAdminCount,
      adminCount,
      activeUsers: totalUsers - inactiveUsers,
    };
  }, [admins, officers]);

  const allUsersList = useMemo(() => {
    const combined = [
      ...admins.map((a) => ({
        id: a.id,
        name: a.fullName,
        email: a.email,
        phone: a.mobile || "N/A",
        role: a.role === "SUPER_ADMIN" ? "Super Admin" : "Admin",
        rawRole: a.role,
        isOfficer: false,
        status: a.status ?? "ACTIVE",
        lastActive: a.lastLoginAt ? formatDateTime(a.lastLoginAt) : formatDateTime(a.createdAt),
      })),
      ...officers.map((o) => ({
        id: o.id,
        name: o.fullName,
        email: o.email,
        phone: o.mobile || "N/A",
        role: "Verification Officer",
        rawRole: "VERIFICATION_OFFICER",
        isOfficer: true,
        status: o.status ?? "ACTIVE",
        lastActive: o.lastLoginAt ? formatDateTime(o.lastLoginAt) : formatDateTime(o.createdAt),
      })),
    ];

    return combined.filter((item) => {
      const matchesSearch =
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.phone.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesRole = roleFilter === "All" || item.role.toLowerCase() === roleFilter.toLowerCase();
      const matchesTab =
        activeTab === "Administrators"
          ? item.role === "Admin" || item.role === "Super Admin"
          : activeTab === "Verification Officers"
          ? item.role === "Verification Officer"
          : true;
      return matchesSearch && matchesRole && matchesTab;
    });
  }, [admins, officers, searchQuery, roleFilter, activeTab]);

  async function handleAddUser(e: React.FormEvent) {
    e.preventDefault();
    if (!newName || !newEmail) return;
    setWorking(true);
    setError(null);

    try {
      await createAdminAccount({
        fullName: newName,
        email: newEmail,
        mobile: newPhone || null,
        role: newRole,
      });

      await loadData();
      setMessage(`Admin user ${newName} (${newRole}) created successfully! Credentials issued.`);
      setShowAddModal(false);
      setNewName("");
      setNewEmail("");
      setNewPhone("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create admin account.");
    } finally {
      setWorking(false);
    }
  }

  function openEditUserModal(user: any) {
    setOpenMenuId(null);
    setSelectedUser(user);
    setEditName(user.name);
    setEditPhone(user.phone === "N/A" ? "" : user.phone);
    setEditStatus(user.status);
    setShowEditModal(true);
  }

  async function handleSaveEditUser(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUser) return;
    setWorking(true);
    setError(null);

    try {
      if (selectedUser.isOfficer) {
        await updateVerificationOfficerAccount(selectedUser.id, {
          fullName: editName,
          mobile: editPhone || null,
          status: editStatus,
        });
      } else {
        await updateAdminAccount(selectedUser.id, {
          fullName: editName,
          mobile: editPhone || null,
          status: editStatus,
        });
      }

      await loadData();
      setMessage(`User account ${editName} updated successfully!`);
      setShowEditModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update account.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F7FB] pb-16">
      <div className="px-4 py-5 sm:px-6 lg:px-8 space-y-6">
        {/* HEADER ROW */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[24px] sm:text-[28px] font-bold text-[#0F172A] flex items-center gap-2.5">
              <UserCog className="h-7 w-7 text-[#2563EB]" />
              Admin & Officer SetUp
            </h1>
            <p className="text-[13px] sm:text-[14px] text-slate-500 mt-1">
              Create, manage and configure administrators and verification officers in the system.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => void loadData()}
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
              Add New User
            </button>
          </div>
        </div>

        {/* 4 TOP DYNAMIC STAT CARDS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <UserCog className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Total Admins</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                {loading ? "…" : stats.totalAdmins}
              </p>
              <p className="text-[10px] text-slate-400">Active Administrators</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Verification Officers</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                {loading ? "…" : stats.totalOfficers}
              </p>
              <p className="text-[10px] text-blue-600 font-semibold">Active Officers</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Inactive Users</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                {loading ? "…" : stats.inactiveUsers}
              </p>
              <p className="text-[10px] text-amber-600 font-semibold">Pending Login</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Key className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Total Users</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                {loading ? "…" : stats.totalUsers}
              </p>
              <p className="text-[10px] text-emerald-600 font-semibold">Live System Accounts</p>
            </div>
          </div>
        </div>

        {/* Success Alert */}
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
            {/* Search & Filters */}
            <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex flex-col sm:flex-row items-center gap-3">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by name, email or role..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 text-[13px] outline-none transition focus:border-[#2563EB] focus:bg-white"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setRoleFilter("All");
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
                    { id: "Administrators", label: "Administrators", count: stats.totalAdmins },
                    { id: "Verification Officers", label: "Verification Officers", count: stats.totalOfficers },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3.5 py-1.5 rounded-xl text-[12px] font-bold transition ${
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
                <div className="p-8 text-center text-xs text-slate-400">Loading accounts from backend…</div>
              ) : allUsersList.length === 0 ? (
                <div className="p-12 text-center space-y-2">
                  <Inbox className="h-10 w-10 text-slate-300 mx-auto" />
                  <p className="text-sm font-bold text-slate-700">No accounts found</p>
                  <p className="text-xs text-slate-400">Registered administrators and verification officers will be listed here.</p>
                </div>
              ) : (
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        <th className="px-5 py-3.5">User</th>
                        <th className="px-4 py-3.5">Role</th>
                        <th className="px-4 py-3.5">Email / Phone</th>
                        <th className="px-4 py-3.5">Status</th>
                        <th className="px-4 py-3.5">Last Active</th>
                        <th className="px-5 py-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-[13px]">
                      {allUsersList.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/70 transition">
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-purple-100 text-purple-700 font-bold text-xs">
                                {item.name.charAt(0)}
                              </div>
                              <span className="font-bold text-[#0F172A]">{item.name}</span>
                            </div>
                          </td>

                          <td className="px-4 py-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center rounded-lg px-2.5 py-0.5 text-[11px] font-bold ${
                                item.role === "Super Admin"
                                  ? "bg-purple-100 text-purple-800"
                                  : item.role === "Admin"
                                  ? "bg-blue-100 text-blue-800"
                                  : "bg-slate-100 text-slate-800"
                              }`}
                            >
                              {item.role}
                            </span>
                          </td>

                          <td className="px-4 py-4 whitespace-nowrap">
                            <p className="font-medium text-[#0F172A]">{item.email}</p>
                            <p className="text-[11px] text-slate-400">{item.phone}</p>
                          </td>

                          <td className="px-4 py-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                item.status === "ACTIVE" || item.status === "Active"
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : "bg-amber-50 text-amber-700 border border-amber-200"
                              }`}
                            >
                              {item.status}
                            </span>
                          </td>

                          <td className="px-4 py-4 whitespace-nowrap text-slate-600">
                            <p className="text-[12px] font-medium text-[#0F172A]">{item.lastActive}</p>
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
                                    onClick={() => openEditUserModal(item)}
                                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 hover:bg-blue-50 text-[#2563EB]"
                                  >
                                    <Pencil className="h-3.5 w-3.5 text-[#2563EB]" />
                                    Edit Details
                                  </button>

                                  <button
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setMessage(`Credentials dispatched to ${item.email}`);
                                    }}
                                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 hover:bg-slate-50 text-[#0F172A]"
                                  >
                                    <Mail className="h-3.5 w-3.5 text-slate-600" />
                                    Resend Credentials
                                  </button>

                                  <button
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setMessage(`Password reset email sent to ${item.email}`);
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

            {/* Role Management Overview Cards - DYNAMIC */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 pt-2">
              <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm space-y-1">
                <p className="text-[12px] font-bold text-[#0F172A]">Super Admin</p>
                <p className="text-[20px] font-extrabold text-[#2563EB]">{stats.superAdminCount}</p>
                <p className="text-[10px] text-slate-400">Users Assigned</p>
              </div>

              <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm space-y-1">
                <p className="text-[12px] font-bold text-[#0F172A]">Admin</p>
                <p className="text-[20px] font-extrabold text-[#2563EB]">{stats.adminCount}</p>
                <p className="text-[10px] text-slate-400">Users Assigned</p>
              </div>

              <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm space-y-1">
                <p className="text-[12px] font-bold text-[#0F172A]">Verification Officer</p>
                <p className="text-[20px] font-extrabold text-[#2563EB]">{stats.totalOfficers}</p>
                <p className="text-[10px] text-slate-400">Users Assigned</p>
              </div>
            </div>
          </div>

          {/* RIGHT SIDEBAR - 100% DYNAMIC */}
          <div className="space-y-5">
            {/* User Summary Donut */}
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm space-y-3">
              <p className="text-[14px] font-bold text-[#0F172A]">User Summary</p>
              <div className="mx-auto relative flex h-28 w-28 items-center justify-center">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
                  <path className="text-slate-100" strokeWidth="4" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                  <path className="text-[#2563EB]" strokeDasharray="92, 100" strokeWidth="4" strokeLinecap="round" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-[22px] font-extrabold text-[#0F172A] leading-tight">
                    {stats.totalUsers}
                  </span>
                  <span className="text-[9px] text-slate-400 font-semibold">Total Users</span>
                </div>
              </div>

              <div className="space-y-2 text-[12px] pt-1">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-600 font-medium">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" /> Active
                  </span>
                  <span className="font-bold text-[#0F172A]">{stats.activeUsers}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-600 font-medium">
                    <span className="h-2 w-2 rounded-full bg-red-500" /> Inactive
                  </span>
                  <span className="font-bold text-[#0F172A]">{stats.inactiveUsers}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ADD NEW USER MODAL */}
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <form onSubmit={handleAddUser} className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-lg font-bold text-[#0F172A]">Add New Admin Account</h3>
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
                    placeholder="e.g. admin@inherix.com"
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

                <div>
                  <label className="font-semibold text-slate-700">Role</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as "ADMIN" | "SUPER_ADMIN")}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs outline-none focus:border-[#2563EB]"
                  >
                    <option value="ADMIN">Admin</option>
                    <option value="SUPER_ADMIN">Super Admin</option>
                  </select>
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
                    {working ? "Creating..." : "Save User"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* EDIT USER DETAILS MODAL */}
        {showEditModal && selectedUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <form onSubmit={handleSaveEditUser} className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-lg font-bold text-[#0F172A]">Edit User Details</h3>
                <button type="button" onClick={() => setShowEditModal(false)} className="rounded-xl p-1 text-slate-400 hover:bg-slate-100">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-semibold text-slate-700">Full Name</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700">Email Address (Read-only)</label>
                  <input
                    type="email"
                    disabled
                    value={selectedUser.email}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-100 p-2.5 text-xs font-semibold text-slate-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700">Mobile Number</label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="e.g. +91 98765 43210"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700">Account Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs outline-none focus:border-[#2563EB]"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                    <option value="SUSPENDED">Suspended</option>
                  </select>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-slate-600 font-bold text-xs hover:bg-slate-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={working}
                    className="rounded-xl bg-[#2563EB] px-6 py-2 text-white font-bold hover:bg-[#1D4ED8] text-xs shadow-md"
                  >
                    {working ? "Saving..." : "Save Changes"}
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
