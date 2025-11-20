import type {
	GenericEndpointContext,
	User,
} from "better-auth";
import { createAuthEndpoint } from "better-auth/api";
import { APIError } from "better-auth/api";
import type Stripe from "stripe";
import * as z from "zod/v4";
import type {
	InvoicingFeatureConfig,
	Invoice,
} from "./types";

/**
 * Create Invoicing feature endpoints
 */
export function createInvoicingEndpoints(
	config: InvoicingFeatureConfig,
	stripeClient: Stripe,
) {
	const endpoints = {
		/**
		 * Create a new invoice
		 */
		createInvoice: createAuthEndpoint(
			"/invoice/create",
			{
				method: "POST",
				body: z.object({
					referenceId: z.string().optional(),
					customerId: z.string(),
					description: z.string().optional(),
					metadata: z.record(z.string()).optional(),
					dueDate: z.string().optional(),
					autoFinalize: z.boolean().optional(),
				}),
			},
			async (ctx) => {
				const session = ctx.context.session;
				const user = session.user as User & Record<string, any>;

				if (!user) {
					throw new APIError("UNAUTHORIZED", {
						message: "User must be authenticated",
					});
				}

				const body = ctx.body;
				const referenceId = body.referenceId || user.id;

				// Check authorization
				if (config.authorizeReference) {
					const authorized = await config.authorizeReference(
						{
							user,
							referenceId,
							action: "create-invoice",
						},
						ctx.context,
					);

					if (!authorized) {
						throw new APIError("FORBIDDEN", {
							message: "Not authorized to create invoice for this reference",
						});
					}
				}

				// Get custom invoice params if provided
				let invoiceParams: Stripe.InvoiceCreateParams = {
					customer: body.customerId,
					description: body.description,
					metadata: {
						referenceId,
						...body.metadata,
					},
					auto_advance: body.autoFinalize ?? config.autoFinalize,
				};

				if (body.dueDate) {
					const dueDate = new Date(body.dueDate);
					invoiceParams.due_date = Math.floor(dueDate.getTime() / 1000);
				} else if (config.defaultPaymentTerms) {
					const dueDate = new Date();
					dueDate.setDate(dueDate.getDate() + config.defaultPaymentTerms);
					invoiceParams.due_date = Math.floor(dueDate.getTime() / 1000);
				}

				if (config.getInvoiceCreateParams) {
					const customParams = await config.getInvoiceCreateParams(
						{
							user,
							referenceId,
							metadata: body.metadata,
						},
						ctx.context,
					);
					invoiceParams = {
						...invoiceParams,
						...customParams,
					};
				}

				// Create invoice
				const stripeInvoice = await stripeClient.invoices.create(invoiceParams);

				// Save to database
				const invoice = await ctx.context.internalAdapter.create<Invoice>({
					model: "stripeInvoice",
					data: {
						stripeInvoiceId: stripeInvoice.id,
						referenceId,
						invoiceNumber: stripeInvoice.number || undefined,
						amountDue: stripeInvoice.amount_due,
						amountPaid: stripeInvoice.amount_paid,
						currency: stripeInvoice.currency,
						status: stripeInvoice.status || "draft",
						description: body.description,
						metadata: body.metadata ? JSON.stringify(body.metadata) : undefined,
						dueDate: stripeInvoice.due_date
							? new Date(stripeInvoice.due_date * 1000)
							: undefined,
						createdAt: new Date(),
						updatedAt: new Date(),
					},
				});

				return ctx.json({
					invoice,
				});
			},
		),

		/**
		 * Finalize an invoice
		 */
		finalizeInvoice: createAuthEndpoint(
			"/invoice/finalize",
			{
				method: "POST",
				body: z.object({
					invoiceId: z.string(),
				}),
			},
			async (ctx) => {
				const session = ctx.context.session;
				const user = session.user as User & Record<string, any>;

				if (!user) {
					throw new APIError("UNAUTHORIZED", {
						message: "User must be authenticated",
					});
				}

				const { invoiceId } = ctx.body;

				// Get invoice from database
				const invoice = await ctx.context.internalAdapter.findOne<Invoice>({
					model: "stripeInvoice",
					where: [
						{
							field: "id",
							value: invoiceId,
						},
					],
				});

				if (!invoice) {
					throw new APIError("NOT_FOUND", {
						message: "Invoice not found",
					});
				}

				// Check authorization
				if (config.authorizeReference) {
					const authorized = await config.authorizeReference(
						{
							user,
							referenceId: invoice.referenceId,
							action: "finalize-invoice",
						},
						ctx.context,
					);

					if (!authorized) {
						throw new APIError("FORBIDDEN", {
							message: "Not authorized to finalize this invoice",
						});
					}
				}

				// Finalize invoice in Stripe
				const stripeInvoice = await stripeClient.invoices.finalizeInvoice(
					invoice.stripeInvoiceId,
				);

				// Update database
				const updated = await ctx.context.internalAdapter.update<Invoice>({
					model: "stripeInvoice",
					where: [
						{
							field: "id",
							value: invoiceId,
						},
					],
					update: {
						status: stripeInvoice.status || "open",
						invoiceNumber: stripeInvoice.number || undefined,
						updatedAt: new Date(),
					},
				});

				return ctx.json({
					invoice: updated,
				});
			},
		),

		/**
		 * Get invoice by ID
		 */
		getInvoice: createAuthEndpoint(
			"/invoice/get",
			{
				method: "GET",
				query: z.object({
					invoiceId: z.string(),
				}),
			},
			async (ctx) => {
				const session = ctx.context.session;
				const user = session.user as User & Record<string, any>;

				if (!user) {
					throw new APIError("UNAUTHORIZED", {
						message: "User must be authenticated",
					});
				}

				const { invoiceId } = ctx.query;

				// Get invoice from database
				const invoice = await ctx.context.internalAdapter.findOne<Invoice>({
					model: "stripeInvoice",
					where: [
						{
							field: "id",
							value: invoiceId,
						},
					],
				});

				if (!invoice) {
					throw new APIError("NOT_FOUND", {
						message: "Invoice not found",
					});
				}

				// Check authorization
				if (config.authorizeReference) {
					const authorized = await config.authorizeReference(
						{
							user,
							referenceId: invoice.referenceId,
							action: "view-invoice",
						},
						ctx.context,
					);

					if (!authorized) {
						throw new APIError("FORBIDDEN", {
							message: "Not authorized to view this invoice",
						});
					}
				}

				return ctx.json({
					invoice,
				});
			},
		),

		/**
		 * List invoices for a reference
		 */
		listInvoices: createAuthEndpoint(
			"/invoice/list",
			{
				method: "GET",
				query: z
					.object({
						referenceId: z.string().optional(),
						limit: z.string().optional(),
					})
					.optional(),
			},
			async (ctx) => {
				const session = ctx.context.session;
				const user = session.user as User & Record<string, any>;

				if (!user) {
					throw new APIError("UNAUTHORIZED", {
						message: "User must be authenticated",
					});
				}

				const referenceId = ctx.query?.referenceId || user.id;

				// Check authorization
				if (config.authorizeReference) {
					const authorized = await config.authorizeReference(
						{
							user,
							referenceId,
							action: "view-invoice",
						},
						ctx.context,
					);

					if (!authorized) {
						throw new APIError("FORBIDDEN", {
							message: "Not authorized to view invoices for this reference",
						});
					}
				}

				// Get invoices from database
				const invoices = await ctx.context.internalAdapter.findMany<Invoice>({
					model: "stripeInvoice",
					where: [
						{
							field: "referenceId",
							value: referenceId,
						},
					],
					limit: ctx.query?.limit ? parseInt(ctx.query.limit, 10) : undefined,
				});

				return ctx.json({
					invoices,
				});
			},
		),
	};

	return endpoints;
}

/**
 * Create Invoicing webhook handlers
 */
export function createInvoicingWebhookHandlers(
	config: InvoicingFeatureConfig,
	ctx: GenericEndpointContext,
) {
	return {
		"invoice.created": async (event: Stripe.Event) => {
			const stripeInvoice = event.data.object as Stripe.Invoice;

			// Check if invoice is already in database
			const existing = await ctx.internalAdapter.findOne<Invoice>({
				model: "stripeInvoice",
				where: [
					{
						field: "stripeInvoiceId",
						value: stripeInvoice.id,
					},
				],
			});

			if (!existing && config.onInvoiceCreated) {
				// Invoice was created outside of our API, still track it
				const referenceId = stripeInvoice.metadata?.referenceId;
				if (referenceId) {
					const invoice = await ctx.internalAdapter.create<Invoice>({
						model: "stripeInvoice",
						data: {
							stripeInvoiceId: stripeInvoice.id,
							referenceId,
							invoiceNumber: stripeInvoice.number || undefined,
							amountDue: stripeInvoice.amount_due,
							amountPaid: stripeInvoice.amount_paid,
							currency: stripeInvoice.currency,
							status: stripeInvoice.status || "draft",
							metadata: stripeInvoice.metadata
								? JSON.stringify(stripeInvoice.metadata)
								: undefined,
							dueDate: stripeInvoice.due_date
								? new Date(stripeInvoice.due_date * 1000)
								: undefined,
							createdAt: new Date(),
							updatedAt: new Date(),
						},
					});

					await config.onInvoiceCreated(
						{
							invoice,
							stripeInvoice,
							event,
						},
						ctx,
					);
				}
			}
		},

		"invoice.finalized": async (event: Stripe.Event) => {
			const stripeInvoice = event.data.object as Stripe.Invoice;

			// Update invoice in database
			const invoice = await ctx.internalAdapter.findOne<Invoice>({
				model: "stripeInvoice",
				where: [
					{
						field: "stripeInvoiceId",
						value: stripeInvoice.id,
					},
				],
			});

			if (invoice) {
				const updated = await ctx.internalAdapter.update<Invoice>({
					model: "stripeInvoice",
					where: [
						{
							field: "id",
							value: invoice.id,
						},
					],
					update: {
						status: stripeInvoice.status || "open",
						invoiceNumber: stripeInvoice.number || undefined,
						amountDue: stripeInvoice.amount_due,
						updatedAt: new Date(),
					},
				});

				if (config.onInvoiceFinalized && updated) {
					await config.onInvoiceFinalized(
						{
							invoice: updated,
							stripeInvoice,
							event,
						},
						ctx,
					);
				}
			}
		},

		"invoice.paid": async (event: Stripe.Event) => {
			const stripeInvoice = event.data.object as Stripe.Invoice;

			// Update invoice in database
			const invoice = await ctx.internalAdapter.findOne<Invoice>({
				model: "stripeInvoice",
				where: [
					{
						field: "stripeInvoiceId",
						value: stripeInvoice.id,
					},
				],
			});

			if (invoice) {
				const updated = await ctx.internalAdapter.update<Invoice>({
					model: "stripeInvoice",
					where: [
						{
							field: "id",
							value: invoice.id,
						},
					],
					update: {
						status: "paid",
						amountPaid: stripeInvoice.amount_paid,
						updatedAt: new Date(),
					},
				});

				if (config.onInvoicePaid && updated) {
					await config.onInvoicePaid(
						{
							invoice: updated,
							stripeInvoice,
							event,
						},
						ctx,
					);
				}
			}
		},

		"invoice.payment_failed": async (event: Stripe.Event) => {
			const stripeInvoice = event.data.object as Stripe.Invoice;

			// Update invoice in database
			const invoice = await ctx.internalAdapter.findOne<Invoice>({
				model: "stripeInvoice",
				where: [
					{
						field: "stripeInvoiceId",
						value: stripeInvoice.id,
					},
				],
			});

			if (invoice) {
				const updated = await ctx.internalAdapter.update<Invoice>({
					model: "stripeInvoice",
					where: [
						{
							field: "id",
							value: invoice.id,
						},
					],
					update: {
						status: stripeInvoice.status || "open",
						updatedAt: new Date(),
					},
				});

				if (config.onInvoicePaymentFailed && updated) {
					await config.onInvoicePaymentFailed(
						{
							invoice: updated,
							stripeInvoice,
							event,
						},
						ctx,
					);
				}
			}
		},
	};
}

// Re-export for convenience
export type { InvoicingFeatureConfig, Invoice };
