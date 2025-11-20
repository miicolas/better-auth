import type { GenericEndpointContext, User } from "better-auth";
import type Stripe from "stripe";

/**
 * Payment information
 */
export interface Payment {
	/**
	 * Database identifier
	 */
	id: string;

	/**
	 * Stripe Payment Intent ID
	 */
	stripePaymentIntentId: string;

	/**
	 * Reference ID (user ID, order ID, etc.)
	 */
	referenceId: string;

	/**
	 * Amount in cents
	 */
	amount: number;

	/**
	 * Currency code (e.g., "usd")
	 */
	currency: string;

	/**
	 * Payment status
	 */
	status:
		| "requires_payment_method"
		| "requires_confirmation"
		| "requires_action"
		| "processing"
		| "requires_capture"
		| "canceled"
		| "succeeded";

	/**
	 * Description of the payment
	 */
	description?: string;

	/**
	 * Metadata associated with the payment
	 */
	metadata?: Record<string, string>;

	/**
	 * When the payment was created
	 */
	createdAt: Date;

	/**
	 * When the payment was last updated
	 */
	updatedAt: Date;
}

/**
 * Payment feature configuration
 */
export interface PaymentFeatureConfig {
	/**
	 * Whether one-time payments are enabled
	 */
	enabled: boolean;

	/**
	 * Default currency for payments
	 * @default "usd"
	 */
	defaultCurrency?: string;

	/**
	 * Whether to automatically create payment methods
	 * @default true
	 */
	autoCreatePaymentMethod?: boolean;

	/**
	 * Custom payment intent creation parameters
	 */
	getPaymentIntentParams?:
		| ((
				data: {
					user: User & Record<string, any>;
					amount: number;
					currency: string;
					referenceId: string;
					metadata?: Record<string, string>;
				},
				ctx: GenericEndpointContext,
		  ) => Promise<Partial<Stripe.PaymentIntentCreateParams>>)
		| undefined;

	/**
	 * Callback after payment succeeds
	 */
	onPaymentSucceeded?:
		| ((
				data: {
					payment: Payment;
					paymentIntent: Stripe.PaymentIntent;
					event: Stripe.Event;
				},
				ctx: GenericEndpointContext,
		  ) => Promise<void>)
		| undefined;

	/**
	 * Callback after payment fails
	 */
	onPaymentFailed?:
		| ((
				data: {
					payment: Payment;
					paymentIntent: Stripe.PaymentIntent;
					event: Stripe.Event;
				},
				ctx: GenericEndpointContext,
		  ) => Promise<void>)
		| undefined;

	/**
	 * Callback after charge is refunded
	 */
	onRefunded?:
		| ((
				data: {
					charge: Stripe.Charge;
					event: Stripe.Event;
				},
				ctx: GenericEndpointContext,
		  ) => Promise<void>)
		| undefined;

	/**
	 * Custom authorization logic for payment operations
	 */
	authorizeReference?:
		| ((
				data: {
					user: User & Record<string, any>;
					referenceId: string;
					action: "create-payment" | "view-payment" | "refund-payment";
				},
				ctx: GenericEndpointContext,
		  ) => Promise<boolean>)
		| undefined;

	/**
	 * Success URL after payment completion
	 */
	successUrl?: string;

	/**
	 * Cancel URL if payment is canceled
	 */
	cancelUrl?: string;
}
