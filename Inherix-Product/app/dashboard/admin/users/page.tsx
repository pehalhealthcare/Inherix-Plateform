"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpDown,
  CheckCircle2,
  ChevronRight,
  Download,
  Eye,
  FileSpreadsheet,
  Filter,
  KeyRound,
  Mail,
  MoreVertical,
  Phone,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UsersRound,
  UserX,
  X,
} from "lucide-react";

import { formatDateTime } from "@/lib/records";
import {
  listAllPlatformUsers,
  updatePlatformUserStatus,
  triggerPlatformUserPasswordReset,
  deletePlatformUserAccount,
  type PlatformUserItem,
  type NomineeRelationItem,
} from "@/lib/observability-api";

export default function AdminUsersManagementPage() {
  const [users, setUsers] = useState<PlatformUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Search and Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRole, setSelectedRole] = useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");

  // Drawer / Modals
  const [selectedUserForDetail, setSelectedUserForDetail] = useState<PlatformUserItem | null>(null);
  const [userToResetPassword, setUserToResetPassword] = useState<PlatformUserItem | null>(null);
  const [userToDelete, setUserToDelete] = useState<PlatformUserItem | null>(null);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  async function loadUsers(isRefresh = false) {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const response = await listAllPlatformUsers();
      setUsers(response.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load users registry.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    void loadUsers();
  }, []);

  // Filtered & Sorted Users
  const filteredUsers = useMemo(() => {
    return users
      .filter((user) => {
        const query = searchQuery.trim().toLowerCase();
        const matchesQuery =
          !query ||
          user.fullName.toLowerCase().includes(query) ||
          user.email.toLowerCase().includes(query) ||
          (user.mobile && user.mobile.toLowerCase().includes(query)) ||
          user.id.toLowerCase().includes(query) ||
          user.nominees.some(
            (n) =>
              n.fullName.toLowerCase().includes(query) ||
              (n.email && n.email.toLowerCase().includes(query)) ||
              (n.mobile && n.mobile.toLowerCase().includes(query))
          ) ||
          (user.invitedBy &&
            (user.invitedBy.fullName.toLowerCase().includes(query) ||
              user.invitedBy.email.toLowerCase().includes(query)));

        const matchesRole =
          selectedRole === "ALL" ||
          user.role === selectedRole ||
          (selectedRole === "ADMIN_ALL" && (user.role === "ADMIN" || user.role === "SUPER_ADMIN"));

        const matchesStatus = selectedStatus === "ALL" || user.status === selectedStatus;

        return matchesQuery && matchesRole && matchesStatus;
      })
      .sort((a, b) => {
        const timeA = new Date(a.createdAt).getTime();
        const timeB = new Date(b.createdAt).getTime();
        return sortOrder === "newest" ? timeB - timeA : timeA - timeB;
      });
  }, [users, searchQuery, selectedRole, selectedStatus, sortOrder]);

  // Aggregate Metrics
  const stats = useMemo(() => {
    const totalUsers = users.length;
    const customers = users.filter((u) => u.role === "CUSTOMER").length;
    const nominees = users.filter((u) => u.role === "NOMINEE").length;
    const officers = users.filter((u) => u.role === "VERIFICATION_OFFICER").length;
    const admins = users.filter((u) => u.role === "ADMIN" || u.role === "SUPER_ADMIN").length;
    const activeAccounts = users.filter((u) => u.status === "ACTIVE").length;
    const inactiveAccounts = users.filter((u) => u.status !== "ACTIVE").length;

    // Total nominee relationships registered in the system
    const totalNomineeLinks = users.reduce((acc, u) => acc + (u.nominees?.length || 0), 0);

    return {
      totalUsers,
      customers,
      nominees,
      officers,
      admins,
      activeAccounts,
      inactiveAccounts,
      totalNomineeLinks,
    };
  }, [users]);

  // Handle Status Update
  async function handleStatusChange(user: PlatformUserItem, newStatus: "ACTIVE" | "INACTIVE" | "SUSPENDED") {
    setActiveMenuId(null);
    setActionLoading(true);
    setError(null);
    setSuccessMessage(null);
    try {
      await updatePlatformUserStatus(user.id, newStatus);
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, status: newStatus } : u))
      );
      if (selectedUserForDetail?.id === user.id) {
        setSelectedUserForDetail((prev) => (prev ? { ...prev, status: newStatus } : null));
      }
      setSuccessMessage(`Account status for ${user.fullName} (${user.email}) updated to ${newStatus}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update account status.");
    } finally {
      setActionLoading(false);
    }
  }

  // Handle Trigger Password Reset
  async function handleTriggerPasswordReset() {
    if (!userToResetPassword) return;
    setActionLoading(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const res = await triggerPlatformUserPasswordReset(userToResetPassword.id);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === userToResetPassword.id ? { ...u, mustResetPassword: true } : u
        )
      );
      setSuccessMessage(res.message || `Password reset successfully triggered for ${userToResetPassword.email}.`);
      setUserToResetPassword(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to trigger password reset.");
    } finally {
      setActionLoading(false);
    }
  }

  // Handle Delete User
  async function handleDeleteUser() {
    if (!userToDelete) return;
    setActionLoading(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const res = await deletePlatformUserAccount(userToDelete.id);
      setUsers((prev) => prev.filter((u) => u.id !== userToDelete.id));
      if (selectedUserForDetail?.id === userToDelete.id) {
        setSelectedUserForDetail(null);
      }
      setSuccessMessage(res.message || `Account for ${userToDelete.email} has been deleted.`);
      setUserToDelete(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete account.");
    } finally {
      setActionLoading(false);
    }
  }

  // Export CSV Report
  function handleExportCsv() {
    if (filteredUsers.length === 0) return;

    const headers = [
      "User ID",
      "Full Name",
      "Email Address",
      "Mobile Phone",
      "Role",
      "Account Status",
      "Email Verified",
      "Mobile Verified",
      "MFA Enabled",
      "Must Reset Password",
      "Registration Date",
      "Linked Nominees Count",
      "Nominee Details (Names & Relations)",
      "Invited By Customer",
    ];

    const rows = filteredUsers.map((u) => {
      const nomineeDetails = u.nominees
        .map((n) => `${n.fullName} (${n.relationship || "Nominee"}: ${n.email || n.mobile || "No Contact"})`)
        .join(" | ");

      const invitedByStr = u.invitedBy
        ? `${u.invitedBy.fullName} (${u.invitedBy.email})`
        : "";

      return [
        `"${u.id}"`,
        `"${u.fullName.replace(/"/g, '""')}"`,
        `"${u.email.replace(/"/g, '""')}"`,
        `"${u.mobile || "N/A"}"`,
        `"${u.role}"`,
        `"${u.status}"`,
        `"${u.isEmailVerified ? "Yes" : "No"}"`,
        `"${u.isMobileVerified ? "Yes" : "No"}"`,
        `"${u.mfaEnabled ? "Yes" : "No"}"`,
        `"${u.mustResetPassword ? "Yes" : "No"}"`,
        `"${formatDateTime(u.createdAt)}"`,
        `"${u.nominees.length}"`,
        `"${nomineeDetails.replace(/"/g, '""')}"`,
        `"${invitedByStr.replace(/"/g, '""')}"`,
      ];
    });

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `inherix_users_and_nominees_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  const rolePills = [
    { label: "All Users", value: "ALL", count: stats.totalUsers },
    { label: "Customers", value: "CUSTOMER", count: stats.customers },
    { label: "Nominees", value: "NOMINEE", count: stats.nominees },
    { label: "Officers", value: "VERIFICATION_OFFICER", count: stats.officers },
    { label: "Admins", value: "ADMIN_ALL", count: stats.admins },
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner / Breadcrumb */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-[12px] font-medium text-slate-500 mb-1">
            <Link href="/dashboard/admin" className="hover:text-[#163B8C] transition">
              Admin Suite
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-[#0F172A] font-semibold">Users & Nominees Management</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight flex items-center gap-2.5">
            <UsersRound className="h-7 w-7 text-[#163B8C]" />
            Users & Nominees Directory
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Live directory of all registered customers, linked nominees, verification officers, and platform administrators.
          </p>
        </div>

        {/* Global Actions */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => void loadUsers(true)}
            disabled={refreshing || loading}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin text-[#163B8C]" : "text-slate-500"}`} />
            <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
          </button>

          <button
            onClick={handleExportCsv}
            disabled={filteredUsers.length === 0}
            className="flex items-center gap-2 rounded-xl bg-[#163B8C] px-4 py-2 text-[13px] font-semibold text-white shadow-sm hover:bg-[#0F2B6B] transition disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <div className="flex items-center gap-3 rounded-2xl bg-red-50 p-4 border border-red-200 text-red-700 text-sm">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span className="font-medium">{error}</span>
          <button onClick={() => setError(null)} className="ml-auto text-red-500 hover:text-red-700">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {successMessage && (
        <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-4 border border-emerald-200 text-emerald-800 text-sm">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <span className="font-medium">{successMessage}</span>
          <button onClick={() => setSuccessMessage(null)} className="ml-auto text-emerald-500 hover:text-emerald-700">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* KPI Stats Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Users */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-slate-500">Total Users</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#163B8C]">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">{stats.totalUsers}</span>
            <span className="text-[11px] font-medium text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-md">Live System</span>
          </div>
          <p className="text-[11.5px] text-slate-500 mt-1">Across all account roles</p>
        </div>

        {/* Customers */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-slate-500">Customers</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <UserCheck className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">{stats.customers}</span>
            <span className="text-[11px] font-medium text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded-md">Vault Owners</span>
          </div>
          <p className="text-[11.5px] text-slate-500 mt-1">{stats.totalNomineeLinks} nominee links assigned</p>
        </div>

        {/* Nominees */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-slate-500">Nominees</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">{stats.nominees}</span>
            <span className="text-[11px] font-medium text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-md">Beneficiaries</span>
          </div>
          <p className="text-[11.5px] text-slate-500 mt-1">Invited & verified nominees</p>
        </div>

        {/* Officers & Admins */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-slate-500">Officers & Admins</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Shield className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">{stats.officers + stats.admins}</span>
            <span className="text-[11px] font-medium text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-md">
              {stats.officers} VO / {stats.admins} Admin
            </span>
          </div>
          <p className="text-[11.5px] text-slate-500 mt-1">Authorized personnel</p>
        </div>
      </div>

      {/* Main Container */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-5">
        {/* Role Pills & Filter Toolbar */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between border-b border-slate-100 pb-5">
          {/* Role Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            {rolePills.map((pill) => {
              const active = selectedRole === pill.value;
              return (
                <button
                  key={pill.value}
                  onClick={() => setSelectedRole(pill.value)}
                  className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-[12.5px] font-semibold transition-all shrink-0 ${
                    active
                      ? "bg-[#163B8C] text-white shadow-xs font-bold ring-2 ring-[#163B8C]/20"
                      : "bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/60"
                  }`}
                >
                  <span>{pill.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                      active ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {pill.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Status & Sort Dropdowns */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Status Select */}
            <div className="flex items-center gap-1.5">
              <span className="text-[12px] font-semibold text-slate-500">Status:</span>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-[12.5px] font-medium text-slate-700 outline-none focus:border-[#163B8C]"
              >
                <option value="ALL">All Statuses ({stats.totalUsers})</option>
                <option value="ACTIVE">Active ({stats.activeAccounts})</option>
                <option value="INACTIVE">Inactive ({stats.inactiveAccounts})</option>
                <option value="SUSPENDED">Suspended</option>
              </select>
            </div>

            {/* Sort Order */}
            <button
              onClick={() => setSortOrder((prev) => (prev === "newest" ? "oldest" : "newest"))}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[12px] font-semibold text-slate-700 hover:bg-slate-100 transition"
              title="Toggle sorting order"
            >
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-500" />
              <span>{sortOrder === "newest" ? "Newest First" : "Oldest First"}</span>
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by full name, email, phone number, user ID, or nominee name..."
            className="h-11 w-full rounded-2xl border border-slate-200 bg-slate-50/70 pl-10 pr-10 text-[13px] text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-[#163B8C] focus:bg-white focus:ring-2 focus:ring-[#163B8C]/10"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Users Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-100">
          <table className="w-full text-left border-collapse min-w-[850px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 pl-4 pr-3">User</th>
                <th className="px-3 py-3.5">Contact Details</th>
                <th className="px-3 py-3.5">Role</th>
                <th className="px-3 py-3.5">Registered On</th>
                <th className="px-3 py-3.5">Status</th>
                <th className="px-3 py-3.5">Nominees / Relations</th>
                <th className="py-3.5 pl-3 pr-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <RefreshCw className="h-6 w-6 animate-spin text-[#163B8C]" />
                      <p className="font-medium text-sm">Loading users directory...</p>
                    </div>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Users className="h-8 w-8 text-slate-300" />
                      <p className="font-semibold text-slate-700">No users match your criteria.</p>
                      <p className="text-xs text-slate-400">Try adjusting your search query or role filter.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const initials = user.fullName
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase() || "U";

                  const isSuperAdmin = user.role === "SUPER_ADMIN";
                  const isAdmin = user.role === "ADMIN";
                  const isOfficer = user.role === "VERIFICATION_OFFICER";
                  const isNominee = user.role === "NOMINEE";
                  const isCustomer = user.role === "CUSTOMER";

                  const roleBadgeClass = isSuperAdmin
                    ? "bg-purple-50 text-purple-700 border-purple-200"
                    : isAdmin
                    ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                    : isOfficer
                    ? "bg-amber-50 text-amber-700 border-amber-200"
                    : isNominee
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-blue-50 text-blue-700 border-blue-200";

                  const statusClass =
                    user.status === "ACTIVE"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : user.status === "SUSPENDED"
                      ? "bg-red-50 text-red-700 border-red-200"
                      : "bg-slate-100 text-slate-600 border-slate-200";

                  return (
                    <tr
                      key={user.id}
                      className="hover:bg-slate-50/70 transition cursor-pointer"
                      onClick={() => setSelectedUserForDetail(user)}
                    >
                      {/* User Info */}
                      <td className="py-3.5 pl-4 pr-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-bold text-[13px] shadow-xs ${
                              isSuperAdmin
                                ? "bg-purple-600 text-white"
                                : isAdmin
                                ? "bg-indigo-600 text-white"
                                : isOfficer
                                ? "bg-amber-500 text-white"
                                : isNominee
                                ? "bg-emerald-600 text-white"
                                : "bg-[#163B8C] text-white"
                            }`}
                          >
                            {initials}
                          </div>
                          <div>
                            <div className="font-bold text-[#0F172A] hover:text-[#163B8C] transition">
                              {user.fullName}
                            </div>
                            <div className="text-[11.5px] text-slate-400 font-mono">
                              ID: {user.id.slice(0, 8)}...
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Contact Info */}
                      <td className="px-3 py-3.5">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                            <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                            <span>{user.email}</span>
                            {user.isEmailVerified ? (
                              <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-1 rounded">✓ Verified</span>
                            ) : (
                              <span className="text-[10px] text-amber-600 font-semibold bg-amber-50 px-1 rounded">Unverified</span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-[12px] text-slate-500">
                            <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                            <span>{user.mobile || "No Mobile"}</span>
                            {user.mobile && user.isMobileVerified && (
                              <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-1 rounded">✓ Verified</span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Role Badge */}
                      <td className="px-3 py-3.5">
                        <span className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-[11.5px] font-bold ${roleBadgeClass}`}>
                          {user.role}
                        </span>
                        {user.mustResetPassword && (
                          <div className="mt-1">
                            <span className="inline-flex items-center text-[10.5px] font-semibold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                              <KeyRound className="h-3 w-3 mr-1" />
                              Reset Required
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Registration Date */}
                      <td className="px-3 py-3.5">
                        <div className="text-[12.5px] font-medium text-slate-700">
                          {formatDateTime(user.createdAt)}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {user.lastLoginAt ? `Last active: ${formatDateTime(user.lastLoginAt)}` : "No session recorded"}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-3 py-3.5">
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${statusClass}`}>
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              user.status === "ACTIVE"
                                ? "bg-emerald-500"
                                : user.status === "SUSPENDED"
                                ? "bg-red-500"
                                : "bg-slate-400"
                            }`}
                          />
                          {user.status}
                        </span>
                      </td>

                      {/* Nominees / Relations */}
                      <td className="px-3 py-3.5" onClick={(e) => e.stopPropagation()}>
                        {isCustomer ? (
                          user.nominees.length > 0 ? (
                            <button
                              onClick={() => setSelectedUserForDetail(user)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#163B8C] px-2.5 py-1 text-[12px] font-bold transition border border-blue-200/60"
                            >
                              <Users className="h-3.5 w-3.5" />
                              <span>{user.nominees.length} Nominee{user.nominees.length > 1 ? "s" : ""}</span>
                            </button>
                          ) : (
                            <span className="text-[12px] text-slate-400 italic">No nominees added</span>
                          )
                        ) : isNominee ? (
                          user.invitedBy ? (
                            <div className="text-[12px] text-slate-700">
                              <span className="text-[11px] text-slate-400 block">Invited by:</span>
                              <span className="font-semibold text-[#163B8C]">{user.invitedBy.fullName}</span>
                            </div>
                          ) : (
                            <span className="text-[12px] text-slate-400 italic">Independent / Unlinked</span>
                          )
                        ) : (
                          <span className="text-[12px] text-slate-400">—</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 pl-3 pr-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="relative inline-block text-left">
                          <button
                            onClick={() => setActiveMenuId((prev) => (prev === user.id ? null : user.id))}
                            className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 transition"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>

                          {/* Dropdown Menu */}
                          {activeMenuId === user.id && (
                            <div className="absolute right-0 z-30 mt-1 w-52 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl text-[12px]">
                              <button
                                onClick={() => {
                                  setActiveMenuId(null);
                                  setSelectedUserForDetail(user);
                                }}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-slate-700 hover:bg-slate-50 font-medium transition"
                              >
                                <Eye className="h-4 w-4 text-slate-500" />
                                <span>View User & Nominees</span>
                              </button>

                              <button
                                onClick={() => {
                                  setActiveMenuId(null);
                                  setUserToResetPassword(user);
                                }}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-amber-700 hover:bg-amber-50 font-medium transition"
                              >
                                <KeyRound className="h-4 w-4 text-amber-600" />
                                <span>Force Password Reset</span>
                              </button>

                              {user.status === "ACTIVE" ? (
                                <button
                                  onClick={() => handleStatusChange(user, "SUSPENDED")}
                                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-red-600 hover:bg-red-50 font-medium transition"
                                >
                                  <UserX className="h-4 w-4 text-red-500" />
                                  <span>Suspend Account</span>
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleStatusChange(user, "ACTIVE")}
                                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-emerald-600 hover:bg-emerald-50 font-medium transition"
                                >
                                  <UserCheck className="h-4 w-4 text-emerald-500" />
                                  <span>Activate Account</span>
                                </button>
                              )}

                              {!isSuperAdmin && (
                                <button
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    setUserToDelete(user);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-red-600 hover:bg-red-50 font-medium transition border-t border-slate-100 mt-1"
                                >
                                  <Trash2 className="h-4 w-4 text-red-500" />
                                  <span>Delete User Account</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail & Nominee Relationship Drawer / Modal */}
      {selectedUserForDetail && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl space-y-5">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#163B8C] text-white font-extrabold text-lg shadow-sm">
                  {selectedUserForDetail.fullName.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#0F172A]">{selectedUserForDetail.fullName}</h3>
                  <p className="text-[12px] text-slate-500">{selectedUserForDetail.email}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedUserForDetail(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Profile Summary Card */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-100 text-[12px]">
              <div>
                <span className="text-slate-400 block font-medium">Role</span>
                <span className="font-bold text-[#0F172A]">{selectedUserForDetail.role}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Status</span>
                <span className="font-bold text-emerald-600">{selectedUserForDetail.status}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Phone</span>
                <span className="font-bold text-slate-700">{selectedUserForDetail.mobile || "N/A"}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Registered</span>
                <span className="font-bold text-slate-700">{formatDateTime(selectedUserForDetail.createdAt)}</span>
              </div>
            </div>

            {/* Nominee Relationship Section (For Customer) */}
            {selectedUserForDetail.role === "CUSTOMER" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                    <Users className="h-4 w-4 text-[#163B8C]" />
                    Linked Nominees ({selectedUserForDetail.nominees.length})
                  </h4>
                  <span className="text-[11px] text-slate-400">Authorized Beneficiaries for this Customer</span>
                </div>

                {selectedUserForDetail.nominees.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-slate-400 text-xs">
                    This customer has not added any nominees yet.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {selectedUserForDetail.nominees.map((nominee) => (
                      <div
                        key={nominee.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3.5 hover:bg-slate-50 transition"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#0F172A] text-[13px]">{nominee.fullName}</span>
                            <span className="rounded-md bg-blue-100 text-[#163B8C] px-2 py-0.5 text-[10.5px] font-bold">
                              {nominee.relationship}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-[11.5px] text-slate-500 mt-1">
                            {nominee.email && <span>{nominee.email}</span>}
                            {nominee.mobile && <span>{nominee.mobile}</span>}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 text-[11px]">
                          <span
                            className={`rounded-full px-2 py-0.5 font-bold ${
                              nominee.verificationStatus === "VERIFIED"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {nominee.verificationStatus}
                          </span>
                          <span className="text-slate-400">Invited: {formatDateTime(nominee.invitedAt)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* If Nominee, show who invited them */}
            {selectedUserForDetail.role === "NOMINEE" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Primary Vault Account Owner
                </h4>
                {selectedUserForDetail.invitedBy ? (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2 text-[12.5px]">
                    <div className="font-bold text-[#0F172A] text-sm">
                      {selectedUserForDetail.invitedBy.fullName}
                    </div>
                    <div className="text-slate-600 flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5 text-slate-400" />
                      <span>{selectedUserForDetail.invitedBy.email}</span>
                    </div>
                    {selectedUserForDetail.invitedBy.mobile && (
                      <div className="text-slate-600 flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        <span>{selectedUserForDetail.invitedBy.mobile}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-slate-400 text-xs">
                    No primary customer link recorded for this nominee.
                  </div>
                )}
              </div>
            )}

            {/* Quick Actions Footer */}
            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                onClick={() => setSelectedUserForDetail(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                Close
              </button>
              <button
                onClick={() => {
                  const user = selectedUserForDetail;
                  setSelectedUserForDetail(null);
                  setUserToResetPassword(user);
                }}
                className="flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white px-4 py-2 text-[13px] font-semibold transition shadow-xs"
              >
                <KeyRound className="h-4 w-4" />
                <span>Force Password Reset</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Password Reset Confirmation Modal */}
      {userToResetPassword && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-amber-600">
              <KeyRound className="h-6 w-6" />
              <h3 className="text-lg font-bold text-[#0F172A]">Force Password Reset</h3>
            </div>
            <p className="text-[13px] text-slate-600 leading-relaxed">
              Are you sure you want to trigger a password reset for{" "}
              <strong>{userToResetPassword.fullName}</strong> ({userToResetPassword.email})?
            </p>
            <p className="text-[12px] text-slate-500 bg-amber-50 p-3 rounded-xl border border-amber-200">
              The user will be required to set a new secure password on their next login session.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setUserToResetPassword(null)}
                disabled={actionLoading}
                className="rounded-xl border border-slate-200 px-4 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleTriggerPasswordReset}
                disabled={actionLoading}
                className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 text-[13px] font-semibold transition shadow-sm disabled:opacity-60"
              >
                {actionLoading ? "Triggering..." : "Confirm Password Reset"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete User Confirmation Modal */}
      {userToDelete && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-red-600">
              <Trash2 className="h-6 w-6" />
              <h3 className="text-lg font-bold text-[#0F172A]">Delete User Account</h3>
            </div>
            <p className="text-[13px] text-slate-600 leading-relaxed">
              Are you sure you want to permanently delete the account of{" "}
              <strong>{userToDelete.fullName}</strong> ({userToDelete.email})?
            </p>
            <p className="text-[12px] text-red-600 bg-red-50 p-3 rounded-xl border border-red-200">
              ⚠️ This action cannot be undone and will revoke all active user sessions immediately.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setUserToDelete(null)}
                disabled={actionLoading}
                className="rounded-xl border border-slate-200 px-4 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteUser}
                disabled={actionLoading}
                className="rounded-xl bg-red-600 hover:bg-red-700 text-white px-4 py-2 text-[13px] font-semibold transition shadow-sm disabled:opacity-60"
              >
                {actionLoading ? "Deleting..." : "Permanently Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
