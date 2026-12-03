import type { Metadata } from "next";

import VerifyMobileClient from "./verify-mobile-client";

export const metadata: Metadata = {
  title: "INHERIX | Verify Mobile Number",
  description: "Verify your mobile number with a secure OTP sent via SMS.",
};

export default async function VerifyMobilePage({
  searchParams,
}: {
  searchParams?: Promise<{ mobile?: string; email?: string; next?: string }>;
}) {
  const params = searchParams ? await searchParams : {};

  return (
    <VerifyMobileClient
      mobile={params.mobile ?? ""}
      email={params.email ?? ""}
      nextPath={params.next ?? ""}
    />
  );
}
