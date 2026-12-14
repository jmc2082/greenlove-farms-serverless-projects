import Stripe from 'stripe';
import { getParam } from '@greenlove/shared';

let client: Stripe | null = null;

// Keys live in SSM: /greenlove/{env}/stripe-secret-key and /greenlove/{env}/stripe-webhook-secret.
// `sam local` can set STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET directly.
export async function getStripe(): Promise<Stripe> {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY ?? (await getParam(`/greenlove/${process.env.ENVIRONMENT}/stripe-secret-key`, true));
  client = new Stripe(key, { maxNetworkRetries: 2, timeout: 8000, appInfo: { name: 'greenlove-checkout' } });
  return client;
}

/** True when Stripe says the object doesn't exist in this account (deleted, or made in an earlier Stripe account). */
export const isMissingInStripe = (err: unknown) =>
  (err as { code?: string })?.code === 'resource_missing' || (err as { statusCode?: number })?.statusCode === 404;

/** The PaymentIntent, or null when it isn't in this Stripe account (for example, one made before an account switch). */
export async function retrieveIntentOrNull(stripe: Stripe, id: string): Promise<Stripe.PaymentIntent | null> {
  try {
    return await stripe.paymentIntents.retrieve(id);
  } catch (err) {
    if (isMissingInStripe(err)) return null;
    throw err;
  }
}

export const getWebhookSecret = async () =>
  process.env.STRIPE_WEBHOOK_SECRET ?? getParam(`/greenlove/${process.env.ENVIRONMENT}/stripe-webhook-secret`, true);
