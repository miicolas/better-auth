import type { GenericEndpointContext } from "better-auth";
import type Stripe from "stripe";

/**
 * Base interface for all Stripe feature modules
 */
export interface StripeFeatureModule<
	TConfig = any,
	TSchema = any,
	TEndpoints = any,
> {
	/**
	 * Feature identifier
	 */
	id: string;

	/**
	 * Feature configuration
	 */
	config: TConfig;

	/**
	 * Database schema additions for this feature
	 */
	schema?: TSchema;

	/**
	 * API endpoints provided by this feature
	 */
	endpoints?: TEndpoints;

	/**
	 * Webhook event handlers
	 */
	webhookHandlers?: Record<
		string,
		(
			event: Stripe.Event,
			ctx: GenericEndpointContext,
		) => Promise<void> | void
	>;

	/**
	 * Initialization logic
	 */
	init?: (ctx: GenericEndpointContext) => Promise<void> | void;
}

/**
 * Entity association configuration
 */
export interface EntityAssociation {
	/**
	 * Field name in the entity that stores the Stripe ID
	 * @example "stripeCustomerId", "stripeConnectAccountId"
	 */
	stripeIdField: string;

	/**
	 * Type of Stripe entity
	 */
	type: "customer" | "connect_account" | "platform_account";

	/**
	 * Whether this entity is the default for customer operations
	 * @default false
	 */
	isDefault?: boolean;
}

/**
 * Entity associations map
 */
export type EntityAssociations = Record<string, EntityAssociation>;

/**
 * Feature-specific hooks system
 */
export interface FeatureHooks {
	/**
	 * Subscription-related hooks
	 */
	subscription?: {
		onCreated?: (
			data: {
				event: Stripe.Event;
				stripeSubscription: Stripe.Subscription;
				subscription: any;
				plan: any;
			},
			ctx: GenericEndpointContext,
		) => Promise<void>;
		onUpdated?: (
			data: {
				event: Stripe.Event;
				subscription: any;
			},
			ctx: GenericEndpointContext,
		) => Promise<void>;
		onCanceled?: (
			data: {
				event?: Stripe.Event;
				subscription: any;
				stripeSubscription: Stripe.Subscription;
				cancellationDetails?: Stripe.Subscription.CancellationDetails | null;
			},
			ctx: GenericEndpointContext,
		) => Promise<void>;
		onDeleted?: (
			data: {
				event: Stripe.Event;
				stripeSubscription: Stripe.Subscription;
				subscription: any;
			},
			ctx: GenericEndpointContext,
		) => Promise<void>;
	};

	/**
	 * Connect-related hooks
	 */
	connect?: {
		onAccountCreated?: (
			data: {
				event: Stripe.Event;
				account: Stripe.Account;
			},
			ctx: GenericEndpointContext,
		) => Promise<void>;
		onAccountUpdated?: (
			data: {
				event: Stripe.Event;
				account: Stripe.Account;
			},
			ctx: GenericEndpointContext,
		) => Promise<void>;
		onPayoutPaid?: (
			data: {
				event: Stripe.Event;
				payout: Stripe.Payout;
			},
			ctx: GenericEndpointContext,
		) => Promise<void>;
		onPayoutFailed?: (
			data: {
				event: Stripe.Event;
				payout: Stripe.Payout;
			},
			ctx: GenericEndpointContext,
		) => Promise<void>;
		onVerificationUpdated?: (
			data: {
				event: Stripe.Event;
				account: Stripe.Account;
			},
			ctx: GenericEndpointContext,
		) => Promise<void>;
	};

	/**
	 * Payment-related hooks
	 */
	payment?: {
		onSucceeded?: (
			data: {
				event: Stripe.Event;
				paymentIntent: Stripe.PaymentIntent;
			},
			ctx: GenericEndpointContext,
		) => Promise<void>;
		onFailed?: (
			data: {
				event: Stripe.Event;
				paymentIntent: Stripe.PaymentIntent;
			},
			ctx: GenericEndpointContext,
		) => Promise<void>;
		onRefunded?: (
			data: {
				event: Stripe.Event;
				charge: Stripe.Charge;
			},
			ctx: GenericEndpointContext,
		) => Promise<void>;
	};

	/**
	 * Invoice-related hooks
	 */
	invoicing?: {
		onCreated?: (
			data: {
				event: Stripe.Event;
				invoice: Stripe.Invoice;
			},
			ctx: GenericEndpointContext,
		) => Promise<void>;
		onPaid?: (
			data: {
				event: Stripe.Event;
				invoice: Stripe.Invoice;
			},
			ctx: GenericEndpointContext,
		) => Promise<void>;
		onPaymentFailed?: (
			data: {
				event: Stripe.Event;
				invoice: Stripe.Invoice;
			},
			ctx: GenericEndpointContext,
		) => Promise<void>;
		onFinalized?: (
			data: {
				event: Stripe.Event;
				invoice: Stripe.Invoice;
			},
			ctx: GenericEndpointContext,
		) => Promise<void>;
	};
}
