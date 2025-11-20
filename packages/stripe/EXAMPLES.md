# Stripe Plugin Modular API Examples

This document provides examples of using the new modular Stripe plugin API that supports multiple features beyond subscriptions.

## Table of Contents

1. [Subscriptions Only (Legacy Compatible)](#subscriptions-only)
2. [Stripe Connect for Marketplaces](#stripe-connect)
3. [One-Time Payments](#one-time-payments)
4. [Invoice Management](#invoice-management)
5. [Multiple Features Combined](#multiple-features-combined)
6. [Entity Association](#entity-association)
7. [Feature-Specific Hooks](#feature-specific-hooks)

## Subscriptions Only

### Legacy API (Still Supported)

```typescript
import { betterAuth } from "better-auth";
import { stripe } from "@better-auth/stripe";
import Stripe from "stripe";

const stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY!);

export const auth = betterAuth({
  plugins: [
    stripe({
      stripeClient,
      stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET!,
      subscription: {
        enabled: true,
        plans: [
          {
            name: "Basic",
            priceId: "price_basic_monthly",
            annualDiscountPriceId: "price_basic_yearly",
          },
          {
            name: "Pro",
            priceId: "price_pro_monthly",
            annualDiscountPriceId: "price_pro_yearly",
          },
        ],
        onSubscriptionComplete: async (data, ctx) => {
          console.log("Subscription created:", data.subscription);
        },
      },
    }),
  ],
});
```

### New Modular API

```typescript
import { betterAuth } from "better-auth";
import { stripe } from "@better-auth/stripe";
import Stripe from "stripe";

const stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY!);

export const auth = betterAuth({
  plugins: [
    stripe({
      stripeClient,
      stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET!,
      features: {
        subscriptions: {
          enabled: true,
          plans: [
            {
              name: "Basic",
              priceId: "price_basic_monthly",
              annualDiscountPriceId: "price_basic_yearly",
            },
          ],
        },
      },
      hooks: {
        subscription: {
          onCreated: async (data, ctx) => {
            console.log("Subscription created:", data.subscription);
          },
        },
      },
    }),
  ],
});
```

## Stripe Connect

Enable Stripe Connect for marketplace and platform applications:

```typescript
import { betterAuth } from "better-auth";
import { stripe } from "@better-auth/stripe";
import Stripe from "stripe";

const stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY!);

export const auth = betterAuth({
  plugins: [
    stripe({
      stripeClient,
      stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET!,
      features: {
        connect: {
          enabled: true,
          accountType: "express", // or "standard" or "custom"
          createAccountOnSignUp: false,
          refreshUrl: "https://myapp.com/connect/refresh",
          returnUrl: "https://myapp.com/dashboard",
        },
      },
      hooks: {
        connect: {
          onAccountCreated: async (data, ctx) => {
            console.log("Connect account created:", data.account);
          },
          onPayoutPaid: async (data, ctx) => {
            console.log("Payout paid:", data.payout);
          },
          onVerificationUpdated: async (data, ctx) => {
            console.log("Account verification updated:", data.account);
          },
        },
      },
    }),
  ],
});
```

### Client Usage

```typescript
// Create a Connect account
const response = await fetch("/connect/create-account", {
  method: "POST",
  body: JSON.stringify({
    accountType: "express",
  }),
});

const { account, accountLink } = await response.json();

// Redirect user to onboarding
window.location.href = accountLink;
```

## One-Time Payments

Support one-time payments with Payment Intents:

```typescript
import { betterAuth } from "better-auth";
import { stripe } from "@better-auth/stripe";
import Stripe from "stripe";

const stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY!);

export const auth = betterAuth({
  plugins: [
    stripe({
      stripeClient,
      stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET!,
      features: {
        payments: {
          enabled: true,
          defaultCurrency: "usd",
          autoCreatePaymentMethod: true,
        },
      },
      hooks: {
        payment: {
          onSucceeded: async (data, ctx) => {
            console.log("Payment succeeded:", data.payment);
            // Fulfill order, grant access, etc.
          },
          onFailed: async (data, ctx) => {
            console.log("Payment failed:", data.payment);
            // Notify user, retry logic, etc.
          },
        },
      },
    }),
  ],
});
```

### Client Usage

```typescript
// Create a payment
const response = await fetch("/payment/create", {
  method: "POST",
  body: JSON.stringify({
    amount: 5000, // $50.00
    currency: "usd",
    description: "Product purchase",
  }),
});

const { payment, clientSecret } = await response.json();

// Use Stripe.js to complete payment
const stripe = Stripe(publishableKey);
const { error } = await stripe.confirmPayment({
  clientSecret,
  confirmParams: {
    return_url: "https://myapp.com/payment/success",
  },
});
```

## Invoice Management

Manage invoices for custom billing workflows:

```typescript
import { betterAuth } from "better-auth";
import { stripe } from "@better-auth/stripe";
import Stripe from "stripe";

const stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY!);

export const auth = betterAuth({
  plugins: [
    stripe({
      stripeClient,
      stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET!,
      features: {
        invoicing: {
          enabled: true,
          defaultCurrency: "usd",
          defaultPaymentTerms: 30, // days
          autoFinalize: false,
        },
      },
      hooks: {
        invoicing: {
          onCreated: async (data, ctx) => {
            console.log("Invoice created:", data.invoice);
          },
          onPaid: async (data, ctx) => {
            console.log("Invoice paid:", data.invoice);
            // Fulfill service, grant access, etc.
          },
          onPaymentFailed: async (data, ctx) => {
            console.log("Invoice payment failed:", data.invoice);
            // Send reminders, suspend service, etc.
          },
        },
      },
    }),
  ],
});
```

### Client Usage

```typescript
// Create an invoice
const response = await fetch("/invoice/create", {
  method: "POST",
  body: JSON.stringify({
    customerId: "cus_123",
    description: "Monthly service",
    dueDate: "2025-01-15",
  }),
});

const { invoice } = await response.json();

// Finalize the invoice
await fetch("/invoice/finalize", {
  method: "POST",
  body: JSON.stringify({
    invoiceId: invoice.id,
  }),
});
```

## Multiple Features Combined

Use multiple Stripe features together:

```typescript
import { betterAuth } from "better-auth";
import { stripe } from "@better-auth/stripe";
import Stripe from "stripe";

const stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY!);

export const auth = betterAuth({
  plugins: [
    stripe({
      stripeClient,
      stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET!,
      createCustomerOnSignUp: true,
      features: {
        // Subscriptions for SaaS billing
        subscriptions: {
          enabled: true,
          plans: [
            { name: "Starter", priceId: "price_starter" },
            { name: "Pro", priceId: "price_pro" },
          ],
        },
        // Connect for marketplace sellers
        connect: {
          enabled: true,
          accountType: "express",
        },
        // One-time payments for add-ons
        payments: {
          enabled: true,
          defaultCurrency: "usd",
        },
        // Invoicing for enterprise customers
        invoicing: {
          enabled: true,
          defaultPaymentTerms: 30,
        },
      },
      hooks: {
        subscription: {
          onCreated: async (data, ctx) => {
            // Handle subscription created
          },
        },
        connect: {
          onAccountCreated: async (data, ctx) => {
            // Handle seller account created
          },
        },
        payment: {
          onSucceeded: async (data, ctx) => {
            // Handle one-time payment
          },
        },
        invoicing: {
          onPaid: async (data, ctx) => {
            // Handle invoice paid
          },
        },
      },
    }),
  ],
});
```

## Entity Association

Map different entities to different Stripe types:

```typescript
import { betterAuth } from "better-auth";
import { stripe } from "@better-auth/stripe";
import Stripe from "stripe";

const stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY!);

export const auth = betterAuth({
  plugins: [
    stripe({
      stripeClient,
      stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET!,
      // Map different entities to Stripe
      entityAssociation: {
        // Users are customers for subscriptions
        user: {
          stripeIdField: "stripeCustomerId",
          type: "customer",
          isDefault: true,
        },
        // Organizations are Connect accounts for marketplace
        organization: {
          stripeIdField: "stripeConnectAccountId",
          type: "connect_account",
        },
        // Platform itself is a platform account
        platform: {
          stripeIdField: "stripePlatformAccountId",
          type: "platform_account",
        },
      },
      features: {
        subscriptions: {
          enabled: true,
          plans: [{ name: "Pro", priceId: "price_pro" }],
          // Authorize subscription access for organizations
          authorizeReference: async (data, ctx) => {
            if (data.referenceId.startsWith("org_")) {
              // Check if user is admin of organization
              return await checkIsOrgAdmin(data.user.id, data.referenceId);
            }
            return data.referenceId === data.user.id;
          },
        },
        connect: {
          enabled: true,
          accountType: "express",
        },
      },
    }),
  ],
});
```

## Feature-Specific Hooks

Centralize all webhook handling with feature-specific hooks:

```typescript
import { betterAuth } from "better-auth";
import { stripe } from "@better-auth/stripe";
import Stripe from "stripe";
import { sendEmail } from "./email";
import { grantAccess, revokeAccess } from "./permissions";

const stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY!);

export const auth = betterAuth({
  plugins: [
    stripe({
      stripeClient,
      stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET!,
      features: {
        subscriptions: { enabled: true, plans: [...] },
        connect: { enabled: true },
        payments: { enabled: true },
        invoicing: { enabled: true },
      },
      hooks: {
        subscription: {
          onCreated: async (data, ctx) => {
            await grantAccess(data.subscription.referenceId, data.plan.name);
            await sendEmail({
              to: ctx.user.email,
              subject: "Subscription Activated",
              template: "subscription-activated",
            });
          },
          onCanceled: async (data, ctx) => {
            await revokeAccess(data.subscription.referenceId);
            await sendEmail({
              to: ctx.user.email,
              subject: "Subscription Canceled",
              template: "subscription-canceled",
            });
          },
        },
        connect: {
          onAccountCreated: async (data, ctx) => {
            await sendEmail({
              subject: "Seller Account Created",
              template: "connect-account-created",
            });
          },
          onPayoutPaid: async (data, ctx) => {
            await sendEmail({
              subject: "Payout Sent",
              template: "payout-paid",
              data: { amount: data.payout.amount },
            });
          },
        },
        payment: {
          onSucceeded: async (data, ctx) => {
            // Fulfill order
            await fulfillOrder(data.payment.referenceId);
          },
          onFailed: async (data, ctx) => {
            await sendEmail({
              subject: "Payment Failed",
              template: "payment-failed",
            });
          },
        },
        invoicing: {
          onPaid: async (data, ctx) => {
            await grantAccess(data.invoice.referenceId);
          },
          onPaymentFailed: async (data, ctx) => {
            await sendEmail({
              subject: "Invoice Payment Failed",
              template: "invoice-payment-failed",
            });
          },
        },
      },
    }),
  ],
});
```

## Migration from Legacy API

If you're currently using the legacy subscription API, migrating is simple:

### Before (Legacy)

```typescript
stripe({
  stripeClient,
  stripeWebhookSecret,
  subscription: {
    enabled: true,
    plans: [...],
    onSubscriptionComplete: async (data, ctx) => { ... },
    onSubscriptionCancel: async (data, ctx) => { ... },
  },
});
```

### After (Modular)

```typescript
stripe({
  stripeClient,
  stripeWebhookSecret,
  features: {
    subscriptions: {
      enabled: true,
      plans: [...],
    },
  },
  hooks: {
    subscription: {
      onCreated: async (data, ctx) => { ... },  // was onSubscriptionComplete
      onCanceled: async (data, ctx) => { ... },  // was onSubscriptionCancel
    },
  },
});
```

**Note:** The legacy API still works! You don't have to migrate unless you want to use the new features.
