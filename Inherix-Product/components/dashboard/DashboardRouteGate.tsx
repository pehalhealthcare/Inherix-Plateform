"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { getAccessToken, performSignOut } from "@/lib/auth-state";
import { getRouteAccessDecision, getDashboardRoleLandingPath } from "@/lib/route-access";
import { getCurrentUser } from "@/lib/trigger-api";

export default function DashboardRouteGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [sessionData, setSessionData] = useState<Awaited<ReturnType<typeof getCurrentUser>> | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);

  useEffect(() => {
    let active = true;

    // Safety fallback: if session verification takes longer than 4 seconds, clear stale auth & redirect cleanly
    const safetyTimer = setTimeout(() => {
      if (active && initialLoading) {
        void performSignOut();
      }
    }, 4000);

    // Check token presence synchronously on mount
    const token = getAccessToken();
    if (!token) {
      clearTimeout(safetyTimer);
      void performSignOut();
      return;
    }

    const load = async () => {
      try {
        const me = await getCurrentUser();
        if (!active) {
          return;
        }

        if (me.user.mustResetPassword) {
          window.location.replace("/onboarding/force-reset-password");
          return;
        }

        setSessionData(me);
      } catch {
        if (active) {
          void performSignOut();
        }
      } finally {
        if (active) {
          clearTimeout(safetyTimer);
          setInitialLoading(false);
        }
      }
    };

    void load();

    // Handle browser Back/Forward navigation & bfcache page restoration
    const handlePageShow = (event: PageTransitionEvent) => {
      const currentToken = getAccessToken();
      if (event.persisted || !currentToken) {
        void performSignOut();
      }
    };

    const handlePopState = () => {
      const currentToken = getAccessToken();
      if (!currentToken) {
        void performSignOut();
      }
    };

    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("popstate", handlePopState);

    return () => {
      active = false;
      clearTimeout(safetyTimer);
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("popstate", handlePopState);
    };
  }, [router]);

  useEffect(() => {
    if (initialLoading || !sessionData) {
      return;
    }

    const decision = getRouteAccessDecision(
      {
        data: {
          user: sessionData.user,
          permissions: sessionData.permissions ?? [],
          nextPath: sessionData.nextPath,
        },
      },
      pathname
    );

    if (!decision.allow) {
      const target =
        decision.redirectTo ??
        getDashboardRoleLandingPath({
          data: { user: sessionData.user, permissions: sessionData.permissions ?? [] },
        });
      router.replace(target);
      return;
    }

    if (pathname === "/dashboard" && sessionData.nextPath && sessionData.nextPath !== "/dashboard") {
      router.replace(sessionData.nextPath);
      return;
    }
  }, [pathname, router, initialLoading, sessionData]);

  if (initialLoading || !sessionData) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#F5F7FB] px-6 py-12">
        <div className="rounded-[28px] border border-[#DCE3EC] bg-white px-8 py-6 text-sm font-semibold text-slate-600 shadow-lg flex items-center gap-3">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#163B8C] border-t-transparent" />
          <span>Verifying session...</span>
        </div>
      </div>
    );
  }

  return children;
}
