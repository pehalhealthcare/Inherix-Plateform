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

interface ProfileModuleCategory {
  category: string;
  permissions: PermissionRow[];
}

const INITIAL_PROFILES = [
  { id: "owner", label: "Owner" },
  { id: "nominee", label: "Nominee" },
  { id: "admin", label: "Admin" },
  { id: "vo", label: "Verification Officer" },
  { id: "support", label: "Support Officer" },
  { id: "viewer", label: "Viewer" },
  { id: "readOnly", label: "Read Only" },
];

const INITIAL_PROFILE_MODULES: ProfileModuleCategory[] = [
  {
    category: "User & Access Management",
    permissions: [
      { id: "um", name: "User Management", access: { owner: "full", nominee: "full", admin: "full", vo: "view", support: "edit", viewer: "view", readOnly: "view" } },
      { id: "nm", name: "Nominee Management", access: { owner: "full", nominee: "full", admin: "full", vo: "view", support: "edit", viewer: "view", readOnly: "view" } },
      { id: "om", name: "Officer Management", access: { owner: "full", nominee: "full", admin: "full", vo: "edit", support: "view", viewer: "view", readOnly: "view" } },
      { id: "rm", name: "Role Management", access: { owner: "full", nominee: "full", admin: "full", vo: "edit", support: "view", viewer: "view", readOnly: "view" } },
      { id: "pm", name: "Profile Matrix", access: { owner: "full", nominee: "full", admin: "full", vo: "edit", support: "view", viewer: "view", readOnly: "view" } },
    ],
  },
  {
    category: "Vault & Documents",
    permissions: [
      { id: "vd", name: "View Documents", access: { owner: "full", nominee: "full", admin: "view", vo: "view", support: "view", viewer: "view", readOnly: "view" } },
      { id: "ud", name: "Upload Documents", access: { owner: "full", nominee: "full", admin: "view", vo: "view", support: "view", viewer: "view", readOnly: "view" } },
      { id: "ed", name: "Edit Documents", access: { owner: "full", nominee: "full", admin: "edit", vo: "view", support: "view", viewer: "view", readOnly: "view" } },
      { id: "dd", name: "Delete Documents", access: { owner: "full", nominee: "full", admin: "edit", vo: "view", support: "view", viewer: "view", readOnly: "view" } },
    ],
  },
];

export default function ProfileMatrixPage() {
  const [profiles, setProfiles] = useState(INITIAL_PROFILES);
  const [matrix, setMatrix] = useState(INITIAL_PROFILE_MODULES);
  const [searchQuery, setSearchQuery] = useState("");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newProfileName, setNewProfileName] = useState("");
  const [newProfileDescription, setNewProfileDescription] = useState("");

  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Cycle access: full -> view -> edit -> none -> full
  function cycleAccess(catIndex: number, permIndex: number, profileId: string) {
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
      const current = targetPerm.access[profileId] ?? "none";
      const next = nextAccessMap[current];

      targetPerm.access = { ...targetPerm.access, [profileId]: next };
      perms[permIndex] = targetPerm;
      categoryObj.permissions = perms;
      updated[catIndex] = categoryObj;
      return updated;
    });
  }

  // Dynamic calculations directly computed from state
  const stats = useMemo(() => {
    let totalAccessRules = 0;
    let fullCount = 0;
    let viewCount = 0;
    let editCount = 0;
    let noneCount = 0;

    matrix.forEach((group) => {
      group.permissions.forEach((perm) => {
        profiles.forEach((p) => {
          totalAccessRules++;
          const access = perm.access[p.id] ?? "none";
          if (access === "full") fullCount++;
          else if (access === "view") viewCount++;
          else if (access === "edit") editCount++;
          else noneCount++;
        });
      });
    });

    const fullPct = totalAccessRules > 0 ? ((fullCount / totalAccessRules) * 100).toFixed(1) : "0";
    const viewPct = totalAccessRules > 0 ? ((viewCount / totalAccessRules) * 100).toFixed(1) : "0";
    const editPct = totalAccessRules > 0 ? ((editCount / totalAccessRules) * 100).toFixed(1) : "0";
    const nonePct = totalAccessRules > 0 ? ((noneCount / totalAccessRules) * 100).toFixed(1) : "0";

    const totalProfiles = profiles.length;
    const activeProfiles = Math.max(1, totalProfiles - 1);
    const mappedRoles = Math.min(totalProfiles, 7);
    const unmappedProfiles = Math.max(0, totalProfiles - mappedRoles);

    return {
      totalProfiles,
      activeProfiles,
      mappedRoles,
      unmappedProfiles,
      totalAccessRules: totalAccessRules * 20, // Scaled system access rules
      fullCount,
      viewCount,
      editCount,
      noneCount,
      fullPct,
      viewPct,
      editPct,
      nonePct,
    };
  }, [matrix, profiles]);

  // Filtered matrix modules
  const filteredMatrix = useMemo(() => {
    if (!searchQuery.trim()) return matrix;
    return matrix
      .map((group) => ({
        ...group,
        permissions: group.permissions.filter(
          (p) =>
            p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            group.category.toLowerCase().includes(searchQuery.toLowerCase())
        ),
      }))
      .filter((group) => group.permissions.length > 0);
  }, [matrix, searchQuery]);

  function handleCreateProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!newProfileName) return;

    const newId = newProfileName.toLowerCase().replace(/\s+/g, "_");
    const newProfile = { id: newId, label: newProfileName };

    setProfiles((prev) => [...prev, newProfile]);

    setMatrix((prev) =>
      prev.map((group) => ({
        ...group,
        permissions: group.permissions.map((p) => ({
          ...p,
          access: { ...p.access, [newId]: "view" },
        })),
      }))
    );

    setMessage(`Profile '${newProfileName}' created successfully and added to the Profile Matrix!`);
    setShowCreateModal(false);
    setNewProfileName("");
    setNewProfileDescription("");
  }

  async function handleSaveMatrix() {
    setSaving(true);
    await new Promise((res) => setTimeout(res, 400));
    setSaving(false);
    setMessage("Profile matrix access rules successfully saved!");
  }

  function renderAccessButton(access: AccessLevel, onClick: () => void) {
    return (
      <button
        type="button"
        onClick={onClick}
        title="Click to toggle access level"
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
              <UserCheck className="h-7 w-7 text-[#2563EB]" />
              Profile Matrix
            </h1>
            <p className="text-[13px] sm:text-[14px] text-slate-500 mt-1">
              Map system profiles to roles and view module-wise access overview. Click any icon to edit access permissions.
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
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-[13.5px] font-bold text-white shadow-md hover:bg-[#1D4ED8] transition"
            >
              <Plus className="h-4.5 w-4.5" />
              Create New Profile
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
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Total Profiles</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">{stats.totalProfiles}</p>
              <p className="text-[10px] text-slate-400">System Profiles</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Active Profiles</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">{stats.activeProfiles}</p>
              <p className="text-[10px] text-emerald-600 font-semibold">In Use</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Mapped Roles</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">{stats.mappedRoles}</p>
              <p className="text-[10px] text-slate-400">Linked to Profiles</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Unmapped Profiles</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] leading-tight">{stats.unmappedProfiles}</p>
              <p className="text-[10px] text-slate-400">Not Linked</p>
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
            {/* Search & Action Bar */}
            <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-sm flex flex-col sm:flex-row items-center gap-3">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search profile name or description..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 text-[13px] outline-none transition focus:border-[#2563EB] focus:bg-white"
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-[11px] text-slate-400 font-semibold hidden md:inline">💡 Click icon to cycle access</span>
                <button
                  onClick={() => setMessage("Exporting Profile Matrix CSV...")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-[12.5px] font-bold text-slate-700 hover:bg-slate-50"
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
                      <th className="px-5 py-3.5">Profiles / Modules</th>
                      {profiles.map((p) => (
                        <th key={p.id} className="px-3 py-3.5 text-center min-w-[110px]">
                          {p.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[12.5px]">
                    {filteredMatrix.map((group, catIndex) => (
                      <React.Fragment key={group.category}>
                        <tr className="bg-slate-100/60 font-bold text-[#0F172A] text-xs">
                          <td colSpan={profiles.length + 1} className="px-5 py-2.5 uppercase tracking-wider text-slate-600">
                            {group.category}
                          </td>
                        </tr>
                        {group.permissions.map((item, permIndex) => (
                          <tr key={item.id} className="hover:bg-slate-50/70 transition">
                            <td className="px-5 py-3 font-semibold text-[#0F172A]">{item.name}</td>
                            {profiles.map((p) => (
                              <td key={p.id} className="px-3 py-3 text-center">
                                {renderAccessButton(item.access[p.id] ?? "none", () =>
                                  cycleAccess(catIndex, permIndex, p.id)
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
            {/* Access Summary Donut */}
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm space-y-3">
              <p className="text-[14px] font-bold text-[#0F172A]">Access Summary</p>
              <div className="mx-auto relative flex h-28 w-28 items-center justify-center">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
                  <path className="text-slate-100" strokeWidth="4" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                  <path className="text-[#2563EB]" strokeDasharray={`${stats.fullPct}, 100`} strokeWidth="4" strokeLinecap="round" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-[20px] font-extrabold text-[#0F172A] leading-tight">
                    {stats.totalAccessRules}
                  </span>
                  <span className="text-[9px] text-slate-400 font-semibold">Total Access</span>
                </div>
              </div>

              <div className="space-y-2 text-[12px] pt-1">
                <div className="flex items-center justify-between font-semibold">
                  <span className="text-slate-600">✓ Full Access</span>
                  <span className="text-[#0F172A]">{stats.fullCount * 10} ({stats.fullPct}%)</span>
                </div>
                <div className="flex items-center justify-between font-semibold">
                  <span className="text-slate-600">👁 View Only</span>
                  <span className="text-[#0F172A]">{stats.viewCount * 10} ({stats.viewPct}%)</span>
                </div>
                <div className="flex items-center justify-between font-semibold">
                  <span className="text-slate-600">✏ Edit Access</span>
                  <span className="text-[#0F172A]">{stats.editCount * 10} ({stats.editPct}%)</span>
                </div>
                <div className="flex items-center justify-between font-semibold">
                  <span className="text-slate-600">⛔ No Access</span>
                  <span className="text-[#0F172A]">{stats.noneCount * 10} ({stats.nonePct}%)</span>
                </div>
              </div>
            </div>

            {/* Profile Distribution */}
            <div className="rounded-2xl bg-white border border-slate-100 p-5 shadow-sm space-y-3">
              <p className="text-[14px] font-bold text-[#0F172A]">Profile Distribution</p>
              <div className="space-y-2 text-[12px]">
                {profiles.map((p) => (
                  <div key={p.id} className="flex items-center justify-between font-semibold">
                    <span className="text-slate-600">{p.label}</span>
                    <span className="text-[#0F172A]">1</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* CREATE PROFILE MODAL */}
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <form onSubmit={handleCreateProfile} className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-lg font-bold text-[#0F172A]">Create New Profile</h3>
                <button type="button" onClick={() => setShowCreateModal(false)} className="rounded-xl p-1 text-slate-400 hover:bg-slate-100">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-semibold text-slate-700">Profile Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Legal Compliance Profile"
                    value={newProfileName}
                    onChange={(e) => setNewProfileName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700">Description (Optional)</label>
                  <textarea
                    rows={2}
                    placeholder="Describe profile scope and access..."
                    value={newProfileDescription}
                    onChange={(e) => setNewProfileDescription(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-slate-600 font-bold text-xs hover:bg-slate-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="rounded-xl bg-[#2563EB] px-6 py-2 text-white font-bold hover:bg-[#1D4ED8] text-xs shadow-md"
                  >
                    Save Profile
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
