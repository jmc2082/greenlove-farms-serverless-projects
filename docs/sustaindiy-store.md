# Sustain DIY on this backend

Last updated: 2026-11-18 · Branch `feature/sustaindiy-emails` (built on `feature/sustaindiy-cors`) · **Not deployed**

Sustain DIY ([sustaindiy.com](https://www.sustaindiy.com), repo `full-stacks/sustaindiy-nuxtjs`) is the second OarsLand LLC storefront on this backend, alongside GreenLove Farms. Shoppers see two separate brands. Behind them is one Cognito pool, one database, one Stripe account and one admin area (on the Farms site). The full multi-store plan lives in the Sustain DIY repo: `docs/product-roadmap/backend-multi-store.md`.

## Stores

`shared-infra/src/layers/shared/src/stores.ts` defines the stores: `farms` and `sustaindiy`. **A missing or unknown store means `farms`**, so the Farms site and existing data behave exactly as before.

Each store has a name, an email footer and email colours (`BRANDS`). Sustain DIY has no logo yet, so its emails show a text wordmark. Settings that differ by environment come from each function's environment:

| | Farms | Sustain DIY |
|---|---|---|
| Website (links in emails) | `WEB_URL` | `WEB_URL_SUSTAINDIY` |
| Sender | `SES_FROM` | `SES_FROM_SUSTAINDIY` (SSM `/greenlove/{env}/ses/sustaindiy/from`, default `Sustain DIY <mail@sustaindiy.com>`) |
| Reply-to | `SES_REPLY_TO` | `SES_REPLY_TO_SUSTAINDIY` (SSM `/greenlove/{env}/ses/sustaindiy/reply-to`, default `mail@sustaindiy.com`) |

## What's built (on the branch)

### Account emails (auth stack)
- Cognito no longer sends account emails itself. A **Custom email sender** trigger (`auth/src/handlers/triggers/custom-email-sender.ts`) sends them through SES for every flow: sign-up, resend code, forgot password, email change and admin-created users.
- `POST /auth/signup`, `/auth/resend-code` and `/auth/forgot-password` accept an optional `store` in the body and pass it to Cognito as `ClientMetadata`. The trigger uses it to choose the brand and sender. The Sustain DIY site sends `store: 'sustaindiy'`. The Farms site sends nothing and gets the Farms version.
- Cognito encrypts each code with a KMS key (`CustomSenderKey`, alias `alias/greenlove-cognito-sender-{env}`), and only the trigger can decrypt it (`@aws-crypto/client-node`).
- Farms account emails keep the sender they had (`GreenLove Farms <no-reply@greenlove-farms.com>`). The wording is now a full HTML email instead of a single line.

### Order emails (orders and notifications stacks) and checkout
- `orders.store`, `carts.store` and `checkoutQuotes.store` exist as optional fields. Checkout copies the store from the cart to the quote, then to the order, and never takes it from the request.
- The order confirmation, status, refund and tracking-link emails use the order's brand, sender and website.
- The Stripe PaymentIntent description is `<store name> order`, and `metadata.store` is set.
- Nothing creates a Sustain DIY cart yet, so every order is still a Farms order. Shop separation (store-scoped catalog, carts, order lists, promo codes and the `SDY-` order prefix) is the next step and has not started.

## Before deploying

1. **Verify `sustaindiy.com` in SES** (us-east-2, same account) with Easy DKIM, and preferably a custom MAIL FROM such as `mail.sustaindiy.com` plus a DMARC record. If the domain's DNS is in Route 53, this can be a small stack like `domain-infra`. Until it is verified, every Sustain DIY email fails. Farms emails are not affected.
2. Make sure `mail@sustaindiy.com` receives mail, because it is the reply-to address.
3. SES production access already covers the account. Nothing more is needed for a new identity.

## Deploy order

```bash
./deploy.sh dev shared-infra auth checkout orders notifications
```

`shared-infra` has to go first: it publishes the layer and creates the new SSM parameters that the other stacks read. Then do the same for prod.

The auth deploy adds the KMS key and switches the pool to the custom sender. From then on, **every** account email, Farms included, goes through the Lambda. Test on dev before prod:

- Sign up on the Farms site → a Farms-branded code from `no-reply@greenlove-farms.com`.
- Sign up, resend the code and reset a password on the Sustain DIY site → Sustain DIY-branded emails from `mail@sustaindiy.com`.
- Check the `greenlove-auth-custom-email-sender` logs for `store`. If Sustain DIY requests log `farms`, the `ClientMetadata` is not reaching the trigger.

**Rollback:** remove `KMSKeyID` and `CustomEmailSender` from `LambdaConfig` in `auth/template.yaml` and redeploy auth. Cognito then goes back to sending its built-in message.
