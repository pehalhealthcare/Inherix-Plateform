"use client";

import { useState } from "react";
import Link from "next/link";
import { 
  CheckCircle2, 
  ArrowRight, 
  Info, 
  X, 
  UserPlus, 
  ShieldCheck, 
  Clock, 
  Lock, 
  ExternalLink,
  ChevronRight,
  Sparkles
} from "lucide-react";
import { triggerReopenFirstTimeVaultModal } from "@/components/dashboard/FirstTimeVaultModal";
import { useRecordsStore } from "@/components/dashboard/RecordsProvider";

interface StepDetails {
  id: number;
  title: string;
  subtitle: string;
  badge: string;
  href: string;
  actionText: string;
  icon: any;
  summary: string;
  whyImportant: string;
  whatToExpect: string[];
  securityNote: string;
}

export function SetupStepper() {
  const { nominees, records, dashboardStats } = useRecordsStore();
  const [selectedModalStep, setSelectedModalStep] = useState<StepDetails | null>(null);

  const verifiedNomineesCount = nominees.filter(n => n.status === "ACTIVE").length;
  const protectedRecordsCount = records.filter(r => !r.softDeleted).length;
  const emergencyReady = (dashboardStats?.activeRulesCount ?? 0) > 0;

  // Determine current step index (0 to 3) based on completed milestones
  let currentStepIndex = 0;
  if (nominees.length > 0) currentStepIndex = 1;
  if (nominees.length > 0 && protectedRecordsCount > 0) currentStepIndex = 2;
  if (nominees.length > 0 && protectedRecordsCount > 0 && emergencyReady) currentStepIndex = 3;

  const stepsDetails: StepDetails[] = [
    {
      id: 1,
      title: "Add Trusted Nominee",
      subtitle: "Appoint guardians & beneficiaries",
      badge: verifiedNomineesCount > 0 ? "Completed" : "Step 1",
      href: "/dashboard/family",
      actionText: "Manage Nominees",
      icon: UserPlus,
      summary: "Designate family members or trusted advisors who can request or receive your vault documents during emergency events.",
      whyImportant: "Without a verified nominee, your protected records remain sealed and inaccessible when your loved ones need them most.",
      whatToExpect: [
        "Nominees receive a secure invitation link via email or phone",
        "Identity verification safeguards prevent unauthorized nominees",
        "You retain complete permission control over what each nominee can view"
      ],
      securityNote: "Nominees cannot view any documents until an approved emergency trigger condition is met."
    },
    {
      id: 2,
      title: "Secure Vital Records",
      subtitle: "Upload assets, wills & credentials",
      badge: protectedRecordsCount > 0 ? "Completed" : "Step 2",
      href: "/dashboard/vault",
      actionText: "Create your Vault",
      icon: Lock,
      summary: "Upload key financial, medical, real estate, insurance, and personal legacy records into military-grade encrypted storage.",
      whyImportant: "Centralizing critical records ensures your family can locate bank accounts, insurance policies, and legal wills instantly.",
      whatToExpect: [
        "Zero-knowledge AES-256 client-side encryption",
        "Categorized organization for property deeds, bank accounts, and digital assets",
        "Instant document preview & release rules matching each document type"
      ],
      securityNote: "Your records are encrypted prior to storage and can only be decrypted with your secure keys."
    },
    {
      id: 3,
      title: "Set Emergency Rules",
      subtitle: "Configure automated release triggers",
      badge: emergencyReady ? "Completed" : "Step 3",
      href: "/dashboard/connections/access",
      actionText: "Configure Rules",
      icon: Clock,
      summary: "Define inactivity timeouts, verification periods, and access rules that govern when document access is released to nominees.",
      whyImportant: "Automated rules ensure seamless handover during unexpected events without requiring manual intervention.",
      whatToExpect: [
        "Select specific nominees and map them to vital documents or vault categories",
        "Set view and download permissions for each document",
        "Define release conditions and access policies"
      ],
      securityNote: "You retain full control to edit or revoke access rules at any time before release."
    },
    {
      id: 4,
      title: "Complete Protection",
      subtitle: "Continuity plan is fully active",
      badge: (nominees.length > 0 && protectedRecordsCount > 0 && emergencyReady) ? "Active Protection" : "Step 4",
      href: "/dashboard/tasks",
      actionText: "View Readiness",
      icon: ShieldCheck,
      summary: "Your digital estate continuity ecosystem is active and fully setup for your peace of mind.",
      whyImportant: "Your legacy, assets, and important instructions are now safeguarded with full end-to-end automation.",
      whatToExpect: [
        "Periodic automated check-ins to ensure your status is current",
        "One-click updates whenever you add new assets or nominees",
        "Full audit logging of all security events and access requests"
      ],
      securityNote: "You can update, pause, or audit your continuity settings at any time from your command center."
    }
  ];

  return (
    <>
      <div className="mb-6 rounded-2xl bg-white p-5 sm:p-7 shadow-sm border border-slate-100 overflow-hidden relative">
        {/* Header section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-[#163B8C] text-xs font-bold uppercase tracking-wide mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              Customer Setup Flow
            </div>
            <h3 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Complete Your Digital Estate Continuity
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Follow these simple steps to ensure your family & assets are 100% protected.
            </p>
          </div>
          <div className="shrink-0 flex items-center gap-2">
            <button
              type="button"
              onClick={() => triggerReopenFirstTimeVaultModal()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#163B8C] text-xs font-bold transition shadow-xs"
            >
              <Info className="h-3.5 w-3.5 text-[#163B8C]" />
              First Step Guide
            </button>
            <div className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-800 text-xs font-bold">
              {Math.min(100, Math.round((currentStepIndex / 3) * 100))}% Completed
            </div>
          </div>
        </div>

        {/* Desktop Step Progress Line */}
        <div className="hidden md:block relative mb-8 px-4">
          <div className="absolute top-5 left-[12%] right-[12%] h-[3px] bg-slate-100 -z-10 rounded-full" />
          <div 
            className="absolute top-5 left-[12%] h-[3px] bg-[#163B8C] -z-10 transition-all duration-700 ease-in-out rounded-full" 
            style={{ width: `${(currentStepIndex / 3) * 76}%` }} 
          />

          <div className="flex justify-between items-start">
            {stepsDetails.map((step, idx) => {
              const isCompleted = idx < currentStepIndex;
              const isCurrent = idx === currentStepIndex;
              const isLast = idx === stepsDetails.length - 1;
              const isFullyDone = isLast && isCompleted;

              return (
                <div key={step.id} className="flex flex-col items-center z-10 w-44 text-center">
                  <div 
                    className={`w-11 h-11 rounded-full flex items-center justify-center border-4 transition-all duration-300 ${
                      isCompleted || isFullyDone
                        ? 'bg-[#163B8C] border-blue-100 text-white shadow-sm' 
                        : isCurrent
                        ? 'bg-white border-[#163B8C] text-[#163B8C] shadow-md scale-110 ring-4 ring-blue-50'
                        : 'bg-white border-slate-200 text-slate-400'
                    }`}
                  >
                    {isCompleted || isFullyDone ? (
                      <CheckCircle2 className="h-6 w-6" />
                    ) : (
                      <span className="text-sm font-extrabold">{step.id}</span>
                    )}
                  </div>
                  <span className={`mt-3 text-xs font-bold tracking-tight ${
                    isCompleted || isCurrent ? 'text-slate-900' : 'text-slate-400'
                  }`}>
                    {step.title}
                  </span>
                  <span className="text-[11px] text-slate-500 line-clamp-1 mt-0.5 font-medium">
                    {step.subtitle}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Step Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {stepsDetails.map((step, idx) => {
            const isCompleted = 
              step.id === 1 ? nominees.length > 0 :
              step.id === 2 ? protectedRecordsCount > 0 :
              step.id === 3 ? emergencyReady :
              (nominees.length > 0 && protectedRecordsCount > 0 && emergencyReady);

            const isCurrent = idx === currentStepIndex;
            const StepIcon = step.icon;

            return (
              <div 
                key={step.id}
                className={`flex flex-col justify-between rounded-xl p-4 border transition-all duration-200 ${
                  isCurrent 
                    ? 'border-[#163B8C] bg-gradient-to-b from-blue-50/40 to-white shadow-sm ring-1 ring-[#163B8C]/20' 
                    : isCompleted
                    ? 'border-emerald-200/80 bg-emerald-50/20'
                    : 'border-slate-200/70 bg-slate-50/50'
                }`}
              >
                <div>
                  {/* Card Top Row */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className={`p-2 rounded-lg ${
                        isCurrent 
                          ? 'bg-[#163B8C] text-white' 
                          : isCompleted 
                          ? 'bg-emerald-600 text-white' 
                          : 'bg-slate-200 text-slate-600'
                      }`}>
                        <StepIcon className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-bold text-slate-500">Step {step.id}</span>
                    </div>

                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      isCompleted 
                        ? 'bg-emerald-100 text-emerald-700' 
                        : isCurrent 
                        ? 'bg-blue-100 text-[#163B8C]' 
                        : 'bg-slate-200 text-slate-600'
                    }`}>
                      {isCompleted ? "Completed" : isCurrent ? "Active Step" : "Next"}
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-slate-900 leading-snug mb-1">
                    {step.title}
                  </h4>
                  <p className="text-xs text-slate-500 leading-relaxed mb-3">
                    {step.subtitle}
                  </p>
                </div>

                {/* Card Action Buttons Area */}
                <div className="pt-2 border-t border-slate-100 flex flex-col gap-2 mt-2">
                  <button
                    onClick={() => setSelectedModalStep(step)}
                    className="w-full inline-flex items-center justify-between text-xs font-medium text-[#163B8C] hover:text-blue-800 bg-blue-50/80 hover:bg-blue-100/80 px-2.5 py-1.5 rounded-md transition-colors"
                  >
                    <span className="flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5" />
                      Click here for details
                    </span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>

                  <Link 
                    href={step.href}
                    className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      isCurrent 
                        ? 'bg-[#163B8C] text-white hover:bg-blue-900 shadow-sm' 
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{step.actionText}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Step Detail Modal */}
      {selectedModalStep && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div 
            className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200 relative overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-blue-50 text-[#163B8C]">
                  {selectedModalStep.icon && <selectedModalStep.icon className="w-6 h-6" />}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#163B8C]">
                      Step {selectedModalStep.id} Details
                    </span>
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-900 leading-tight">
                    {selectedModalStep.title}
                  </h3>
                </div>
              </div>
              <button 
                onClick={() => setSelectedModalStep(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content Body */}
            <div className="py-4 space-y-4 text-xs sm:text-sm">
              <div>
                <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wide mb-1">
                  Overview
                </h4>
                <p className="text-slate-600 leading-relaxed">
                  {selectedModalStep.summary}
                </p>
              </div>

              <div className="bg-amber-50/70 border border-amber-200/60 rounded-xl p-3.5">
                <h4 className="font-bold text-amber-900 text-xs flex items-center gap-1.5 mb-1">
                  <Info className="w-4 h-4 text-amber-600 shrink-0" />
                  Why This Step Matters
                </h4>
                <p className="text-amber-800 text-xs leading-relaxed">
                  {selectedModalStep.whyImportant}
                </p>
              </div>

              <div>
                <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wide mb-2">
                  What Happens Next
                </h4>
                <ul className="space-y-2">
                  {selectedModalStep.whatToExpect.map((point, index) => (
                    <li key={index} className="flex items-start gap-2 text-slate-600">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <p className="text-xs text-slate-600 leading-relaxed">
                  <strong className="text-slate-800">Security Commitment:</strong> {selectedModalStep.securityNote}
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
              <button
                onClick={() => setSelectedModalStep(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                Close
              </button>

              <Link
                href={selectedModalStep.href}
                onClick={() => setSelectedModalStep(null)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#163B8C] hover:bg-blue-900 text-white text-xs font-bold shadow-sm transition-colors"
              >
                <span>{selectedModalStep.actionText}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

