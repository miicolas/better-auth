import type { GenericEndpointContext, User } from "better-auth";
import type Stripe from "stripe";

/**
 * Invoice information
 */
export interface Invoice {
	/**
	 * Database identifier
	 */
	id: string;

	/**
	 * Stripe Invoice ID
	 */
	stripeInvoiceId: string;

	/**
	 * Reference ID (user ID, customer ID, etc.)
	 */
	referenceId: string;

	/**
	 * Invoice number
	 */
	invoiceNumber?: string;

	/**
	 * Amount due in cents
	 */
	amountDue: number;

	/**
	 * Amount paid in cents
	 */
	amountPaid: number;

	/**
	 * Currency code (e.g., "usd")
	 */
	currency: string;

	/**
	 * Invoice status
	 */
	status: "draft" | "open" | "paid" | "void" | "uncollectible";

	/**
	 * Description of the invoice
	 */
	description?: string;

	/**
	 * Metadata associated with the invoice
	 */
	metadata?: Record<string, string>;

	/**
	 * Due date
	 */
	dueDate?: Date;

	/**
	 * When the invoice was created
	 */
	createdAt: Date;

	/**
	 * When the invoice was last updated
	 */
	updatedAt: Date;
}

/**
 * Invoicing feature configuration
 */
export interface InvoicingFeatureConfig {
	/**
	 * Whether invoicing is enabled
	 */
	enabled: boolean;

	/**
	 * Default currency for invoices
	 * @default "usd"
	 */
	defaultCurrency?: string;

	/**
	 * Default payment terms in days
	 */
	defaultPaymentTerms?: number;

	/**
	 * Auto-finalize draft invoices
	 * @default false
	 */
	autoFinalize?: boolean;

	/**
	 * Custom invoice creation parameters
	 */
	getInvoiceCreateParams?:
		| ((
				data: {
					user: User & Record<string, any>;
					referenceId: string;
					metadata?: Record<string, string>;
				},
				ctx: GenericEndpointContext,
		  ) => Promise<Partial<Stripe.InvoiceCreateParams>>)
		| undefined;

	/**
	 * Callback after invoice is created
	 */
	onInvoiceCreated?:
		| ((
				data: {
					invoice: Invoice;
					stripeInvoice: Stripe.Invoice;
					event: Stripe.Event;
				},
				ctx: GenericEndpointContext,
		  ) => Promise<void>)
		| undefined;

	/**
	 * Callback after invoice is finalized
	 */
	onInvoiceFinalized?:
		| ((
				data: {
					invoice: Invoice;
					stripeInvoice: Stripe.Invoice;
					event: Stripe.Event;
				},
				ctx: GenericEndpointContext,
		  ) => Promise<void>)
		| undefined;

	/**
	 * Callback after invoice is paid
	 */
	onInvoicePaid?:
		| ((
				data: {
					invoice: Invoice;
					stripeInvoice: Stripe.Invoice;
					event: Stripe.Event;
				},
				ctx: GenericEndpointContext,
		  ) => Promise<void>)
		| undefined;

	/**
	 * Callback after invoice payment fails
	 */
	onInvoicePaymentFailed?:
		| ((
				data: {
					invoice: Invoice;
					stripeInvoice: Stripe.Invoice;
					event: Stripe.Event;
				},
				ctx: GenericEndpointContext,
		  ) => Promise<void>)
		| undefined;

	/**
	 * Custom authorization logic for invoice operations
	 */
	authorizeReference?:
		| ((
				data: {
					user: User & Record<string, any>;
					referenceId: string;
					action:
						| "create-invoice"
						| "view-invoice"
						| "finalize-invoice"
						| "pay-invoice";
				},
				ctx: GenericEndpointContext,
		  ) => Promise<boolean>)
		| undefined;
}
