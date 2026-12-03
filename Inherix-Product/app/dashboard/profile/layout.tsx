"use client";

import type { ReactNode } from "react";
import { ProfileCenterProvider } from "./profile-center";

export default function ProfileLayout({ children }: { children: ReactNode }) {
  return (
    <ProfileCenterProvider>
      <div className="min-h-screen bg-[#F5F7FB]">
        {children}
      </div>
    </ProfileCenterProvider>
  );
}
