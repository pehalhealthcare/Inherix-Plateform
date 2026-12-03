"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import useSWR from "swr";
import { getMySubscription, type SubscriptionInfo } from "@/lib/subscription-api";
import { getCurrentUser } from "@/lib/trigger-api";
import { Lock, Crown } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

const ALLOWED_PATHS = [
  "/dashboard/profile",
  "/dashboard/subscription"
];

export default function SubscriptionGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [isCustomer, setIsCustomer] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);

  useEffect(() => {
    getCurrentUser().then(res => {
      setIsCustomer(res.user?.role === "CUSTOMER");
      setIsLoadingAuth(false);
    }).catch(() => {
      setIsLoadingAuth(false);
    });
  }, []);

  const { data: subscription, isLoading: isLoadingSub } = useSWR<SubscriptionInfo>(
    isCustomer ? "my-subscription" : null,
    getMySubscription
  );

  if (isLoadingAuth) return <>{children}</>;
  if (!isCustomer) return <>{children}</>;
  if (isLoadingSub || !subscription) return <>{children}</>;
  if (!subscription.isFeaturesGated) return <>{children}</>;

  const isAllowedPath = ALLOWED_PATHS.some(path => pathname === path || pathname.startsWith(`${path}/`));
  if (isAllowedPath) return <>{children}</>;

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col items-center justify-center p-4">
      <div className="mx-auto max-w-md text-center">
        <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-orange-100">
          <Lock className="h-12 w-12 text-orange-600" />
        </div>
        <h2 className="mb-2 text-2xl font-bold tracking-tight text-gray-900">
          Your Free Trial Has Expired
        </h2>
        <p className="mb-8 text-gray-500">
          Your 15-day free trial has come to an end. To regain access to your digital vault and continue securing your legacy, please upgrade to our Premium Annual plan.
        </p>
        
        <div className="space-y-4">
          <Link href="/dashboard/subscription" className="flex items-center justify-center rounded-md bg-orange-600 px-8 py-3 text-sm font-semibold text-white shadow-sm hover:bg-orange-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600">
            <Crown className="mr-2 h-5 w-5" />
            Upgrade to Premium
          </Link>
          
          <Link href="/dashboard/profile" className="flex items-center justify-center rounded-md bg-white px-8 py-3 text-sm font-semibold text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 hover:bg-gray-50">
            Go to Settings
          </Link>
        </div>
      </div>
    </div>
  );
}
