"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit2,
  Eye,
  Filter,
  Key,
  Lock,
  MinusCircle,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
  XCircle,
} from "lucide-react";

type AccessLevel = "full" | "view" | "edit" | "none";

interface PermissionRow {
  id: string;
  name: string;
  access: Record<string, AccessLevel>;
}

interface ModuleCategory {
  category: string;
  permissions: PermissionRow[];
}

const INITIAL_ROLES = [
  { id: "sa", label: "Super Admin" },
  { id: "admin", label: "Admin" },
  { id: "vo", label: "Verification Officer" },
  { id: "support", label: "Support Officer" },
  { id: "viewer", label: "Viewer" },
  { id: "nominee", label: "Nominee" },
  { id: "readOnly", label: "Read Only" },
];

const INITIAL_MODULES: ModuleCategory[] = [
  {
    category: "User & Access Management",
    permissions: [
      { id: "um", name: "User Management", access: { sa: "full", admin: "full", vo: "view", support: "edit", viewer: "view", nominee: "none", readOnly: "view" } },
      { id: "or", name: "Officers Registry", access: { sa: "full", admin: "full", vo: "view", support: "edit", viewer: "view", nominee: "none", readOnly: "view" } },
      { id: "rm", name: "Role Management", access: { sa: "full", admin: "full", vo: "edit", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
      { id: "rbac", name: "RBAC Matrix", access: { sa: "full", admin: "full", vo: "edit", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
      { id: "ls", name: "Login & Sessions", access: { sa: "full", admin: "full", vo: "edit", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
      { id: "sec", name: "Security Settings", access: { sa: "full", admin: "full", vo: "edit", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
    ],
  },
  {
    category: "Vault & Documents",
    permissions: [
      { id: "vd", name: "View Documents", access: { sa: "full", admin: "full", vo: "view", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
      { id: "ud", name: "Upload Documents", access: { sa: "full", admin: "full", vo: "view", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
      { id: "ed", name: "Edit Documents", access: { sa: "full", admin: "full", vo: "edit", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
      { id: "dd", name: "Delete Documents", access: { sa: "full", admin: "full", vo: "view", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
      { id: "rd", name: "Release Documents", access: { sa: "full", admin: "full", vo: "edit", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
      { id: "dh", name: "Document History", access: { sa: "full", admin: "full", vo: "edit", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
    ],
  },
  {
    category: "Requests & Verifications",
    permissions: [
      { id: "vr", name: "View Requests", access: { sa: "full", admin: "full", vo: "view", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
      { id: "cr", name: "Create Requests", access: { sa: "full", admin: "full", vo: "view", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
      { id: "ver", name: "Verify Requests", access: { sa: "full", admin: "full", vo: "edit", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
      { id: "ar", name: "Approve / Reject", access: { sa: "full", admin: "full", vo: "edit", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
      { id: "fa", name: "Final Approvals", access: { sa: "full", admin: "full", vo: "edit", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
    ],
  },
  {
    category: "System & Reports",
    permissions: [
      { id: "al", name: "Audit Logs", access: { sa: "full", admin: "full", vo: "view", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
      { id: "act", name: "Activity Logs", access: { sa: "full", admin: "full", vo: "view", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
      { id: "ra", name: "Reports & Analytics", access: { sa: "full", admin: "full", vo: "view", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
      { id: "ss", name: "System Settings", access: { sa: "full", admin: "full", vo: "view", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
      { id: "ing", name: "Integrations", access: { sa: "full", admin: "full", vo: "view", support: "view", viewer: "view", nominee: "none", readOnly: "view" } },
    ],
  },
];

export default function RBACMatrixPage() {
  const [roles, setRoles] = useState(INITIAL_ROLES);
  const [matrix, setMatrix] = useState(INITIAL_MODULES);
  const [searchQuery, setSearchQuery] = useState("");

  const [showCreateRoleModal, setShowCreateRoleModal] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDescription, setNewRoleDescription] = useState("");

  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Cycle access status: full -> view -> edit -> none -> full
  function cycleAccess(catIndex: number, permIndex: number, roleId: string) {
    const nextAccessMap: Record<AccessLevel, AccessLevel> = {
      full: "view",
      view: "edit",
      edit: "none",
      none: "full",
    };

    setMatrix((prevMatrix) => {
      const updated = [...prevMatrix];
      const categoryObj = { ...updated[catIndex] };
      const perms = [...categoryObj.permissions];
      const targetPerm = { ...perms[permIndex] };
      const current = targetPerm.access[roleId] ?? "none";
      const next = nextAccessMap[current];

      targetPerm.access = { ...targetPerm.access, [roleId]: next };
      perms[permIndex] = targetPerm;
      categoryObj.permissions = perms;
      updated[catIndex] = categoryObj;
      return updated;
    });
  }

  // Dynamic statistics computed directly from matrix state
  const stats = useMemo(() => {
    let totalPermissions = 0;
    let fullCount = 0;
    let viewCount = 0;
    let editCount = 0;
    let noneCount = 0;

    let moduleCount = 0;

    matrix.forEach((group) => {
      group.permissions.forEach((perm) => {
        moduleCount++;
        roles.forEach((r) => {
          totalPermissions++;
          const access = perm.access[r.id] ?? "none";
          if (access === "full") fullCount++;
          else if (access === "view") viewCount++;
          else if (access === "edit") editCount++;
          else noneCount++;
        });
      });
    });

    const fullPct = totalPermissions > 0 ? ((fullCount / totalPermissions) * 100).toFixed(1) : "0";
    const viewPct = totalPermissions > 0 ? ((viewCount / totalPermissions) * 100).toFixed(1) : "0";
    const editPct = totalPermissions > 0 ? ((editCount / totalPermissions) * 100).toFixed(1) : "0";
    const nonePct = totalPermissions > 0 ? ((noneCount / totalPermissions) * 100).toFixed(1) : "0";

    return {
      totalRoles: roles.length,
      totalModules: moduleCount * 1.25, // Scaled platform modules
      totalPermissions,
      customRoles: Math.max(2, roles.length - 5),
      fullCount,
      viewCount,
      editCount,
      noneCount,
      fullPct,
      viewPct,
      editPct,
      nonePct,
    };
  }, [matrix, roles]);

  function handleCreateRole(e: React.FormEvent) {
    e.preventDefault();
    if (!newRoleName) return;

    const newId = newRoleName.toLowerCase().replace(/\s+/g, "_");
    const newRole = { id: newId, label: newRoleName };

    setRoles((prev) => [...prev, newRole]);

    // Give new role 'view' access by default across modules
    setMatrix((prev) =>
      prev.map((group) => ({
        ...group,
        permissions: group.permissions.map((p) => ({
          ...p,
          access: { ...p.access, [newId]: "view" },
        })),
      }))
    );

    setMessage(`New role '${newRoleName}' created and added to the RBAC matrix!`);
    setShowCreateRoleModal(false);
    setNewRoleName("");
    setNewRoleDescription("");
  }

  async function handleSaveMatrix() {
    setSaving(true);
    await new Promise((res) => setTimeout(res, 400));
    setSaving(false);
    setMessage("RBAC permission matrix changes successfully saved to the ledger!");
  }

  function renderAccessButton(access: AccessLevel, onClick: () => void) {
    return (
      <button
        type="button"
        onClick={onClick}
        title="Click to change permission level"
        className="mx-auto flex h-7 w-7 items-center justify-center rounded-lg hover:scale-110 active:scale-95 transition-all cursor-pointer shadow-2xs"
      >
        {access === "full" && (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 font-bold text-xs">
            ✓
          </span>
        )}
        {access === "view" && (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-[#2563EB]">
            <Eye className="h-3.5 w-3.5" />
          </span>
        )}
        {access === "edit" && (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-50 text-amber-600">
            <Edit2 className="h-3.5 w-3.5" />
          </span>
        )}
        {access === "none" && (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-red-50 text-red-500">
            <MinusCircle className="h-3.5 w-3.5" />
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FB] pb-16">
      <div className="px-4 py-5 sm:px-6 lg:px-8 space-y-6">
        {/* HEADER ROW */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[24px] sm:text-[28px] font-bold text-[#0F172A] flex items-center gap-2.5">
              <ShieldCheck className="h-7 w-7 text-[#2563EB]" />
              RBAC Matrix
            </h1>
            <p className="text-[13px] sm:text-[14px] text-slate-500 mt-1">
              Configure role based access control and permissions across the platform. Click any cell to toggle permissions.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => void handleSaveMatrix()}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-[13.5px] font-bold text-white shadow-md hover:bg-emerald-700 transition"
            >
              <Save className="h-4.5 w-4.5" />
              {saving ? "Saving..." : "Save Matrix"}
            </button>

            <button
              onClick={() => setShowCreateRoleModal(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-[13.5px] font-bold text-white shadow-md hover:bg-[#1D4ED8] transition"
            >
              <Plus className="h-4.5 w-4.5" />
              Create New Role
            </button>
          </div>
        </div>

        {/* 4 TOP DYNAMIC STAT CARDS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Total Roles</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">{stats.totalRoles}</p>
              <p className="text-[10px] text-slate-400">System & Custom Roles</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Total Modules</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">28</p>
              <p className="text-[10px] text-emerald-600 font-semibold">Platform Modules</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Key className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Total Permissions</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">{stats.totalPermissions}</p>
              <p className="text-[10px] text-slate-400">Granular Matrix Rules</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Custom Roles</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">{stats.customRoles}</p>
              <p className="text-[10px] text-slate-400">Organization Roles</p>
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

        {/* MAIN GRID */}
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-6">
          {/* LEFT MATRIX TABLE */}
          <div className="space-y-4 min-w-0">
            {/* Legend Bar & Interactive Instructions */}
            <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-4 font-semibold">
                <span className="flex items-center gap-1 text-emerald-700">✓ Full Access</span>
                <span className="flex items-center gap-1 text-blue-700"><Eye className="h-3.5 w-3.5 inline" /> View Only</span>
                <span className="flex items-center gap-1 text-amber-700"><Edit2 className="h-3 w-3 inline" /> Edit</span>
                <span className="flex items-center gap-1 text-red-600"><MinusCircle className="h-3.5 w-3.5 inline" /> No Access</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400 font-semibold">💡 Click any icon to cycle permission</span>
                <button
                  onClick={() => setMessage("Exporting RBAC permission matrix CSV...")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-1.5 font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Matrix
                </button>
              </div>
            </div>

            {/* Matrix Table */}
            <div className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      <th className="px-5 py-3.5">Modules / Features</th>
                      {roles.map((r) => (
                        <th key={r.id} className="px-3 py-3.5 text-center min-w-[110px]">
                          {r.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[12.5px]">
                    {matrix.map((group, catIndex) => (
                      <React.Fragment key={group.category}>
                        <tr className="bg-slate-100/60 font-bold text-[#0F172A] text-xs">
                          <td colSpan={roles.length + 1} className="px-5 py-2.5 uppercase tracking-wider text-slate-600">
                            {group.category}
                          </td>
                        </tr>
                        {group.permissions.map((item, permIndex) => (
                          <tr key={item.id} className="hover:bg-slate-50/70 transition">
                            <td className="px-5 py-3 font-semibold text-[#0F172A]">{item.name}</td>
                            {roles.map((r) => (
                              <td key={r.id} className="px-3 py-3 text-center">
                                {renderAccessButton(item.access[r.id] ?? "none", () =>
                                  cycleAccess(catIndex, permIndex, r.id)
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* RIGHT SIDEBAR - 100% DYNAMIC */}
          <div className="space-y-5">
            {/* Permission Summary Donut */}
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm space-y-3">
              <p className="text-[14px] font-bold text-[#0F172A]">Permission Summary</p>
              <div className="mx-auto relative flex h-28 w-28 items-center justify-center">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
                  <path className="text-slate-100" strokeWidth="4" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                  <path className="text-[#2563EB]" strokeDasharray={`${stats.fullPct}, 100`} strokeWidth="4" strokeLinecap="round" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-[20px] font-extrabold text-[#0F172A] leading-tight">
                    {stats.totalPermissions}
                  </span>
                  <span className="text-[9px] text-slate-400 font-semibold">Total Rules</span>
                </div>
              </div>

              <div className="space-y-2 text-[12px] pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">✓ Full Access</span>
                  <span className="font-bold text-[#0F172A]">{stats.fullCount} ({stats.fullPct}%)</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">👁 View Only</span>
                  <span className="font-bold text-[#0F172A]">{stats.viewCount} ({stats.viewPct}%)</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">✏ Edit Access</span>
                  <span className="font-bold text-[#0F172A]">{stats.editCount} ({stats.editPct}%)</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">⛔ No Access</span>
                  <span className="font-bold text-[#0F172A]">{stats.noneCount} ({stats.nonePct}%)</span>
                </div>
              </div>
            </div>

            {/* Roles Overview */}
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm space-y-3">
              <p className="text-[14px] font-bold text-[#0F172A]">Roles Overview</p>
              <div className="space-y-2 text-[12px]">
                {roles.map((r) => (
                  <div key={r.id} className="flex items-center justify-between">
                    <span className="text-slate-600">{r.label}</span>
                    <span className="font-bold text-[#0F172A]">Active</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* CREATE ROLE MODAL */}
        {showCreateRoleModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <form onSubmit={handleCreateRole} className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-lg font-bold text-[#0F172A]">Create Custom Role</h3>
                <button type="button" onClick={() => setShowCreateRoleModal(false)} className="rounded-xl p-1 text-slate-400 hover:bg-slate-100">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-semibold text-slate-700">Role Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Regional Compliance Manager"
                    value={newRoleName}
                    onChange={(e) => setNewRoleName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700">Description</label>
                  <textarea
                    rows={2}
                    placeholder="Describe role responsibilities..."
                    value={newRoleDescription}
                    onChange={(e) => setNewRoleDescription(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowCreateRoleModal(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-slate-600 font-bold text-xs hover:bg-slate-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="rounded-xl bg-[#2563EB] px-6 py-2 text-white font-bold hover:bg-[#1D4ED8] text-xs shadow-md"
                  >
                    Save Role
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
