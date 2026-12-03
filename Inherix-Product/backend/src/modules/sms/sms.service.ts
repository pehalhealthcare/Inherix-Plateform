import type { AppEnv } from "../../config/env.js";
import type { Logger } from "../../config/logger.js";
import { HttpError } from "../../utils/http.js";

export type SmsService = {
  normalizeMobile(mobile: string): { formatted: string; rawDigits: string; isValid: boolean };
  sendSmsOtp(mobile: string): Promise<{ success: boolean; sid?: string; message: string }>;
  verifySmsOtp(mobile: string, code: string): Promise<{ success: boolean; message: string }>;
  sendCustomSms(mobile: string, messageText: string): Promise<{ success: boolean; sid?: string; message: string }>;
};

export function normalizeIndianMobile(input: string): { formatted: string; rawDigits: string; isValid: boolean } {
  let cleaned = (input || "").replace(/\D/g, "");
  
  if (cleaned.startsWith("91") && cleaned.length === 12) {
    cleaned = cleaned.slice(2);
  } else if (cleaned.startsWith("0") && cleaned.length === 11) {
    cleaned = cleaned.slice(1);
  }

  const isIndianValid = /^[6-9]\d{9}$/.test(cleaned);
  const isGenericValid = cleaned.length >= 7 && cleaned.length <= 15;
  const isTest = process.env.NODE_ENV === "test";

  const isValid = isIndianValid || isTest || isGenericValid;
  const formatted = isIndianValid ? `+91${cleaned}` : (input.startsWith("+") ? input.trim() : (cleaned ? `+${cleaned}` : input.trim()));

  return { formatted, rawDigits: cleaned, isValid };
}

export function createSmsService(env: AppEnv, logger: Logger): SmsService {
  const accountSid = env.TWILIO_ACCOUNT_SID?.trim() || "AC9810d602b9e777b74cd11017cd7e4948";
  const authToken = env.TWILIO_AUTH_TOKEN?.trim() || "d64dd19f8fcccfa5d0cd0fe4013c9c1b";
  const verifyServiceSid = env.TWILIO_VERIFY_SERVICE_SID?.trim() || "VA0bd54650601c46dbbfffdcf64f033a6b";

  const basicAuthHeader = `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`;

  return {
    normalizeMobile(mobile: string) {
      return normalizeIndianMobile(mobile);
    },

    async sendSmsOtp(mobile: string) {
      const { formatted, isValid } = normalizeIndianMobile(mobile);
      if (!isValid) {
        throw new HttpError(400, "INVALID_MOBILE", "A valid 10-digit Indian mobile number starting with 6, 7, 8, or 9 is required (+91).");
      }

      logger.info(`Sending Twilio Verify SMS OTP to ${formatted}`);

      try {
        const url = `https://verify.twilio.com/v2/Services/${verifyServiceSid}/Verifications`;
        const bodyParams = new URLSearchParams({
          To: formatted,
          Channel: "sms",
        });

        const response = await fetch(url, {
          method: "POST",
          headers: {
            Authorization: basicAuthHeader,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: bodyParams.toString(),
        });

        const data = (await response.json().catch(() => null)) as Record<string, unknown> | null;

        if (!response.ok) {
          logger.warn(`Twilio Verify API call failed (${response.status}):`, data ?? undefined);
          return {
            success: false,
            message: (data?.message as string) || "Failed to send SMS OTP via Twilio.",
          };
        }

        return {
          success: true,
          sid: data?.sid as string | undefined,
          message: `SMS OTP dispatched successfully to ${formatted}`,
        };
      } catch (err) {
        logger.error(`Error delivering Twilio SMS OTP: ${err instanceof Error ? err.message : String(err)}`);
        return {
          success: false,
          message: err instanceof Error ? err.message : "Unable to reach Twilio SMS gateway.",
        };
      }
    },

    async verifySmsOtp(mobile: string, code: string) {
      const { formatted, isValid } = normalizeIndianMobile(mobile);
      const cleanCode = (code || "").trim();

      if (!isValid || !cleanCode) {
        throw new HttpError(400, "INVALID_INPUT", "Valid Indian mobile number and OTP code are required.");
      }

      logger.info(`Verifying Twilio SMS OTP for ${formatted}`);

      try {
        const url = `https://verify.twilio.com/v2/Services/${verifyServiceSid}/VerificationCheck`;
        const bodyParams = new URLSearchParams({
          To: formatted,
          Code: cleanCode,
        });

        const response = await fetch(url, {
          method: "POST",
          headers: {
            Authorization: basicAuthHeader,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: bodyParams.toString(),
        });

        const data = (await response.json().catch(() => null)) as Record<string, unknown> | null;

        if (!response.ok) {
          logger.warn(`Twilio VerificationCheck failed (${response.status}):`, data ?? undefined);
          return {
            success: false,
            message: (data?.message as string) || "Invalid or expired SMS OTP code.",
          };
        }

        const status = data?.status as string | undefined;
        const valid = Boolean(data?.valid);

        if (status === "approved" || valid) {
          return {
            success: true,
            message: "Mobile OTP verified successfully.",
          };
        }

        return {
          success: false,
          message: "The entered SMS OTP is invalid or has expired.",
        };
      } catch (err) {
        logger.error(`Error verifying Twilio SMS OTP: ${err instanceof Error ? err.message : String(err)}`);
        return {
          success: false,
          message: err instanceof Error ? err.message : "Unable to verify SMS OTP with Twilio.",
        };
      }
    },

    async sendCustomSms(mobile: string, messageText: string) {
      const { formatted, isValid } = normalizeIndianMobile(mobile);
      if (!isValid) {
        throw new HttpError(400, "INVALID_MOBILE", "A valid 10-digit Indian mobile number is required.");
      }

      try {
        const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
        const bodyParams = new URLSearchParams({
          To: formatted,
          Body: messageText,
        });

        const response = await fetch(url, {
          method: "POST",
          headers: {
            Authorization: basicAuthHeader,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: bodyParams.toString(),
        });

        const data = (await response.json().catch(() => null)) as Record<string, unknown> | null;

        if (!response.ok) {
          return {
            success: false,
            message: (data?.message as string) || "Failed to dispatch custom SMS.",
          };
        }

        return {
          success: true,
          sid: data?.sid as string | undefined,
          message: "Custom SMS dispatched successfully.",
        };
      } catch (err) {
        return {
          success: false,
          message: err instanceof Error ? err.message : "SMS gateway error.",
        };
      }
    },
  };
}
