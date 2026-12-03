"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ClipboardCheck,
  FolderOpen,
  History,
  Home,
  Inbox,
  MoreHorizontal,
  Plus,
  Settings,
  ShieldCheck,
  Upload,
  User,
  Users,
} from "lucide-react";

import { inferAccountRole, type AccountRole } from "@/lib/account";
import { getCurrentUser } from "@/lib/trigger-api";

type NavItem = {
  label: string;
  href: string;
  icon: any;
  exact?: boolean;
};

export default function MobileBottomNav() {
  const pathname = usePathname();
  const [role, setRole] = useState<AccountRole | null>("CUSTOMER");

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const me = await getCurrentUser();
        if (active) {
          setRole(inferAccountRole(me.user.role, me.permissions));
        }
      } catch {
        if (active) {
          setRole("CUSTOMER");
        }
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, []);

  let primaryNavItems: NavItem[] = [
    { label: "Home", href: "/dashboard", icon: Home, exact: true },
    { label: "Vault", href: "/dashboard/records", icon: FolderOpen, exact: false },
    { label: "People", href: "/dashboard/family", icon: Users, exact: false },
    { label: "Profile", href: "/dashboard/profile", icon: Settings, exact: false },
  ];

  let fabHref = "/dashboard/vault";

  if (role === "ADMIN" || role === "SUPER_ADMIN") {
    primaryNavItems = [
      { label: "Admin", href: "/dashboard/admin", icon: Home, exact: true },
      { label: "Approvals", href: "/dashboard/admin/approvals", icon: ClipboardCheck, exact: false },
      { label: "Releases", href: "/dashboard/releases", icon: FolderOpen, exact: false },
      { label: "Settings", href: "/dashboard/profile", icon: Settings, exact: false },
    ];
    fabHref = "/dashboard/admin/setup";
  } else if (role === "VERIFICATION_OFFICER") {
    primaryNavItems = [
      { label: "Case Desk", href: "/dashboard/emergency/verification", icon: ShieldCheck, exact: true },
      { label: "Assigned", href: "/dashboard/emergency/verification?view=assigned", icon: Inbox, exact: false },
      { label: "Audit", href: "/dashboard/admin/audit", icon: History, exact: false },
      { label: "Profile", href: "/dashboard/profile", icon: User, exact: false },
    ];
    fabHref = "/dashboard/emergency/verification";
  } else if (role === "NOMINEE") {
    primaryNavItems = [
      { label: "Documents", href: "/dashboard/released-documents", icon: FolderOpen, exact: true },
      { label: "Proof Desk", href: "/dashboard/released-documents/request", icon: ShieldCheck, exact: false },
      { label: "Upload", href: "/dashboard/emergency/upload-proof", icon: Upload, exact: false },
      { label: "Profile", href: "/dashboard/profile", icon: User, exact: false },
    ];
    fabHref = "/dashboard/released-documents/request";
  }

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-[60] xl:hidden border-t border-slate-200/80 shadow-[0_-4px_20px_rgba(15,23,42,0.07)]"
      style={{
        background: "rgba(255,255,255,0.98)",
        backdropFilter: "blur(20px) saturate(180%)",
        WebkitBackdropFilter: "blur(20px) saturate(180%)",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      <div className="flex items-center justify-around px-2 py-1">
        {/* First two items */}
        {primaryNavItems.slice(0, 2).map((item) => {
          const Icon = item.icon;
          const isActive = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.label}
              href={item.href}
              className="relative flex flex-col items-center justify-center gap-1 min-w-[56px] py-1.5 px-1 transition-all duration-200 active:scale-95 group"
            >
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-2xl transition-all duration-200 ${
                  isActive ? "bg-[#EEF4FF]" : "group-hover:bg-slate-100/70"
                }`}
              >
                <Icon
                  className={`h-5 w-5 transition-colors ${isActive ? "text-[#163B8C]" : "text-slate-500"}`}
                  strokeWidth={isActive ? 2.4 : 2.0}
                />
              </div>
              <span
                className={`text-[10px] font-semibold transition-colors ${
                  isActive ? "text-[#163B8C]" : "text-slate-500"
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}

        {/* FAB Center Button */}
        <Link
          href={fabHref}
          className="relative -top-3 flex h-14 w-14 items-center justify-center rounded-full shadow-[0_8px_24px_rgba(22,59,140,0.35)] transition-all duration-200 active:scale-95 hover:scale-105"
          style={{ background: "linear-gradient(135deg, #163B8C 0%, #2563EB 100%)" }}
          aria-label="Quick Action"
        >
          <Plus className="h-6 w-6 text-white" strokeWidth={2.5} />
        </Link>

        {/* Last two items */}
        {primaryNavItems.slice(2, 4).map((item) => {
          const Icon = item.icon;
          const isActive = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.label}
              href={item.href}
              className="relative flex flex-col items-center justify-center gap-1 min-w-[56px] py-1.5 px-1 transition-all duration-200 active:scale-95 group"
            >
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-2xl transition-all duration-200 ${
                  isActive ? "bg-[#EEF4FF]" : "group-hover:bg-slate-100/70"
                }`}
              >
                <Icon
                  className={`h-5 w-5 transition-colors ${isActive ? "text-[#163B8C]" : "text-slate-500"}`}
                  strokeWidth={isActive ? 2.4 : 2.0}
                />
              </div>
              <span
                className={`text-[10px] font-semibold transition-colors ${
                  isActive ? "text-[#163B8C]" : "text-slate-500"
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

