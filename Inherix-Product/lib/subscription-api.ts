import { backendJsonFetch } from "@/lib/auth-state";
import { parseBackendJsonResponse } from "@/lib/backend-api";

export type SubscriptionPlan = "FREE_TRIAL" | "PREMIUM_ANNUAL";
export type SubscriptionStatus = "TRIAL" | "ACTIVE" | "EXPIRED" | "PENDING_PAYMENT" | "CANCELLED";
export type PaymentStatus = "SUBMITTED" | "UNDER_REVIEW" | "APPROVED" | "REJECTED";

export type PaymentSubmission = {
  id: string;
  subscriptionId: string;
  userId: string;
  plan: SubscriptionPlan;
  amountInr: number;
  utrReference: string | null;
  paymentMethod: string | null;
  payerName: string | null;
  payerAccount: string | null;
  paymentDate: string | null;
  screenshotNote: string | null;
  status: PaymentStatus;
  adminNotes: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  receiptNumber: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SubscriptionInfo = {
  id: string;
  userId: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  trialStartsAt: string;
  trialEndsAt: string;
  currentPeriodStartsAt: string | null;
  currentPeriodEndsAt: string | null;
  maxNominees: number;
  isFeaturesGated: boolean;
  // Trial extension fields
  trialExtendedBy: string | null;
  trialExtendedAt: string | null;
  trialExtendedDays: number | null;
  trialExtensionNotified: boolean;
  createdAt: string;
  updatedAt: string;
  paymentHistory?: PaymentSubmission[];
};

export type AdminSubscriptionInfo = SubscriptionInfo & {
  userFullName: string;
  userEmail: string;
};

export async function getMySubscription(): Promise<SubscriptionInfo> {
  const res = await backendJsonFetch("/subscription/me");
  return parseBackendJsonResponse<SubscriptionInfo>(res, "Failed to fetch subscription info");
}

export async function submitPaymentProof(payload: {
  utrReference?: string;
  paymentMethod?: string;
  payerName?: string;
  payerAccount?: string;
  paymentDate?: string;
  screenshotNote?: string;
}): Promise<PaymentSubmission> {
  const res = await backendJsonFetch("/subscription/payment/submit", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return parseBackendJsonResponse<PaymentSubmission>(res, "Failed to submit payment proof");
}

// Admin APIs
export async function getAllSubscriptions(): Promise<AdminSubscriptionInfo[]> {
  const res = await backendJsonFetch("/subscription/admin/subscriptions");
  return parseBackendJsonResponse<AdminSubscriptionInfo[]>(res, "Failed to fetch subscriptions");
}

export async function approvePayment(submissionId: string, notes?: string): Promise<{ submission: PaymentSubmission, subscription: SubscriptionInfo }> {
  const res = await backendJsonFetch(`/subscription/admin/payment/${submissionId}/approve`, {
    method: "PATCH",
    body: JSON.stringify({ notes }),
  });
  return parseBackendJsonResponse<{ submission: PaymentSubmission, subscription: SubscriptionInfo }>(res, "Failed to approve payment");
}

export async function rejectPayment(submissionId: string, notes: string): Promise<PaymentSubmission> {
  const res = await backendJsonFetch(`/subscription/admin/payment/${submissionId}/reject`, {
    method: "PATCH",
    body: JSON.stringify({ notes }),
  });
  return parseBackendJsonResponse<PaymentSubmission>(res, "Failed to reject payment");
}

export async function runTrialExpiryJob(): Promise<{ message: string }> {
  const res = await backendJsonFetch("/subscription/admin/run-trial-check", {
    method: "POST",
  });
  return parseBackendJsonResponse<{ message: string }>(res, "Failed to run trial expiry job");
}

export async function extendTrial(subscriptionId: string, extraDays: number): Promise<SubscriptionInfo> {
  const res = await backendJsonFetch(`/subscription/admin/trial/${subscriptionId}/extend`, {
    method: "PATCH",
    body: JSON.stringify({ extraDays }),
  });
  return parseBackendJsonResponse<SubscriptionInfo>(res, "Failed to extend trial");
}
