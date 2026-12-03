-- ============================================================
-- Migration 0021: Trial extension tracking + 30-day default
-- ============================================================

-- 1. Add trial extension tracking columns to subscriptions
ALTER TABLE subscriptions
  ADD COLUMN IF NOT EXISTS trial_extended_by        UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS trial_extended_at        TIMESTAMP,
  ADD COLUMN IF NOT EXISTS trial_extended_days      INT,
  ADD COLUMN IF NOT EXISTS trial_extension_notified BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Change the auto-create trigger from 15 days → 30 days
CREATE OR REPLACE FUNCTION create_customer_subscription()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.role = 'CUSTOMER' THEN
    INSERT INTO subscriptions (user_id, trial_ends_at)
    VALUES (NEW.id, NOW() + INTERVAL '30 days');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Ensure the reminder_log unique constraint supports the new slot-based keys
-- (The existing UNIQUE(subscription_id, reminder_type) constraint already handles this
--  since slot keys like 'EXPIRY_5D', 'EXPIRY_3D_AM', etc. are just string values.)
-- No schema change needed here.

-- 4. Ensure existing subscriptions that are still on 15-day trial windows
--    are NOT retroactively changed (we only affect new users going forward).
-- If you want to bump existing users who registered recently (last 30 days)
-- and still have TRIAL status, run this separately:
-- UPDATE subscriptions SET trial_ends_at = trial_starts_at + INTERVAL '30 days'
--   WHERE status = 'TRIAL' AND trial_starts_at > NOW() - INTERVAL '30 days';
