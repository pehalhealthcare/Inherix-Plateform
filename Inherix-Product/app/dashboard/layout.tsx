import type { ReactNode } from "react";

import DashboardLayout from "@/components/dashboard/DashboardLayout";
import DashboardRouteGate from "@/components/dashboard/DashboardRouteGate";
import { ProfileCenterProvider } from "@/app/dashboard/profile/profile-center";
import TrialExpiryBanner from "@/components/subscription/TrialExpiryBanner";
import SubscriptionGate from "@/components/subscription/SubscriptionGate";

export default function Layout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <DashboardRouteGate>
      <ProfileCenterProvider>
        <TrialExpiryBanner />
        <SubscriptionGate>
          <DashboardLayout>
            {children}
          </DashboardLayout>
        </SubscriptionGate>
      </ProfileCenterProvider>
    </DashboardRouteGate>
  );
}
