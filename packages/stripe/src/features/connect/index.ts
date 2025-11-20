import type {
	BetterAuthPlugin,
	GenericEndpointContext,
	User,
} from "better-auth";
import { createAuthEndpoint } from "better-auth/api";
import { APIError } from "better-auth/api";
import type Stripe from "stripe";
import * as z from "zod/v4";
import type {
	ConnectFeatureConfig,
	ConnectAccount,
	ConnectAccountType,
} from "./types";

interface ConnectEndpoints {
	"/connect/create-account": {
		method: "POST";
		body: {
			referenceId?: string;
			accountType?: ConnectAccountType;
			metadata?: Record<string, string>;
		};
		response: {
			account: ConnectAccount;
			accountLink?: string;
		};
	};
	"/connect/create-account-link": {
		method: "POST";
		body: {
			accountId: string;
			refreshUrl?: string;
			returnUrl?: string;
		};
		response: {
			url: string;
		};
	};
	"/connect/get-account": {
		method: "GET";
		query: {
			referenceId?: string;
		};
		response: {
			account: ConnectAccount | null;
		};
	};
}

/**
 * Create Connect feature endpoints
 */
export function createConnectEndpoints(
	config: ConnectFeatureConfig,
	stripeClient: Stripe,
) {
	const endpoints = {
		/**
		 * Create a new Connect account
		 */
		createAccount: createAuthEndpoint(
			"/connect/create-account",
			{
				method: "POST",
				body: z
					.object({
						referenceId: z.string().optional(),
						accountType: z
							.enum(["standard", "express", "custom"])
							.optional(),
						metadata: z.record(z.string()).optional(),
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

				const body = ctx.body || {};
				const referenceId = body.referenceId || user.id;
				const accountType = body.accountType || config.accountType || "express";

				// Check authorization
				if (config.authorizeReference) {
					const authorized = await config.authorizeReference(
						{
							user,
							referenceId,
							action: "create-account",
						},
						ctx.context,
					);

					if (!authorized) {
						throw new APIError("FORBIDDEN", {
							message: "Not authorized to create account for this reference",
						});
					}
				}

				// Check if account already exists
				const existingAccount = await ctx.context.internalAdapter.findOne<ConnectAccount>(
					{
						model: "stripeConnectAccount",
						where: [
							{
								field: "referenceId",
								value: referenceId,
							},
						],
					},
				);

				if (existingAccount) {
					throw new APIError("BAD_REQUEST", {
						message: "Connect account already exists for this reference",
					});
				}

				// Get custom account create params if provided
				let accountParams: Stripe.AccountCreateParams = {
					type: accountType,
					metadata: body.metadata,
				};

				if (config.getAccountCreateParams) {
					const customParams = await config.getAccountCreateParams(
						{
							user,
							referenceId,
						},
						ctx.context,
					);
					accountParams = {
						...accountParams,
						...customParams,
					};
				}

				// Create Stripe account
				const stripeAccount = await stripeClient.accounts.create(accountParams);

				// Save to database
				const account = await ctx.context.internalAdapter.create<ConnectAccount>({
					model: "stripeConnectAccount",
					data: {
						stripeAccountId: stripeAccount.id,
						referenceId,
						accountType,
						status: "pending",
						chargesEnabled: stripeAccount.charges_enabled || false,
						payoutsEnabled: stripeAccount.payouts_enabled || false,
						requirementsCurrentlyDue: JSON.stringify(
							stripeAccount.requirements?.currently_due || [],
						),
						requirementsEventuallyDue: JSON.stringify(
							stripeAccount.requirements?.eventually_due || [],
						),
						requirementsPastDue: JSON.stringify(
							stripeAccount.requirements?.past_due || [],
						),
						requirementsDisabled: stripeAccount.requirements?.disabled_reason
							? true
							: false,
						createdAt: new Date(),
						updatedAt: new Date(),
					},
				});

				// Call onAccountCreated hook
				if (config.onAccountCreated) {
					await config.onAccountCreated(
						{
							account,
							stripeAccount,
						},
						ctx.context,
					);
				}

				// Create account link for onboarding
				let accountLink: string | undefined;
				if (accountType !== "standard") {
					const link = await stripeClient.accountLinks.create({
						account: stripeAccount.id,
						refresh_url:
							config.refreshUrl ||
							`${ctx.context.baseURL}/connect/create-account-link`,
						return_url:
							config.returnUrl || `${ctx.context.baseURL}/dashboard`,
						type: "account_onboarding",
					});
					accountLink = link.url;
				}

				return ctx.json({
					account,
					accountLink,
				});
			},
		),

		/**
		 * Create account link for onboarding
		 */
		createAccountLink: createAuthEndpoint(
			"/connect/create-account-link",
			{
				method: "POST",
				body: z.object({
					accountId: z.string(),
					refreshUrl: z.string().optional(),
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

				const { accountId, refreshUrl, returnUrl } = ctx.body;

				// Get account from database
				const account = await ctx.context.internalAdapter.findOne<ConnectAccount>(
					{
						model: "stripeConnectAccount",
						where: [
							{
								field: "id",
								value: accountId,
							},
						],
					},
				);

				if (!account) {
					throw new APIError("NOT_FOUND", {
						message: "Connect account not found",
					});
				}

				// Check authorization
				if (config.authorizeReference) {
					const authorized = await config.authorizeReference(
						{
							user,
							referenceId: account.referenceId,
							action: "create-account-link",
						},
						ctx.context,
					);

					if (!authorized) {
						throw new APIError("FORBIDDEN", {
							message: "Not authorized to access this account",
						});
					}
				}

				// Create account link
				const link = await stripeClient.accountLinks.create({
					account: account.stripeAccountId,
					refresh_url:
						refreshUrl ||
						config.refreshUrl ||
						`${ctx.context.baseURL}/connect/create-account-link`,
					return_url:
						returnUrl ||
						config.returnUrl ||
						`${ctx.context.baseURL}/dashboard`,
					type: "account_onboarding",
				});

				return ctx.json({
					url: link.url,
				});
			},
		),

		/**
		 * Get Connect account
		 */
		getAccount: createAuthEndpoint(
			"/connect/get-account",
			{
				method: "GET",
				query: z
					.object({
						referenceId: z.string().optional(),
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
							action: "view-account",
						},
						ctx.context,
					);

					if (!authorized) {
						throw new APIError("FORBIDDEN", {
							message: "Not authorized to view this account",
						});
					}
				}

				// Get account from database
				const account = await ctx.context.internalAdapter.findOne<ConnectAccount>(
					{
						model: "stripeConnectAccount",
						where: [
							{
								field: "referenceId",
								value: referenceId,
							},
						],
					},
				);

				return ctx.json({
					account: account || null,
				});
			},
		),
	};

	return endpoints;
}

/**
 * Create Connect webhook handlers
 */
export function createConnectWebhookHandlers(
	config: ConnectFeatureConfig,
	ctx: GenericEndpointContext,
) {
	return {
		"account.updated": async (event: Stripe.Event) => {
			const account = event.data.object as Stripe.Account;

			// Update account in database
			const dbAccount = await ctx.internalAdapter.findOne<ConnectAccount>({
				model: "stripeConnectAccount",
				where: [
					{
						field: "stripeAccountId",
						value: account.id,
					},
				],
			});

			if (dbAccount) {
				const updated = await ctx.internalAdapter.update<ConnectAccount>({
					model: "stripeConnectAccount",
					where: [
						{
							field: "id",
							value: dbAccount.id,
						},
					],
					update: {
						status: account.charges_enabled ? "enabled" : "restricted",
						chargesEnabled: account.charges_enabled || false,
						payoutsEnabled: account.payouts_enabled || false,
						requirementsCurrentlyDue: JSON.stringify(
							account.requirements?.currently_due || [],
						),
						requirementsEventuallyDue: JSON.stringify(
							account.requirements?.eventually_due || [],
						),
						requirementsPastDue: JSON.stringify(
							account.requirements?.past_due || [],
						),
						requirementsDisabled: account.requirements?.disabled_reason
							? true
							: false,
						updatedAt: new Date(),
					},
				});

				if (config.onAccountUpdated && updated) {
					await config.onAccountUpdated(
						{
							account: updated,
							stripeAccount: account,
							event,
						},
						ctx,
					);
				}
			}
		},

		"payout.paid": async (event: Stripe.Event) => {
			const payout = event.data.object as Stripe.Payout;

			if (config.onPayoutPaid) {
				await config.onPayoutPaid(
					{
						payout,
						event,
					},
					ctx,
				);
			}
		},

		"payout.failed": async (event: Stripe.Event) => {
			const payout = event.data.object as Stripe.Payout;

			if (config.onPayoutFailed) {
				await config.onPayoutFailed(
					{
						payout,
						event,
					},
					ctx,
				);
			}
		},
	};
}

// Re-export for convenience
export type { ConnectFeatureConfig, ConnectAccount, ConnectAccountType };
