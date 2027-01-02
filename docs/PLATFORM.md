# The Hard Graft platform: accounts, licences and the backend

The database behind free accounts, paid game licences, the wallet (cash and lives), promo codes, the store and payments, the forum and the admin dashboard. The plan and the audit behind it are in `docs/PLATFORM_PLAN.md`; this file says what's built and how it works.

**Stage 1 (this PR) is the database only.** Nothing on the website or in the game uses it yet. The migrations, their rules and the tests pass on an embedded Postgres, and all seven are applied to the Hard Graft Supabase project (20 Dec 2026), checked there and run past Supabase's security advisor (below).

## What's built, what's waiting, what's to come

| Part | State |
|---|---|
| Database schema, Row Level Security, all the functions below | **Built and tested** (`supabase/migrations`, `tests/platformDb.test.ts`, 49 checks) |
| Supabase project | **Created; migrations 1–8 applied** (20 Dec 2026). **Two migrations are merged but not applied yet** (`20261220001000_admin_access.sql`, `20261220000900_game_spend.sql`), and the Site URL is still localhost: work through CLAUDE.md's FIRST PRIORITY checklist |
| Sign up, log in, forgotten password, account page, licence activation | **Built** (stage 2): `website/src/pages/account.ts`, `website/src/lib/auth.ts`. Needs Confirm email on and the redirect URLs set in Supabase (below) |
| `/admin` dashboard | **Built** (stage 3): `website/src/pages/admin.ts` |
| Store checkout and the Stripe webhook | **Built** (stage 4): `api/checkout.js`, `api/stripe-webhook.js`, the Store page. Off until payments are switched on |
| Forum on real accounts | **Built** (stage 5): `website/src/community/live.ts`, switched on by `FORUM_LIVE` in `website/src/config.ts` |
| Game sign-in, `/play` gate, game API | **Built** (stage 6): `middleware.js`, `api/game/*`, `src/platform/account.ts`, migration 9 (`game_spend`). The gate is **off** until `GAME_PAYWALL=true` in Vercel |
| Cash and lives in gameplay, online saves | Game work, not started: the game still saves in the browser |
| Real payments | **Off.** Needs a Stripe account, Vercel environment variables and both switches on (Turning payments on, below) |

## Setting up Supabase (once)

1. Create a project at supabase.com (the free tier is fine to start). Region: London (`eu-west-2`).
2. Apply the migrations in order. Either:
   - with the Supabase CLI: `npx supabase link --project-ref <ref>` then `npx supabase db push`; or
   - in the dashboard's SQL editor: paste each file from `supabase/migrations/` in name order and run it.
3. Authentication → Providers → Email: on, with **Confirm email** on (licences and admin rights wait for a verified email).
4. Authentication → URL configuration: Site URL `https://hardgraftuk.co.uk`, plus the redirect URLs stage 2 lists.
5. Project Settings → API: the project URL and the `anon` key are public and go in the website's config (stage 2). The `service_role` key is secret: it goes only into Vercel's environment variables (Project → Settings → Environment Variables, as `SUPABASE_SERVICE_ROLE_KEY`), never into the repo, the website, the game or a chat.

## Accounts on the website (stage 2)

- **Pages:** `/signup`, `/login`, `/forgot`, `/reset`, `/account`, `/activate` (`website/src/pages/account.ts`). The bar shows Log in and Sign up, or your username once you're logged in; `/join` goes to `/signup`.
- **Client:** `website/src/lib/auth.ts` calls Supabase Auth (`/auth/v1`) and the database's functions (`/rest/v1/rpc`) with `fetch`. The URL and publishable key are in `website/src/config.ts`: both are public by design. The session is kept in localStorage (`hg.site.auth`) and refreshed before it runs out.
- **Asking for an account** (`website/src/lib/join.ts`, `website/src/pages/join.ts`): the pop-up (once a visitor's had a look round, then every 30 minutes and on later visits until they're a member; nine messages in turn, `INVITES`; never over a form, a film or another dialog, nor on the account pages), the band on every page, and `playHref`, which sends Play to `/signup?next=/play` for someone new, `/login?next=/play` for a browser that's had an account, and `/play` once logged in. It assumes the gate wants an account: if `GAME_OPEN=true` is ever set, change `playHref` to match. Kept in the browser only: `hg.site.member` and `hg.site.joinAsked`.
- **Played or not** (`website/src/lib/played.ts`): the strip and Your account's message say different things to somebody who's played the 2D game. It's `played` in the account's user metadata, set by the game at its first save (`src/platform/played.ts`), or a save in this browser. People can edit their own metadata, so it only ever picks words.
- **The message on Your account** (`website/src/pages/nudge.ts`): the game for an account without it, cash and lives for one with it. Its buttons are the Store's own (`buyButton`), and it shows only what `products` has on sale.
- **Sign up** checks the username with `check_username`, then signs up with it in the account's metadata (the database checks it again). A licence code typed at sign-up is held for the new account (`claim_licence_at_signup`, migration 8: only an account made in the last 30 minutes whose email isn't verified) and becomes theirs when they verify. A promo code typed at sign-up is kept in the browser and used at their first log-in after verifying.
- **Email links** come back with the session in the address's fragment; `auth.init` reads it before the router starts and takes it out of the address bar. Verification lands on `/account`, password reset on `/reset`.
- **Needed in Supabase** (Authentication → URL Configuration): Site URL `https://hardgraftuk.co.uk`, and Redirect URLs `https://hardgraftuk.co.uk/**`, `https://www.hardgraftuk.co.uk/**`, `https://street-fight-uk.vercel.app/**` plus `https://street-fight-uk-*-bettyadams9292-4991.vercel.app/**` for preview deployments. Without these, email links go to the Site URL (Supabase's default is `http://localhost:3000`, which is what sign-ups hit on 20 Dec).
- **Not yet:** the game doesn't ask for an account yet (stage 6).

## The control centre (`/admin`)

`website/src/pages/admin.ts`, styled by `website/static/css/admin.css`. Admins reach it from the **Control centre** button in the site's header and the card at the top of **Your account** (`website/src/lib/staff.ts` asks `is_admin()` once per log-in); nobody else sees either. Anyone who isn't an admin gets a plain "Nothing here"; every function behind it checks for an admin anyway.

**Graft Link** (`/admin/team`, `website/src/pages/graftLink.ts`) is the team's board: who's working with Claude, whose Claude is waiting on them, and whether Unity's open, building or broken. Each PC reports to its own relay (a separate Supabase project, allowed in `connect-src` in `vercel.json`). The page needs an admin account and the board's key, typed in once per device. Never commit a Graft Link key: this repo is public.

It's a deck of sections down the left (a dock along the bottom on phones). Every change opens a sheet from the side (from the bottom on phones) that says in plain words what will happen, shows the result before it's made (balance now and after, the button saying exactly what it does: "Give BevO £500"), and asks why, with reasons to tap. Choices are cards with a line on what each means, never bare dropdowns.

- **Deck** (`/admin`): live numbers (players, owners, codes ready, cash in wallets, suspended), a tile for each section with its count, quick actions, and a live feed of new players, activations, wallet changes and orders.
- **Traffic** (`/admin/traffic`): who's on the site and in the game now, and visits, pages, games started, top pages, where people came from and their devices over 24 hours, 7 days or 30 days (Traffic, below).
- **Players** (`/admin/players`, also `/admin/accounts`): search as you type, filters (own the game, free, suspended, admins and mods, not verified), each player a card. A player's page (`/admin/players/<id>`): who they are, cash, lives and licence, then what you can do: give or take cash, give or take lives (never below zero), give them the game (a gift, an existing player, testing only) or take it back, suspend or lift it, roles (moderator, admin; you can't drop your own admin), copy the account ID; and their history as a timeline (cash and lives, orders, promo codes, admin changes).
- **Licences** (`/admin/licences`): make 1 to 1,000 codes (shown once, copy each or all, download as a file; only fingerprints are stored), find licences by code, owner or status, see a licence's history, take one back or cancel it.
- **Promo codes** (`/admin/promos`): create a code (or have one made up) that gives cash, lives, a store discount and/or an unlock, when it runs, how many uses in all and per player, and whether it's on now; each code is a card with an on/off switch and a usage bar; recent uses.
- **Store** (`/admin/store`, also `/admin/orders`): whether payments are on and what's needed to switch them on, takings, orders and Stripe's messages.
- **Forum** (`/admin/forum`): open reports with the post and why it was flagged: take it down (`mod_remove_post`) or leave it up and close the report (`mod_resolve_report`, migration 10).
- **Give a pack** (on a player's page): any Store pack, or the game, free. The packs come from `website/src/data/store.ts`, extras included; it uses `admin_adjust_wallet` and `admin_issue_licence`, the pack's name goes in the reason, and no order is made.
- **Audit log** (`/admin/audit`): every change, filterable, written as "Decca: changed a wallet", with the reason and what changed from and to.

### Traffic

Migration 13 (`20261224000100_traffic.sql`); until it's applied the page says it needs a database update and nothing is counted.

- **Counting.** `website/src/lib/traffic.ts` and, on `/play`, `src/platform/traffic.ts` call `traffic_ping` when a page opens and every 45 seconds while it's showing. Only on the live addresses (`TRAFFIC_HOSTS`), so previews and local copies don't count. Staff, the admin pages, automated browsers and anyone whose browser sends Do Not Track or Global Privacy Control are left out.
- **What's kept:** the page's path, the linking site's name, phone / tablet / computer, and logged in or not. No account, IP address or browser, and no cookie or anything else stored on the device: the visit id is a random number in the open page's memory. Deleted after 90 days (a new visit now and then clears them).
- **What the numbers mean.** A visit is one stay, not one person: coming back later, or a second tab, counts again. A reload, or coming back from the game, doesn't. On now means seen in the last two minutes. Changes compare with the same length of time just before, once there's enough history.
- **Limits.** Anyone can call a visitor counter, so treat the numbers as a guide. `traffic_ping` ignores badly formed values and stops at 3,000 new visits or 20,000 pages an hour; raise those in a migration if the site gets that busy.
- `admin_traffic(range)` gives the page its numbers, to admins only; the two tables can't be read through the API at all.

## Administrators (Decca and leeko)

No passwords or accounts are made for anyone. Admin rights come from an allow-list of exact email addresses, and only once that email is verified:

1. In the SQL editor, as the project owner:
   ```sql
   insert into public.admin_allowlist (email, username) values
     ('<decca's email, lower case>', 'Decca'),
     ('<leeko's email, lower case>', 'leeko');
   ```
2. Each signs up on the site with that email and that username (`Decca` and `leeko` are reserved names; only the allow-listed email can take them), then clicks the verification link.
3. The verification makes them admins (`on_email_verified`), and the audit log records `role.bootstrap`.

Order doesn't matter (migration 10): adding an email to the allow-list makes an account that's already verified an admin straight away, and applying migration 10 makes admins of any allow-listed accounts that were missed. Before it, an account verified before its email was allow-listed never got the role, and `/admin` said Not found to it.

Nobody can add themselves: the allow-list and `user_roles` can't be read or written through the API, and usernames grant nothing. Admins can appoint moderators and other admins (`admin_set_role`), but can't suspend themselves or remove their own admin role.

## How it's secured

- **Row Level Security on every table.** People read their own rows (profile, wallet, transactions, orders, redemptions); admins read everything through the `admin_*` functions.
- **Nothing is written directly.** Visitors and members can insert, update or delete in no table, except a member's own `profiles.avatar_url`. Every change goes through a `security definer` function that checks the caller (`auth.uid()`), their role and their account status, does the work in one transaction, and writes the audit log.
- **Functions are closed by default.** The first migration stops Supabase and Postgres granting new functions to everyone; each function the API may call is granted by name. `tests/platformDb.test.ts` holds the exact list for visitors and for members, so a new one has to be added on purpose.
- **No asking about other people.** The checks that take an account id (`is_active(uid)`, `has_game_access(uid)` and so on) are internal; the API only has the forms that answer about the caller.
- **Server-only functions** (`reserve_licence_for_signup`, `create_order`, `fulfil_order`, `fail_order`, `refund_order`, `release_lapsed_reservations`) are granted to `service_role` alone: the server's secret key.
- **Append-only history.** `audit_logs`, `license_redemptions`, `wallet_transactions`, `promotional_code_redemptions` and `store_transactions` refuse updates and deletes, even from the service role. Licences and orders are never deleted.
- **Suspended accounts** keep reading but lose game access, can't redeem anything and can't post: every write function checks `is_active`, so the restriction holds however the request is made.
- **Rate limits.** 10 wrong licence or promo codes an hour per account (`code_attempts`); 10 forum posts per 10 minutes. Supabase Auth has its own limits on sign-up, log-in and password resets (Authentication → Rate Limits).

## Tables

| Table | What's in it |
|---|---|
| `profiles` | One per account: username (unique ignoring case, 3–20 letters, digits or `_`), status (`active` or `suspended`), avatar, created and last log-in. No email (that stays in `auth.users`). |
| `user_roles` | `admin` or `moderator`. No row: an ordinary member. |
| `admin_allowlist` | The emails allowed to become admins. |
| `reserved_usernames` | Names nobody can take (admin, staff, hardgraft, calilabs, decca, leeko…). |
| `audit_logs` | Who did what to whom, before and after, why, when. |
| `app_settings` | `payments_enabled` (false). Read only through `payments_enabled()` since migration 11 (the table itself is closed to the API). |
| `game_licenses` | Each licence: SHA-256 of its code, its last four characters, status, source, owner, reservation, batch, issuer, order, dates. |
| `license_redemptions` | Every step of every licence: created, reserved, released, redeemed, revoked. |
| `code_attempts` | Licence and promo codes typed, right or wrong (no codes kept), for the rate limit. |
| `wallets` | Cash and lives per account; never below zero. |
| `wallet_transactions` | Every movement: amount, balance before and after, kind, reason, source, idempotency key, who did it. |
| `account_rewards` | Unlocks and one-offs that aren't cash or lives. |
| `promotional_codes`, `promotional_code_redemptions` | Codes and who used them. |
| `traffic_visits`, `traffic_views` | Visits and the pages opened in them, for the Traffic page. Nothing says who; gone after 90 days. |
| `products`, `orders`, `payment_events`, `store_transactions` | The catalogue (all inactive, placeholder prices from `website/src/data/store.ts`; the licence unpriced), orders, every provider event by its id, and what each paid order delivered. |
| `forum_categories`, `forum_threads`, `forum_posts`, `forum_reactions`, `forum_reports` | The forum's boards (the website's, plus the Owners' Lounge), threads, posts, reactions and reports. |

Views: `profile_cards` (username, avatar, role, joined: what the forum shows) and `forum_post_view` (posts, with deleted and removed text blanked for everyone but staff).

## Licences

- **Codes:** `HG-XXXX-XXXX-XXXX-XXXX`, 16 characters from Crockford's base 32 (no I, L, O or U), 80 bits from `gen_random_bytes`. Typed codes are forgiving: any case, spaces or dashes, and I/L read as 1, O as 0.
- **Stored:** only `sha256('hardgraft-licence:' || code)` and the last four. The full code is returned once, by `admin_generate_licences` or a guest purchase, and isn't kept anywhere.
- **States:** available → (reserved) → redeemed → revoked; available or reserved → cancelled; a lapsed reservation → available. A trigger refuses anything else, refuses a change of owner, and refuses deletes, whoever is writing.
- **One per account:** a unique index on the owner of redeemed licences. A revoked licence no longer counts, so an admin can issue a new one if the revocation was a mistake.
- **Redeeming** (`redeem_licence(code)`): signed in, active, email verified, no licence already, under the rate limit. One locked row decides it: a second person racing for the same code waits for the first, then finds it gone. Answers say `invalid`, `already_redeemed`, `revoked`, `unavailable`, `already_owned`, `email_not_verified`, `account_restricted` or `rate_limited`, never whose it is.
- **At sign-up** (`reserve_licence_for_signup`, server only): the account isn't confirmed until its email is, so the code is held for the new account for 24 hours and becomes theirs when they verify. If they never verify, the hold runs out (`release_lapsed_reservations`, or the next person to type it) and the licence was never used up.
- **Admins** generate 1 to 1,000 complimentary or test licences at a time (`admin_generate_licences`; paid ones come only from verified orders), give an account the game (`admin_issue_licence`, for existing players or prizes), revoke with a reason (`admin_revoke_licence`), search by last four, whole code, owner or status (`admin_find_licences`), and read a licence's history (`admin_licence_history`).
- **Existing players:** there are no accounts yet, so nobody has been given the game. Anyone who should have it is given it with `admin_issue_licence(user, 'migration', reason)` once they've signed up.

## Wallet

- `wallet_apply` is the only way a balance changes. It locks the wallet, refuses to go below zero, writes the ledger row with the balances before and after, and does nothing the second time it sees the same idempotency key. No API role can call it.
- Admins adjust with `admin_adjust_wallet(user, 'cash' | 'lives', amount, reason)`: a reason is required, and it's in the ledger and the audit log.
- Promo codes, purchases and refunds call it with their own keys (`promo:…`, `order:…`, `refund:…`). Game rewards and spending will too, through the stage 6 API, with keys from the game so a retried request can't pay twice.
- **Not connected to gameplay.** The game's cash is still in the browser save (`save.cash`) and lives don't exist in the game yet.

## Promo codes

- Separate from licences: a promo gives cash, lives, a discount figure or an unlock key, never the game.
- Admins create and edit with `admin_save_promo` (new codes start switched off), switch on and off with `admin_set_promo_active`, and see redemptions in `promotional_code_redemptions`.
- `redeem_promo(code)` checks active, start and expiry, the total limit and the per-person limit, all on one locked row, and pays through the wallet.
- DECCA100 and LEEKO5 from the brief are only examples: no codes exist until an admin makes them.

## Store and payments

- **Off, twice over.** The database's `app_settings.payments_enabled` is false, so `create_order` refuses; and the server's `PAYMENTS_ENABLED` isn't `true`, so `/api/checkout` refuses before it reaches the database. The Store reads the database's switch: while it's off every button says Coming soon and a note says nothing can be bought.
- The flow (stage 4): the server's checkout function calls `create_order` (price from `products`, never from the browser), opens a Stripe Checkout session and records it (`attach_checkout_session`). Stripe's webhook, signature checked, calls `fulfil_order` with Stripe's event id. That function records the event once (a replay does nothing), checks the order is pending and the amount matches, marks it paid and delivers: a licence redeemed to the buyer's account, or (bought before signing up) a code for the server to email; cash or lives through the wallet; an unlock. `fail_order` marks failed or expired checkouts; `refund_order` revokes a refunded licence and takes back cash or lives as far as the balance allows, recording any shortfall.
- A success page in the browser never grants anything: only the webhook does. `/store/thanks` watches the order and says “confirming” until the database says it's paid.
- **Server functions** (Vercel, `api/`, no packages): `/api/checkout` (POST `{ product }` with the buyer's session token: signed in and verified, `create_order` with the service key, then a Stripe Checkout session with the order id in its metadata and an idempotency key) and `/api/stripe-webhook` (checks `Stripe-Signature` on the raw body, five-minute tolerance, then `planEvent` decides: paid sessions fulfil, expired or failed ones fail, full refunds and lost disputes refund, partial refunds are noted for an admin; anything else is ignored; a database error returns 500 so Stripe retries). `tests/stripe.test.ts` covers the signature check and every event, and runs `tests/purchaseFlow.ts`: the real checkout and webhook against the database, with Stripe's event sequence for a card payment and its retries.
- **One purchase, one order** (migration 12, 22 Dec 2026). Pressing Buy makes an order, but `/api/checkout` then tidies the buyer's other pending orders for that product (`pending_orders_for`): the newest whose Stripe page is still open, unpaid, at today's price is reused (the new order is cancelled and the buyer goes back to that page); the rest are closed on Stripe (`expire`) and cancelled (`cancel_order`); one already paid on Stripe is left for the webhook. A checkout that fails to open cancels its order. Prices are sent with `tax_behavior: inclusive` (Managed Payments otherwise adds VAT on top), and the webhook checks the goods' price in pounds (`paidPence`: `currency_conversion` under Adaptive Pricing, the subtotal before any tax on top). `fulfil_order` settles an order Stripe says was paid even if we'd cancelled it, never lets one payment settle two orders (`orders_payment_ref_once`), makes no second licence for an owner (the order is marked `refund_due` and the webhook refunds it, once, by Stripe's idempotency key), and takes an event again if it was refused for a curable reason (amount mismatch, unknown order). Your account and the control centre list only paid and refunded orders; the Store page in the control centre keeps the unpaid checkouts under a fold.
- **Gifts** (migration 15, 25 Dec 2026). `game-gift` is the game bought for somebody else, at the game's price: `fulfil_order` makes a licence nobody owns and keeps its code in `gift_codes`, closed to everyone; `my_gifts()` shows a buyer their own codes on Your account and after paying. The friend redeems it like any licence. The code is wiped when it's used or refunded, and a refund cancels the licence even if the friend has used it. We don't email codes: the buyer sends it. Change the game's price and change `game-gift` with it.
- **Refunds.** A full refund or a lost dispute revokes the licence or takes back the cash and lives (`refund_order`). A partial refund changes nothing by itself: it's noted against its order (`note_payment_event`) and shows in the control centre's Messages from Stripe for an admin to decide. Receipts are Stripe's (Managed Payments emails them).
- **Accounts only, for now.** Buying needs a free account, so a licence goes straight onto the buyer's account. Buying before signing up is supported by the database (it returns the code to email) but needs an email service (Resend, Postmark) wired into the webhook first.

### Turning payments on

1. A Stripe account (stripe.com), verified for UK payments. Start in **test mode**.
2. Set real prices: the `products` table in Supabase (`price_pence`, `active = true` for what's on sale) and the matching display prices in `website/src/data/store.ts` (`GAME_LICENCE.pricePence`, `PRODUCTS`).
3. In Stripe: Developers → Webhooks → Add endpoint `https://hardgraftuk.co.uk/api/stripe-webhook` with the events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`, `charge.dispute.closed`. Copy its signing secret.
4. In Vercel (Project → Settings → Environment Variables), never in the repo: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY` (test key first), `STRIPE_WEBHOOK_SECRET`, `SITE_URL` (`https://street-fight-uk.vercel.app`), and `PAYMENTS_ENABLED=true`. Redeploy.
5. In Supabase's SQL editor: `update public.app_settings set value = 'true' where key = 'payments_enabled';`
6. Buy something with Stripe's test card, check it lands on the account and in `/admin/orders`, refund it in Stripe and check it's taken back. Then switch Stripe to live keys.
7. To switch off at once: set the database switch back to 'false' (the Store and checkout stop straight away), or `PAYMENTS_ENABLED` to anything but `true`.
8. Before selling: UK consumer rules for digital content (prices with VAT, a refund policy, what happens on chargebacks) and age guidance (docs/WEBSITE.md, Store and payments).
- Orders only move forward (pending → paid → refunded, or pending → failed or cancelled), and only the service role can change them.

## The game and your account (stage 6)

The site and the game share one address (the site at `/`, the game at `/play`), so the game can use the site's login.

- **The `/play` gate** (`middleware.js`, Vercel Routing Middleware). **Off** unless `GAME_PAYWALL=true` is set in Vercel (it was on in production from 21 to 22 Dec 2026 under its old name, `GAME_GATE_ENABLED`; since 22 Dec the 2D game is free to play on a signed-in account: the gate's default `account` mode asks only that you're signed in and not suspended, `GAME_PAYWALL=true` adds a licence, `GAME_OPEN=true` turns it off). On, it guards the page and the game's code. The page (`/play` and everything under it) goes only to an account with access: the site keeps the login's token in the `hg_session` cookie (`passToGame` in `website/src/lib/auth.ts`: same lifetime as the login, refreshed with it, cleared on log-out, sent only to `/play`), and the database's own `has_game_access()` checks it. No token, a malformed one, or one the database rejects goes to `/login?next=/play`, which comes straight back to the game once logged in. An account without the game goes to `/store?need=game`. An owner also gets `hg_play`, a pass signed with a server secret (`GAME_GATE_SECRET`, else derived from the service key; HttpOnly, 24 hours), and the game's scripts (`/assets/*.js`, the worker, any `.map`) go only to a browser holding a valid one (403 otherwise), checked with no database call. Models, sounds, textures and styles stay public. If the gate's own settings are missing or the database is down (5xx, timeout) it lets a well-formed session in rather than lock everyone out; `GAME_GATE_STRICT=true` makes it refuse then instead. docs/SECURITY.md has what this does and doesn't stop.
- **The game's start-up check** (`src/platform/account.ts`, called in `src/main.ts` before play starts, on `/play` only). It reads the site's login from this browser and asks `GET /api/game/session`. When the gate is on and the answer is no, the loading screen says why (log in, get the game, or suspended) with buttons to the right page. With the gate off, no answer, or no server (`npm run dev`), the game starts as it always has.
- **The game API** (`api/game/`, Vercel functions with the service key; send the site's token as `Authorization: Bearer`):
  - `GET /api/game/session`: `{ gate, signedIn, userId, verified, owns, access, status, verdict }`, where verdict is `play`, `sign_in`, `buy` or `restricted`.
  - `GET /api/game/wallet`: cash, lives and the last 20 movements.
  - `POST /api/game/transaction`: `{ currency: 'cash' | 'lives', amount: negative, reason, key }`. Spends only, and only for an account with access. A key is the game's own id for the spend (8 to 80 of `A–Z a–z 0–9 . _ : -`, stored as `game:<key>`): sending it again returns the first answer and charges nothing. Never below zero (409 `insufficient`). The rules are checked twice: in `api/_lib/game.js` (`checkSpend`, tested in `tests/gameAccount.test.ts`) and in the database's `game_spend` (migration 9, service role only, tested in `tests/platformDb.test.ts`). The game can never add to a wallet: cash and lives come only from the store, promo codes and admins.
- `wallet()` and `spend()` in `src/platform/account.ts` are ready for the game; nothing calls them yet.
- **Still game work, not platform:** cash and lives in play, and online saves. The game still keeps its money and saves in the browser (`save.cash`, `SaveStore`). Joining them up means choosing what the wallet's cash is in the game (a separate "online cash", or the save's own) and what a life does. That's a design decision for Leeko.
- **Switching the gate on** (the owner, when licences are being handed out): set `GAME_PAYWALL=true` and `SUPABASE_ANON_KEY` (the publishable key, as in `website/src/config.ts`) in Vercel, alongside `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, then redeploy. Set `GAME_GATE_SECRET` too (a long random string) so passes don't depend on the service key. While the repository is public, anyone can still run their own copy of the game (docs/PLATFORM_PLAN.md, Audit 1; docs/SECURITY.md).

## Forum

- Visitors read the public boards. Members who are active and verified post and reply, edit and delete their own posts, react and report. The Owners' Lounge (`owners_only`) is read and written only by accounts that own the game. The staff-only boards (announcements, development updates, patch notes, events, server news) take new threads from moderators and admins only.
- Moderators and admins pin, lock and remove (`mod_thread`, `mod_remove_post`), each logged. Removed and deleted posts keep their row; their text is blanked for everyone but staff.
- **On the website (stage 5).** `LiveStore` (`website/src/community/live.ts`) is the forum on these tables. It reads `forum_threads`, `forum_post_view`, `forum_reactions` and `profile_cards` with the visitor's own session, so Row Level Security decides what they see, and every write is one of the functions above; it decides nothing itself. Lists come from what's been fetched so far and refresh in the background (`changed` redraws the page); a board fetches its latest 60 threads with their posts. The database's refusals are said in plain words (`forumMessage`): verify your email, suspended, too many posts, staff-only board, locked thread.
- Signing in is the account log-in (`/login?next=` back to the page); `/join` goes to `/signup`. Unverified and suspended accounts read and are told why they can't post. The Owners' Lounge shows only to owners and staff. The welcome, rules and news threads are written in the site (`seed(true)`) and locked.
- `FORUM_LIVE = false` puts back the in-browser preview (nothing leaves the device). The preview's old posts aren't moved across.
- **Later:** once boards run to thousands of posts, a summary view (first and last post, counts) should replace the posts in the list fetch.

## Functions the API can call

Visitors: `traffic_ping`, `check_username`, `payments_enabled`, `has_game_access()`, `is_admin()`, `is_staff()`, `can_read_category(board)`, `has_role` (used by `profile_cards`). `is_admin()` and `is_staff()` only answer about the caller, so for a visitor they are always false; the store's and forum's read rules call them (migration 6).

Members, as well: `my_entitlement`, `redeem_licence`, `redeem_promo`, `is_admin()`, `is_active()`, the `forum_*` functions, and the `mod_*` and `admin_*` functions, which refuse anyone who isn't staff or an admin.

## Testing

`npx tsx tests/platformDb.test.ts` (also in `npm test`) builds the whole database in an embedded Postgres ([PGlite](https://pglite.dev), a dev dependency), with a stand-in for Supabase's `auth` schema and its `anon`, `authenticated` and `service_role` roles and default grants, then tries every rule as the caller who'd use it and as one who shouldn't (`tests/platform/db.ts`). No Supabase project or credentials are needed, so it runs in CI.

What it doesn't cover:
- **Supabase Auth itself** (passwords, email links, sessions): users are made by inserting into `auth.users`, which fires the same triggers. Stage 2 tests the sign-up flow against a real project.
- **Two requests at once.** PGlite is a single connection, so the race test checks the loser's answer, not true overlap. The guarantee is Postgres's row lock (`select … for update` before the status check) in `redeem_licence`, `reserve_licence_for_signup`, `redeem_promo`, `wallet_apply` and `fulfil_order`.
- **Applied to the real project** on 20 Dec 2026 with the Supabase connector. Checked there: every table has RLS, visitors can call exactly the 7 functions above and members 33, the API can write no table but a member's own avatar, payments are off, and a visitor reads the store and the boards without errors. That last check found the bug migration 6 fixes; the test now covers it.

## Supabase's advisor (20 Dec 2026)

- **Security, left as designed:** RLS with no policies on `game_licenses`, `admin_allowlist`, `reserved_usernames` and `code_attempts` (closed to the API on purpose); `security definer` functions callable by visitors and members (each checks its caller; the test holds the list); `profile_cards` and `forum_post_view` as security definer views (they show only safe columns and repeat the read rules themselves).
- **Security, fixed:** search_path pinned on the eight small helpers (migration 7).
- **Performance, for later:** policies call `auth.uid()` per row (wrap it as `(select auth.uid())` before real traffic); 14 foreign keys without their own index; indexes unused so far (the database is empty).
