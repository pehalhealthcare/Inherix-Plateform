"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  FileCheck,
  FileText,
  FolderLock,
  FolderOpen,
  FolderPlus,
  History,
  Lock,
  Plus,
  QrCode,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  Zap,
} from "lucide-react";

import { useRecordsStore } from "@/components/dashboard/RecordsProvider";
import { formatBytes, formatRelativeDate } from "@/lib/records";
import { getCurrentUser } from "@/lib/trigger-api";
import { FamilyBannerIllustration } from "@/components/dashboard/FamilyBannerIllustration";

export default function DashboardPage() {
  const { nominees, records, vaults, audits, dashboardStats } = useRecordsStore();
  const [userName, setUserName] = useState<string>("User");
  const [showEmergencyCardModal, setShowEmergencyCardModal] = useState(false);

  useEffect(() => {
    getCurrentUser()
      .then((res) => {
        if (res.user?.fullName) {
          const first = res.user.fullName.split(" ")[0];
          setUserName(first);
        }
      })
      .catch(() => {});
  }, []);

  const activeRecords = records.filter((r) => !r.softDeleted);
  const activeNominees = nominees.filter((n) => n.status !== "REMOVED");
  const verifiedNominees = nominees.filter((n) => n.status === "ACTIVE");
  const activeRulesCount = dashboardStats?.activeRulesCount ?? 0;

  // 7 Steps Completion State
  const step1Done = vaults.length > 0;
  const step2Done = activeRecords.length > 0;
  const step3Done = activeNominees.length > 0;
  const step4Done = activeRulesCount > 0;
  const step5Done = activeRulesCount > 0;
  const step6Done = verifiedNominees.length > 0;
  const step7Done = step1Done && step2Done && step3Done && step5Done;

  const completedSteps = [
    step1Done,
    step2Done,
    step3Done,
    step4Done,
    step5Done,
    step6Done,
    step7Done,
  ].filter(Boolean).length;

  const planProgress = Math.min(100, Math.max(30, Math.round((completedSteps / 7) * 100)));
  const stepsLeft = Math.max(0, 7 - completedSteps);

  // Time of day greeting
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? "Good Morning" : hour < 18 ? "Good Afternoon" : "Good Evening";
  const greetingIcon = hour < 18 ? "⛅" : "🌙";

  // Dynamic Recent Activity list
  const recentActivities = [
    ...activeRecords.slice(0, 2).map((r) => ({
      id: r.id,
      title: `${r.title || (r as any).documentTitle || "Document"} uploaded`,
      time: formatRelativeDate(r.uploadedAt),
      icon: <FileText className="h-4 w-4 text-[#163B8C]" />,
      bg: "#EEF4FF",
    })),
    ...activeNominees.slice(0, 2).map((n) => ({
      id: n.id,
      title: `${n.fullName} added as Beneficiary`,
      time: formatRelativeDate(n.invitedAt || n.updatedAt),
      icon: <Users className="h-4 w-4 text-[#10B981]" />,
      bg: "#D1FAE5",
    })),
  ].slice(0, 3);

  // Fallback activity if empty
  if (recentActivities.length === 0) {
    recentActivities.push({
      id: "init",
      title: "Account initialized & secured",
      time: "Today, 10:00 AM",
      icon: <ShieldCheck className="h-4 w-4 text-[#163B8C]" />,
      bg: "#EEF4FF",
    });
  }

  // 7 Steps Data Config
  const steps = [
    {
      num: 1,
      title: "Create Vault Profile",
      icon: (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 border border-indigo-100 text-[#163B8C] shadow-xs">
          <FolderLock className="h-6 w-6 text-[#163B8C]" />
        </div>
      ),
      actionText: "Start",
      actionHref: "/dashboard/vault",
      btnStyle: "bg-[#EEF4FF] text-[#163B8C] hover:bg-blue-100",
      numBg: "bg-blue-600 text-white",
      done: step1Done,
    },
    {
      num: 2,
      title: "Beneficiaries (Trusted People)",
      icon: (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-100 text-[#10B981] shadow-xs">
          <Users className="h-6 w-6 text-[#10B981]" />
        </div>
      ),
      actionText: "Add People",
      actionHref: "/dashboard/family/invite",
      btnStyle: "bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
      numBg: "bg-emerald-600 text-white",
      done: step3Done,
    },
    {
      num: 3,
      title: "My Vault",
      icon: (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 border border-amber-100 text-[#F59E0B] shadow-xs">
          <FolderOpen className="h-6 w-6 text-[#F59E0B]" />
        </div>
      ),
      actionText: "Add Documents",
      actionHref: "/dashboard/records",
      btnStyle: "bg-amber-50 text-amber-700 hover:bg-amber-100",
      numBg: "bg-amber-500 text-white",
      done: step2Done,
    },
    {
      num: 4,
      title: "Digital Instructions",
      icon: (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 border border-blue-100 text-[#3B82F6] shadow-xs">
          <FileText className="h-6 w-6 text-[#3B82F6]" />
        </div>
      ),
      actionText: "Write Now",
      actionHref: "/dashboard/connections",
      btnStyle: "bg-blue-50 text-blue-700 hover:bg-blue-100",
      numBg: "bg-blue-500 text-white",
      done: step4Done,
    },
    {
      num: 5,
      title: "Emergency Trigger",
      icon: (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 border border-red-100 text-[#EF4444] shadow-xs">
          <ShieldAlert className="h-6 w-6 text-[#EF4444]" />
        </div>
      ),
      actionText: "Set Trigger",
      actionHref: "/dashboard/emergency",
      btnStyle: "bg-red-50 text-red-700 hover:bg-red-100",
      numBg: "bg-red-500 text-white",
      done: step5Done,
    },
    {
      num: 6,
      title: "Family Access Plan",
      icon: (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 border border-teal-100 text-[#14B8A6] shadow-xs">
          <Lock className="h-6 w-6 text-[#14B8A6]" />
        </div>
      ),
      actionText: "Set Access",
      actionHref: "/dashboard/activation",
      btnStyle: "bg-teal-50 text-teal-700 hover:bg-teal-100",
      numBg: "bg-teal-500 text-white",
      done: step6Done,
    },
    {
      num: 7,
      title: "All Set & Protected",
      icon: (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 border border-blue-100 text-[#163B8C] shadow-xs">
          <ShieldCheck className="h-6 w-6 text-[#163B8C]" />
        </div>
      ),
      actionText: "View Summary",
      actionHref: "/dashboard/profile",
      btnStyle: "bg-[#EEF4FF] text-[#163B8C] hover:bg-blue-100",
      numBg: "bg-blue-600 text-white",
      done: step7Done,
    },
  ];

  return (
    <div>
      {/* ============================================================
          DESKTOP HOME (hidden on mobile, visible on xl+)
      ============================================================ */}
      <div className="hidden xl:block bg-[#F5F7FB] min-h-screen">
        <div className="px-8 py-7 space-y-6">
          {/* Header Greeting Banner */}
          <div className="relative flex items-center justify-between rounded-3xl bg-[#F4F8FE] p-6 border border-[#E2EDFD] shadow-sm overflow-hidden min-h-[120px]">
            <div className="z-10 py-1">
              <h1 className="text-[28px] font-extrabold text-[#0F172A] flex items-center gap-2">
                {timeGreeting}, {userName}! <span className="text-[26px]">{greetingIcon}</span>
              </h1>
              <p className="text-[14px] font-medium text-slate-500 mt-1">
                You are taking the right steps to secure your family&apos;s future.
              </p>
            </div>

            {/* Family Illustration on Right */}
            <div className="flex items-center">
              <FamilyBannerIllustration className="h-28 w-auto shrink-0" />
            </div>
          </div>

          {/* Your Plan Progress Card */}
          <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[13px] font-semibold text-slate-500">Your Plan Progress</span>
            </div>
            <div className="flex items-center justify-between gap-6">
              <div className="flex-1">
                <div className="flex items-baseline gap-3 mb-2">
                  <span className="text-[36px] font-black text-[#2563EB] leading-none">{planProgress}%</span>
                  <p className="text-[13px] font-medium text-slate-500">
                    {stepsLeft > 0 ? `Great! You only have ${stepsLeft} steps left.` : "Awesome! Your continuity plan is 100% complete."}
                  </p>
                </div>
                {/* Progress bar */}
                <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${planProgress}%`,
                      background: "linear-gradient(90deg, #2563EB, #10B981)",
                    }}
                  />
                </div>
              </div>

              <Link
                href="/dashboard/vault"
                className="shrink-0 rounded-xl bg-[#2563EB] px-6 py-3 text-[13.5px] font-bold text-white shadow-md hover:bg-[#1D4ED8] active:scale-95 transition"
              >
                Continue My Plan
              </Link>
            </div>
          </div>

          {/* Your 7 Simple Steps Section */}
          <div>
            <h2 className="text-[17px] font-bold text-[#0F172A] mb-4">Your 7 Simple Steps</h2>
            <div className="grid grid-cols-7 gap-3.5">
              {steps.map((step) => (
                <div
                  key={step.num}
                  className="relative flex flex-col items-center justify-between rounded-2xl bg-white border border-slate-100 shadow-sm p-4 text-center transition hover:shadow-md hover:border-[#163B8C]/20"
                >
                  {/* Step Badge */}
                  <div className={`absolute top-3 left-3 flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${step.numBg}`}>
                    {step.num}
                  </div>

                  <div className="mt-2 mb-3 flex flex-col items-center">
                    {step.icon}
                    <h3 className="mt-3 text-[13px] font-bold text-[#0F172A] leading-tight px-1">
                      {step.title}
                    </h3>
                  </div>

                  <Link
                    href={step.actionHref}
                    className={`w-full rounded-xl py-2 text-[11.5px] font-bold transition text-center ${step.btnStyle}`}
                  >
                    {step.actionText}
                  </Link>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom 3 Cards Row */}
          <div className="grid grid-cols-3 gap-5">
            {/* 1. Recent Activity */}
            <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-[15px] font-bold text-[#0F172A]">Recent Activity</h3>
                  <Link href="/dashboard/tasks" className="text-[11.5px] font-semibold text-[#2563EB] hover:underline">
                    View All
                  </Link>
                </div>
                <div className="space-y-3">
                  {recentActivities.map((act) => (
                    <div key={act.id} className="flex items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl" style={{ background: act.bg }}>
                        {act.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[12.5px] font-semibold text-[#0F172A] truncate">{act.title}</p>
                        <p className="text-[10.5px] text-slate-400">{act.time}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 2. Security Status */}
            <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-5 flex flex-col justify-between">
              <div>
                <h3 className="text-[15px] font-bold text-[#0F172A] mb-4">Security Status</h3>
                <div className="flex items-center gap-4 mb-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-[#10B981]">
                    <CheckCircle2 className="h-7 w-7 text-[#10B981]" />
                  </div>
                  <div>
                    <p className="text-[16px] font-extrabold text-[#0F172A]">All Good!</p>
                    <p className="text-[11.5px] text-slate-500">Your data is safe and secure.</p>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-[12px] font-medium text-slate-700">
                    <Check className="h-4 w-4 text-emerald-600" /> Encrypted &amp; Safe
                  </div>
                  <div className="flex items-center gap-2 text-[12px] font-medium text-slate-700">
                    <Check className="h-4 w-4 text-emerald-600" /> Regular Backup
                  </div>
                  <div className="flex items-center gap-2 text-[12px] font-medium text-slate-700">
                    <Check className="h-4 w-4 text-emerald-600" /> Activity Monitoring
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Emergency Card */}
            <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-5 flex flex-col justify-between">
              <div>
                <h3 className="text-[15px] font-bold text-[#0F172A] mb-3">Emergency Card</h3>
                {/* ID Card Graphic */}
                <div className="rounded-xl border border-red-200 bg-gradient-to-br from-red-50/50 to-orange-50/30 p-3 mb-3">
                  <div className="h-2.5 w-full rounded-md bg-red-500 mb-3" />
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200 text-slate-500 text-xs font-bold">
                        👤
                      </div>
                      <div>
                        <div className="h-2 w-16 bg-slate-300 rounded mb-1" />
                        <div className="h-1.5 w-12 bg-slate-200 rounded" />
                      </div>
                    </div>
                    <QrCode className="h-8 w-8 text-slate-700" />
                  </div>
                </div>
                <p className="text-[11.5px] text-slate-500 text-center mb-3">Your emergency card is ready.</p>
              </div>

              <button
                onClick={() => setShowEmergencyCardModal(true)}
                className="w-full rounded-xl border border-red-200 bg-[#EEF4FF] py-2 text-[12px] font-bold text-red-600 hover:bg-red-50 transition text-center"
              >
                View / Download Card
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================
          MOBILE HOME (hidden on xl+)
      ============================================================ */}
      <div className="xl:hidden min-h-screen bg-[#F5F7FB] pb-28">
        <div className="px-4 pt-4 space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between rounded-2xl bg-[#F4F8FE] p-4 border border-[#E2EDFD] shadow-xs">
            <div>
              <p className="text-[12px] font-semibold text-slate-500">{timeGreeting}, {userName} {greetingIcon}</p>
              <h1 className="text-[18px] font-extrabold text-[#0F172A]">INHERIX Dashboard</h1>
            </div>
            <FamilyBannerIllustration className="h-14 w-auto shrink-0" />
          </div>

          {/* Progress Card */}
          <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[12px] font-bold text-slate-600">Your Plan Progress</span>
              <span className="text-[14px] font-extrabold text-[#2563EB]">{planProgress}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden mb-2">
              <div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-500" style={{ width: `${planProgress}%` }} />
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500 font-medium">
                {stepsLeft > 0 ? `${stepsLeft} steps remaining` : "All 7 steps completed!"}
              </span>
              <Link href="/dashboard/vault" className="font-bold text-[#2563EB] hover:underline">
                Continue &rarr;
              </Link>
            </div>
          </div>

          {/* 7 Steps Cards Grid */}
          <div className="flex items-center justify-between">
            <p className="text-[14px] font-bold text-[#0F172A]">Your 7 Simple Steps</p>
            <span className="text-[11px] font-semibold text-slate-400">{completedSteps} / 7 Completed</span>
          </div>
          <div className="space-y-2.5">
            {steps.map((step) => (
              <div key={step.num} className="rounded-2xl bg-white border border-slate-100 shadow-sm p-3.5 flex items-center justify-between gap-3 transition active:bg-slate-50">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${step.numBg}`}>
                    {step.num}
                  </div>
                  <div className="shrink-0 scale-75 origin-left -mr-2">
                    {step.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-[#0F172A] truncate">{step.title}</p>
                    <p className="text-[10px] text-slate-400 font-medium">{step.done ? "Completed" : "Action Required"}</p>
                  </div>
                </div>
                <Link href={step.actionHref} className={`shrink-0 rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${step.btnStyle}`}>
                  {step.actionText}
                </Link>
              </div>
            ))}
          </div>

          {/* Recent Activity Card for Mobile */}
          <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-bold text-[#0F172A]">Recent Activity</h3>
              <Link href="/dashboard/tasks" className="text-[11px] font-semibold text-[#2563EB]">
                View All
              </Link>
            </div>
            <div className="space-y-2.5">
              {recentActivities.map((act) => (
                <div key={act.id} className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl" style={{ background: act.bg }}>
                    {act.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-semibold text-[#0F172A] truncate">{act.title}</p>
                    <p className="text-[10px] text-slate-400">{act.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Emergency Contact Card Preview on Mobile */}
          <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-bold text-[#0F172A]">Emergency Contact Card</h3>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">Active</span>
            </div>
            <p className="text-[11.5px] text-slate-500">Carry your digital emergency access card or present it to trusted contacts.</p>
            <button
              onClick={() => setShowEmergencyCardModal(true)}
              className="w-full rounded-xl border border-red-200 bg-[#EEF4FF] py-2.5 text-[12px] font-bold text-red-600 hover:bg-red-50 transition text-center"
            >
              View / Download Emergency Card
            </button>
          </div>

          {/* Mobile Bottom Value Props Banner */}
          <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-4 mt-4">
            <div className="grid grid-cols-2 gap-2 text-center text-[11px] font-semibold text-slate-600">
              <div className="flex items-center justify-center gap-1.5 p-2 rounded-xl bg-slate-50">😊 Easy to Use</div>
              <div className="flex items-center justify-center gap-1.5 p-2 rounded-xl bg-slate-50">👆 1-Click Actions</div>
              <div className="flex items-center justify-center gap-1.5 p-2 rounded-xl bg-slate-50">🛡️ 100% Encrypted</div>
              <div className="flex items-center justify-center gap-1.5 p-2 rounded-xl bg-slate-50">📱 Mobile Ready</div>
            </div>
          </div>
        </div>
      </div>

      {/* Emergency Card Modal */}
      {showEmergencyCardModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <QrCode className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-[#0F172A]">Emergency Contact Card</h3>
            <div className="rounded-2xl border-2 border-red-200 bg-gradient-to-br from-slate-900 to-[#0A2665] p-5 text-white text-left space-y-3">
              <div className="flex items-center justify-between border-b border-white/20 pb-2">
                <span className="text-[14px] font-extrabold tracking-wider text-white">INHERIX</span>
                <span className="text-[9px] font-bold uppercase tracking-widest text-red-400 bg-red-950/60 px-2 py-0.5 rounded">Emergency Card</span>
              </div>
              <div>
                <p className="text-[10px] text-blue-200 uppercase tracking-wider">Account Owner</p>
                <p className="text-[15px] font-bold">{userName}</p>
              </div>
              <div className="flex items-center justify-between pt-1">
                <div>
                  <p className="text-[9px] text-blue-200">Emergency Helpline</p>
                  <p className="text-[11px] font-mono font-bold text-white">+91 72918 86646</p>
                </div>
                <QrCode className="h-10 w-10 text-white bg-white/10 p-1 rounded-lg" />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowEmergencyCardModal(false)}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                onClick={() => {
                  window.print();
                }}
                className="flex-1 rounded-xl bg-[#163B8C] py-2.5 text-[12px] font-bold text-white hover:bg-[#0F2B6B]"
              >
                Download / Print
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
