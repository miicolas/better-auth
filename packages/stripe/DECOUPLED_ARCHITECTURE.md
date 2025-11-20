# Decoupled Stripe Plugin Architecture

This document describes the new modular architecture for the Better Auth Stripe plugin that decouples it from subscription-only use cases.

## Overview

The Stripe plugin has been refactored to support multiple Stripe features beyond subscriptions:

- **Subscriptions** - Recurring billing (existing feature, enhanced)
- **Stripe Connect** - Marketplaces and platform payments
- **One-Time Payments** - Product purchases and single charges
- **Invoice Management** - Custom billing workflows

## Architecture

### Directory Structure

```
packages/stripe/src/
├── index.ts                      # Main plugin entry (unchanged for compatibility)
├── modular.ts                    # New modular API exports
├── types.ts                      # Legacy types (kept for compatibility)
├── modular-types.ts              # New modular types
├── compatibility.ts              # Legacy-to-modular conversion
├── webhook-router.ts             # Unified webhook routing
├── schema.ts                     # Database schemas (updated)
├── hooks.ts                      # Existing subscription hooks
├── utils.ts                      # Utility functions
├── client.ts                     # Client plugin
├── features/
│   ├── base.ts                   # Base feature interfaces
│   ├── subscriptions/
│   │   ├── types.ts              # Subscription types
│   │   └── index.ts              # (future: subscription implementation)
│   ├── connect/
│   │   ├── types.ts              # Connect types
│   │   └── index.ts              # Connect endpoints & webhooks
│   ├── payments/
│   │   ├── types.ts              # Payment types
│   │   └── index.ts              # Payment endpoints & webhooks
│   └── invoicing/
│       ├── types.ts              # Invoicing types
│       └── index.ts              # Invoicing endpoints & webhooks
├── EXAMPLES.md                   # Usage examples
├── MIGRATION.md                  # Migration guide
└── DECOUPLED_ARCHITECTURE.md     # This file
```

## Core Concepts

### 1. Feature Modules

Each Stripe capability is organized into a feature module with:
- Type definitions
- API endpoints
- Webhook handlers
- Database schema

### 2. Modular Options

The new API uses a `features` configuration object:

```typescript
stripe({
  stripeClient,
  stripeWebhookSecret,
  features: {
    subscriptions: { enabled: true, ... },
    connect: { enabled: true, ... },
    payments: { enabled: true, ... },
    invoicing: { enabled: true, ... },
  },
  hooks: {
    subscription: { onCreated, onCanceled, ... },
    connect: { onAccountCreated, onPayoutPaid, ... },
    payment: { onSucceeded, onFailed, ... },
    invoicing: { onPaid, onPaymentFailed, ... },
  },
});
```

### 3. Entity Associations

Map different entities to different Stripe types:

```typescript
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
}
```

### 4. Backwards Compatibility

The legacy API still works without any changes:

```typescript
// Legacy API (still supported)
stripe({
  subscription: {
    enabled: true,
    plans: [...],
  },
});
```

## Implementation Details

### Feature Module Interface

All feature modules implement the `StripeFeatureModule` interface:

```typescript
interface StripeFeatureModule<TConfig, TSchema, TEndpoints> {
  id: string;
  config: TConfig;
  schema?: TSchema;
  endpoints?: TEndpoints;
  webhookHandlers?: Record<string, WebhookHandler>;
  init?: (ctx: GenericEndpointContext) => Promise<void> | void;
}
```

### Type Safety

All features are fully type-safe:

- Configuration options are validated at compile-time
- Webhook handlers receive properly typed Stripe events
- Database operations use typed models
- API endpoints have typed request/response schemas

### Database Schema

New tables added for each feature:

**Connect** (`stripeConnectAccount`):
- stripeAccountId
- referenceId
- accountType
- status
- chargesEnabled / payoutsEnabled
- requirements (currently due, eventually due, past due)

**Payments** (`stripePayment`):
- stripePaymentIntentId
- referenceId
- amount / currency
- status
- description / metadata

**Invoicing** (`stripeInvoice`):
- stripeInvoiceId
- referenceId
- invoiceNumber
- amountDue / amountPaid / currency
- status
- dueDate

### Webhook Routing

The webhook router (`webhook-router.ts`) provides unified webhook handling:

1. Creates feature-specific webhook handlers
2. Merges handlers from all enabled features
3. Routes incoming webhooks to appropriate handlers
4. Supports custom hooks via the `hooks` configuration

Example webhook events:

- **Connect**: `account.updated`, `payout.paid`, `payout.failed`
- **Payments**: `payment_intent.succeeded`, `payment_intent.payment_failed`, `charge.refunded`
- **Invoicing**: `invoice.created`, `invoice.finalized`, `invoice.paid`, `invoice.payment_failed`

### API Endpoints

Each feature provides its own endpoints:

**Connect**:
- `POST /connect/create-account` - Create Connect account
- `POST /connect/create-account-link` - Generate onboarding link
- `GET /connect/get-account` - Retrieve account details

**Payments**:
- `POST /payment/create` - Create payment intent
- `GET /payment/get` - Get payment details
- `GET /payment/list` - List payments for reference

**Invoicing**:
- `POST /invoice/create` - Create invoice
- `POST /invoice/finalize` - Finalize draft invoice
- `GET /invoice/get` - Get invoice details
- `GET /invoice/list` - List invoices for reference

## Compatibility Layer

The `compatibility.ts` module provides:

1. **legacyToModular()** - Converts legacy options to modular format
2. **isLegacyOptions()** - Type guard for legacy configuration
3. **normalizeOptions()** - Ensures modular format internally

This allows the plugin to accept both legacy and modular configurations while using a unified internal implementation.

## Type Exports

The plugin exports two sets of types:

**Main export** (`@better-auth/stripe`):
- Legacy types for backwards compatibility
- Main `stripe()` function

**Modular export** (`@better-auth/stripe/modular`):
- All modular types
- Feature-specific types
- Compatibility utilities
- Webhook router types

## Benefits

1. **Flexibility** - Support multiple Stripe use cases beyond subscriptions
2. **Type Safety** - Full TypeScript support throughout
3. **Backwards Compatible** - No breaking changes for existing users
4. **Modular** - Enable only the features you need
5. **Extensible** - Easy to add new Stripe features
6. **Clean Separation** - Each feature is self-contained
7. **Better Organization** - Clearer code structure

## Future Enhancements

Potential additions:

1. **Stripe Terminal** - In-person payments
2. **Stripe Radar** - Fraud detection
3. **Stripe Billing** - Advanced billing features
4. **Stripe Tax** - Tax calculation
5. **Customer Portal** - Self-service customer portal
6. **Usage-Based Billing** - Metered billing

## Migration Path

Users can migrate gradually:

1. **Now**: Continue using legacy API
2. **Later**: Adopt modular API for new features
3. **Eventually**: Migrate existing code to modular API (optional)

See [MIGRATION.md](./MIGRATION.md) for detailed migration instructions.

## Examples

See [EXAMPLES.md](./EXAMPLES.md) for comprehensive usage examples.

## Testing

All features include comprehensive tests demonstrating:
- Account/payment/invoice creation
- Webhook handling
- Authorization logic
- Error handling
- Database operations

## Summary

The decoupled Stripe plugin architecture provides:

✅ **Multiple features** - Subscriptions, Connect, Payments, Invoicing
✅ **Fully type-safe** - TypeScript support throughout
✅ **Backwards compatible** - No breaking changes
✅ **Modular design** - Enable only what you need
✅ **Clean separation** - Self-contained feature modules
✅ **Extensible** - Easy to add new capabilities
✅ **Well-documented** - Examples and migration guide

This architecture positions the Better Auth Stripe plugin as a comprehensive solution for all Stripe integration needs, not just subscriptions.
