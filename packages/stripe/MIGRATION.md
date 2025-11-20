# Migration Guide: Decoupled Stripe Plugin

This guide helps you understand and migrate to the new modular Stripe plugin architecture.

## What's New?

The Stripe plugin has been decoupled from subscription-only use cases to support:

1. **Stripe Connect** - For marketplaces and platforms
2. **One-Time Payments** - For product purchases and one-off charges
3. **Invoice Management** - For custom billing workflows
4. **Subscriptions** - Enhanced version of the original feature
5. **Entity Associations** - Map different entities to different Stripe types
6. **Feature-Specific Hooks** - Cleaner webhook handling

## Breaking Changes

**None!** The legacy API is still fully supported. You can continue using the existing API without any changes.

## New Features

### 1. Feature-Based Configuration

Instead of top-level `subscription` config, features are now organized under a `features` object:

```typescript
// Old way (still works)
stripe({
  subscription: {
    enabled: true,
    plans: [...],
  },
});

// New way
stripe({
  features: {
    subscriptions: {
      enabled: true,
      plans: [...],
    },
  },
});
```

### 2. Feature-Specific Hooks

Hooks are now organized by feature type for better organization:

```typescript
// Old way (still works)
stripe({
  subscription: {
    onSubscriptionComplete: async (data, ctx) => { ... },
    onSubscriptionCancel: async (data, ctx) => { ... },
  },
});

// New way
stripe({
  hooks: {
    subscription: {
      onCreated: async (data, ctx) => { ... },
      onCanceled: async (data, ctx) => { ... },
    },
  },
});
```

### 3. Multiple Features Support

You can now enable multiple Stripe features:

```typescript
stripe({
  features: {
    subscriptions: { enabled: true, plans: [...] },
    connect: { enabled: true, accountType: "express" },
    payments: { enabled: true },
    invoicing: { enabled: true },
  },
});
```

### 4. Entity Associations

Map different entities in your system to different Stripe types:

```typescript
stripe({
  entityAssociation: {
    user: {
      stripeIdField: "stripeCustomerId",
      type: "customer",
      isDefault: true,
    },
    organization: {
      stripeIdField: "stripeConnectAccountId",
      type: "connect_account",
    },
  },
});
```

## Migration Steps

### Step 1: Understand Your Current Usage

If you're only using subscriptions, you don't need to migrate. The legacy API continues to work.

If you want to use new features (Connect, Payments, Invoicing), follow the migration steps.

### Step 2: Update Configuration (Optional)

Convert your configuration to the new format:

```typescript
// Before
stripe({
  stripeClient,
  stripeWebhookSecret,
  subscription: {
    enabled: true,
    plans: [
      { name: "Basic", priceId: "price_basic" },
      { name: "Pro", priceId: "price_pro" },
    ],
    onSubscriptionComplete: async (data, ctx) => {
      console.log("Subscription created");
    },
    onSubscriptionCancel: async (data, ctx) => {
      console.log("Subscription canceled");
    },
  },
});

// After
stripe({
  stripeClient,
  stripeWebhookSecret,
  features: {
    subscriptions: {
      enabled: true,
      plans: [
        { name: "Basic", priceId: "price_basic" },
        { name: "Pro", priceId: "price_pro" },
      ],
    },
  },
  hooks: {
    subscription: {
      onCreated: async (data, ctx) => {
        console.log("Subscription created");
      },
      onCanceled: async (data, ctx) => {
        console.log("Subscription canceled");
      },
    },
  },
});
```

### Step 3: Add New Features (Optional)

Enable additional features as needed:

```typescript
stripe({
  stripeClient,
  stripeWebhookSecret,
  features: {
    // Existing subscriptions
    subscriptions: {
      enabled: true,
      plans: [...],
    },
    // New: Add Connect for marketplace
    connect: {
      enabled: true,
      accountType: "express",
    },
    // New: Add one-time payments
    payments: {
      enabled: true,
    },
  },
  hooks: {
    subscription: { /* existing hooks */ },
    // New: Connect hooks
    connect: {
      onAccountCreated: async (data, ctx) => {
        console.log("Seller account created");
      },
    },
    // New: Payment hooks
    payment: {
      onSucceeded: async (data, ctx) => {
        console.log("Payment succeeded");
      },
    },
  },
});
```

### Step 4: Update Database Schema

Run migrations to add new tables if you're using new features:

```typescript
// The plugin automatically adds these tables when features are enabled:
// - stripeConnectAccount (for Connect feature)
// - stripePayment (for Payments feature)
// - stripeInvoice (for Invoicing feature)

// Your migration tool should detect these schema changes automatically
```

### Step 5: Update Client Code (If Using New Features)

Use the new API endpoints:

```typescript
// Connect: Create seller account
await fetch("/connect/create-account", {
  method: "POST",
  body: JSON.stringify({ accountType: "express" }),
});

// Payments: Create payment
await fetch("/payment/create", {
  method: "POST",
  body: JSON.stringify({
    amount: 5000, // $50.00
    currency: "usd",
  }),
});

// Invoicing: Create invoice
await fetch("/invoice/create", {
  method: "POST",
  body: JSON.stringify({
    customerId: "cus_123",
    description: "Monthly service",
  }),
});
```

## Hook Name Changes

If you migrate to the new hook system, note these name changes:

| Old Hook | New Hook | Feature |
|----------|----------|---------|
| `onSubscriptionComplete` | `hooks.subscription.onCreated` | Subscriptions |
| `onSubscriptionUpdate` | `hooks.subscription.onUpdated` | Subscriptions |
| `onSubscriptionCancel` | `hooks.subscription.onCanceled` | Subscriptions |
| `onSubscriptionDeleted` | `hooks.subscription.onDeleted` | Subscriptions |
| N/A | `hooks.connect.onAccountCreated` | Connect |
| N/A | `hooks.connect.onPayoutPaid` | Connect |
| N/A | `hooks.payment.onSucceeded` | Payments |
| N/A | `hooks.payment.onFailed` | Payments |
| N/A | `hooks.invoicing.onPaid` | Invoicing |

## TypeScript Support

All new features are fully type-safe. Import types as needed:

```typescript
import type {
  ModularStripeOptions,
  SubscriptionFeatureConfig,
  ConnectFeatureConfig,
  PaymentFeatureConfig,
  InvoicingFeatureConfig,
  ConnectAccount,
  Payment,
  Invoice,
} from "@better-auth/stripe";
```

## Backwards Compatibility

The plugin maintains full backwards compatibility:

1. **Legacy API Still Works** - All existing configurations continue to function
2. **No Breaking Changes** - No changes required to existing code
3. **Gradual Migration** - Adopt new features at your own pace
4. **Type Safety** - Both old and new APIs are fully type-safe

## Example Migration

Here's a complete example of migrating a subscription-only app:

### Before

```typescript
import { betterAuth } from "better-auth";
import { stripe } from "@better-auth/stripe";

export const auth = betterAuth({
  plugins: [
    stripe({
      stripeClient,
      stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET!,
      subscription: {
        enabled: true,
        plans: [
          { name: "Starter", priceId: "price_starter" },
          { name: "Pro", priceId: "price_pro" },
        ],
        onSubscriptionComplete: async (data, ctx) => {
          await grantAccess(data.subscription.referenceId, data.plan.name);
        },
        onSubscriptionCancel: async (data, ctx) => {
          await revokeAccess(data.subscription.referenceId);
        },
      },
    }),
  ],
});
```

### After (Adding Marketplace Features)

```typescript
import { betterAuth } from "better-auth";
import { stripe } from "@better-auth/stripe";

export const auth = betterAuth({
  plugins: [
    stripe({
      stripeClient,
      stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET!,
      features: {
        // Keep existing subscriptions
        subscriptions: {
          enabled: true,
          plans: [
            { name: "Starter", priceId: "price_starter" },
            { name: "Pro", priceId: "price_pro" },
          ],
        },
        // Add Connect for sellers
        connect: {
          enabled: true,
          accountType: "express",
          refreshUrl: "https://myapp.com/connect/refresh",
          returnUrl: "https://myapp.com/dashboard",
        },
        // Add payments for one-off purchases
        payments: {
          enabled: true,
          defaultCurrency: "usd",
        },
      },
      hooks: {
        subscription: {
          onCreated: async (data, ctx) => {
            await grantAccess(data.subscription.referenceId, data.plan.name);
          },
          onCanceled: async (data, ctx) => {
            await revokeAccess(data.subscription.referenceId);
          },
        },
        connect: {
          onAccountCreated: async (data, ctx) => {
            await sendEmail({
              subject: "Seller Account Created",
              template: "connect-account-created",
            });
          },
        },
        payment: {
          onSucceeded: async (data, ctx) => {
            await fulfillOrder(data.payment.referenceId);
          },
        },
      },
    }),
  ],
});
```

## Need Help?

- Check [EXAMPLES.md](./EXAMPLES.md) for complete examples
- Open an issue on GitHub for questions
- The legacy API documentation still applies for subscription features

## Summary

- ✅ **No breaking changes** - Legacy API fully supported
- ✅ **Opt-in migration** - Migrate when ready
- ✅ **New capabilities** - Connect, Payments, Invoicing
- ✅ **Type-safe** - Full TypeScript support
- ✅ **Backwards compatible** - Existing code continues to work
