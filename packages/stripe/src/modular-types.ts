import type { InferOptionSchema } from "better-auth";
import type Stripe from "stripe";
import type { EntityAssociations, FeatureHooks } from "./features/base";
import type { SubscriptionFeatureConfig } from "./features/subscriptions/types";
import type { ConnectFeatureConfig } from "./features/connect/types";
import type { PaymentFeatureConfig } from "./features/payments/types";
import type { InvoicingFeatureConfig } from "./features/invoicing/types";
import type { subscriptions, user } from "./schema";
import type { StripeOptions as LegacyStripeOptions } from "./types";

/**
 * Feature configuration for the modular Stripe plugin
 */
export interface FeatureConfig {
	/**
	 * Subscription management feature
	 */
	subscriptions?: SubscriptionFeatureConfig;

	/**
	 * Stripe Connect feature for marketplaces and payment distribution
	 */
	connect?: ConnectFeatureConfig;

	/**
	 * One-time payments feature
	 */
	payments?: PaymentFeatureConfig;

	/**
	 * Invoice management feature
	 */
	invoicing?: InvoicingFeatureConfig;
}

/**
 * Modular Stripe plugin options
 */
export interface ModularStripeOptions {
	/**
	 * Stripe Client
	 */
	stripeClient: Stripe;

	/**
	 * Stripe Webhook Secret
	 *
	 * @description Stripe webhook secret key
	 */
	stripeWebhookSecret: string;

	/**
	 * Feature configuration
	 */
	features?: FeatureConfig;

	/**
	 * Entity associations for flexible entity mapping
	 *
	 * @example
	 * ```ts
	 * entityAssociation: {
	 *   user: {
	 *     stripeIdField: "stripeCustomerId",
	 *     type: "customer",
	 *     isDefault: true
	 *   },
	 *   organization: {
	 *     stripeIdField: "stripeConnectAccountId",
	 *     type: "connect_account"
	 *   }
	 * }
	 * ```
	 */
	entityAssociation?: EntityAssociations;

	/**
	 * Feature-specific hooks
	 */
	hooks?: FeatureHooks;

	/**
	 * Enable customer creation when a user signs up
	 * @default false
	 */
	createCustomerOnSignUp?: boolean | undefined;

	/**
	 * A callback to run after a customer has been created
	 */
	onCustomerCreate?:
		| ((
				data: {
					stripeCustomer: Stripe.Customer;
					user: any;
				},
				ctx: any,
		  ) => Promise<void>)
		| undefined;

	/**
	 * A custom function to get the customer create params
	 */
	getCustomerCreateParams?:
		| ((user: any, ctx: any) => Promise<Partial<Stripe.CustomerCreateParams>>)
		| undefined;

	/**
	 * A callback to run after a stripe event is received
	 */
	onEvent?: ((event: Stripe.Event) => Promise<void>) | undefined;

	/**
	 * Schema for the stripe plugin
	 */
	schema?: InferOptionSchema<typeof subscriptions & typeof user> | undefined;
}

/**
 * Combined Stripe options that support both legacy and modular configurations
 */
export type CombinedStripeOptions = LegacyStripeOptions | ModularStripeOptions;

/**
 * Type guard to check if options are modular
 */
export function isModularOptions(
	options: CombinedStripeOptions,
): options is ModularStripeOptions {
	return "features" in options || "entityAssociation" in options || "hooks" in options;
}

/**
 * Type guard to check if options are legacy
 */
export function isLegacyOptions(
	options: CombinedStripeOptions,
): options is LegacyStripeOptions {
	return !isModularOptions(options);
}
