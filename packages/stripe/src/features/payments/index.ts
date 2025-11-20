import type {
	GenericEndpointContext,
	User,
} from "better-auth";
import { createAuthEndpoint } from "better-auth/api";
import { APIError } from "better-auth/api";
import type Stripe from "stripe";
import * as z from "zod/v4";
import type {
	PaymentFeatureConfig,
	Payment,
} from "./types";

/**
 * Create Payment feature endpoints
 */
export function createPaymentEndpoints(
	config: PaymentFeatureConfig,
	stripeClient: Stripe,
) {
	const endpoints = {
		/**
		 * Create a new payment intent
		 */
		createPayment: createAuthEndpoint(
			"/payment/create",
			{
				method: "POST",
				body: z.object({
					amount: z.number().positive(),
					currency: z.string().optional(),
					referenceId: z.string().optional(),
					description: z.string().optional(),
					metadata: z.record(z.string()).optional(),
					returnUrl: z.string().optional(),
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
				const currency = body.currency || config.defaultCurrency || "usd";

				// Check authorization
				if (config.authorizeReference) {
					const authorized = await config.authorizeReference(
						{
							user,
							referenceId,
							action: "create-payment",
						},
						ctx.context,
					);

					if (!authorized) {
						throw new APIError("FORBIDDEN", {
							message: "Not authorized to create payment for this reference",
						});
					}
				}

				// Get custom payment intent params if provided
				let paymentIntentParams: Stripe.PaymentIntentCreateParams = {
					amount: body.amount,
					currency,
					metadata: {
						referenceId,
						...body.metadata,
					},
					description: body.description,
					automatic_payment_methods: config.autoCreatePaymentMethod !== false
						? { enabled: true }
						: undefined,
				};

				if (config.getPaymentIntentParams) {
					const customParams = await config.getPaymentIntentParams(
						{
							user,
							amount: body.amount,
							currency,
							referenceId,
							metadata: body.metadata,
						},
						ctx.context,
					);
					paymentIntentParams = {
						...paymentIntentParams,
						...customParams,
					};
				}

				// Create payment intent
				const paymentIntent = await stripeClient.paymentIntents.create(
					paymentIntentParams,
				);

				// Save to database
				const payment = await ctx.context.internalAdapter.create<Payment>({
					model: "stripePayment",
					data: {
						stripePaymentIntentId: paymentIntent.id,
						referenceId,
						amount: body.amount,
						currency,
						status: paymentIntent.status,
						description: body.description,
						metadata: body.metadata ? JSON.stringify(body.metadata) : undefined,
						createdAt: new Date(),
						updatedAt: new Date(),
					},
				});

				return ctx.json({
					payment,
					clientSecret: paymentIntent.client_secret,
				});
			},
		),

		/**
		 * Get payment by ID
		 */
		getPayment: createAuthEndpoint(
			"/payment/get",
			{
				method: "GET",
				query: z.object({
					paymentId: z.string(),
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

				const { paymentId } = ctx.query;

				// Get payment from database
				const payment = await ctx.context.internalAdapter.findOne<Payment>({
					model: "stripePayment",
					where: [
						{
							field: "id",
							value: paymentId,
						},
					],
				});

				if (!payment) {
					throw new APIError("NOT_FOUND", {
						message: "Payment not found",
					});
				}

				// Check authorization
				if (config.authorizeReference) {
					const authorized = await config.authorizeReference(
						{
							user,
							referenceId: payment.referenceId,
							action: "view-payment",
						},
						ctx.context,
					);

					if (!authorized) {
						throw new APIError("FORBIDDEN", {
							message: "Not authorized to view this payment",
						});
					}
				}

				return ctx.json({
					payment,
				});
			},
		),

		/**
		 * List payments for a reference
		 */
		listPayments: createAuthEndpoint(
			"/payment/list",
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
							action: "view-payment",
						},
						ctx.context,
					);

					if (!authorized) {
						throw new APIError("FORBIDDEN", {
							message: "Not authorized to view payments for this reference",
						});
					}
				}

				// Get payments from database
				const payments = await ctx.context.internalAdapter.findMany<Payment>({
					model: "stripePayment",
					where: [
						{
							field: "referenceId",
							value: referenceId,
						},
					],
					limit: ctx.query?.limit ? parseInt(ctx.query.limit, 10) : undefined,
				});

				return ctx.json({
					payments,
				});
			},
		),
	};

	return endpoints;
}

/**
 * Create Payment webhook handlers
 */
export function createPaymentWebhookHandlers(
	config: PaymentFeatureConfig,
	ctx: GenericEndpointContext,
) {
	return {
		"payment_intent.succeeded": async (event: Stripe.Event) => {
			const paymentIntent = event.data.object as Stripe.PaymentIntent;

			// Update payment in database
			const payment = await ctx.internalAdapter.findOne<Payment>({
				model: "stripePayment",
				where: [
					{
						field: "stripePaymentIntentId",
						value: paymentIntent.id,
					},
				],
			});

			if (payment) {
				const updated = await ctx.internalAdapter.update<Payment>({
					model: "stripePayment",
					where: [
						{
							field: "id",
							value: payment.id,
						},
					],
					update: {
						status: paymentIntent.status,
						updatedAt: new Date(),
					},
				});

				if (config.onPaymentSucceeded && updated) {
					await config.onPaymentSucceeded(
						{
							payment: updated,
							paymentIntent,
							event,
						},
						ctx,
					);
				}
			}
		},

		"payment_intent.payment_failed": async (event: Stripe.Event) => {
			const paymentIntent = event.data.object as Stripe.PaymentIntent;

			// Update payment in database
			const payment = await ctx.internalAdapter.findOne<Payment>({
				model: "stripePayment",
				where: [
					{
						field: "stripePaymentIntentId",
						value: paymentIntent.id,
					},
				],
			});

			if (payment) {
				const updated = await ctx.internalAdapter.update<Payment>({
					model: "stripePayment",
					where: [
						{
							field: "id",
							value: payment.id,
						},
					],
					update: {
						status: paymentIntent.status,
						updatedAt: new Date(),
					},
				});

				if (config.onPaymentFailed && updated) {
					await config.onPaymentFailed(
						{
							payment: updated,
							paymentIntent,
							event,
						},
						ctx,
					);
				}
			}
		},

		"charge.refunded": async (event: Stripe.Event) => {
			const charge = event.data.object as Stripe.Charge;

			if (config.onRefunded) {
				await config.onRefunded(
					{
						charge,
						event,
					},
					ctx,
				);
			}
		},
	};
}

// Re-export for convenience
export type { PaymentFeatureConfig, Payment };
