"use client";

import { useState } from "react";
import { Headphones, X } from "lucide-react";

import Sidebar from "./Sidebar";
import MobileSidebar from "./MobileSidebar";
import MobileTopbar from "./MobileTopbar";
import MobileBottomNav from "./MobileBottomNav";
import Topbar from "./Topbar";
import { RecordsProvider } from "./RecordsProvider";
import TrustSecurityFooter from "./TrustSecurityFooter";
import { usePathname } from "next/navigation";

import { useProfile } from "@/hooks/use-profile";

import { FirstTimeVaultModal } from "./FirstTimeVaultModal";

interface Props {
  children: React.ReactNode;
}

export default function DashboardLayout({
  children,
}: Props) {
  const [open, setOpen] = useState(false);
  const [showWATooltip, setShowWATooltip] = useState(false);
  const pathname = usePathname();
  const { role } = useProfile();
  const isHomeDashboard = pathname === "/dashboard";

  const isStaffOrAdmin =
    role === "SUPER_ADMIN" ||
    role === "ADMIN" ||
    role === "VERIFICATION_OFFICER" ||
    pathname.startsWith("/dashboard/admin") ||
    pathname.startsWith("/dashboard/emergency/verification") ||
    pathname.startsWith("/dashboard/verification") ||
    pathname.startsWith("/dashboard/officers") ||
    pathname.startsWith("/dashboard/rbac") ||
    pathname.startsWith("/dashboard/governance");

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(22,59,140,0.06),_transparent_26%),linear-gradient(180deg,#F5F7FB_0%,#F5F7FB_100%)]" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>

      <div className="inherix-page-shell flex min-h-screen">
        <div className="hidden xl:block">
          <Sidebar />
        </div>
        <MobileSidebar
          open={open}
          setOpen={setOpen}
        />

        <RecordsProvider>
          <FirstTimeVaultModal />
          <div className="flex min-w-0 flex-1 flex-col">

            <Topbar />
            <MobileTopbar
              setOpen={setOpen}
            />

            <div className="inherix-content-shell w-full flex-1 pb-28 xl:pb-8">

              {children}

              {!isHomeDashboard && (
                <div className="px-4 sm:px-6 lg:px-8 mt-6">
                  <TrustSecurityFooter />
                </div>
              )}
            </div>

            <MobileBottomNav />
          </div>
        </RecordsProvider>

      </div>

      {/* Floating WhatsApp Support Button (Hidden for Super Admin & Verification Officers) */}
      {!isStaffOrAdmin && (
        <div
          className="group fixed bottom-20 right-3.5 sm:right-6 z-[70] flex flex-col items-end gap-2 xl:bottom-6"
          onMouseEnter={() => setShowWATooltip(true)}
          onMouseLeave={() => setShowWATooltip(false)}
          onPointerEnter={() => setShowWATooltip(true)}
          onPointerLeave={() => setShowWATooltip(false)}
          onTouchStart={() => setShowWATooltip(true)}
          onTouchEnd={() => setTimeout(() => setShowWATooltip(false), 2500)}
        >
          {/* Tooltip Card - Visible on CSS hover/focus/active OR React state showWATooltip */}
          <div
            className={`mb-1 flex items-center gap-3 rounded-2xl border border-blue-500/30 bg-gradient-to-r from-[#091738] via-[#0E2554] to-[#091738] px-3.5 py-2.5 sm:px-4 sm:py-3 text-white shadow-[0_12px_36px_rgba(9,23,56,0.45)] transition-all duration-200 ease-out origin-bottom-right ${
              showWATooltip
                ? "opacity-100 scale-100 translate-y-0 pointer-events-auto"
                : "opacity-0 scale-95 translate-y-2 pointer-events-none group-hover:opacity-100 group-hover:scale-100 group-hover:translate-y-0 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:scale-100 group-focus-within:translate-y-0 group-active:opacity-100 group-active:scale-100 group-active:translate-y-0"
            }`}
          >
            <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/20 border border-blue-400/30 text-blue-300">
              <Headphones className="h-4 w-4 sm:h-5 sm:w-5 stroke-[2]" />
            </div>
            <div className="text-left pr-2">
              <p className="text-xs font-bold leading-tight text-white whitespace-nowrap">Need Help?</p>
              <p className="mt-0.5 text-[10.5px] sm:text-[11px] font-medium leading-tight text-blue-200 whitespace-nowrap">Chat with Support</p>
            </div>
          </div>

          <a
            href="https://wa.me/917291886646?text=Hello%2C%20I%20need%20help%20with%20Inherix."
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat with us on WhatsApp"
            onMouseEnter={() => setShowWATooltip(true)}
            onMouseLeave={() => setShowWATooltip(false)}
            onPointerEnter={() => setShowWATooltip(true)}
            onPointerLeave={() => setShowWATooltip(false)}
            onFocus={() => setShowWATooltip(true)}
            onBlur={() => setShowWATooltip(false)}
            onTouchStart={() => setShowWATooltip(true)}
            onTouchEnd={() => setTimeout(() => setShowWATooltip(false), 2500)}
            className="relative flex h-13 w-13 sm:h-14 sm:w-14 items-center justify-center rounded-full transition-all duration-300 hover:scale-110 active:scale-95 shadow-[0_4px_24px_rgba(37,211,102,0.4)]"
            style={{
              backgroundColor: "#25D366",
            }}
          >
            {/* Pulse ring animation */}
            <span
              className="absolute inset-0 rounded-full opacity-30"
              style={{
                backgroundColor: "#25D366",
                animation: "whatsappPulse 2s cubic-bezier(0,0,0.2,1) infinite",
              }}
            />
            {/* WhatsApp icon */}
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="white"
              className="relative z-10 h-7 w-7"
            >
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
              <path d="M12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.978-1.413A9.953 9.953 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 10 2z" opacity="0"/>
              <path fillRule="evenodd" d="M12 2C6.477 2 2 6.477 2 12a9.954 9.954 0 001.437 5.168L2 22l4.979-1.413A9.953 9.953 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2zm0 18a7.952 7.952 0 01-4.053-1.107l-.29-.173-3.003.851.852-2.912-.19-.302A7.96 7.96 0 014 12c0-4.418 3.582-8 8-8s8 3.582 8 8-3.582 8-8 8z"/>
            </svg>
          </a>
        </div>
      )}

      <style>{`
        @keyframes whatsappPulse {
          0%, 100% { transform: scale(1); opacity: 0.3; }
          50% { transform: scale(1.5); opacity: 0; }
        }
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>

    </div>
  );
}
