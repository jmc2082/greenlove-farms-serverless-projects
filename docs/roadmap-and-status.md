# Backend roadmap and status

Last updated: 2026-12-15

This page tracks what the backend has, what's deployed where, and what's next. For how the system is designed, see [architecture.md](architecture.md). The website's plan (pages, checkout screens, build order) lives in the frontend repo: `greenlove-farms-nuxtjs/docs/product-roadmap/` (start with `phases.md` and `ecommerce-spec.md`).

Status key: ✅ done · 🟡 in progress · ⬜ not started

---

## Where things stand

**Paused 2026-12-15 while products are prepared.** The owners are creating the products, printed branded labels and product photos. That will take a couple of weeks. Nothing has been sold yet.

- **GreenLove Farms LLC is its own Texas LLC** (since 2026-12-09), separate from OarsLand LLC, with its own Stripe account, bank account and Comptroller registration. Support email: `mail@greenlove-farms.com`. The AWS accounts are the owner's personal ones and are shared with OarsLand's Sustain DIY store; that's intended.
- **Payments use the GreenLove Farms LLC Stripe account on dev and prod** (switched 2026-12-15). Details and account ids: "Switch to the GreenLove Farms LLC Stripe account" below.
- **Everything built so far is deployed on dev and prod**, including the contact form endpoint (`POST /contact/messages`, prod 2026-12-14). The website's `main` is live on Amplify with the new Stripe key (job 15, 2026-12-15).
- **The prod catalog is empty.** Products, categories and photos are being added by the owners.
- **Texas sales tax is registered in both the live account and the sandbox**, so dev test orders show tax too.
- **Payments moved from Square to Stripe.** [architecture.md](architecture.md) still describes Square in several places. Where the two disagree, this page and the frontend's `ecommerce-spec.md` are current.

### Resume here

In order, once products are ready:

1. **Add the products on prod:** categories first (at least `body-care`), then products with photos, labels, `taxCategory` and `regulatoryClass`, through the site's admin area. The sitemap picks them up within 15 minutes.
2. **One live test purchase:** a small order on https://www.greenlove-farms.com with a real card, then refund it from the admin area. Then check in the live Stripe account that the payment, the webhook-created order and the refund (with its tax reversal) all appear. This is the last check of the Stripe switch.
3. **Clean up after the live test:** delete the two old webhook endpoints in the OarsLand Stripe account (`api-dev` and `api.greenlove-farms.com`), and remove the commented-out `STRIPE_PROD_SECRET_KEY_OARSLAND_OLD` line from `.env`.
4. **Before launch:** the CPA tax questions, the attorney's review of the Terms and Privacy Policy, Stripe branding (logo, colors), and the `oars_admin_user` Atlas password (see "Still to do outside the code").

Branches: both repos work on `dev`; the owner merges to `main` and deploys prod. Backend `dev` is at "Switch to the GreenLove Farms LLC Stripe account" (ee918d8); website `dev` is one commit ahead of `main` (the new sandbox key default, not needed on prod).

### Deployed stacks

| Stack | Dev | Prod | Base URL |
|---|---|---|---|
| `domain-infra` (shared by both) | ✅ | ✅ | |
| `shared-infra` | ✅ | ✅ | |
| `auth` | ✅ | ✅ | `https://api[-dev].greenlove-farms.com/auth` |
| `catalog` | ✅ | ✅ (2026-11-11) | `.../catalog` |
| `carts` | ✅ | ✅ (2026-11-11) | `.../carts` |
| `checkout` | ✅ (2026-11-10) | ✅ (2026-11-11; live Stripe connected) | `.../checkout` |
| `promotions` | ✅ (2026-11-10) | ✅ (2026-11-11) | `.../promotions` |
| `orders` | ✅ (2026-11-10) | ✅ (2026-11-11) | `.../orders` |
| `notifications` | ✅ (2026-11-11) | ✅ (2026-11-11; contact form 2026-12-14) | `.../contact` (contact form); emails run on events |

Prod health checks (`/auth`, `/catalog`, `/carts`, `/checkout`, `/promotions`, `/orders` + `/health`) all return 200. The read-only Postman run on prod has no server errors; its signed-in checks fail with 401 because the test accounts exist only on dev.

### Databases (MongoDB Atlas)

| | Dev | Prod |
|---|---|---|
| Database | `greenlove_dev` | `greenlove_prod` |
| Atlas user | `greenlove_dev_user` (readWrite on `greenlove_dev` only) | `greenlove_prod_user` (readWrite on `greenlove_prod` only) |
| Connection string | SSM `/greenlove/dev/mongodb-uri` | SSM `/greenlove/prod/mongodb-uri` |
| Indexes | ✅ all stacks, plus the `products_search` Atlas Search index | ✅ all stacks, plus `products_search` (2026-11-11) |

Each environment's user can open only its own database, so a dev test can never change prod data.

### Settings stored in SSM

| Setting | Dev | Prod |
|---|---|---|
| `mongodb-uri` | ✅ | ✅ |
| `cloudinary-url` | ✅ | ✅ (2026-11-11, same Cloudinary account) |
| `stripe-secret-key`, `stripe-webhook-secret` | ✅ GreenLove Farms LLC sandbox (2026-12-15) | ✅ GreenLove Farms LLC live (2026-12-15) |
| Cognito ids, SES senders and config sets, layer ARN, API domain | ✅ (created by the stacks) | ✅ |

---

## What's been done

| Date | Work |
|---|---|
| 2026-10-27 | Architecture drafted ([architecture.md](architecture.md)). |
| 2026-10-30 | `domain-infra`, `shared-infra` and `auth` deployed to dev and prod. Cognito with Customers / Staff / Admins groups, emails sent through SES. |
| 2026-11-02 to 11-03 | `catalog` (public product reads, staff product management, inventory, Cloudinary upload signing) and `carts` (guest and signed-in carts, merge on login, product views, watchlist) deployed to dev. |
| 2026-11-09 | Website switched to Cognito accounts. Decided on Stripe instead of Square, Stripe Tax, promo codes, and Atlas Search for product search. |
| 2026-11-09 | Fixed prod sign-up: confirming the email code returned a 500 error because the prod database connection string was missing from SSM. Added separate Atlas users for dev and prod, created the prod indexes, and restored the customer record for the first prod account. |
| 2026-11-09 | Deployed `catalog` and `carts` to prod. Added `scripts/with-db.sh`. `deploy.sh` now accepts `AWS_PROFILE`. |
| 2026-11-10 | On dev: recently viewed (guest views carry over at login) and saved addresses with ids and a default. Addresses saved earlier get ids the first time they're read. |
| 2026-11-10 | Catalog on dev: search (Atlas Search, with typo tolerance and synonyms), suggestions, sorting (featured, newest, price), price / delivery-method / in-stock filters, and availability on every product. The shared database connection no longer uses MongoDB's strict API mode, which blocks Atlas Search. Made the first prod admin. |
| 2026-11-11 | Checkout settings confirmed: delivery limited to 27 ZIPs around the Houston farm, pickup turned off until partner locations exist (checkout stops offering it), products now take one of 7 tax categories (`produce`, `grocery`, `supplement`, `skin_care`, `soap`, `prepared`, `general`), each mapped to a Stripe tax code. |
| 2026-11-11 | Live Stripe connected on prod: webhook registered with the 4 checkout events, live secret key and signing secret in prod SSM. Texas tax registration active in live Stripe. Prod `cloudinary-url` added. |
| 2026-11-11 | Deployed saved cards and Stripe-Dashboard refunds to prod (`shared-infra`, `checkout`, `orders`). The prod Stripe webhook isn't registered yet, so neither is active on prod until live Stripe is set up. |
| 2026-11-11 | Saved cards on dev (decided: at launch). Signed-in shoppers get a Stripe Customer on first use; `POST /checkout/me/customer-session` returns the CustomerSession secret so the Payment Element shows saved cards, a "Save this card" box (for paying while present only) and a remove option; `/checkout/me/pay` attaches the payment to that Customer; the account page can list and remove cards (`/checkout/me/payment-methods`). Postman: 526 checks, all passing. |
| 2026-11-11 | Refunds made in the Stripe Dashboard are now recorded on dev: the checkout webhook takes `refund.created` and hands refunds that didn't come from the staff endpoint to the orders stack (`StripeRefundCreated` event), which reverses the tax, updates the order and sends the refund email. Staff refunds are tagged `source=admin` so they're never recorded twice; tax reversals are keyed by refund id. Sandbox webhook now also sends `refund.created`. |
| 2026-11-11 | Deployed the order emails to prod (`shared-infra`, `checkout`, `orders` updated; `notifications` created). Prod event rule matches only `prod` events; emails link to https://www.greenlove-farms.com. |
| 2026-11-11 | New `notifications` stack on dev: order confirmation (guests get their private tracking link, account holders a link to the order in their account), status emails (shipped with tracking, ready for pickup, out for delivery, cancelled) and refund notices. Checkout and orders publish `OrderPaid`, `FulfillmentStatusChanged` and `RefundIssued` on the default EventBridge bus (filtered by environment); each email is sent once per order and key; a 15-minute sweep sends any confirmation that didn't go out; reserved test domains (example.com etc.) are never emailed. Existing dev orders were marked as already confirmed. Postman: 515 checks, all passing. |
| 2026-11-11 | Deployed everything to prod: `shared-infra`, `auth`, `catalog`, `carts` updated; `checkout`, `promotions`, `orders` created; all indexes and the Atlas Search index built. Fixed the checkout stock-sweep schedule name, which clashed with dev's (schedule names are account-wide). |
| 2026-11-10 | New `orders` stack on dev: order history and order detail for signed-in shoppers (`/orders/me`, including orders they placed as a guest with the same email), guest tracking links (`/orders/track?token=`) and email lookup (`POST /orders/lookup` emails a fresh link; the first email sent by the app), staff order list (by delivery day, method, status, search, stock shortfalls), status updates per fulfillment group with history, and refunds (Stripe refund, Stripe Tax reversal, optional restock). Shared layer: `sendEmail` and a branded email layout. SES production access confirmed. Paths are `/orders/me...` rather than the spec's `/me/orders...`. Postman: 509 checks, all passing. |
| 2026-11-10 | New `promotions` stack on dev: staff create, edit, pause/resume and archive codes, list them by state (active, scheduled, expired, paused, archived), see redemptions; public `POST /promotions/check` for the cart. Checkout quote takes `promoCode`: percent, fixed, free delivery and free shipping codes, limited by dates, minimum, items, total uses, uses per customer and first order only, applied before tax. The webhook records each use. Paths are `/promotions/admin...` rather than the spec's `/admin/promotions...` because each stack has its own base path. Postman: 442 checks, all passing. |
| 2026-11-10 | New `checkout` stack on dev: quote (pricing, fulfillment groups, Tue/Thu dates, delivery and shipping fees, delivery-area check, Stripe Tax), pay (re-price, hold stock, create the PaymentIntent), Stripe webhook (creates the order, takes the stock, records the tax transaction), payment status, and a 5-minute sweep that releases stock from abandoned payments. Tested with Stripe test cards: success, decline then retry, changed cart, abandoned payment. Postman covers guest and signed-in checkout (332 checks). Stripe sandbox connected: keys and webhook secret in SSM (`scripts/put-stripe-secrets.sh`), webhook registered. |
| 2026-11-09 | Catalog on dev: removed the Square fields, added the new product fields and the categories endpoints. Active cosmetic, cottage-food and TCS products now need ingredients on their label. |
| 2026-12-14 | Prepared for the GreenLove Farms LLC split: stale Stripe customers and payments from the old account are replaced or released instead of failing; order-email reply-to is `mail@greenlove-farms.com`; new contact form endpoint `POST /contact/messages` (emails `mail@greenlove-farms.com`, honeypot, 5 per hour per email or IP). Deployed to dev and prod. |
| 2026-12-15 | Switched dev and prod to the GreenLove Farms LLC Stripe account (restricted keys, new webhooks, payment method domains, Texas tax in live and sandbox). Postman dev: 530/531 passed; the one failure was a 5.016s first admin refund. |

---

## Decisions since the architecture doc

| Topic | Decision | Replaces |
|---|---|---|
| Payments | Stripe with the embedded Payment Element. The browser collects card details, and the server creates the PaymentIntent and sets the amount. Orders are created by the `payment_intent.succeeded` webhook. | Square Web Payments SDK |
| Sales tax | Stripe Tax: calculated in the quote, recorded when payment succeeds, reversed on refund. Food and juice are sold locally (Houston-area rates). Body care ships nationwide and uses each state's rules. | Rates kept in `settings` |
| Search | MongoDB Atlas Search (`q` on products, plus a suggestions endpoint). | Not planned before |
| Promo codes | `promotions` and `promotionRedemptions` collections, managed in an admin area. The server decides whether a code applies. | Not planned before |
| Launch range | Body care only. These are `STOCKED` products that can ship anywhere in the U.S. | |
| Runtime | Node.js 24 | Node.js 20 |

---

## Roadmap

### Phase 1: online store (body-care launch)

Backend items, roughly in order. The full list with details is in the frontend's `ecommerce-spec.md`, section 10.

| Item | Stack | Status |
|---|---|---|
| Cognito accounts, `/me`, admin roles | auth | ✅ |
| Product reads, staff product management, inventory, image upload signing | catalog | ✅ |
| Carts, merge on login, views, watchlist | carts | ✅ |
| Remove the Square fields from products | catalog | ✅ dev and prod |
| Order payment info (`orders.payment`: PaymentIntent, card brand and last 4) | checkout | ✅ dev and prod |
| Saved cards at launch: `customers.stripeCustomerId`, `POST /checkout/me/customer-session` for the Payment Element, `GET/DELETE /checkout/me/payment-methods` | checkout | ✅ dev and prod |
| New product fields: `searchTerms`, `shortDescription`, `label` (ingredients, allergens, statement), `storage`, `featuredRank`, `badges`; `netWeight` on each size | catalog | ✅ dev and prod |
| `GET /categories`, plus staff `GET /admin/categories` and `PUT /admin/categories/{slug}` | catalog | ✅ dev and prod |
| Product filters and sort: `q` (Atlas Search), `sort`, price range, delivery methods, `inStock` | catalog | ✅ dev and prod |
| `GET /products/suggest?q=` | catalog | ✅ dev and prod |
| Public availability for each product: stock status, how many are left, next delivery or pickup date and its order-by time, days to ship | catalog | ✅ dev and prod |
| ZIP check (`zip=`) and "ready by" filter (`readyBy=`) | catalog | ⬜ deferred: ZIP needs a delivery-area lookup; "ready by" matters once grown and made-to-order products are sold (Phase 2) |
| Recently viewed: `GET /carts/{cartId}/views`, `GET /me/views` (`limit`, `exclude`); a guest's views move to the account when the cart merges at login | carts | ✅ dev and prod |
| Saved addresses: `GET/POST /me/addresses`, `PUT/DELETE /me/addresses/{id}`, with ids and one default address | auth | ✅ dev and prod |
| **Checkout:** quote, pay (create the PaymentIntent), Stripe webhook, status | checkout (new) | ✅ dev and prod |
| **Stripe Tax** in the quote and recorded on payment | checkout | ✅ dev and prod (collects $0 until a state is registered) |
| Stripe Tax reversal on refund | orders | ✅ dev and prod |
| Checkout settings confirmed (2026-11-11): $7.95 flat shipping; $8.95 local delivery, free from $40; delivery to 27 ZIPs within about 25 miles of the Houston farm (77070); no pickup until partner locations are set; a Stripe tax code per `taxCategory`. Change them in the `settings` document `{ _id: 'checkout' }`; defaults are in `checkout/src/lib/settings.ts`. | checkout | ✅ |
| Pickup locations: add partner stores (and the Conroe farm once built). Each needs an id in `PICKUP_LOCATION_IDS` and an entry in checkout settings `pickupLocations`. | checkout, data | ⬜ |
| **Promo codes:** collections, admin create/edit/pause, redemptions, `POST /promotions/check`, applied in the quote | promotions (new), checkout | ✅ dev and prod |
| **Orders:** `/orders/me`, guest tracking link and lookup, staff list, status changes, refunds | orders (new) | ✅ dev and prod |
| Refunds made in the Stripe Dashboard: recorded on the order with tax reversal and refund email (no restock) | checkout webhook, orders | ✅ dev and prod |
| **Emails:** order confirmation (with the guest tracking link), status updates (shipped, ready for pickup, out for delivery, cancelled), refund notices | notifications (new) | ✅ dev and prod |
| Classify every product's `regulatoryClass` | data | ⬜ |

### Phase 2: farm products

Microgreens grown to order (lead time to harvest date to delivery date), crop reservations with harvest windows, juice production slots with batch limits, and cleanse bundles.

### Phase 3: automation

Subscriptions (Microgreen Club, GreenLove Weekly, Juice Club), recurring orders and production forecasts, delivery routes, SMS updates, and QR codes for trays and batches.

### Phase 4: scale

Wholesale and restaurant standing orders, corporate juice delivery, farm-stand POS sync, and shipping automation.

---

## Still to do outside the code

- [x] Run the full Postman tests on dev: 526 checks, all passing (2026-11-11). Accounts: a dev customer and a dev admin (Gmail `+` aliases, the admin in the dev Admins group) in `.env` as `POSTMAN_TEST_*` and `POSTMAN_ADMIN_*`. Prod runs are read-only and have no test accounts yet.
- [x] Deploy the dev work to prod (2026-11-11): all stacks and indexes.
- [ ] Create the categories (at least `body-care`) with `PUT /catalog/admin/categories/{slug}`.
- [x] Add `/greenlove/prod/cloudinary-url` (done 2026-11-11).
- [ ] Change the `oars_admin_user` Atlas password (it was exposed). Dev and prod no longer use that user.
- [ ] Optionally change the `greenlove_dev_user` and `greenlove_prod_user` passwords and save the new ones with `put-parameter --overwrite`.
- [x] (Replaced 2026-12-15 by the GreenLove Farms LLC sandbox.) Stripe sandbox: keys in dev SSM, webhook registered for `https://api-dev.greenlove-farms.com/checkout/webhooks/stripe` (done 2026-11-10).
- [x] (Replaced 2026-12-15 by the GreenLove Farms LLC account.) Stripe live mode on the OarsLand account: prod webhook `we_1UacvDCjCzxkLI9AFXajbS0Y` registered for `https://api.greenlove-farms.com/checkout/webhooks/stripe` (events `payment_intent.succeeded`, `payment_intent.payment_failed`, `payment_intent.canceled`, `refund.created`); live secret key and signing secret in prod SSM (done 2026-11-11).
- [x] Stripe public business name and statement descriptor set to GreenLove Farms (2026-11-11, on the OarsLand LLC account; being replaced, see below).
- [x] Texas sales-tax registration added in live Stripe (active 2026-11-11).
- [ ] Confirm with an accountant how food, juice and cosmetics are taxed, and whether delivery fees are taxable.
- [ ] Stripe Tax's preset product category in the new live account is `txcd_10202000`, not "General - Tangible Goods" (`txcd_99999999`). Checkout sends a tax code with every line, so it isn't used, but change it under Tax → Settings so Dashboard-created charges match.
- [x] Make the first prod admin (done 2026-11-10).
- [x] SES has production access in us-east-2 (50,000 emails a day), so emails can reach any customer (checked 2026-11-10).

## Switch to the GreenLove Farms LLC Stripe account (December 2026)

GreenLove Farms LLC became its own Texas LLC on 2026-12-09, with its own Stripe account. Until now the site used OarsLand LLC's account. OarsLand keeps its account for Sustain DIY. Nothing has been sold yet, so no orders or refunds are tied to the old account.

**Done in code (deployed to dev):**
- A shopper's saved Stripe customer id is checked before use. If it isn't in the current account, a new customer replaces it (cards saved on the old account don't carry over). Saved-card lists return empty instead of failing.
- Checkouts and stock holds whose payment was made in the old account are treated as abandoned: the stock is released and a new payment starts.
- `scripts/put-stripe-secrets.sh` restarts the checkout and orders functions after saving keys, so they all use the new account at once.
- Order-email reply-to is `mail@greenlove-farms.com` (`shared-infra` parameter `ReplyTo`).
- Contact form moved here: `POST /contact/messages`, emailed to `mail@greenlove-farms.com`. **Deploy the notifications stack to prod before the website's `main` gets the new contact form.**

**Accounts:** live `acct_1UkQxZF1PmcAJ3t6`, sandbox `acct_1UkPSv2WNmAkswbe` (a separate test account). The backend uses restricted secret keys (`rk_live_`/`rk_test_`, "Full access—except sensitive operations": no payouts, transfers, card issuing or Connect). The Stripe CLI is still logged into the old OarsLand sandbox, so pass the key with `--api-key` and check which account answers.

**Steps in the new Stripe account** (done 2026-12-14/15):
- [x] Business details, bank account and identity verification.
- [x] Public details (live): name GreenLove Farms LLC, statement descriptor GREENLOVE FARMS, support email `mail@greenlove-farms.com`. The sandbox's public name still reads "GreenLove Fams LLC sandbox" (test receipts only).
- [ ] Settings → Branding: logo and colors (used on Stripe receipts).
- [x] Payment methods (live): Cards, Apple Pay, Google Pay, Link and Cash App Pay on; Affirm, Klarna, Amazon Pay, Pay by Bank and WeChat Pay turned off. Methods for other currencies (Pix, BLIK, EPS, Bancontact, MB WAY, Satispay) stay on but don't show for USD. The sandbox still has the defaults.
- [x] Payment method domains (live): `www.greenlove-farms.com` and `greenlove-farms.com`, Apple Pay, Google Pay and Link active.
- [x] Stripe Tax: live and sandbox active, Texas registration active in both. Checkout sends a tax code per product, so the account's default category doesn't matter.
- [x] Webhooks, API version `2026-09-30.endive`, events `payment_intent.succeeded`, `payment_intent.payment_failed`, `payment_intent.canceled`, `refund.created`:
  - sandbox `we_1Un0Go2WNmAkswbeeIUYUIb3` → `https://api-dev.greenlove-farms.com/checkout/webhooks/stripe`
  - live `we_1Umfw3F1PmcAJ3t6zm7DEuvM` → `https://api.greenlove-farms.com/checkout/webhooks/stripe`
- [x] All six `STRIPE_*` values in `.env` are from the new accounts.

**Switch over:**
- [x] Dev (2026-12-15): keys saved with `put-stripe-secrets.sh dev`; website `nuxt.config.ts` sandbox default updated. Postman dev: 530/531 passed (test-card payment, webhook-created order, refunds); the one failure was a 5.016s response on the first admin refund.
- [x] Prod (2026-12-15): backend deployed; keys saved with `put-stripe-secrets.sh prod`; Amplify `NUXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` set to the new `pk_live_` and the site redeployed (job 15).
- [ ] Place one live order with a real card, then refund it from the admin area.
- [ ] In the OarsLand Stripe account, delete the two webhook endpoints that point at `api-dev` and `api.greenlove-farms.com`.
- [ ] Remove the commented-out `STRIPE_PROD_SECRET_KEY_OARSLAND_OLD` line from `.env`.

**Sustain DIY:** the multi-store plan assumes one Stripe account for both stores. Once Sustain DIY sells, Stripe keys and webhooks need to be per store (OarsLand's account for Sustain DIY).

## Suggested hardening

These aren't required, but they'd prevent a repeat of the prod sign-up failure:

- If the post-confirmation trigger can't reach the database, it should log the error and still let the sign-up finish.
- `/me` and the carts stack should create a missing customer record when they need one.
- Use a shorter MongoDB connection timeout so a bad connection fails fast with a clear error.

---

## How to run things

```bash
# Deploy (on this Mac the profile isn't the one in samconfig.toml, so pass it)
AWS_PROFILE=jmplutouser2 ./deploy.sh dev
AWS_PROFILE=jmplutouser2 ./deploy.sh prod catalog carts

# Run a local tool against a database. Prod asks you to type "prod" first.
./scripts/with-db.sh dev  -- npm --prefix auth run indexes
./scripts/with-db.sh prod -- npm --prefix auth run indexes
```

- Deployed functions never read `.env`. They get their database from SSM and from `MongoDbName` in each stack's `samconfig.toml`.
- `.env` is for local tools only. It points at dev, and the prod lines stay commented out.
- If a sign-up confirmation fails on prod, check the CloudWatch log group `/aws/lambda/greenlove-auth-prod-post-confirmation` first.
