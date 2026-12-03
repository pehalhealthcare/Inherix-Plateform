"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Clock,
  FileText,
  FolderLock,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";

import { useRecordsStore } from "@/components/dashboard/RecordsProvider";
import { useProfile } from "@/hooks/use-profile";

const SESSION_DISMISS_KEY = "inherix_first_time_vault_popup_dismissed";
const REOPEN_EVENT = "inherix_reopen_first_time_vault_modal";

export function triggerReopenFirstTimeVaultModal() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(REOPEN_EVENT));
  }
}

export function FirstTimeVaultModal() {
  const router = useRouter();
  const pathname = usePathname();
  const { vaults } = useRecordsStore();
  const { account, role, loading: profileLoading } = useProfile();

  const [isOpen, setIsOpen] = useState(false);
  const [userDismissed, setUserDismissed] = useState(false);

  const userRole = String(account?.role || role || "").toUpperCase();
  const isNonCustomerRoleOrPath =
    userRole !== "CUSTOMER" ||
    pathname.startsWith("/dashboard/released-documents") ||
    pathname.startsWith("/dashboard/connections") ||
    pathname.startsWith("/dashboard/admin") ||
    pathname.startsWith("/dashboard/emergency/verification") ||
    pathname.startsWith("/dashboard/verification") ||
    pathname.startsWith("/dashboard/officers") ||
    pathname.startsWith("/dashboard/rbac") ||
    pathname.startsWith("/dashboard/governance");

  const isOnVaultPage = pathname === "/dashboard/vault";
  const hasNoVaults = vaults.length === 0;

  useEffect(() => {
    if (typeof window !== "undefined") {
      const dismissed = sessionStorage.getItem(SESSION_DISMISS_KEY) === "true";
      setUserDismissed(dismissed);
    }
  }, []);

  // When a vault is created, mark setup as completed so pop-up never shows again
  useEffect(() => {
    if (!hasNoVaults && account?.id && typeof window !== "undefined") {
      try {
        localStorage.setItem(`inherix_vault_setup_completed_${account.id}`, "true");
        localStorage.removeItem("inherix_just_registered");
      } catch {
        // ignore storage error
      }
    }
  }, [hasNoVaults, account?.id]);

  useEffect(() => {
    if (profileLoading || isNonCustomerRoleOrPath || isOnVaultPage) {
      setIsOpen(false);
      return;
    }

    if (typeof window === "undefined") return;

    // Determine if the user is strictly a NEW CUSTOMER
    const userId = account?.id;
    const isCompletedEver = userId
      ? localStorage.getItem(`inherix_vault_setup_completed_${userId}`) === "true"
      : false;

    // Check account creation timestamp (within 7 days = new account)
    const createdAtMs = account?.createdAt ? new Date(account.createdAt).getTime() : 0;
    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
    const isAccountRecentlyCreated = createdAtMs > 0 && Date.now() - createdAtMs < SEVEN_DAYS_MS;
    const hasJustRegisteredFlag = localStorage.getItem("inherix_just_registered") === "true";

    const isNewCustomer = (isAccountRecentlyCreated || hasJustRegisteredFlag) && !isCompletedEver;

    // Trigger popup ONLY for new customers who have 0 vaults and haven't dismissed in current session
    if (isNewCustomer && hasNoVaults && !userDismissed) {
      const timer = setTimeout(() => {
        setIsOpen(true);
      }, 500); // Gentle 500ms delay for smooth page entry
      return () => clearTimeout(timer);
    } else {
      setIsOpen(false);
    }
  }, [hasNoVaults, isOnVaultPage, isNonCustomerRoleOrPath, profileLoading, userDismissed, account]);

  useEffect(() => {
    function handleReopen() {
      setUserDismissed(false);
      setIsOpen(true);
    }
    window.addEventListener(REOPEN_EVENT, handleReopen);
    return () => window.removeEventListener(REOPEN_EVENT, handleReopen);
  }, []);

  const handleDismiss = () => {
    setIsOpen(false);
    setUserDismissed(true);
    if (typeof window !== "undefined") {
      sessionStorage.setItem(SESSION_DISMISS_KEY, "true");
    }
  };

  const handleCreateVaultClick = () => {
    setIsOpen(false);
    router.push("/dashboard/vault");
  };

  if (!isOpen) return null;

  const onboardingSteps = [
    {
      step: 1,
      isCurrent: true,
      title: "Create Vault Container",
      subtitle: "First Step Mandatory",
      description: "Initialize your private AES-256 encrypted continuity vault to hold all vital family assets.",
      icon: FolderLock,
      badgeColor: "bg-[#163B8C] text-white shadow-md shadow-blue-500/20",
      accentBg: "bg-blue-50 border-blue-200 text-[#163B8C]",
    },
    {
      step: 2,
      isCurrent: false,
      title: "Add Nominees & Guardians",
      subtitle: "Step 2",
      description: "Designate family members & trusted advisors who can request access when needed.",
      icon: Users,
      badgeColor: "bg-slate-100 text-slate-600 border border-slate-200",
      accentBg: "bg-slate-50 border-slate-100 text-slate-600",
    },
    {
      step: 3,
      isCurrent: false,
      title: "Upload & Secure Records",
      subtitle: "Step 3",
      description: "Store bank accounts, real estate deeds, insurance policies & digital credentials.",
      icon: FileText,
      badgeColor: "bg-slate-100 text-slate-600 border border-slate-200",
      accentBg: "bg-slate-50 border-slate-100 text-slate-600",
    },
    {
      step: 4,
      isCurrent: false,
      title: "Set Emergency Triggers",
      subtitle: "Step 4",
      description: "Define automated inactivity rules & verification procedures for emergency handover.",
      icon: Clock,
      badgeColor: "bg-slate-100 text-slate-600 border border-slate-200",
      accentBg: "bg-slate-50 border-slate-100 text-slate-600",
    },
  ];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto animate-in fade-in duration-300">
      {/* Dim Backdrop with blur */}
      <div
        className="fixed inset-0 bg-slate-950/70 backdrop-blur-md transition-opacity"
        onClick={handleDismiss}
      />

      {/* Responsive Modal Shell */}
      <div className="relative w-full max-w-2xl rounded-3xl bg-white shadow-[0_25px_60px_-15px_rgba(15,23,42,0.4)] border border-slate-100 overflow-hidden z-10 my-auto animate-in zoom-in-95 duration-300">
        
        {/* Top Decorative Header Banner */}
        <div className="relative bg-gradient-to-r from-[#091738] via-[#163B8C] to-[#0F2B6B] p-6 sm:p-8 text-white overflow-hidden">
          {/* Subtle Background Glow Circles */}
          <div className="absolute -top-12 -right-12 h-40 w-40 rounded-full bg-blue-400/20 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-8 -left-8 h-32 w-32 rounded-full bg-indigo-400/20 blur-xl pointer-events-none" />

          {/* Close Button */}
          <button
            onClick={handleDismiss}
            aria-label="Close modal"
            className="absolute top-4 right-4 sm:top-5 sm:right-5 rounded-full p-2 text-white/70 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>

          {/* Header Content */}
          <div className="relative z-10 pr-8">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-200 text-xs font-bold uppercase tracking-wider mb-3">
              <Sparkles className="h-3.5 w-3.5 text-blue-300" />
              New Customer Onboarding • Step 1
            </div>

            <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-white leading-tight">
              Create Your Vault First to Get Started
            </h2>

            <p className="mt-2 text-xs sm:text-sm text-blue-100 leading-relaxed max-w-xl font-normal opacity-90">
              Welcome to Inherix! As a new customer, your mandatory first step is to create a private encrypted Vault container. Once created, you can proceed with adding nominees and securing your records.
            </p>
          </div>
        </div>

        {/* Modal Body: Steps Roadmap */}
        <div className="p-5 sm:p-7 space-y-6 max-h-[60vh] overflow-y-auto">
          
          {/* Step 1 Prominent Alert Card */}
          <div className="rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50/50 to-blue-50/30 border-2 border-blue-500/30 p-4 sm:p-5 shadow-sm relative overflow-hidden">
            <div className="flex items-start gap-3.5 sm:gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#163B8C] text-white shadow-md shadow-blue-900/20 ring-4 ring-blue-100">
                <FolderLock className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-md bg-[#163B8C] text-white text-[10px] font-extrabold tracking-wider uppercase">
                    Step 1 (Mandatory Action)
                  </span>
                  <span className="text-xs font-bold text-blue-900">Vault Container Required</span>
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Create Your Primary Digital Vault
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Your vault is your encrypted digital safe. You must create your first vault container before uploading documents or granting beneficiary access.
                </p>
              </div>
            </div>
          </div>

          {/* 4-Step Sequence Overview */}
          <div>
            <div className="flex items-center justify-between mb-3 px-1">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Full Continuity Setup Roadmap
              </h4>
              <span className="text-[11px] font-semibold text-[#163B8C] bg-blue-50 px-2.5 py-0.5 rounded-full">
                Step 1 of 4 Required
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {onboardingSteps.map((item) => {
                return (
                  <div
                    key={item.step}
                    className={`rounded-2xl p-3.5 transition-all border ${
                      item.isCurrent
                        ? "bg-white border-blue-500 shadow-md ring-2 ring-blue-500/10"
                        : "bg-slate-50/80 border-slate-200/80 opacity-75"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-bold text-xs ${item.badgeColor}`}
                      >
                        {item.isCurrent ? (
                          <Lock className="h-4.5 w-4.5" />
                        ) : (
                          <span>0{item.step}</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-xs font-extrabold ${
                              item.isCurrent ? "text-[#163B8C]" : "text-slate-700"
                            }`}
                          >
                            {item.title}
                          </span>
                          {item.isCurrent && (
                            <span className="h-2 w-2 rounded-full bg-blue-600 animate-pulse" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5 font-medium leading-normal">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Security & Zero Knowledge Callout */}
          <div className="flex items-center gap-3 rounded-xl bg-slate-100/80 px-3.5 py-2.5 text-xs text-slate-600 border border-slate-200/60">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#163B8C]" />
            <span className="line-clamp-1">
              End-to-End AES-256 Client-Side Encryption • Complete Privacy Control
            </span>
          </div>

        </div>

        {/* Modal Footer: Action Buttons */}
        <div className="bg-slate-50 border-t border-slate-100 p-4 sm:p-5 flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleDismiss}
            className="w-full sm:w-auto px-5 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-200/60 transition text-center"
          >
            Remind Me Later
          </button>

          <button
            type="button"
            onClick={handleCreateVaultClick}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#163B8C] hover:bg-[#0F2B6B] active:scale-[0.98] text-white text-xs sm:text-sm font-bold shadow-lg shadow-blue-900/25 transition-all text-center"
          >
            <span>Create My First Vault Now</span>
            <ArrowRight className="h-4 w-4 stroke-[2.5]" />
          </button>
        </div>

      </div>
    </div>
  );
}
