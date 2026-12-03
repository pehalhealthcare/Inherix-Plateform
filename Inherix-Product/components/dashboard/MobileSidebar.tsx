"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, X, LogOut, User, Settings } from "lucide-react";
import { ShareAppButton } from "@/components/inherix/share-button";

import { getActiveNavigationHref, getNavigationSectionsForRole } from "@/lib/navigation";
import { getAccountLabel, getInitials, type AccountRole } from "@/lib/account";
import { getCurrentUser } from "@/lib/trigger-api";
import { clearAccessToken, performSignOut } from "@/lib/auth-state";

type CurrentUser = Awaited<ReturnType<typeof getCurrentUser>>["user"];

interface Props {
  open: boolean;
  setOpen: (value: boolean) => void;
}

export default function MobileSidebar({ open, setOpen }: Props) {
  const pathname = usePathname();
  const [permissions, setPermissions] = useState<string[] | null>(null);
  const [account, setAccount] = useState<CurrentUser | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const role = account?.role as AccountRole | null | undefined;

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

  async function handleSignOut() {
    await performSignOut();
  }


  const renderMenu = (
    items: ReturnType<typeof getNavigationSectionsForRole>[number]["items"]
  ) =>
    items.map((menu) => {
      const Icon = menu.icon;
      const active = activeNavigationHref === menu.href;

      return (
        <Link
          key={menu.title}
          href={menu.href}
          onClick={() => setOpen(false)}
          className={`flex items-center gap-3 rounded-2xl px-3 py-3 text-[14px] font-medium transition-all duration-200 ${
            active
              ? "bg-[#163B8C] text-white shadow-sm"
              : "text-[#334155] hover:bg-[#EEF4FF] hover:text-[#163B8C]"
          }`}
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span className="truncate">{menu.title}</span>
        </Link>
      );
    });

  const profileHref =
    role === "CUSTOMER"
      ? "/dashboard/profile"
      : role === "ADMIN" || role === "SUPER_ADMIN"
      ? "/dashboard/admin"
      : role === "VERIFICATION_OFFICER"
      ? "/dashboard/emergency/verification"
      : "/dashboard/released-documents";

  return (
    <>
      {open && (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm xl:hidden"
        />
      )}

      <aside
        className={`
    fixed
    top-0
    left-0
    z-[105]
    flex
    h-[100dvh]
    w-[85vw]
    max-w-[320px]
    flex-col
    border-r
    border-[#DCE3EC]
    bg-white
    shadow-2xl
    transition-transform
    duration-300
    xl:hidden
    ${open ? "translate-x-0" : "-translate-x-full"}
  `}
      >
        <div className="shrink-0 border-b border-[#E8EEF5] px-5 py-4">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-[26px] font-semibold tracking-tight text-[#163B8C]">
                  INHERIX
                </h1>
              </div>

              <p className="text-[11px] font-medium text-slate-500">
                Digital Continuity Institution
              </p>
              
              <div className="mt-3">
                <ShareAppButton variant="ghost" className="h-8 text-xs bg-[#F8FBFF] hover:bg-[#EEF4FF] px-3" text="Share INHERIX" />
              </div>
            </div>

            <button
              onClick={() => setOpen(false)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#DCE3EC]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 py-3">
          <div className="space-y-2 pb-6">
            {visibleSections.map((section) => (
              <div key={section.title}>
                <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-slate-400">
                  {section.title.toUpperCase()}
                </p>

                <div className="space-y-1">{renderMenu(section.items)}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Profile + Sign-out panel - Permanently Visible */}
        <div className="shrink-0 border-t border-[#E8EEF5] bg-white p-4 space-y-2.5 shadow-lg">
          <Link
            href={profileHref}
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-3 rounded-2xl border border-[#DCE3EC] bg-[#FAFBFC] px-3 py-2.5 transition hover:bg-[#EEF4FF]"
          >
            <div className="relative">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#163B8C] text-xs font-semibold text-white">
                {getInitials(account?.fullName ?? "INHERIX")}
              </div>
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
            </div>

            <div className="flex-1 text-left min-w-0">
              <h3 className="text-[13px] font-semibold text-[#0F172A] truncate">
                {account?.fullName ?? "Signed-in account"}
              </h3>
              <p className="text-[11px] text-slate-500">{getAccountLabel(account?.role)}</p>
            </div>

            <User className="h-4 w-4 text-slate-400 shrink-0" />
          </Link>

          {/* Prominent Always-Visible Sign Out Button */}
          <button
            onClick={() => void handleSignOut()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 py-3 text-sm font-bold text-red-600 transition hover:bg-red-600 hover:text-white shadow-xs cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
