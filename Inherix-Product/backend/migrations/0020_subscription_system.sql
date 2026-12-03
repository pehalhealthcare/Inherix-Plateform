-- Subscription plan enum
CREATE TYPE subscription_plan AS ENUM ('FREE_TRIAL', 'PREMIUM_ANNUAL');
CREATE TYPE subscription_status AS ENUM (
  'TRIAL', 'ACTIVE', 'EXPIRED', 'PENDING_PAYMENT', 'CANCELLED'
);
CREATE TYPE payment_status AS ENUM (
  'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED'
);

-- Customer subscriptions (one per customer)
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan subscription_plan NOT NULL DEFAULT 'FREE_TRIAL',
  status subscription_status NOT NULL DEFAULT 'TRIAL',
  trial_starts_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  trial_ends_at TIMESTAMP NOT NULL,          -- trial_starts_at + 15 days
  current_period_starts_at TIMESTAMP,
  current_period_ends_at TIMESTAMP,
  max_nominees INT NOT NULL DEFAULT 4,
  is_features_gated BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Customer payment submissions (manual UPI/bank proof)
CREATE TABLE IF NOT EXISTS payment_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID NOT NULL REFERENCES subscriptions(id),
  user_id UUID NOT NULL REFERENCES users(id),
  plan subscription_plan NOT NULL DEFAULT 'PREMIUM_ANNUAL',
  amount_inr DECIMAL(10,2) NOT NULL DEFAULT 5999.00,
  utr_reference VARCHAR(100),        -- UTR / UPI transaction ref from customer
  payment_method VARCHAR(50),        -- 'UPI' | 'NEFT' | 'IMPS'
  payer_name VARCHAR(150),
  payer_account VARCHAR(100),
  payment_date DATE,
  screenshot_note TEXT,              -- customer note
  status payment_status NOT NULL DEFAULT 'SUBMITTED',
  admin_notes TEXT,
  reviewed_by UUID REFERENCES users(id),
  reviewed_at TIMESTAMP,
  receipt_number VARCHAR(50) UNIQUE, -- auto-generated on approval
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Email reminder log (to avoid duplicate sends)
CREATE TABLE IF NOT EXISTS subscription_reminder_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID NOT NULL REFERENCES subscriptions(id),
  reminder_type VARCHAR(50) NOT NULL, -- '7_DAY', '2_DAY', 'EXPIRY', 'PAYMENT_CONFIRM'
  sent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(subscription_id, reminder_type)
);

-- Auto-create subscription on new customer registration (trigger)
CREATE OR REPLACE FUNCTION create_customer_subscription()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.role = 'CUSTOMER' THEN
    INSERT INTO subscriptions (user_id, trial_ends_at)
    VALUES (NEW.id, NOW() + INTERVAL '15 days');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER customer_subscription_trigger
AFTER INSERT ON users
FOR EACH ROW EXECUTE FUNCTION create_customer_subscription();
