import type { AppEnv } from "../config/env.js";
import type { Logger } from "../config/logger.js";
import { getPool } from "../db/pool.js";
import { createPostgresSubscriptionStore } from "../modules/subscription/subscription.store.js";
import { createSubscriptionService } from "../modules/subscription/subscription.service.js";
import { createEmailService } from "../modules/email/email.service.js";

let cronInterval: NodeJS.Timeout | null = null;

export function startSubscriptionCronJob(env: AppEnv, logger: Logger) {
  if (cronInterval) {
    logger.warn("Subscription cron job is already running");
    return;
  }

  const pool = getPool(env);
  const store = createPostgresSubscriptionStore(pool);
  const emailService = createEmailService(env, logger);
  const subscriptionService = createSubscriptionService(env, logger, store, emailService);

  // Run immediately on startup (gates any subscriptions that expired since last restart)
  subscriptionService.runTrialExpiryJob().catch(err => {
    logger.error("Failed to run initial subscription expiry job", { error: err.message });
  });

  // Run once every hour (3,600,000 ms).
  // The service layer uses fixed slot-based dedup keys in the DB so even if
  // the job fires multiple times within the same hour, no duplicate email is sent.
  // Hourly runs allow time-of-day based email slots to fire at the correct hour.
  cronInterval = setInterval(() => {
    subscriptionService.runTrialExpiryJob().catch(err => {
      logger.error("Failed to run scheduled subscription expiry job", { error: err.message });
    });
  }, 3_600_000); // 1 hour

  logger.info("Subscription cron job started (hourly schedule)");
}

export function stopSubscriptionCronJob(logger: Logger) {
  if (cronInterval) {
    clearInterval(cronInterval);
    cronInterval = null;
    logger.info("Subscription cron job stopped");
  }
}
