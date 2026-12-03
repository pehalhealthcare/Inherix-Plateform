import type { Logger } from "../../config/logger.js";
import type { AppEnv } from "../../config/env.js";
import type { SubscriptionStore } from "./subscription.store.js";
import type { EmailService } from "../email/email.service.js";

export type SubscriptionService = {
  getMySubscription(userId: string): Promise<any>;
  submitPaymentProof(userId: string, payload: any): Promise<any>;
  approvePayment(adminId: string, submissionId: string, notes?: string): Promise<any>;
  rejectPayment(adminId: string, submissionId: string, notes?: string): Promise<any>;
  runTrialExpiryJob(): Promise<void>;
  getAllSubscriptions(filters?: any): Promise<any>;
  getPaymentSubmissions(subscriptionId: string): Promise<any>;
  extendTrial(adminId: string, subscriptionId: string, extraDays: number): Promise<any>;
};

// ─── Email schedule ────────────────────────────────────────────────────────────
// We send at most 6 emails total per expiry event, spread across 3 key days.
// Each slot is guarded by a unique dedup key in the DB reminder log so the job
// can safely run every hour without sending duplicates.
//
//  5 days out  → 1 email  (slot key: EXPIRY_5D)
//  3 days out  → 2 emails (slot keys: EXPIRY_3D_AM @ ~9h, EXPIRY_3D_PM @ ~18h)
//  Last day    → 3 emails (slot keys: EXPIRY_1D_AM @ ~8h, EXPIRY_1D_NOON @ ~13h, EXPIRY_1D_PM @ ~19h)
// ──────────────────────────────────────────────────────────────────────────────

type SlotConfig = {
  daysLeft: number;
  minHourIST: number; // earliest IST hour this slot should fire
  dedupKey: string;
};

// IST = UTC + 5:30  →  IST_hour = UTC_hour + 5  (ignoring half-hour for simplicity,
// the slots have wide enough windows that this is fine)
const SLOTS: SlotConfig[] = [
  { daysLeft: 5, minHourIST: 9,  dedupKey: "EXPIRY_5D"      },
  { daysLeft: 3, minHourIST: 9,  dedupKey: "EXPIRY_3D_AM"   },
  { daysLeft: 3, minHourIST: 18, dedupKey: "EXPIRY_3D_PM"   },
  { daysLeft: 1, minHourIST: 8,  dedupKey: "EXPIRY_1D_AM"   },
  { daysLeft: 1, minHourIST: 13, dedupKey: "EXPIRY_1D_NOON" },
  { daysLeft: 1, minHourIST: 19, dedupKey: "EXPIRY_1D_PM"   },
];

function currentISTHour(): number {
  return new Date().getUTCHours() + 5; // approximation (within the hour)
}

/** Return the slot configs that are eligible to fire right now. */
function getActiveSlots(): SlotConfig[] {
  const hourIST = currentISTHour();
  // Collect all distinct daysLeft values whose minimum hour has been reached.
  // Multiple slots can be active at the same run (e.g. both AM and PM of same day)
  // but the dedup key in DB prevents double-sending.
  return SLOTS.filter(s => hourIST >= s.minHourIST);
}

export function createSubscriptionService(
  env: AppEnv,
  logger: Logger,
  store: SubscriptionStore,
  emailService: EmailService
): SubscriptionService {
  const paymentUrl = `${env.FRONTEND_ORIGIN || "https://app.inherix.net"}/dashboard/subscription`;

  return {
    async getMySubscription(userId: string) {
      let subscription = await store.getSubscriptionByUserId(userId);
      
      // If no subscription exists (e.g. older users before the trigger was added), create one now
      if (!subscription) {
        subscription = await store.createSubscription(userId);
      }
      
      const paymentHistory = await store.getPaymentHistory(userId);
      
      return {
        ...subscription,
        paymentHistory
      };
    },

    async submitPaymentProof(userId: string, payload: any) {
      if (!payload.utrReference && !payload.paymentDate) {
        throw new Error("UTR Reference and Payment Date are required");
      }
      return await store.submitPayment(userId, payload);
    },

    async approvePayment(adminId: string, submissionId: string, notes?: string) {
      const { submission, subscription } = await store.approvePayment(submissionId, adminId, notes);
      
      const allSubs = await store.getAllSubscriptions();
      const subWithUser = allSubs.find(s => s.id === subscription.id);
      
      if (subWithUser) {
        await emailService.sendPaymentConfirmationEmail(
          subWithUser.userEmail,
          subWithUser.userFullName,
          submission.receiptNumber!,
          subscription.plan,
          subscription.currentPeriodEndsAt!
        );
      }
      
      return { submission, subscription };
    },

    async rejectPayment(adminId: string, submissionId: string, notes?: string) {
      const submission = await store.rejectPayment(submissionId, adminId, notes);
      
      const allSubs = await store.getAllSubscriptions();
      const subWithUser = allSubs.find(s => s.id === submission.subscriptionId);
      
      if (subWithUser) {
        const retryUrl = paymentUrl;
        await emailService.sendPaymentRejectedEmail(
          subWithUser.userEmail,
          subWithUser.userFullName,
          notes || "Payment details could not be verified.",
          retryUrl
        );
      }
      
      return submission;
    },

    async extendTrial(adminId: string, subscriptionId: string, extraDays: number) {
      if (!extraDays || extraDays < 1 || extraDays > 365) {
        throw new Error("extraDays must be between 1 and 365");
      }

      const subscription = await store.extendTrial(subscriptionId, adminId, extraDays);

      // Fetch user details for the email
      const subWithUser = await store.getSubscriptionById(subscriptionId);
      if (subWithUser) {
        try {
          // Always send exactly ONE notification email when admin extends.
          await emailService.sendTrialExtendedEmail(
            subWithUser.userEmail,
            subWithUser.userFullName,
            subscription.trialEndsAt,
            30 // Customer always sees "30 days" regardless of actual extraDays
          );
          logger.info(`Trial extended by ${extraDays} days for subscription ${subscriptionId}. Email sent to ${subWithUser.userEmail}`);
        } catch (emailErr) {
          logger.warn(`Trial extended for ${subscriptionId}, but failed to send email notification: ${emailErr}`);
        }
      }

      return subscription;
    },

    async runTrialExpiryJob() {
      logger.info("Running subscription expiry job");

      // 1. Gate all expired trials AND expired premium subscriptions
      const { trials: gatedTrials, premiums: gatedPremiums } = await store.checkAndGateExpiredSubscriptions();
      if (gatedTrials > 0) logger.info(`Gated ${gatedTrials} expired trials`);
      if (gatedPremiums > 0) logger.info(`Gated ${gatedPremiums} expired premium subscriptions`);

      // 2. Determine which email slots are eligible at the current hour (IST)
      const activeSlots = getActiveSlots();
      if (activeSlots.length === 0) {
        logger.info("No email slots active at this hour — skipping reminder sends");
        return;
      }

      // 3. For each active slot, send to matching subscriptions if not already sent
      for (const slot of activeSlots) {
        // Fetch all subscriptions expiring in exactly `slot.daysLeft` days (±1 day window)
        // We get everything within daysLeft+1 and filter by daysLeft below
        const expiringTrials = await store.getExpiringTrials(slot.daysLeft + 1);
        const matchingTrials = expiringTrials.filter(s => s.daysLeft <= slot.daysLeft);

        for (const sub of matchingTrials) {
          try {
            const wasNew = await store.logReminderSent(sub.id, slot.dedupKey);
            if (!wasNew) continue; // already sent this slot for this subscription

            await emailService.sendTrialExpiryReminderEmail(
              sub.email,
              sub.fullName,
              sub.daysLeft,
              paymentUrl
            );
            logger.info(`[TRIAL] Sent ${slot.dedupKey} reminder (${sub.daysLeft}d left) → ${sub.email}`);
          } catch (err: any) {
            logger.error(`Failed to send trial reminder to ${sub.email}`, { error: err.message });
          }
        }

        // Also handle Premium expiry reminders
        const expiringPremium = await store.getExpiringPremiumSubscriptions(slot.daysLeft + 1);
        const matchingPremium = expiringPremium.filter(s => s.daysLeft <= slot.daysLeft);

        for (const sub of matchingPremium) {
          const premiumDedupKey = `PREMIUM_${slot.dedupKey}`;
          try {
            const wasNew = await store.logReminderSent(sub.id, premiumDedupKey);
            if (!wasNew) continue;

            await emailService.sendPremiumExpiryReminderEmail(
              sub.email,
              sub.fullName,
              sub.daysLeft,
              paymentUrl
            );
            logger.info(`[PREMIUM] Sent ${premiumDedupKey} reminder (${sub.daysLeft}d left) → ${sub.email}`);
          } catch (err: any) {
            logger.error(`Failed to send premium reminder to ${sub.email}`, { error: err.message });
          }
        }
      }
    },

    async getAllSubscriptions(filters?: any) {
      return await store.getAllSubscriptions(filters);
    },

    async getPaymentSubmissions(subscriptionId: string) {
      return await store.getPaymentSubmissions(subscriptionId);
    }
  };
}
