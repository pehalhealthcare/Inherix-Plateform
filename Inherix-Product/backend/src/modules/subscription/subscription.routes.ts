import type { IncomingMessage, ServerResponse } from "node:http";
import { HttpError, buildSuccessResponse, readJsonBody, writeJson } from "../../utils/http.js";
import { createSubscriptionService, type SubscriptionService } from "./subscription.service.js";
import { createPostgresSubscriptionStore } from "./subscription.store.js";
import { createEmailService } from "../email/email.service.js";
import { getPool } from "../../db/pool.js";
import type { Logger } from "../../config/logger.js";
import type { AppEnv } from "../../config/env.js";
import { createAuthService } from "../auth/auth.service.js";
import { getRequestIp, getUserAgent, parseClientInfo, getLocationInfo } from "../../utils/request-meta.js";

type RouteContext = {
  env: AppEnv;
  logger: Logger;
  requestId: string;
};

export type SubscriptionDependencies = {
  subscriptionService?: SubscriptionService;
};

function getSubscriptionService(routeContext: RouteContext, dependencies?: SubscriptionDependencies) {
  if (dependencies?.subscriptionService) {
    return dependencies.subscriptionService;
  }

  const pool = getPool(routeContext.env);
  const store = createPostgresSubscriptionStore(pool);
  const emailService = createEmailService(routeContext.env, routeContext.logger);
  return createSubscriptionService(routeContext.env, routeContext.logger, store, emailService);
}

export async function handleSubscriptionRequest(
  request: IncomingMessage,
  response: ServerResponse,
  context: RouteContext,
  dependencies: SubscriptionDependencies | undefined,
  pathname: string
) {
  const subscriptionService = getSubscriptionService(context, dependencies);

  // Authenticate user for all subscription routes
  const auth = createAuthService(context.env, context.logger);
  const userAgent = getUserAgent(request);
  const { browserInfo, deviceInfo } = parseClientInfo(userAgent);
  const authContext = await auth.getAuthSnapshot(request, {
    requestId: context.requestId,
    ipAddress: getRequestIp(request),
    userAgent,
    browserInfo,
    deviceInfo,
    locationInfo: getLocationInfo(request),
  });

  if (!authContext?.user) {
    throw new HttpError(401, "UNAUTHORIZED", "Valid authentication required.");
  }
  
  const { user } = authContext;

  // GET /api/v1/subscription/me
  if (pathname === "/subscription/me" && request.method === "GET") {
    const subscription = await subscriptionService.getMySubscription(user.id);
    return writeJson(response, 200, buildSuccessResponse("Subscription fetched successfully", subscription, context.requestId));
  }

  // POST /api/v1/subscription/payment/submit
  if (pathname === "/subscription/payment/submit" && request.method === "POST") {
    const payload = await readJsonBody(request, String(context.env.REQUEST_BODY_LIMIT || "10mb")) as any;
    const submission = await subscriptionService.submitPaymentProof(user.id, payload);
    return writeJson(response, 201, buildSuccessResponse("Payment proof submitted successfully", submission, context.requestId));
  }

  // ── Admin routes ─────────────────────────────────────────────────────────────
  if (pathname.startsWith("/subscription/admin")) {
    if (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
      throw new HttpError(403, "FORBIDDEN", "You do not have permission to perform this action.");
    }
    
    // GET /api/v1/subscription/admin/subscriptions
    if (pathname === "/subscription/admin/subscriptions" && request.method === "GET") {
      const subscriptions = await subscriptionService.getAllSubscriptions();
      return writeJson(response, 200, buildSuccessResponse("Subscriptions fetched successfully", subscriptions, context.requestId));
    }
    
    // PATCH /api/v1/subscription/admin/payment/:id/approve
    const approveMatch = pathname.match(/^\/subscription\/admin\/payment\/([^\/]+)\/approve$/);
    if (approveMatch && request.method === "PATCH") {
      const payload = await readJsonBody(request, String(context.env.REQUEST_BODY_LIMIT || "10mb")) as any;
      const result = await subscriptionService.approvePayment(user.id, approveMatch[1], payload.notes);
      return writeJson(response, 200, buildSuccessResponse("Payment approved successfully", result, context.requestId));
    }
    
    // PATCH /api/v1/subscription/admin/payment/:id/reject
    const rejectMatch = pathname.match(/^\/subscription\/admin\/payment\/([^\/]+)\/reject$/);
    if (rejectMatch && request.method === "PATCH") {
      const payload = await readJsonBody(request, String(context.env.REQUEST_BODY_LIMIT || "10mb")) as any;
      const result = await subscriptionService.rejectPayment(user.id, rejectMatch[1], payload.notes);
      return writeJson(response, 200, buildSuccessResponse("Payment rejected successfully", result, context.requestId));
    }

    // PATCH /api/v1/subscription/admin/trial/:subscriptionId/extend
    // Allows ADMIN and SUPER_ADMIN to extend a customer's trial.
    const extendMatch = pathname.match(/^\/subscription\/admin\/trial\/([^\/]+)\/extend$/);
    if (extendMatch && request.method === "PATCH") {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(extendMatch[1])) {
        throw new HttpError(400, "BAD_REQUEST", "Invalid subscription ID format.");
      }
      const payload = await readJsonBody(request, String(context.env.REQUEST_BODY_LIMIT || "10mb")) as any;
      const extraDays = parseInt(payload.extraDays, 10);
      if (!extraDays || isNaN(extraDays) || extraDays < 1 || extraDays > 365) {
        throw new HttpError(400, "BAD_REQUEST", "extraDays must be a number between 1 and 365.");
      }
      const result = await subscriptionService.extendTrial(user.id, extendMatch[1], extraDays);
      return writeJson(response, 200, buildSuccessResponse("Trial extended successfully", result, context.requestId));
    }
    
    // POST /api/v1/subscription/admin/run-trial-check (Manual trigger for cron)
    if (pathname === "/subscription/admin/run-trial-check" && request.method === "POST") {
      await subscriptionService.runTrialExpiryJob();
      return writeJson(response, 200, buildSuccessResponse("Trial expiry job triggered successfully", { message: "Trial expiry job triggered successfully" }, context.requestId));
    }
  }

  throw new HttpError(404, "NOT_FOUND", "Subscription route not found.");
}
