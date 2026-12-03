"use client";

import { usePathname } from "next/navigation";
import { ArrowLeft, Menu, HelpCircle } from "lucide-react";
import Link from "next/link";
import NotificationsDropdown from "./NotificationsDropdown";

interface Props {
  setOpen: (value: boolean) => void;
}

// Route → title/config mapping
const routeConfig: Record<
  string,
  { title: string; showBack?: string; showHelp?: boolean; brand?: boolean }
> = {
  "/dashboard": { title: "INHERIX", brand: true },
  "/dashboard/vault": { title: "Create Vault Profile", showBack: "/dashboard", showHelp: true },
  "/dashboard/family": { title: "Beneficiaries & Family", showBack: "/dashboard", showHelp: true },
  "/dashboard/connections": { title: "Digital Instructions", showBack: "/dashboard", showHelp: true },
  "/dashboard/tasks": { title: "Digital Assets", showBack: "/dashboard", showHelp: true },
  "/dashboard/profile": { title: "Profile & Settings", showBack: "/dashboard" },
  "/dashboard/profile/account": { title: "Personal Information", showBack: "/dashboard/profile" },
  "/dashboard/profile/security": { title: "Account Security", showBack: "/dashboard/profile" },
  "/dashboard/profile/notifications": { title: "Notifications", showBack: "/dashboard/profile" },
  "/dashboard/profile/support": { title: "Help Center", showBack: "/dashboard/profile" },
  "/dashboard/profile/about": { title: "About Inherix", showBack: "/dashboard/profile" },
  "/dashboard/activation": { title: "Continuity Plan", showBack: "/dashboard", showHelp: true },
  "/dashboard/audit": { title: "Audit Log", showBack: "/dashboard" },
  "/dashboard/emergency": { title: "Emergency Trigger", showBack: "/dashboard" },
  "/dashboard/records": { title: "My Vault Records", showBack: "/dashboard", showHelp: true },
  // Nominee routes
  "/dashboard/released-documents": { title: "Assigned Documents", showHelp: true },
  "/dashboard/released-documents/request": { title: "Proof Request Desk", showBack: "/dashboard/released-documents", showHelp: true },
  "/dashboard/emergency/upload-proof": { title: "Upload Proof", showBack: "/dashboard/released-documents", showHelp: true },
  // Verification Officer routes
  "/dashboard/emergency/verification": { title: "Verification Desk", showHelp: true },
  // Admin & Super Admin routes
  "/dashboard/admin": { title: "Admin Console", showHelp: true },
  "/dashboard/admin/users": { title: "Users & Nominees", showBack: "/dashboard/admin", showHelp: true },
  "/dashboard/admin/approvals": { title: "Final Approvals", showBack: "/dashboard/admin", showHelp: true },
  "/dashboard/releases": { title: "Release Console", showBack: "/dashboard/admin", showHelp: true },
  "/dashboard/admin/officers": { title: "Officers Registry", showBack: "/dashboard/admin", showHelp: true },
  "/dashboard/admin/setup": { title: "Admin & Officer Setup", showBack: "/dashboard/admin", showHelp: true },
  "/dashboard/admin/rbac": { title: "RBAC Matrix", showBack: "/dashboard/admin", showHelp: true },
  "/dashboard/admin/profiles": { title: "Profile Matrix", showBack: "/dashboard/admin", showHelp: true },
  "/dashboard/admin/audit": { title: "Audit Center", showBack: "/dashboard/admin" },
  "/dashboard/admin/security": { title: "Security Events", showBack: "/dashboard/admin" },
};

function getRouteConfig(pathname: string) {
  const normalized = pathname.replace(/\/+$/, "") || "/dashboard";

  // Exact match first
  if (routeConfig[normalized]) return routeConfig[normalized];

  // Longest prefix match
  const sorted = Object.keys(routeConfig).sort((a, b) => b.length - a.length);
  for (const key of sorted) {
    if (normalized.startsWith(key + "/") || normalized === key) {
      return routeConfig[key];
    }
  }

  // Fallback: derive title from last segment
  const segment = normalized.split("/").filter(Boolean).pop() ?? "Dashboard";
  const parentPath = normalized.split("/").slice(0, -1).join("/") || "/dashboard";
  return {
    title: segment.charAt(0).toUpperCase() + segment.slice(1).replace(/-/g, " "),
    showBack: parentPath,
  };
}

export default function MobileTopbar({ setOpen }: Props) {
  const pathname = usePathname();
  const config = getRouteConfig(pathname);

  return (
    <header
      className="sticky top-0 z-40 flex h-14 items-center justify-between px-4 xl:hidden"
      style={{
        background: "rgba(255,255,255,0.97)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        borderBottom: "1px solid rgba(226,232,240,0.7)",
        boxShadow: "0 1px 8px rgba(15,23,42,0.04)",
        paddingTop: "env(safe-area-inset-top, 0px)",
      }}
    >
      {/* Left: hamburger and optional back button */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => setOpen(true)}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-[#0F172A] transition hover:bg-slate-100"
          aria-label="Open Navigation Menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        {config.showBack && (
          <Link
            href={config.showBack}
            aria-label="Go back"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#0F172A] transition hover:bg-slate-100"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
        )}
      </div>

      {/* Center: title or brand */}
      <div className="flex flex-col items-center justify-center text-center">
        {config.brand ? (
          <>
            <span className="text-[18px] font-extrabold tracking-tight text-[#163B8C] leading-tight">
              INHERIX
            </span>
            <span className="text-[9px] font-medium text-slate-400 tracking-wide -mt-0.5">
              Digital Continuity, Secured.
            </span>
          </>
        ) : (
          <h1 className="text-[16px] font-semibold tracking-tight text-[#0F172A] truncate max-w-[200px]">
            {config.title}
          </h1>
        )}
      </div>

      {/* Right: help icon or notification bell */}
      <div className="flex h-9 w-9 items-center justify-center">
        {config.showHelp ? (
          <button
            aria-label="Help"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100"
          >
            <HelpCircle className="h-5 w-5" />
          </button>
        ) : (
          <NotificationsDropdown />
        )}
      </div>
    </header>
  );
}
