# CTrade

CTrade is a Team Fortress 2 item marketplace. Buyers shop a catalog and pay with site balance, Mann Co. keys, card, PayPal, Cash App, Afterpay, or crypto. Sellers deposit items onto trade bots, set prices, and withdraw earnings to PayPal or crypto.

The website, the seller HTTP API, payment webhooks, and scheduled jobs are one [Next.js](https://nextjs.org) application. MongoDB is the ledger. Steam trade offers are sent by separate bot processes, which call back into this app when a deposit or withdrawal finishes.

People log in with Steam. A seller verifies their identity and adds a payout method before listing. Every item has a page for its SKU, and copies with spells, paints, or other unusual attributes are shown as distinct listings. Seller profiles include that seller's shop. Search filters items the way backpack.tf does and sorts by price or relevance. The landing page introduces the site and shows commonly purchased items. Settings hold the trade URL, email, and related account data.

## Disclaimer

The original CTrade is shut down. Anyone can use this repository for inspiration, or for help constructing or improving their own site. See [Worth studying](#worth-studying).

With the source code public, reusing all or large parts of this code 1:1 is insecure. Please don't.

### Moving on

Looking for a new place to buy keys? Check out our new website at [tf2keys.net](https://tf2keys.net) (crypto only)! Specially tailored for buying and selling keys at great prices.

Thank you for your support along the way! All the best, Brom127.

## Repository map

`@/*` points at `app/*`.

| Path | What lives there |
| --- | --- |
| `app/(root)/` | Marketplace pages: home, search, item, cart, checkout, fund, sell, dashboard, history, settings, support, profiles, and moderator tools. |
| `app/api/` | Seller API. Callers authenticate with an API key. OpenAPI comments in these routes are compiled to `public/openapi.json` on build. |
| `app/api/private/` | Browser session routes, bot callbacks, payment webhooks, and cron routes. |
| `app/api/controllers/` | Shared procedures for sales, listings, prices, and users. The site and the seller API both call these. |
| `app/lib/server/` | Auth, payments, email, receipts, images, account checks, discounts. |
| `app/lib/client/` | Cart math, the browser fetch helper, notifications. |
| `app/lib/shared/` and `app/types/` | Money helpers and Valibot schemas. The same schema validates a request body and types the UI. |
| `app/mongo/` | One file per collection. Models own their queries and a large share of the business rules. |
| `app/item/` | TF2 item identity: schema data, enums, and parsers. |
| `app/resources/bots.ts` | Bot Steam IDs, trade URLs, and hosts for development and production. |
| `app/api/config.ts` | Fees, time windows, page sizes, and risk thresholds. |

## How a purchase moves

`constructSales` in `app/api/controllers/sale.ts` is the front door for both the checkout page and `POST /api/buy`. It loads the requested copies (`getSpecificItems`) or the cheapest matching SKUs (`getGenericItems`). A listing is eligible when its price is at or below the price the buyer expected.

```mermaid
flowchart TD
  cart[Cart or API buy] --> construct[constructSales]
  construct --> method{Payment method}
  method -->|balance or keys| txn[Mongo transaction]
  method -->|card, PayPal, crypto, Cash App, Afterpay| pending[Insert PendingSale and mark copies pending]
  pending --> provider[Provider checkout]
  provider --> done[Webhook or PayPal return page]
  txn --> transfer[transferItems]
  done --> transfer
  transfer --> post[postSale: prices, notifications, promos]
  post --> withdraw[Buyer withdraws by trade offer]
```

Balance and key checkouts skip `PendingSale` and run inside `mongoose.startSession().withTransaction`. Other methods insert a `PendingSale`, mark the copies pending (their listed price is stored and `cents` is set to 0 so they leave the catalog), then hand off to the provider through `initThirdPartyPayment`.

Stripe completion arrives at `app/api/private/service/order-update`. PayPal completion runs when the buyer returns to `app/(root)/checkout/done/[order_id]`. Crypto completion arrives at `app/api/private/service/uniwire-update`. Each of those calls `transferItems`, which writes a `Sale`, moves ownership of the copies, takes the buyer's balance portion, and credits the sellers. `postSale` in `app/lib/server/sale.ts` refreshes lowest prices, sends notifications, and records one-time promo codes.

The buyer then requests a trade. `withdrawItems` posts to the bot that holds the items. The bot calls `app/api/private/service/withdraw` or `offer` when the offer is sent or accepted. Key-for-item checkout sends that trade immediately. Abandoned checkouts are released by the expire cron.

Sale status values are documented on `SaleStatus` in `app/types/sales.ts`. The ones that matter while reading the code:

| Status | Meaning |
| --- | --- |
| `open` | Waiting for payment. Balance checkouts skip this. |
| `review` | Held for a person to look at. See [fraud checks](#fraud-checks-and-order-review). |
| `trade_sent` | Key order: the trade is out, waiting for the buyer to accept. |
| `ready` | Paid, waiting for the buyer to withdraw. |
| `delivered` | Trade sent, or the items are in the buyer's site inventory. |

## Inventory and items

Two collections split "a copy someone owns" from "a product in the catalog."

- `MongoItem` is one physical copy: owner `steam_id`, `bot_id`, embedded traits, price in `cents`, and an optional `pending` flag. `item.id` is unique.
- `OverviewItem` is one card per SKU: display name, lowest price, and the text used by search. `regetLowestPrice` runs after a sale or a price edit.

`app/item/server/Item.ts` is the domain object, a modified version of `@peleicht/tf2-item-parser` Three parsers produce the same `ItemTraits` shape:

- `parsers/SKUItem.ts` reads a backpack-style SKU (`5021;6`, unusual prefixes, wear, killstreak, spells).
- `parsers/NameItem.ts` reads a display name.
- `parsers/EconItem.ts` reads a Steam economy item from a deposit.

Schema JSON and name maps live in `app/item/server/data/`. Enums for quality, wear, paints, spells, and unusual effects live in `app/item/shared/enums/`.

Prices are integer cents everywhere. `formatCentsToDollar` and the fee helpers in `app/lib/shared/util.ts` are the display side of that.

## Money

`User.getFee` in `app/mongo/User.ts` returns `SELLER_FEE` (6%) from `app/api/config.ts`. A seller with an API key pays 7%. A `fixed_fee` on the user replaces both. The seller API can change a price at most once per `MAX_PRICE_UPDATE_FREQUENCY` (6 hours). `POST /api/buy` will not purchase a listing whose price changed in the last hour (`BUY_WAIT_TIME_AFTER_PRICE_UPDATE`), except keys.

Seller balance is `User.balance`, also in cents. `app/lib/server/payments/payouts.ts` creates a `Payout` (`paypal` or `crypto`) and the hourly payout cron sends the batch. PayPal payouts go out through PayPal. Crypto payouts are quoted on Kraken and sent as USDC or ETH on Base through Coinbase. Other crons move treasury funds between Stripe, PayPal, Kraken, and Coinbase. Receipts and payout reports are PDFs built with pdfmake in `app/lib/server/receipts/`.

`initThirdPartyPayment` and `cancelOrRefundThirdPartyPayment` in `app/lib/server/payments/index.ts` are the only switch most callers need. Stripe, PayPal, and Uniwire each have a class next to that file.

## Authentication

Steam OpenID is handled in `app/lib/server/auth/steam_auth.ts`. The callback signs the user's profile with `jsonwebtoken` and sets a session cookie. `JWT_EXPIRE_TIME` is 31 days.

`app/lib/server/auth/jwt_auth.ts` documents which helper to call:

| Helper | Used from | On failure |
| --- | --- | --- |
| `validateJWT` | API routes that need a fresh user | Throws a `NextResponse` |
| `validateJWTSC` | Server components and server actions | Returns `undefined` |
| `validateJWTUserless` | API routes that only need `steam_id` | Throws a `NextResponse` |
| `validateJWTUserlessSC` | Server components that only need `steam_id` | Returns `undefined` |

Seller API routes call `validateAPIKey`. Keys are random UUIDs stored as a short prefix plus a hash. Bot callbacks call `botAuth` (`BOT_SECRET`, and an IP allowlist in production). Cron routes call `cronAuth` (`CRON_SECRET`).

Roles are `USER`, `SELLER`, `MODERATOR`, and `ADMIN` (`app/types/enums/ERoles.ts`). Bans are separate and narrow: login, buying, selling, API, support, withdraw, payout (`app/types/enums/EBans.ts`).

## Scheduled work

`vercel.json` is the list. Each entry hits a thin route under `app/api/private/service/crons/` that calls one function. The jobs that explain the rest of the system:

- **expire** (every 10 minutes) releases abandoned checkouts.
- **unset-old-pending-items** clears copies left pending after a checkout or withdrawal that never finished.
- **payout** and **automatic-payout** send seller withdrawals.
- **ban-expire** and **email-confirmation-expire** drop timed records.
- **stripe-bank-transfer**, **paypal-bank-transfers**, and **kraken-coinbase-transfer** move treasury balances between providers.

## Running locally

Mongo has to be a replica set. Checkout uses multi-document transactions.

```bash
docker compose up -d
npm install
npm run dev
```

`docker-compose.yml` publishes Mongo on port `27027` with root user `CTrade` and password `ctrade`. Set `DB_CONNECTION_STRING` to that instance and database name `CTrade`.

Every variable the app reads is declared in `environment.d.ts`. For a local UI against your own database, the ones that come up first are:

| Variable | Used for |
| --- | --- |
| `DB_CONNECTION_STRING` | MongoDB |
| `STEAM_API_KEY` | OpenID profile data, schema, and the account checks below |
| `JWT_SECRET` | Session tokens |
| `NEXT_PUBLIC_DOMAIN` | Public site host |
| `NEXT_PUBLIC_USE_HTTPS` | `0` or `1` |
| `BOT_SECRET`, `BOT_IPS` | Bot callbacks |
| `CRON_SECRET` | Scheduled routes |
| `BP_API_KEY` | backpack.tf lookups in the account check |

Payment, email, Kraken, and Coinbase variables can stay unset until you exercise that path. `MAINTENANCE=1` makes authenticated routes answer with 503. `WHITELIST_ENABLED=1` limits sign-in to `Whitelist` documents. `NEXT_PUBLIC_LOGINS_DISABLED=1` turns logins off in the UI.

`npm run build` regenerates the OpenAPI document before `next build`. `npm run swagger` regenerates it on its own. The spec is served from the API docs page.

## Worth studying

These pieces are reasonably self-contained. A similar marketplace, or any site that takes Steam-economy payments, can lift the idea without taking the rest of the codebase with it.

### Fraud checks and order review

Chargeback-prone payments (card and PayPal) can be parked in `review` instead of being delivered immediately. Two scores are added together, and the order is held when the total is above `MAX_RISK_SCORE` (3). Moderators, and buyers whose historical fees already cover the order, skip the hold.

**Profile score.** `doProfileCheck` in `app/lib/server/account_checks.ts` fetches Steam and backpack.tf in parallel: past names, Steam level, TF2 and total playtime, backpack.tf inventory value and trust, achievement count, profile age and privacy, and friend count. Each signal adds or subtracts a small integer, and the function keeps the reasons on `good` and `bad` objects so a moderator can see why a score moved. Examples of the rules:

- A backpack.tf ban adds 4, and a ban reason containing "scam", "alt", or "fence" adds 6 more. That ban is also stored as `EBans.BACKPACK`.
- Steam level 0–1 adds 2. Level 100 or higher subtracts 3.
- No TF2 playtime, a private profile, a default avatar, an account younger than a week, or a friend list of two or fewer each add points.
- A large backpack.tf inventory and positive backpack.tf trust subtract points.
- Names that match a short list of known scammer patterns (`BS #`, `BOT DEPOSIT`, `DATABASE`) add 4.
- If three or more of the upstream calls fail, the check returns nothing and the user keeps `DEFAULT_RISK_SCORE` (4) rather than a score built from missing data.

Users are rechecked on `RISK_CHECK_FREQUENCY` (30 days) via `User.doRiskCheckIfNecessary`.

**Order score.** `PendingSale.shouldHoldForReview` and `makeSaleRiskRating` in `app/mongo/PendingSale.ts` score the payment itself:

- Stripe's charge risk score is scaled into the same integer. A successful 3-D Secure authentication subtracts 3.
- PayPal starts at +1, and an unverified PayPal account adds 2. A PayPal email the site has already confirmed subtracts 4. Accounts created in the last two hours add 1.
- Buying site balance, or an order above `CHECK_EXPENSIVE_RISK_SCORE_CENTS` ($50), adds points.
- If the payer name matches a verified identity check, the score drops by 10. A mismatch adds 2.
- Volume already completed in the last day adds 1 per `EXTRA_RISK_SCORE_PER_RECENT_BUY_CENTS` ($500). Checkout attempts add 1 per `EXTRA_RISK_SCORE_PER_RECENT_CHECKOUTS` (3). Any other order of this buyer already in `review` adds 10, so a held order holds the next one too.

The profile score and the order score are stored on the user and on the sale. The moderator tools read those `good` and `bad` breakdowns. The useful pattern is the split: a slow, cacheable reputation for the person, plus a cheap score for this payment, summed against one threshold.

### Steam login

Sign-in is Steam OpenID, wrapped by `steam-signin` in `app/lib/server/auth/steam_auth.ts`. `GET /api/private/user/auth` sends the browser to Steam. Steam returns to `app/api/private/user/auth/callback`, which checks the OpenID assertion and reads the 64-bit Steam ID.

The callback loads that user or creates one, refreshes the persona name and avatar from Steam, and refuses the login when logins are disabled, the whitelist is on and the account is absent, or the account has a login ban. It then signs `toPersonalUserInfo()` into a JWT (`JWT_EXPIRE_TIME`, 31 days) and stores it in an httpOnly `jwt` cookie.

### Item identity as a module

`app/item/` turns three outside formats into one `ItemTraits` object, then uses that object for storage, search, and display. SKU grammar does not leak into Mongo aggregations. Enums and schema JSON are data, so adding a paint or an unusual effect is a data change. `OverviewItem` being a separate read model means the catalog page does not scan every copy to find the lowest price.

### Paint and spell images
Pretty paint and spell icon images live in `/public`, if you ever find yourself in need.

# License

MIT
