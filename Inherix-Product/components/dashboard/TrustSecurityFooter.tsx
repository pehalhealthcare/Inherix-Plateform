"use client";

import { ShieldCheck, Users, Lock, Headphones } from "lucide-react";

export default function TrustSecurityFooter() {
  return (
    <div className="w-full my-6 sm:my-8">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#091738] via-[#0E2554] to-[#091738] p-4 sm:p-6 md:p-7 border border-[#17306B] shadow-xl text-white">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-0 lg:divide-x lg:divide-[#17306B]">
          
          {/* 1. Bank-Grade Security */}
          <div className="flex items-start gap-2.5 sm:gap-3.5 lg:px-5 first:lg:pl-0">
            <div className="flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/20 border border-blue-400/30 text-blue-300 shadow-inner">
              <ShieldCheck className="h-5 w-5 sm:h-6 sm:w-6 stroke-[2]" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold tracking-tight text-white leading-tight">Bank-Grade Security</h4>
              <p className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs text-blue-100/80 font-normal leading-relaxed">Your data is always protected.</p>
            </div>
          </div>

          {/* 2. Trusted by Professionals */}
          <div className="flex items-start gap-2.5 sm:gap-3.5 lg:px-5">
            <div className="flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/20 border border-blue-400/30 text-blue-300 shadow-inner">
              <Users className="h-5 w-5 sm:h-6 sm:w-6 stroke-[2]" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold tracking-tight text-white leading-tight">Trusted by Professionals</h4>
              <p className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs text-blue-100/80 font-normal leading-relaxed">CA, CS, Advocates and more.</p>
            </div>
          </div>

          {/* 3. Compliant with Indian Laws */}
          <div className="flex items-start gap-2.5 sm:gap-3.5 lg:px-5">
            <div className="flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/20 border border-blue-400/30 text-blue-300 shadow-inner">
              <Lock className="h-5 w-5 sm:h-6 sm:w-6 stroke-[2]" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold tracking-tight text-white leading-tight">Compliant with Indian Laws</h4>
              <p className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs text-blue-100/80 font-normal leading-relaxed">DPDP Act 2023 | IT Act 2000<br className="hidden sm:inline" /> SPDI Rules 2011</p>
            </div>
          </div>

          {/* 4. 24/7 Support Assistance */}
          <div className="flex items-start gap-2.5 sm:gap-3.5 lg:px-5 last:lg:pr-0">
            <div className="flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/20 border border-blue-400/30 text-blue-300 shadow-inner">
              <Headphones className="h-5 w-5 sm:h-6 sm:w-6 stroke-[2]" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold tracking-tight text-white leading-tight">24/7 Support Assistance</h4>
              <p className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs text-blue-100/80 font-normal leading-relaxed">We&apos;re here when you need us.</p>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
