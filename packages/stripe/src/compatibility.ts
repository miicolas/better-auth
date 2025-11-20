import type { StripeOptions } from "./types";
import type { ModularStripeOptions } from "./modular-types";

/**
 * Convert legacy StripeOptions to ModularStripeOptions
 * This ensures backwards compatibility while using the new modular architecture internally
 */
export function legacyToModular(
	options: StripeOptions,
): ModularStripeOptions {
	const modularOptions: ModularStripeOptions = {
		stripeClient: options.stripeClient,
		stripeWebhookSecret: options.stripeWebhookSecret,
		createCustomerOnSignUp: options.createCustomerOnSignUp,
		onCustomerCreate: options.onCustomerCreate,
		getCustomerCreateParams: options.getCustomerCreateParams,
		onEvent: options.onEvent,
		schema: options.schema,
		features: {},
		hooks: {},
	};

	// Convert subscription options to modular format
	if (options.subscription?.enabled) {
		modularOptions.features!.subscriptions = {
			enabled: true,
			plans: options.subscription.plans,
			requireEmailVerification: options.subscription.requireEmailVerification,
			onSubscriptionComplete: options.subscription.onSubscriptionComplete,
			onSubscriptionUpdate: options.subscription.onSubscriptionUpdate,
			onSubscriptionCancel: options.subscription.onSubscriptionCancel,
			onSubscriptionDeleted: options.subscription.onSubscriptionDeleted,
			authorizeReference: options.subscription.authorizeReference,
			getCheckoutSessionParams: options.subscription.getCheckoutSessionParams,
			organization: options.subscription.organization,
		};

		// Convert subscription hooks to new hook system
		modularOptions.hooks!.subscription = {
			onCreated: options.subscription.onSubscriptionComplete,
			onUpdated: options.subscription.onSubscriptionUpdate,
			onCanceled: options.subscription.onSubscriptionCancel,
			onDeleted: options.subscription.onSubscriptionDeleted,
		};
	}

	// Set default entity association (user -> customer)
	modularOptions.entityAssociation = {
		user: {
			stripeIdField: "stripeCustomerId",
			type: "customer",
			isDefault: true,
		},
	};

	return modularOptions;
}

/**
 * Check if options are in legacy format
 */
export function isLegacyOptions(
	options: StripeOptions | ModularStripeOptions,
): options is StripeOptions {
	return (
		!("features" in options) &&
		!("entityAssociation" in options) &&
		("subscription" in options || "onCustomerCreate" in options)
	);
}

/**
 * Normalize options to always return modular format
 * This is used internally to handle both legacy and modular configurations
 */
export function normalizeOptions(
	options: StripeOptions | ModularStripeOptions,
): ModularStripeOptions {
	if (isLegacyOptions(options)) {
		return legacyToModular(options);
	}
	return options as ModularStripeOptions;
}
