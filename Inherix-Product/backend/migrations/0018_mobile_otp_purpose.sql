-- Migration 0018: Add MOBILE_OTP_VERIFICATION to auth_token_purpose enum
-- This supports tracking mobile OTP verification gates independently

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'auth_token_purpose')
     AND NOT EXISTS (
       SELECT 1
       FROM pg_enum e
       INNER JOIN pg_type t ON t.oid = e.enumtypid
       WHERE t.typname = 'auth_token_purpose'
         AND e.enumlabel = 'MOBILE_OTP_VERIFICATION'
     ) THEN
    ALTER TYPE auth_token_purpose ADD VALUE 'MOBILE_OTP_VERIFICATION';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'auth_token_purpose')
     AND NOT EXISTS (
       SELECT 1
       FROM pg_enum e
       INNER JOIN pg_type t ON t.oid = e.enumtypid
       WHERE t.typname = 'auth_token_purpose'
         AND e.enumlabel = 'PASSWORD_RESET_OTP'
     ) THEN
    ALTER TYPE auth_token_purpose ADD VALUE 'PASSWORD_RESET_OTP';
  END IF;
END $$;
