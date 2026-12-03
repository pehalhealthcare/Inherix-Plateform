"use client";

import { Bell, Search, SlidersHorizontal, LogOut, User, Settings, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useRef, useCallback } from "react";
import { usePathname } from "next/navigation";
import { getCurrentUser } from "@/lib/trigger-api";
import { performSignOut } from "@/lib/auth-state";
import NotificationsDropdown from "./NotificationsDropdown";

const PAGE_SEARCH_PLACEHOLDERS: Record<string, string> = {
  "/dashboard": "Search documents in your vault...",
  "/dashboard/vault": "Search documents in your vault...",
  "/dashboard/records": "Search records...",
  "/dashboard/family": "Search family members...",
  "/dashboard/connections": "Search connections...",
  "/dashboard/emergency": "Search emergency settings...",
  "/dashboard/activation": "Search your continuity plan...",
  "/dashboard/profile": "Search settings, privacy, help...",
};

function getSearchPlaceholder(pathname: string): string {
  for (const [prefix, label] of Object.entries(PAGE_SEARCH_PLACEHOLDERS)) {
    if (pathname === prefix || pathname.startsWith(prefix + "/")) {
      return label;
    }
  }
  return "Ask INHERIX or search anything...";
}

export default function Topbar() {
  const [account, setAccount] = useState<any>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const placeholder = getSearchPlaceholder(pathname);

  useEffect(() => {
    getCurrentUser().then((res) => setAccount(res.user)).catch(() => {});
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const firstName = account?.fullName?.split(" ")[0] ?? "User";
  const initials = account?.fullName
    ? account.fullName.split(" ").map((n: string) => n[0]).join("").substring(0, 2).toUpperCase()
    : "IN";

  return (
    <header className="sticky top-0 z-40 hidden h-[68px] w-full items-center justify-between border-b border-[#E8EEF8] bg-white px-6 xl:flex">
      {/* Search bar */}
      <div className="flex w-full max-w-[420px] items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-500 transition-all focus-within:border-[#163B8C] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#163B8C]/10">
        <Search className="h-4 w-4 shrink-0 text-slate-400" />
        <input
          type="text"
          placeholder={placeholder}
          className="flex-1 bg-transparent outline-none placeholder:text-slate-400 text-[13px]"
        />
        <button className="flex shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white p-1 text-slate-400 transition hover:border-slate-300 hover:text-slate-500">
          <SlidersHorizontal className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Right side */}
      <div className="flex items-center gap-3">
        {/* Notifications */}
        <NotificationsDropdown />

        {/* Divider */}
        <div className="h-8 w-px bg-slate-100" />

        {/* Profile */}
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2.5 rounded-xl p-1.5 pr-3 transition-colors hover:bg-slate-50"
          >
            {/* Avatar */}
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#163B8C] to-[#2956B4] text-[13px] font-bold text-white shadow-sm">
              {initials}
            </div>
            {/* Name + role */}
            <div className="hidden sm:block text-left">
              <p className="text-[13px] font-semibold text-[#0F172A] leading-tight">
                Hello, {firstName} <span className="text-[#F59E0B]">👋</span>
              </p>
              <p className="text-[10.5px] font-medium text-slate-400 leading-tight mt-0.5">
                {account?.role ? account.role.replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase()) : "Account Owner"}
              </p>
            </div>
            <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${dropdownOpen ? "rotate-180" : ""}`} />
          </button>

          {/* Dropdown */}
          {dropdownOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white p-2 shadow-xl border border-slate-100 z-50 animate-in fade-in zoom-in-95 duration-150">
              {/* User info */}
              <div className="px-3 py-2.5 border-b border-slate-50 mb-1">
                <p className="text-[13px] font-bold text-[#0F172A]">{account?.fullName ?? "Account Owner"}</p>
                <p className="text-[11px] text-slate-400 truncate mt-0.5">{account?.email ?? ""}</p>
              </div>
              <Link
                href="/dashboard/profile"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#163B8C] transition-colors"
              >
                <User className="w-4 h-4 text-slate-400" />
                Profile Settings
              </Link>
              <Link
                href="/dashboard/security"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#163B8C] transition-colors"
              >
                <Settings className="w-4 h-4 text-slate-400" />
                Security Center
              </Link>
              <div className="my-1 border-t border-slate-50" />
              <button
                onClick={() => void performSignOut()}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[12px] font-bold text-red-600 hover:bg-red-50 transition-colors"
              >
                <LogOut className="w-4 h-4 text-red-400" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
