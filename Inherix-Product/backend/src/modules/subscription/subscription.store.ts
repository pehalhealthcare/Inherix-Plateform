import type { Pool } from "pg";

export type SubscriptionPlan = "FREE_TRIAL" | "PREMIUM_ANNUAL";
export type SubscriptionStatus = "TRIAL" | "ACTIVE" | "EXPIRED" | "PENDING_PAYMENT" | "CANCELLED";
export type PaymentStatus = "SUBMITTED" | "UNDER_REVIEW" | "APPROVED" | "REJECTED";

export type SubscriptionRecord = {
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
};

export type PaymentSubmissionRecord = {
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
  userFullName?: string; // joined field for admin list
  userEmail?: string;    // joined field for admin list
};

export type ExpiringSubscription = SubscriptionRecord & {
  fullName: string;
  email: string;
  daysLeft: number;
};

export type SubscriptionStore = {
  getSubscriptionByUserId(userId: string): Promise<SubscriptionRecord | null>;
  createSubscription(userId: string): Promise<SubscriptionRecord>;
  submitPayment(userId: string, payload: Partial<PaymentSubmissionRecord>): Promise<PaymentSubmissionRecord>;
  getPaymentHistory(userId: string): Promise<PaymentSubmissionRecord[]>;
  getAllSubscriptions(filters?: any): Promise<(SubscriptionRecord & { userFullName: string, userEmail: string })[]>;
  getPaymentSubmissions(subscriptionId: string): Promise<PaymentSubmissionRecord[]>;
  approvePayment(submissionId: string, adminId: string, notes?: string): Promise<{ submission: PaymentSubmissionRecord, subscription: SubscriptionRecord }>;
  rejectPayment(submissionId: string, adminId: string, notes?: string): Promise<PaymentSubmissionRecord>;
  checkAndGateExpiredSubscriptions(): Promise<{ trials: number; premiums: number }>;
  getExpiringTrials(maxDaysLeft: number): Promise<ExpiringSubscription[]>;
  getExpiringPremiumSubscriptions(maxDaysLeft: number): Promise<ExpiringSubscription[]>;
  logReminderSent(subscriptionId: string, reminderType: string): Promise<boolean>; // returns false if already logged (dedup)
  extendTrial(subscriptionId: string, adminId: string, extraDays: number): Promise<SubscriptionRecord>;
  getSubscriptionById(subscriptionId: string): Promise<(SubscriptionRecord & { userFullName: string; userEmail: string }) | null>;
};

function mapSubscription(row: any): SubscriptionRecord {
  return {
    id: row.id,
    userId: row.user_id,
    plan: row.plan,
    status: row.status,
    trialStartsAt: row.trial_starts_at?.toISOString() ?? "",
    trialEndsAt: row.trial_ends_at?.toISOString() ?? "",
    currentPeriodStartsAt: row.current_period_starts_at?.toISOString() ?? null,
    currentPeriodEndsAt: row.current_period_ends_at?.toISOString() ?? null,
    maxNominees: row.max_nominees,
    isFeaturesGated: row.is_features_gated,
    trialExtendedBy: row.trial_extended_by ?? null,
    trialExtendedAt: row.trial_extended_at?.toISOString() ?? null,
    trialExtendedDays: row.trial_extended_days ?? null,
    trialExtensionNotified: row.trial_extension_notified ?? false,
    createdAt: row.created_at?.toISOString() ?? "",
    updatedAt: row.updated_at?.toISOString() ?? "",
  };
}

function mapPaymentSubmission(row: any): PaymentSubmissionRecord {
  return {
    id: row.id,
    subscriptionId: row.subscription_id,
    userId: row.user_id,
    plan: row.plan,
    amountInr: parseFloat(row.amount_inr),
    utrReference: row.utr_reference,
    paymentMethod: row.payment_method,
    payerName: row.payer_name,
    payerAccount: row.payer_account,
    paymentDate: row.payment_date?.toISOString()?.split("T")[0] ?? null,
    screenshotNote: row.screenshot_note,
    status: row.status,
    adminNotes: row.admin_notes,
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at?.toISOString() ?? null,
    receiptNumber: row.receipt_number,
    createdAt: row.created_at?.toISOString() ?? "",
    updatedAt: row.updated_at?.toISOString() ?? "",
    userFullName: row.user_full_name,
    userEmail: row.user_email,
  };
}

export function createPostgresSubscriptionStore(pool: Pool): SubscriptionStore {
  return {
    async getSubscriptionByUserId(userId: string) {
      const res = await pool.query(`SELECT * FROM subscriptions WHERE user_id = $1`, [userId]);
      if (res.rows.length === 0) return null;
      return mapSubscription(res.rows[0]);
    },

    async getSubscriptionById(subscriptionId: string) {
      const res = await pool.query(
        `SELECT s.*, u.full_name as user_full_name, u.email as user_email
         FROM subscriptions s
         JOIN users u ON s.user_id = u.id
         WHERE s.id = $1`,
        [subscriptionId]
      );
      if (res.rows.length === 0) return null;
      const row = res.rows[0];
      return {
        ...mapSubscription(row),
        userFullName: row.user_full_name,
        userEmail: row.user_email,
      };
    },

    async createSubscription(userId: string) {
      const res = await pool.query(
        `INSERT INTO subscriptions (user_id, trial_ends_at) 
         VALUES ($1, NOW() + INTERVAL '30 days') 
         RETURNING *`,
        [userId]
      );
      return mapSubscription(res.rows[0]);
    },

    async submitPayment(userId: string, payload: Partial<PaymentSubmissionRecord>) {
      const subRes = await pool.query(`SELECT id FROM subscriptions WHERE user_id = $1`, [userId]);
      if (subRes.rows.length === 0) throw new Error("Subscription not found");
      
      const subId = subRes.rows[0].id;
      
      const res = await pool.query(
        `INSERT INTO payment_submissions 
         (subscription_id, user_id, utr_reference, payment_method, payer_name, payer_account, payment_date, screenshot_note) 
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) 
         RETURNING *`,
        [
          subId, 
          userId, 
          payload.utrReference || null,
          payload.paymentMethod || null,
          payload.payerName || null,
          payload.payerAccount || null,
          payload.paymentDate || null,
          payload.screenshotNote || null
        ]
      );
      
      await pool.query(
        `UPDATE subscriptions SET status = 'PENDING_PAYMENT', updated_at = NOW() WHERE id = $1 AND status != 'ACTIVE'`,
        [subId]
      );
      
      return mapPaymentSubmission(res.rows[0]);
    },

    async getPaymentHistory(userId: string) {
      const res = await pool.query(
        `SELECT * FROM payment_submissions WHERE user_id = $1 ORDER BY created_at DESC`,
        [userId]
      );
      return res.rows.map(mapPaymentSubmission);
    },

    async getAllSubscriptions() {
      const res = await pool.query(
        `SELECT s.*, u.full_name as user_full_name, u.email as user_email 
         FROM subscriptions s
         JOIN users u ON s.user_id = u.id
         ORDER BY s.created_at DESC`
      );
      return res.rows.map(row => ({
        ...mapSubscription(row),
        userFullName: row.user_full_name,
        userEmail: row.user_email
      }));
    },
    
    async getPaymentSubmissions(subscriptionId: string) {
      const res = await pool.query(
        `SELECT ps.*, u.full_name as user_full_name, u.email as user_email
         FROM payment_submissions ps
         JOIN users u ON ps.user_id = u.id
         WHERE ps.subscription_id = $1
         ORDER BY ps.created_at DESC`,
        [subscriptionId]
      );
      return res.rows.map(mapPaymentSubmission);
    },

    async approvePayment(submissionId: string, adminId: string, notes?: string) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        
        // Generate receipt number
        const year = new Date().getFullYear();
        const randomNum = Math.floor(100000 + Math.random() * 900000);
        const receiptNumber = `INH-${year}-${randomNum}`;
        
        const updateSubmissionRes = await client.query(
          `UPDATE payment_submissions 
           SET status = 'APPROVED', reviewed_by = $1, reviewed_at = NOW(), admin_notes = $2, receipt_number = $3, updated_at = NOW()
           WHERE id = $4 AND status != 'APPROVED'
           RETURNING *`,
          [adminId, notes || null, receiptNumber, submissionId]
        );
        
        if (updateSubmissionRes.rows.length === 0) {
          throw new Error("Submission not found or already approved");
        }
        
        const submission = mapPaymentSubmission(updateSubmissionRes.rows[0]);
        
        const updateSubscriptionRes = await client.query(
          `UPDATE subscriptions 
           SET plan = $1, status = 'ACTIVE', current_period_starts_at = NOW(), current_period_ends_at = NOW() + INTERVAL '1 year', is_features_gated = FALSE, updated_at = NOW()
           WHERE id = $2
           RETURNING *`,
          [submission.plan, submission.subscriptionId]
        );
        
        const subscription = mapSubscription(updateSubscriptionRes.rows[0]);
        
        await client.query("COMMIT");
        return { submission, subscription };
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    },

    async rejectPayment(submissionId: string, adminId: string, notes?: string) {
      const res = await pool.query(
        `UPDATE payment_submissions 
         SET status = 'REJECTED', reviewed_by = $1, reviewed_at = NOW(), admin_notes = $2, updated_at = NOW()
         WHERE id = $3 AND status != 'APPROVED'
         RETURNING *`,
        [adminId, notes || null, submissionId]
      );
      
      if (res.rows.length === 0) {
        throw new Error("Submission not found or already approved");
      }
      
      return mapPaymentSubmission(res.rows[0]);
    },

    async checkAndGateExpiredSubscriptions() {
      // Gate expired free trials
      const trialRes = await pool.query(
        `UPDATE subscriptions 
         SET is_features_gated = TRUE, status = 'EXPIRED', updated_at = NOW()
         WHERE status = 'TRIAL' AND trial_ends_at < NOW() AND is_features_gated = FALSE
         RETURNING id`
      );

      // Gate expired premium subscriptions
      const premiumRes = await pool.query(
        `UPDATE subscriptions 
         SET is_features_gated = TRUE, status = 'EXPIRED', updated_at = NOW()
         WHERE status = 'ACTIVE' AND current_period_ends_at IS NOT NULL AND current_period_ends_at < NOW() AND is_features_gated = FALSE
         RETURNING id`
      );

      return {
        trials: trialRes.rowCount || 0,
        premiums: premiumRes.rowCount || 0,
      };
    },

    async getExpiringTrials(maxDaysLeft: number) {
      const res = await pool.query(
        `SELECT s.*, u.full_name as full_name, u.email as email,
                CEIL(EXTRACT(EPOCH FROM (s.trial_ends_at - NOW())) / 86400)::int AS days_left
         FROM subscriptions s
         JOIN users u ON s.user_id = u.id
         WHERE s.status = 'TRIAL'
           AND s.trial_ends_at > NOW()
           AND s.trial_ends_at <= NOW() + ($1::integer * INTERVAL '1 day')`,
        [maxDaysLeft]
      );

      return res.rows.map(row => ({
        ...mapSubscription(row),
        fullName: row.full_name,
        email: row.email,
        daysLeft: row.days_left as number,
      }));
    },

    async getExpiringPremiumSubscriptions(maxDaysLeft: number) {
      const res = await pool.query(
        `SELECT s.*, u.full_name as full_name, u.email as email,
                CEIL(EXTRACT(EPOCH FROM (s.current_period_ends_at - NOW())) / 86400)::int AS days_left
         FROM subscriptions s
         JOIN users u ON s.user_id = u.id
         WHERE s.status = 'ACTIVE'
           AND s.current_period_ends_at IS NOT NULL
           AND s.current_period_ends_at > NOW()
           AND s.current_period_ends_at <= NOW() + ($1::integer * INTERVAL '1 day')`,
        [maxDaysLeft]
      );

      return res.rows.map(row => ({
        ...mapSubscription(row),
        fullName: row.full_name,
        email: row.email,
        daysLeft: row.days_left as number,
      }));
    },

    async logReminderSent(subscriptionId: string, reminderType: string): Promise<boolean> {
      // Returns true if inserted (first time), false if already exists (dedup).
      const res = await pool.query(
        `INSERT INTO subscription_reminder_log (subscription_id, reminder_type)
         VALUES ($1, $2)
         ON CONFLICT (subscription_id, reminder_type) DO NOTHING
         RETURNING id`,
        [subscriptionId, reminderType]
      );
      return (res.rowCount ?? 0) > 0;
    },

    async extendTrial(subscriptionId: string, adminId: string, extraDays: number) {
      const res = await pool.query(
        `UPDATE subscriptions
         SET trial_ends_at          = GREATEST(trial_ends_at, NOW()) + ($1::integer * INTERVAL '1 day'),
             status                 = CASE WHEN status = 'EXPIRED' THEN 'TRIAL' ELSE status END,
             is_features_gated      = CASE WHEN status = 'EXPIRED' THEN FALSE ELSE is_features_gated END,
             trial_extended_by      = $2,
             trial_extended_at      = NOW(),
             trial_extended_days    = $1::integer,
             trial_extension_notified = FALSE,
             updated_at             = NOW()
         WHERE id = $3
           AND (status = 'TRIAL' OR status = 'EXPIRED' OR status = 'PENDING_PAYMENT')
         RETURNING *`,
        [extraDays, adminId, subscriptionId]
      );
      if (res.rows.length === 0) {
        throw new Error("Subscription not found or not in a trial/expired state");
      }
      return mapSubscription(res.rows[0]);
    },
  };
}
