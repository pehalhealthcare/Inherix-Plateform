"use client";

import { useEffect, useState } from "react";
import { X, AlertCircle } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import useSWR from "swr";
import { getMySubscription, type SubscriptionInfo } from "@/lib/subscription-api";
import { getCurrentUser } from "@/lib/trigger-api";

export default function TrialExpiryBanner() {
  const pathname = usePathname();
  const [isDismissed, setIsDismissed] = useState(true);
  const [isCustomer, setIsCustomer] = useState(false);

  useEffect(() => {
    getCurrentUser().then(res => {
      setIsCustomer(res.user?.role === "CUSTOMER");
    });
    
    const dismissed = sessionStorage.getItem("trial-banner-dismissed");
    if (!dismissed) {
      setIsDismissed(false);
    }
  }, []);

  const { data: subscription } = useSWR<SubscriptionInfo>(
    isCustomer ? "my-subscription" : null,
    getMySubscription
  );

  const handleDismiss = () => {
    setIsDismissed(true);
    sessionStorage.setItem("trial-banner-dismissed", "true");
  };

  if (!isCustomer || isDismissed || !subscription) return null;
  if (subscription.plan !== "FREE_TRIAL" || subscription.status !== "TRIAL") return null;

  const endsAt = new Date(subscription.trialEndsAt);
  const now = new Date();
  const diffTime = endsAt.getTime() - now.getTime();
  const daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (daysLeft > 2 || daysLeft < 0) return null;
  if (pathname === "/dashboard/subscription") return null;

  return (
    <div className="relative bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-3 text-white shadow-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between">
        <div className="flex items-center space-x-3">
          <AlertCircle className="h-6 w-6 shrink-0 text-white" aria-hidden="true" />
          <p className="text-sm font-medium sm:text-base">
            <span className="md:hidden">Your trial expires in {daysLeft} {daysLeft === 1 ? "day" : "days"}.</span>
            <span className="hidden md:inline">
              <strong>Urgent:</strong> Your Inherix Free Trial expires in {daysLeft} {daysLeft === 1 ? "day" : "days"}. Upgrade to maintain access.
            </span>
          </p>
        </div>
        <div className="flex items-center space-x-4">
          <Link
            href="/dashboard/subscription"
            className="flex-none rounded-md bg-white px-3.5 py-1.5 text-sm font-semibold text-orange-600 shadow-sm hover:bg-orange-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Upgrade Now
          </Link>
          <button
            type="button"
            className="-m-3 p-3 focus-visible:outline-offset-[-4px]"
            onClick={handleDismiss}
          >
            <span className="sr-only">Dismiss</span>
            <X className="h-5 w-5 text-white" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
