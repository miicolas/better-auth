/**
 * Modular Stripe Plugin
 *
 * This file exports all the types and utilities for the new modular Stripe plugin architecture.
 *
 * @example
 * ```ts
 * import { stripe } from "@better-auth/stripe/modular";
 *
 * const auth = betterAuth({
 *   plugins: [
 *     stripe({
 *       stripeClient,
 *       stripeWebhookSecret,
 *       features: {
 *         subscriptions: {
 *           enabled: true,
 *           plans: [...]
 *         },
 *         connect: {
 *           enabled: true,
 *           accountType: "express"
 *         },
 *         payments: {
 *           enabled: true
 *         }
 *       }
 *     })
 *   ]
 * });
 * ```
 */

// Export all modular types
export type {
	ModularStripeOptions,
	CombinedStripeOptions,
	FeatureConfig,
} from "./modular-types";

// Export feature types
export type {
	SubscriptionFeatureConfig,
	StripePlan,
} from "./features/subscriptions/types";

export type {
	ConnectFeatureConfig,
	ConnectAccount,
	ConnectAccountType,
} from "./features/connect/types";

export type {
	PaymentFeatureConfig,
	Payment,
} from "./features/payments/types";

export type {
	InvoicingFeatureConfig,
	Invoice,
} from "./features/invoicing/types";

// Export base types
export type {
	StripeFeatureModule,
	EntityAssociation,
	EntityAssociations,
	FeatureHooks,
} from "./features/base";

// Export legacy types for backwards compatibility
export type {
	StripeOptions,
	Subscription,
	SubscriptionOptions,
} from "./types";

// Export compatibility utilities
export {
	legacyToModular,
	isLegacyOptions,
	normalizeOptions,
} from "./compatibility";

// Export webhook router
export type { WebhookHandler, WebhookHandlerMap } from "./webhook-router";
export { createWebhookRouter, routeWebhook } from "./webhook-router";

// Export the main stripe function from index
export { stripe } from "./index";
export type { StripePlugin } from "./index";
