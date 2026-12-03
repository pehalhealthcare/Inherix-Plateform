import type { ReactNode } from "react";

import DashboardLayout from "@/components/dashboard/DashboardLayout";
import DashboardRouteGate from "@/components/dashboard/DashboardRouteGate";
import { ProfileCenterProvider } from "@/app/dashboard/profile/profile-center";

export default function Layout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <DashboardRouteGate>
      <ProfileCenterProvider>
        <DashboardLayout>
          {children}
        </DashboardLayout>
      </ProfileCenterProvider>
    </DashboardRouteGate>
  );
}
