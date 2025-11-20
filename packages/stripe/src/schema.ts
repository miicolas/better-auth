import type { BetterAuthPluginDBSchema } from "@better-auth/core/db";
import { mergeSchema } from "better-auth/db";
import type { StripeOptions } from "./types";
import type { CombinedStripeOptions } from "./modular-types";

export const subscriptions = {
	subscription: {
		fields: {
			plan: {
				type: "string",
				required: true,
			},
			referenceId: {
				type: "string",
				required: true,
			},
			stripeCustomerId: {
				type: "string",
				required: false,
			},
			stripeSubscriptionId: {
				type: "string",
				required: false,
			},
			status: {
				type: "string",
				defaultValue: "incomplete",
			},
			periodStart: {
				type: "date",
				required: false,
			},
			periodEnd: {
				type: "date",
				required: false,
			},
			trialStart: {
				type: "date",
				required: false,
			},
			trialEnd: {
				type: "date",
				required: false,
			},
			cancelAtPeriodEnd: {
				type: "boolean",
				required: false,
				defaultValue: false,
			},
			seats: {
				type: "number",
				required: false,
			},
		},
	},
} satisfies BetterAuthPluginDBSchema;

export const connectAccounts = {
	stripeConnectAccount: {
		fields: {
			stripeAccountId: {
				type: "string",
				required: true,
			},
			referenceId: {
				type: "string",
				required: true,
			},
			accountType: {
				type: "string",
				required: true,
			},
			status: {
				type: "string",
				defaultValue: "pending",
			},
			chargesEnabled: {
				type: "boolean",
				defaultValue: false,
			},
			payoutsEnabled: {
				type: "boolean",
				defaultValue: false,
			},
			requirementsCurrentlyDue: {
				type: "string",
				required: false,
			},
			requirementsEventuallyDue: {
				type: "string",
				required: false,
			},
			requirementsPastDue: {
				type: "string",
				required: false,
			},
			requirementsDisabled: {
				type: "boolean",
				required: false,
			},
		},
	},
} satisfies BetterAuthPluginDBSchema;

export const payments = {
	stripePayment: {
		fields: {
			stripePaymentIntentId: {
				type: "string",
				required: true,
			},
			referenceId: {
				type: "string",
				required: true,
			},
			amount: {
				type: "number",
				required: true,
			},
			currency: {
				type: "string",
				required: true,
			},
			status: {
				type: "string",
				required: true,
			},
			description: {
				type: "string",
				required: false,
			},
			metadata: {
				type: "string",
				required: false,
			},
		},
	},
} satisfies BetterAuthPluginDBSchema;

export const invoices = {
	stripeInvoice: {
		fields: {
			stripeInvoiceId: {
				type: "string",
				required: true,
			},
			referenceId: {
				type: "string",
				required: true,
			},
			invoiceNumber: {
				type: "string",
				required: false,
			},
			amountDue: {
				type: "number",
				required: true,
			},
			amountPaid: {
				type: "number",
				defaultValue: 0,
			},
			currency: {
				type: "string",
				required: true,
			},
			status: {
				type: "string",
				required: true,
			},
			description: {
				type: "string",
				required: false,
			},
			metadata: {
				type: "string",
				required: false,
			},
			dueDate: {
				type: "date",
				required: false,
			},
		},
	},
} satisfies BetterAuthPluginDBSchema;

export const user = {
	user: {
		fields: {
			stripeCustomerId: {
				type: "string",
				required: false,
			},
		},
	},
} satisfies BetterAuthPluginDBSchema;

export const getSchema = (options: StripeOptions | CombinedStripeOptions) => {
	let baseSchema: any = {
		...user,
	};

	// Check for modular configuration
	const isModular = "features" in options;

	if (isModular) {
		const modularOptions = options as CombinedStripeOptions;

		// Add subscription schema if enabled
		if ("features" in modularOptions && modularOptions.features?.subscriptions?.enabled) {
			baseSchema = {
				...baseSchema,
				...subscriptions,
			};
		}

		// Add connect schema if enabled
		if ("features" in modularOptions && modularOptions.features?.connect?.enabled) {
			baseSchema = {
				...baseSchema,
				...connectAccounts,
			};
		}

		// Add payments schema if enabled
		if ("features" in modularOptions && modularOptions.features?.payments?.enabled) {
			baseSchema = {
				...baseSchema,
				...payments,
			};
		}

		// Add invoicing schema if enabled
		if ("features" in modularOptions && modularOptions.features?.invoicing?.enabled) {
			baseSchema = {
				...baseSchema,
				...invoices,
			};
		}
	} else {
		// Legacy configuration
		const legacyOptions = options as StripeOptions;
		if (legacyOptions.subscription?.enabled) {
			baseSchema = {
				...baseSchema,
				...subscriptions,
			};
		}
	}

	if (
		options.schema &&
		!("subscription" in options && (options as any).subscription?.enabled) &&
		!("features" in options && (options as any).features?.subscriptions?.enabled) &&
		"subscription" in options.schema
	) {
		const { subscription, ...restSchema } = options.schema;
		return mergeSchema(baseSchema, restSchema);
	}

	return mergeSchema(baseSchema, options.schema);
};
