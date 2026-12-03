"use client";

import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { LogOut, MessageCircle, Headphones } from "lucide-react";

import { getActiveNavigationHref, getNavigationSectionsForRole } from "@/lib/navigation";
import { getAccountLabel, getInitials, type AccountRole } from "@/lib/account";
import { getCurrentUser } from "@/lib/trigger-api";
import { performSignOut } from "@/lib/auth-state";

type CurrentUser = Awaited<ReturnType<typeof getCurrentUser>>["user"];

export default function Sidebar() {
  const pathname = usePathname();
  const [permissions, setPermissions] = useState<string[] | null>(null);
  const [account, setAccount] = useState<CurrentUser | null>(null);
  const role = account?.role as AccountRole | null | undefined;
  const isLoadingAccount = permissions === null && account === null;

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const me = await getCurrentUser();
        if (!active) return;
        setPermissions(me.permissions ?? []);
        setAccount(me.user);
      } catch {
        if (active) {
          setPermissions([]);
          setAccount(null);
        }
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, []);

  const visibleSections = useMemo(
    () =>
      getNavigationSectionsForRole(role)
        .map((section) => ({
          ...section,
          items: section.items.filter((menu) => {
            if (role === "CUSTOMER") return true;
            if (!menu.requiredPermission) return true;
            return permissions?.includes(menu.requiredPermission) ?? false;
          }),
        }))
        .filter((section) => section.items.length > 0),
    [permissions, role]
  );

  const activeNavigationHref = useMemo(
    () => getActiveNavigationHref(pathname, visibleSections.flatMap((section) => section.items)),
    [pathname, visibleSections]
  );

  const renderMenu = (items: ReturnType<typeof getNavigationSectionsForRole>[number]["items"]) =>
    items.map((menu) => {
      const Icon = menu.icon;
      const active = activeNavigationHref === menu.href;

      return (
        <Link
          key={menu.title}
          href={menu.href}
          className={cn(
            "group flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[13px] font-medium transition-all duration-150",
            active
              ? "bg-[#EEF4FF] text-[#163B8C] font-semibold"
              : "text-[#4B5563] hover:bg-[#F5F7FF] hover:text-[#163B8C]"
          )}
        >
          <span
            className={cn(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-all",
              active
                ? "bg-[#163B8C] text-white"
                : "bg-transparent text-[#6B7280] group-hover:bg-[#EEF4FF] group-hover:text-[#163B8C]"
            )}
          >
            <Icon className="h-[15px] w-[15px]" />
          </span>
          <span className="truncate">{menu.title}</span>
        </Link>
      );
    });

  return (
    <aside className="sticky top-0 flex h-screen w-[220px] shrink-0 flex-col border-r border-[#E8EEF8] bg-white">
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-4 border-b border-[#EEF2F8]">
        <Image
          src="/inherix_logo.webp"
          alt="INHERIX Logo"
          width={36}
          height={36}
          className="object-contain shrink-0"
          priority
        />
        <div>
          <h1 className="text-[17px] font-bold tracking-tight text-[#163B8C] leading-none">INHERIX</h1>
          <p className="text-[10px] font-medium text-[#6B7280] mt-0.5 leading-none">Your Family, Your Legacy. Protected.</p>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        {isLoadingAccount ? (
          <div className="px-3 py-3 text-[12px] text-slate-400">Loading...</div>
        ) : (
          <div className="space-y-1">
            {visibleSections.map((section) => (
              <div key={section.title || "section"}>
                {section.title ? (
                  <p className="mb-1.5 mt-3 px-3 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                    {section.title}
                  </p>
                ) : null}
                <div className="space-y-0.5">{renderMenu(section.items)}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Support & Sign Out Section */}
      <div className="sticky bottom-0 bg-white border-t border-slate-100 p-3 space-y-2 z-20 shadow-sm">
        {/* Need Help Card */}
        <div className="rounded-2xl bg-[#F5F7FB] border border-[#E8EEF8] p-3">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white border border-[#E8EEF8] shadow-xs overflow-hidden">
              {/* Support avatar */}
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="8" r="4" fill="#163B8C" opacity="0.15"/>
                <circle cx="12" cy="8" r="3" fill="#163B8C"/>
                <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" stroke="#163B8C" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </div>
            <div>
              <p className="text-[12px] font-bold text-[#0F172A]">Need Help?</p>
              <p className="text-[10px] text-slate-400">We are here for you.</p>
            </div>
          </div>
          <a
            href="https://wa.me/917291886646?text=Hello%2C%20I%20need%20help%20with%20Inherix."
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#163B8C] px-3 py-1.5 text-[11.5px] font-bold text-white transition hover:bg-[#0F2B6B] active:scale-95"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Chat with Support
          </a>
        </div>

        {/* Sign Out - Highly Visible */}
        <button
          onClick={() => void performSignOut()}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 py-2.5 text-[12.5px] font-bold text-red-600 transition hover:bg-red-600 hover:text-white hover:border-red-600 shadow-xs cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </aside>
  );
}
