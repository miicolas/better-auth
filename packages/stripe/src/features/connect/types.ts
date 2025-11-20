import type { GenericEndpointContext, User } from "better-auth";
import type Stripe from "stripe";

/**
 * Stripe Connect account types
 */
export type ConnectAccountType = "standard" | "express" | "custom";

/**
 * Connect account information
 */
export interface ConnectAccount {
	/**
	 * Database identifier
	 */
	id: string;

	/**
	 * Stripe Connect account ID
	 */
	stripeAccountId: string;

	/**
	 * Reference ID (user ID, organization ID, etc.)
	 */
	referenceId: string;

	/**
	 * Account type
	 */
	accountType: ConnectAccountType;

	/**
	 * Account status
	 */
	status:
		| "pending"
		| "restricted"
		| "restricted_soon"
		| "enabled"
		| "rejected";

	/**
	 * Whether charges are enabled
	 */
	chargesEnabled: boolean;

	/**
	 * Whether payouts are enabled
	 */
	payoutsEnabled: boolean;

	/**
	 * Requirements for the account
	 */
	requirements?: {
		currentlyDue?: string[];
		eventuallyDue?: string[];
		pastDue?: string[];
		disabled?: boolean;
	};

	/**
	 * When the account was created
	 */
	createdAt: Date;

	/**
	 * When the account was last updated
	 */
	updatedAt: Date;
}

/**
 * Connect feature configuration
 */
export interface ConnectFeatureConfig {
	/**
	 * Whether Connect is enabled
	 */
	enabled: boolean;

	/**
	 * Default account type for new accounts
	 * @default "express"
	 */
	accountType?: ConnectAccountType;

	/**
	 * Whether to automatically create a Connect account on user signup
	 * @default false
	 */
	createAccountOnSignUp?: boolean;

	/**
	 * Custom account creation parameters
	 */
	getAccountCreateParams?:
		| ((
				data: {
					user: User & Record<string, any>;
					referenceId: string;
				},
				ctx: GenericEndpointContext,
		  ) => Promise<Partial<Stripe.AccountCreateParams>>)
		| undefined;

	/**
	 * Callback after account is created
	 */
	onAccountCreated?:
		| ((
				data: {
					account: ConnectAccount;
					stripeAccount: Stripe.Account;
				},
				ctx: GenericEndpointContext,
		  ) => Promise<void>)
		| undefined;

	/**
	 * Callback after account is updated
	 */
	onAccountUpdated?:
		| ((
				data: {
					account: ConnectAccount;
					stripeAccount: Stripe.Account;
					event: Stripe.Event;
				},
				ctx: GenericEndpointContext,
		  ) => Promise<void>)
		| undefined;

	/**
	 * Callback after payout is paid
	 */
	onPayoutPaid?:
		| ((
				data: {
					payout: Stripe.Payout;
					event: Stripe.Event;
				},
				ctx: GenericEndpointContext,
		  ) => Promise<void>)
		| undefined;

	/**
	 * Callback after payout fails
	 */
	onPayoutFailed?:
		| ((
				data: {
					payout: Stripe.Payout;
					event: Stripe.Event;
				},
				ctx: GenericEndpointContext,
		  ) => Promise<void>)
		| undefined;

	/**
	 * Callback when verification is updated
	 */
	onVerificationUpdated?:
		| ((
				data: {
					account: ConnectAccount;
					stripeAccount: Stripe.Account;
					event: Stripe.Event;
				},
				ctx: GenericEndpointContext,
		  ) => Promise<void>)
		| undefined;

	/**
	 * Custom authorization logic for Connect operations
	 */
	authorizeReference?:
		| ((
				data: {
					user: User & Record<string, any>;
					referenceId: string;
					action:
						| "create-account"
						| "view-account"
						| "update-account"
						| "create-account-link";
				},
				ctx: GenericEndpointContext,
		  ) => Promise<boolean>)
		| undefined;

	/**
	 * Refresh URL for account onboarding
	 */
	refreshUrl?: string;

	/**
	 * Return URL after account onboarding
	 */
	returnUrl?: string;
}
