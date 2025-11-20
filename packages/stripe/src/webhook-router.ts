import type { GenericEndpointContext } from "better-auth";
import type Stripe from "stripe";
import type { ModularStripeOptions } from "./modular-types";
import { createConnectWebhookHandlers } from "./features/connect";
import { createPaymentWebhookHandlers } from "./features/payments";
import { createInvoicingWebhookHandlers } from "./features/invoicing";

/**
 * Webhook handler function type
 */
export type WebhookHandler = (
	event: Stripe.Event,
	ctx: GenericEndpointContext,
) => Promise<void> | void;

/**
 * Map of webhook event types to their handlers
 */
export type WebhookHandlerMap = Record<string, WebhookHandler>;

/**
 * Create a unified webhook router for all enabled features
 */
export function createWebhookRouter(
	options: ModularStripeOptions,
	ctx: GenericEndpointContext,
): WebhookHandlerMap {
	const handlers: WebhookHandlerMap = {};

	// Add Connect webhooks if enabled
	if (options.features?.connect?.enabled) {
		const connectHandlers = createConnectWebhookHandlers(
			options.features.connect,
			ctx,
		);
		Object.assign(handlers, connectHandlers);
	}

	// Add Payment webhooks if enabled
	if (options.features?.payments?.enabled) {
		const paymentHandlers = createPaymentWebhookHandlers(
			options.features.payments,
			ctx,
		);
		Object.assign(handlers, paymentHandlers);
	}

	// Add Invoicing webhooks if enabled
	if (options.features?.invoicing?.enabled) {
		const invoicingHandlers = createInvoicingWebhookHandlers(
			options.features.invoicing,
			ctx,
		);
		Object.assign(handlers, invoicingHandlers);
	}

	// Add hook-based webhooks
	if (options.hooks) {
		// Subscription hooks
		if (options.hooks.subscription) {
			if (options.hooks.subscription.onCreated) {
				handlers["checkout.session.completed"] = async (event, ctx) => {
					const session = event.data.object as Stripe.Checkout.Session;
					if (
						session.mode === "subscription" &&
						options.hooks?.subscription?.onCreated
					) {
						const subscription = session.subscription as Stripe.Subscription;
						await options.hooks.subscription.onCreated(
							{
								event,
								stripeSubscription: subscription,
								subscription: {} as any, // Will be populated by subscription feature
								plan: {} as any, // Will be populated by subscription feature
							},
							ctx,
						);
					}
				};
			}

			if (options.hooks.subscription.onUpdated) {
				handlers["customer.subscription.updated"] = async (event, ctx) => {
					await options.hooks!.subscription!.onUpdated!(
						{
							event,
							subscription: {} as any, // Will be populated by subscription feature
						},
						ctx,
					);
				};
			}

			if (options.hooks.subscription.onCanceled) {
				handlers["customer.subscription.deleted"] = async (event, ctx) => {
					const stripeSubscription = event.data
						.object as Stripe.Subscription;
					await options.hooks!.subscription!.onCanceled!(
						{
							event,
							subscription: {} as any, // Will be populated by subscription feature
							stripeSubscription,
							cancellationDetails: stripeSubscription.cancellation_details,
						},
						ctx,
					);
				};
			}
		}

		// Connect hooks
		if (options.hooks.connect) {
			if (options.hooks.connect.onAccountUpdated) {
				handlers["account.updated"] = async (event, ctx) => {
					const account = event.data.object as Stripe.Account;
					await options.hooks!.connect!.onAccountUpdated!(
						{
							event,
							account,
						},
						ctx,
					);
				};
			}

			if (options.hooks.connect.onPayoutPaid) {
				handlers["payout.paid"] = async (event, ctx) => {
					const payout = event.data.object as Stripe.Payout;
					await options.hooks!.connect!.onPayoutPaid!(
						{
							event,
							payout,
						},
						ctx,
					);
				};
			}

			if (options.hooks.connect.onPayoutFailed) {
				handlers["payout.failed"] = async (event, ctx) => {
					const payout = event.data.object as Stripe.Payout;
					await options.hooks!.connect!.onPayoutFailed!(
						{
							event,
							payout,
						},
						ctx,
					);
				};
			}
		}

		// Payment hooks
		if (options.hooks.payment) {
			if (options.hooks.payment.onSucceeded) {
				handlers["payment_intent.succeeded"] =
					handlers["payment_intent.succeeded"] ||
					(async (event, ctx) => {
						const paymentIntent = event.data.object as Stripe.PaymentIntent;
						await options.hooks!.payment!.onSucceeded!(
							{
								event,
								paymentIntent,
							},
							ctx,
						);
					});
			}

			if (options.hooks.payment.onFailed) {
				handlers["payment_intent.payment_failed"] = async (event, ctx) => {
					const paymentIntent = event.data.object as Stripe.PaymentIntent;
					await options.hooks!.payment!.onFailed!(
						{
							event,
							paymentIntent,
						},
						ctx,
					);
				};
			}

			if (options.hooks.payment.onRefunded) {
				handlers["charge.refunded"] = async (event, ctx) => {
					const charge = event.data.object as Stripe.Charge;
					await options.hooks!.payment!.onRefunded!(
						{
							event,
							charge,
						},
						ctx,
					);
				};
			}
		}

		// Invoicing hooks
		if (options.hooks.invoicing) {
			if (options.hooks.invoicing.onCreated) {
				handlers["invoice.created"] =
					handlers["invoice.created"] ||
					(async (event, ctx) => {
						const invoice = event.data.object as Stripe.Invoice;
						await options.hooks!.invoicing!.onCreated!(
							{
								event,
								invoice,
							},
							ctx,
						);
					});
			}

			if (options.hooks.invoicing.onFinalized) {
				handlers["invoice.finalized"] = async (event, ctx) => {
					const invoice = event.data.object as Stripe.Invoice;
					await options.hooks!.invoicing!.onFinalized!(
						{
							event,
							invoice,
						},
						ctx,
					);
				};
			}

			if (options.hooks.invoicing.onPaid) {
				handlers["invoice.paid"] =
					handlers["invoice.paid"] ||
					(async (event, ctx) => {
						const invoice = event.data.object as Stripe.Invoice;
						await options.hooks!.invoicing!.onPaid!(
							{
								event,
								invoice,
							},
							ctx,
						);
					});
			}

			if (options.hooks.invoicing.onPaymentFailed) {
				handlers["invoice.payment_failed"] = async (event, ctx) => {
					const invoice = event.data.object as Stripe.Invoice;
					await options.hooks!.invoicing!.onPaymentFailed!(
						{
							event,
							invoice,
						},
						ctx,
					);
				};
			}
		}
	}

	return handlers;
}

/**
 * Route a webhook event to the appropriate handler
 */
export async function routeWebhook(
	event: Stripe.Event,
	handlers: WebhookHandlerMap,
	ctx: GenericEndpointContext,
): Promise<void> {
	const handler = handlers[event.type];
	if (handler) {
		await handler(event, ctx);
	}
}
