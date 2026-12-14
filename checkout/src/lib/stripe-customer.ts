import Stripe from 'stripe';
import { Db } from 'mongodb';
import { Customer } from '@greenlove/shared';
import { isMissingInStripe } from './stripe';

/**
 * The shopper's Stripe Customer (for saved cards), created on first use. The idempotency key is per customer,
 * so two requests racing to create it get the same Stripe Customer, and only the first one is stored.
 *
 * A stored id is checked first: after a switch to a different Stripe account (December 2026, OarsLand LLC to
 * GreenLove Farms LLC), or if someone deletes the customer in the Dashboard, the old id no longer exists. It is
 * then replaced with a new Stripe Customer. Cards saved under the old one don't carry over.
 */
export async function ensureStripeCustomer(db: Db, stripe: Stripe, customer: Customer): Promise<string> {
  const stale = customer.stripeCustomerId ?? null;
  if (stale) {
    try {
      const found = await stripe.customers.retrieve(stale);
      if (!('deleted' in found && found.deleted)) return stale;
    } catch (err) {
      if (!isMissingInStripe(err)) throw err;
    }
    console.warn('stripe customer missing in this account; creating a new one', { customerId: customer._id.toHexString(), stale });
  }

  const created = await stripe.customers.create(
    {
      email: customer.email,
      name: customer.fullName || undefined,
      metadata: { customerId: customer._id.toHexString(), environment: process.env.ENVIRONMENT ?? '' },
    },
    // A replacement gets its own key, so it can't return the customer that just went missing.
    { idempotencyKey: `cus-${process.env.ENVIRONMENT}-${customer._id.toHexString()}${stale ? `-${stale}` : ''}` }
  );
  const col = db.collection<Customer>('customers');
  await col.updateOne(
    { _id: customer._id, $or: stale ? [{ stripeCustomerId: stale }] : [{ stripeCustomerId: null }, { stripeCustomerId: { $exists: false } }] },
    { $set: { stripeCustomerId: created.id, updatedAt: new Date() } }
  );
  const saved = await col.findOne({ _id: customer._id }, { projection: { stripeCustomerId: 1 } });
  return saved?.stripeCustomerId ?? created.id;
}

// Saved cards the shopper agreed to keep (the Payment Element's "Save this card" sets allow_redisplay=always).
export const toSavedCard = (pm: Stripe.PaymentMethod) => ({
  id: pm.id,
  brand: pm.card?.brand ?? pm.type,
  last4: pm.card?.last4 ?? null,
  expMonth: pm.card?.exp_month ?? null,
  expYear: pm.card?.exp_year ?? null,
  wallet: pm.card?.wallet?.type ?? null, // apple_pay, google_pay, link…
});
