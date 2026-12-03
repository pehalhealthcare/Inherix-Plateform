"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Book,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  FileText,
  HelpCircle,
  LayoutGrid,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Users,
  Zap,
} from "lucide-react";
import { useRecordsStore } from "@/components/dashboard/RecordsProvider";

const FAQ_ITEMS = [
  { q: "Who gets notified when my plan is activated?", a: "Your verified nominees and trusted contacts receive a secure notification. They can then request access following your pre-configured rules." },
  { q: "Can I pause or update my plan after activation?", a: "Yes. You can update trigger conditions, access rules, and nominee permissions at any time from this dashboard." },
  { q: "Is my data safe during the activation process?", a: "All data remains encrypted end-to-end. Nominees only receive access to documents explicitly assigned to them." },
  { q: "What happens to documents not assigned to anyone?", a: "Unassigned documents remain locked until you update your access rules. They are never automatically released." },
];

type PlanStep = {
  number: number;
  title: string;
  desc: string;
  icon: React.ReactNode;
  completed: boolean;
  href: string;
};

function ProgressRing({ percent, size = 80 }: { percent: number; size?: number }) {
  const radius = (size - 10) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percent / 100) * circumference;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#E2E8F0" strokeWidth="8" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#163B8C"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={strokeDashoffset}
        className="transition-all duration-700"
      />
    </svg>
  );
}

export default function ActivationPage() {
  const { nominees, records, dashboardStats } = useRecordsStore();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);

  const verifiedNomineesCount = nominees.filter((n) => n.status === "ACTIVE").length;
  const protectedRecordsCount = records.filter((r) => !r.softDeleted).length;
  const activeRulesCount = dashboardStats?.activeRulesCount ?? 0;
  const isReady = verifiedNomineesCount > 0 && protectedRecordsCount > 0;
  const planProgress = Math.min(100, Math.round(((verifiedNomineesCount > 0 ? 1 : 0) + (protectedRecordsCount > 0 ? 1 : 0) + (activeRulesCount > 0 ? 1 : 0)) / 3 * 85 + (isReady ? 15 : 0)));

  const today = new Date();
  const nextReview = new Date(today);
  nextReview.setMonth(nextReview.getMonth() + 3);
  const daysToNextReview = Math.ceil((nextReview.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  const planSteps: PlanStep[] = [
    { number: 1, title: "Create Your Vault Profile", desc: "Set up your profile and basic information", icon: <Shield className="h-4 w-4" />, completed: true, href: "/dashboard/profile" },
    { number: 2, title: "Add Your Digital Assets", desc: "Upload and organize important documents", icon: <FileText className="h-4 w-4" />, completed: protectedRecordsCount > 0, href: "/dashboard/records" },
    { number: 3, title: "Add Family & Beneficiaries", desc: "Add family members and loved ones", icon: <Users className="h-4 w-4" />, completed: verifiedNomineesCount > 0, href: "/dashboard/family" },
    { number: 4, title: "Choose Trusted People", desc: "Select people who can request access", icon: <Users className="h-4 w-4" />, completed: verifiedNomineesCount > 0, href: "/dashboard/family" },
    { number: 5, title: "Write Digital Instructions", desc: "Share important instructions and messages", icon: <BookOpen className="h-4 w-4" />, completed: activeRulesCount > 0, href: "/dashboard/connections" },
    { number: 6, title: "Set Emergency Trigger", desc: "Configure inactivity and auto access rules", icon: <ShieldAlert className="h-4 w-4" />, completed: activeRulesCount > 0, href: "/dashboard/emergency" },
    { number: 7, title: "Review & Activate Plan", desc: "Review all settings and activate your plan", icon: <CheckCircle2 className="h-4 w-4" />, completed: false, href: "/dashboard/activation" },
  ];

  const planSummaryItems = [
    { label: "Digital Assets", value: protectedRecordsCount, icon: <LayoutGrid className="h-4 w-4 text-[#163B8C]" /> },
    { label: "Beneficiaries", value: nominees.filter((n) => n.status !== "REMOVED").length, icon: <Users className="h-4 w-4 text-[#F59E0B]" /> },
    { label: "Trusted People", value: verifiedNomineesCount, icon: <ShieldCheck className="h-4 w-4 text-[#10B981]" /> },
    { label: "Digital Instructions", value: activeRulesCount, icon: <FileText className="h-4 w-4 text-[#7C3AED]" /> },
    { label: "Emergency Triggers", value: activeRulesCount > 0 ? 1 : 0, icon: <ShieldAlert className="h-4 w-4 text-[#EF4444]" /> },
  ];

  const healthChecklist = [
    { label: "All critical steps completed", done: planProgress >= 80 },
    { label: "Trusted people added", done: verifiedNomineesCount > 0 },
    { label: "Emergency rules configured", done: activeRulesCount > 0 },
    { label: "Digital assets secured", done: protectedRecordsCount > 0 },
  ];

  const healthScore = healthChecklist.filter((c) => c.done).length;
  const healthLabel = healthScore >= 4 ? "Excellent" : healthScore >= 3 ? "Good" : healthScore >= 2 ? "Fair" : "Needs Work";
  const healthColor = healthScore >= 4 ? "#10B981" : healthScore >= 3 ? "#163B8C" : healthScore >= 2 ? "#F59E0B" : "#EF4444";

  function handleActivate() {
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <div>
      {/* ============================================================
          MOBILE VIEW (hidden on xl+)
      ============================================================ */}
      <div className="xl:hidden min-h-screen bg-[#F5F7FB] pb-28">
        <div className="px-4 pt-4">
          {/* Hero */}
          <div className="relative rounded-[20px] overflow-hidden mb-4 p-5" style={{ background: "linear-gradient(135deg, #031539 0%, #0A2665 55%, #163B8C 100%)", boxShadow: "0 8px 32px rgba(22,59,140,0.28)" }}>
            <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-blue-500 opacity-10" />
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-2">
                <h1 className="text-[20px] font-bold text-white">My Continuity Plan</h1>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${isReady ? "bg-emerald-400/20 text-emerald-300" : "bg-amber-400/20 text-amber-300"}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${isReady ? "bg-emerald-400" : "bg-amber-400"}`} />
                  {isReady ? "Ready" : "Pending"}
                </span>
              </div>
              <p className="text-[12px] text-blue-200">A complete overview of your plan and its readiness.</p>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-2.5 mb-4">
            <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-4">
              <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Plan Status</p>
              <p className="text-[16px] font-bold text-[#0F172A] mt-1">{isReady ? "Ready" : "Pending"}</p>
              <p className="text-[10px] text-slate-400">{isReady ? "Your plan is complete" : "Setup required"}</p>
            </div>
            <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-4 flex flex-col items-center justify-center">
              <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Plan Progress</p>
              <div className="relative flex items-center justify-center">
                <ProgressRing percent={planProgress} size={56} />
                <span className="absolute text-[12px] font-bold text-[#163B8C]">{planProgress}%</span>
              </div>
            </div>
          </div>

          {/* Plan Building Steps */}
          <p className="text-[13px] font-bold text-[#0F172A] mb-3">Plan Building Steps</p>
          <div className="space-y-2 mb-4">
            {planSteps.map((step) => (
              <Link key={step.number} href={step.href} className="flex items-center gap-3 rounded-2xl bg-white border border-slate-100 shadow-sm px-4 py-3">
                <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${step.completed ? "bg-[#D1FAE5] text-[#10B981]" : "bg-slate-100 text-slate-400"}`}>
                  {step.completed ? <Check className="h-3.5 w-3.5" /> : step.number}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-semibold text-[#0F172A] truncate">{step.title}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold ${step.completed ? "bg-[#D1FAE5] text-[#10B981]" : "bg-amber-50 text-amber-500"}`}>
                  {step.completed ? "Completed" : "Pending"}
                </span>
              </Link>
            ))}
          </div>

          {/* CTA */}
          <button
            onClick={handleActivate}
            className="flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-[14px] font-bold text-white"
            style={{ background: "linear-gradient(135deg, #163B8C, #2956B4)", boxShadow: "0 4px 16px rgba(22,59,140,0.3)" }}
          >
            <ShieldCheck className="h-4 w-4" />
            {saved ? "Plan Saved!" : "Review & Activate Plan"}
          </button>
        </div>
      </div>

      {/* ============================================================
          DESKTOP VIEW (hidden on mobile)
      ============================================================ */}
      <div className="hidden xl:block bg-[#F5F7FB] min-h-screen">
        <div className="px-8 py-7">
          {/* Header */}
          <div className="flex items-start justify-between mb-6">
            <div>
              <h1 className="text-[26px] font-bold text-[#0F172A] flex items-center gap-2">
                My Continuity Plan
                <span className="text-[24px]">🛡️</span>
              </h1>
              <p className="text-[13px] text-slate-500 mt-1">A complete overview of your plan and its readiness.</p>
            </div>
            <button
              onClick={handleActivate}
              className="flex items-center gap-2 rounded-xl bg-[#163B8C] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#0F2B6B] shadow-sm"
            >
              {saved ? "Plan Saved! ✓" : "Review & Activate Plan"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-[1fr_320px] gap-6">
            {/* LEFT COLUMN */}
            <div className="space-y-5">
              {/* Stats Row */}
              <div className="grid grid-cols-4 gap-4">
                {/* Plan Status */}
                <div className="flex items-center gap-3 rounded-2xl bg-white border border-slate-100 shadow-sm p-4">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${isReady ? "bg-emerald-50" : "bg-amber-50"}`}>
                    <ShieldCheck className={`h-5 w-5 ${isReady ? "text-[#10B981]" : "text-amber-500"}`} />
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400 font-medium">Plan Status</p>
                    <p className="text-[15px] font-bold text-[#0F172A]">{isReady ? "Ready" : "Pending"}</p>
                    <p className="text-[10px] text-slate-400">{isReady ? "Your plan is complete" : "Setup required"}</p>
                  </div>
                </div>

                {/* Plan Progress */}
                <div className="flex items-center gap-3 rounded-2xl bg-white border border-slate-100 shadow-sm p-4">
                  <div className="relative flex h-10 w-10 shrink-0 items-center justify-center">
                    <ProgressRing percent={planProgress} size={40} />
                    <span className="absolute text-[9px] font-bold text-[#163B8C]">{planProgress}%</span>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400 font-medium">Plan Progress</p>
                    <p className="text-[15px] font-bold text-[#163B8C]">{planProgress}%</p>
                    <p className="text-[10px] text-slate-400">{planSteps.filter((s) => s.completed).length} of {planSteps.length} steps</p>
                  </div>
                </div>

                {/* Last Updated */}
                <div className="flex items-center gap-3 rounded-2xl bg-white border border-slate-100 shadow-sm p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50">
                    <Clock className="h-5 w-5 text-blue-500" />
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400 font-medium">Last Updated</p>
                    <p className="text-[13px] font-bold text-[#0F172A]">
                      {today.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                    </p>
                    <p className="text-[10px] text-slate-400">{today.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
                  </div>
                </div>

                {/* Next Review */}
                <div className="flex items-center gap-3 rounded-2xl bg-white border border-slate-100 shadow-sm p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-50">
                    <Zap className="h-5 w-5 text-purple-500" />
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400 font-medium">Next Review</p>
                    <p className="text-[13px] font-bold text-[#0F172A]">
                      {nextReview.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                    </p>
                    <p className="text-[10px] text-slate-400">In {daysToNextReview} days</p>
                  </div>
                </div>
              </div>

              {/* Plan Building Steps */}
              <div className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-50">
                  <h2 className="text-[15px] font-bold text-[#0F172A]">Plan Building Steps</h2>
                </div>
                {planSteps.map((step, idx) => (
                  <Link
                    key={step.number}
                    href={step.href}
                    className={`flex items-center gap-4 px-6 py-4 hover:bg-slate-50/50 transition ${idx < planSteps.length - 1 ? "border-b border-slate-50" : ""}`}
                  >
                    {/* Step number */}
                    <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${step.completed ? "bg-[#163B8C] text-white" : "bg-slate-100 text-slate-500"}`}>
                      {step.completed ? <Check className="h-3.5 w-3.5" /> : step.number}
                    </div>

                    {/* Title + desc */}
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold text-[#0F172A]">{step.title}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">{step.desc}</p>
                    </div>

                    {/* Status */}
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${step.completed ? "bg-[#D1FAE5] text-[#059669]" : "bg-amber-50 text-amber-600"}`}>
                      {step.completed ? "Completed" : "Pending"}
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-300 shrink-0" />
                  </Link>
                ))}
              </div>

              {/* Bottom CTA Banner */}
              <div className="flex items-center gap-4 rounded-2xl overflow-hidden" style={{ background: "linear-gradient(135deg, #EEF4FF, #E8E0FF)" }}>
                <div className="p-5 flex-1">
                  <p className="text-[16px] font-bold text-[#0F172A]">Your Legacy. Their Peace of Mind.</p>
                  <p className="text-[12px] text-slate-500 mt-1">Your plan is almost ready. Activate it to ensure your loved ones are protected.</p>
                </div>
                <div className="px-5 shrink-0">
                  <button
                    onClick={handleActivate}
                    className="rounded-xl bg-[#163B8C] px-4 py-2.5 text-[12px] font-bold text-white transition hover:bg-[#0F2B6B]"
                  >
                    {saved ? "Saved! ✓" : "Review & Activate Plan"}
                  </button>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN */}
            <div className="space-y-4">
              {/* Plan Summary */}
              <div className="rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-50">
                  <h3 className="text-[14px] font-bold text-[#0F172A]">Plan Summary</h3>
                </div>
                {planSummaryItems.map((item, idx) => (
                  <div key={item.label} className={`flex items-center justify-between px-5 py-3 ${idx < planSummaryItems.length - 1 ? "border-b border-slate-50" : ""}`}>
                    <div className="flex items-center gap-2">
                      {item.icon}
                      <p className="text-[12px] text-slate-600">{item.label}</p>
                    </div>
                    <p className="text-[16px] font-bold text-[#0F172A]">{item.value}</p>
                  </div>
                ))}
              </div>

              {/* Plan Health */}
              <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-5">
                <h3 className="text-[14px] font-bold text-[#0F172A] mb-3">Plan Health</h3>
                <div className="flex items-center gap-3 mb-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={{ background: healthScore >= 4 ? "#D1FAE5" : "#FEF3C7" }}>
                    <ShieldCheck className="h-5 w-5" style={{ color: healthColor }} />
                  </div>
                  <div>
                    <p className="text-[15px] font-bold" style={{ color: healthColor }}>{healthLabel}</p>
                    <p className="text-[11px] text-slate-400">Your plan is {healthScore >= 3 ? "strong and complete" : "still being set up"}</p>
                  </div>
                </div>
                <div className="space-y-2">
                  {healthChecklist.map((item) => (
                    <div key={item.label} className="flex items-center gap-2">
                      <div className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${item.done ? "bg-[#D1FAE5] text-[#10B981]" : "bg-slate-100 text-slate-300"}`}>
                        <Check className="h-2.5 w-2.5" />
                      </div>
                      <p className={`text-[11px] ${item.done ? "text-slate-700" : "text-slate-400"}`}>{item.label}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Need Help */}
              <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-5">
                <div className="flex items-center gap-2 mb-3">
                  <HelpCircle className="h-4 w-4 text-slate-400" />
                  <h3 className="text-[14px] font-bold text-[#0F172A]">Need Help?</h3>
                </div>
                <p className="text-[12px] text-slate-500 mb-3">Get expert assistance to complete your plan.</p>
                <a
                  href="https://wa.me/917291886646?text=Hello%2C%20I%20need%20help%20with%20Inherix."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#163B8C] py-2 text-[12px] font-semibold text-[#163B8C] hover:bg-[#EEF4FF] transition"
                >
                  Get Help Now
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}