# Hard Graft platform: audit and plan

Accounts, game licences, wallet, promo codes, admin, store and payments, forum and game entitlement.
Written 20 Dec 2026, before any of it is built. Nothing here exists yet unless it says so.

## 1. What's there today (audit)

| Area | What exists | Where |
|---|---|---|
| Deployment | One Vercel project. `npm run build:site` builds the game, then the website, then merges them: website at `/`, game at `/play`. `dev` deploys on every merge. | `vercel.json`, `website/scripts/merge-into-game.mjs` |
| Website | Plain TypeScript + DOM compiled by `tsc`. No framework, no bundler, no runtime packages. History-API router, one stylesheet (`static/css/site.css`), design rules in `website/DESIGN.md`. | `website/src` |
| Pages | Home, The Game, Online teaser, Town, CaliPhone, GraftWiki, Spliffify (`/music`), Cartoons, Community, News, Store, Join. | `website/src/pages` |
| Join button | Red **Join** in the nav, hero, mobile menu, footer and `/join`. Today it makes a *preview* forum identity kept in the browser. | `pages/shared.ts` `joinButton`, `pages/community.ts` `joinPage` |
| Forum | Fully built UI (boards, threads, replies, edit/delete, reactions, reports, moderation tools for roles). Data is in localStorage behind a `CommunityStore` interface designed to be swapped for a Supabase one. | `website/src/community/store.ts` |
| Store | Laid out, closed (`SALES_OPEN = false`). Cash and lives packs with placeholder prices. No game licence product yet. | `website/src/data/store.ts`, `pages/store.ts` |
| Auth / database / API | **None.** No Supabase, no server functions, no accounts. `docs/WEBSITE.md` already proposes Supabase and Stripe and says nothing has been signed up for. | |
| Game | Vite + Three.js, served as static files at `/play`, free to play (`LAUNCHED = true`). Saves are in the browser only (`src/save/SaveStore.ts`, three slots). Cash lives in the save (`save.cash`: pocket, bank, tin). Lives don't exist in the game yet. | `src/` |
| Tests / CI | 100+ `tsx` test files, `npm run typecheck`, visual regression with Playwright. CI: "Type check, tests, build" is the check that matters. | `tests/`, `.github/workflows/ci.yml` |
| Existing accounts | None. No one has an account to migrate, so no one is silently given the game. | |

What works and stays: every page, the brand and design system, Spliffify, Cartoons, the forum UI, the store layout, the game.
What changes: Join becomes Sign Up and real accounts; the forum and store get a real backend; the game gets an entitlement check.

## 2. Things to know before building

1. **The repository is public.** Anyone can clone `street-fight-uk` and run the whole game with `npm run dev`. A licence check on the website can protect `/play` on our deployment, but it can't stop someone running a copy of the source. Paid ownership only means something once the repo is private (an owner's setting on GitHub), or the paid build moves to a private repo.
2. **The game is static files.** Real gating of `/play` needs a check on the server before the files are sent: Vercel Edge Middleware reading the Supabase session cookie and asking the database whether that account holds a licence. The 3D models and audio at `/models`, `/audio` etc. stay public (they're useless without the code). This ships **switched off** (`GAME_GATE_ENABLED=false`) so the game stays playable until licences are being issued.
3. **Game saves are in the browser.** Cash and lives on the account mean nothing to the game until it reads them from the server. That's game work (online saves). This plan builds the API and contract, wires the licence check into the game's boot, and stops there; it doesn't claim the economy is connected.
4. **Supabase needs an account.** Creating the project is the owner's step. Until then everything is built and tested, and the site shows "accounts open soon" where it would sign in. Nothing pretends to work.

## 3. Architecture

- **Supabase** (Auth + Postgres) is the backend. Migrations in `supabase/migrations/`, applied with the Supabase CLI or pasted into the SQL editor in order.
- **Security lives in the database.** Row Level Security on every table. Users can read their own rows and change nothing that matters directly. Every sensitive change (redeem a licence, move a wallet balance, redeem a promo code, any admin action) is a `security definer` Postgres function that checks `auth.uid()`, the caller's role and account status, does the work in one transaction, and writes the audit log. The browser and the game never write balances, roles or licences themselves.
- **Server functions** (Vercel, `api/` at the repo root, same deployment) only for what needs a secret: Stripe checkout and webhook (service role key + Stripe keys in Vercel env), signup-with-licence reservation, and rate limiting of anonymous calls. The service role key never reaches the browser or a game build.
- **Website client.** `@supabase/supabase-js`, bundled once into `website/static/vendor/` by esbuild at build time (a dev dependency only). The site keeps its no-framework approach. Public config (`SUPABASE_URL`, anon key, `PAYMENTS_ENABLED`) is written into the build from env.
- **Tests without Docker.** Migrations are run in PGlite (embedded Postgres, an npm package) with a small stub of Supabase's `auth` schema, so the RLS policies and functions are tested in `npm test` and in CI with no credentials: concurrent redemption, one licence per account, role escalation, wallet races, promo limits.

### Tables (all new)

`profiles`, `user_roles`, `admin_allowlist`, `game_licenses`, `license_redemptions`, `license_attempts` (rate limit), `wallets`, `wallet_transactions`, `promotional_codes`, `promotional_code_redemptions`, `account_rewards`, `products`, `orders`, `payment_events`, `store_transactions`, `audit_logs`, and the forum's `forum_categories`, `forum_threads`, `forum_posts`, `forum_reactions`, `forum_reports`.

### Licences

- Code `HG-XXXX-XXXX-XXXX-XXXX`: 16 characters from a 32-letter alphabet with no look-alikes (80 bits), from `gen_random_bytes` in Postgres. Only the SHA-256 hash and the last four characters are stored. The full code is returned once, to the admin who generated it.
- Statuses `available → reserved → redeemed`, plus `revoked` and `cancelled`. Redeemed never goes back to available. History in `license_redemptions` is insert-only.
- Redemption is one `UPDATE … WHERE code_hash = $1 AND status = 'available'`; two people racing get one winner. A partial unique index means an account can hold one live licence.
- **Licence during signup:** the account isn't confirmed until the email is verified, so the code is *reserved* for the new user (24 h). The first verified sign-in confirms it; an unverified signup lets the reservation lapse back to available (never redeemed, so nothing is lost).
- Failed attempts are counted per account and per IP: 10 an hour, then a wait.
- Error messages say invalid / already used / revoked, never whose it is.

### Admins

`admin_allowlist` holds the verified emails for Decca and leeko, inserted by the owner in the SQL editor (or from an env var by a one-off script). A trigger grants `admin` only when that exact email signs up **and is verified**. Usernames grant nothing, and no policy lets anyone write `user_roles` except the admin functions. `/admin` isn't linked anywhere public, and every admin call is checked in the database regardless of the page.

### Payments (`PAYMENTS_ENABLED=false`)

`products` (game licence, cash packs, lives packs), `orders`, `payment_events` (Stripe event id unique, so a replayed webhook does nothing). Checkout session made on the server from the database price. The webhook verifies Stripe's signature, then issues the licence or wallet credit in one transaction. While disabled, checkout returns "Online purchases aren't open yet" and nothing is charged or created. The success page never grants anything.

## 4. Stages (one PR into `dev` each, per CLAUDE.md)

| # | Branch | What | Needs from you |
|---|---|---|---|
| 1 | `platform/db-foundation` | Migrations for every table, RLS, all the functions (redeem, wallet, promo, admin, audit), PGlite test harness and database security tests, `docs/PLATFORM.md`. No change to the site or game. | Nothing |
| 2 | `platform/accounts` | Supabase client in the site. Sign Up (username, email ×2, password ×2 with strength meter, optional promo and licence code), Log In, forgotten password, email verification, Account page (profile, ownership, wallet, history), Activate Licence page. **Join → Sign Up** everywhere; logged-in nav (username, Account, Game, Store, Forums, Log Out). Homepage calls to action reworked. | Supabase project URL + anon key to test live |
| 3 | `platform/admin` | `/admin`: overview numbers, accounts (search, view, suspend, reactivate, roles), cash and lives with mandatory reason and confirmation, licences (single, batch of N, complimentary, test, inventory, search, revoke, history), promo codes, orders view, audit log. | Decca's and leeko's verified emails |
| 4 | `platform/store-payments` | Store rebuilt around the game licence first, then cash and lives. `api/checkout`, `api/stripe-webhook`, order history. Payments off, clearly said. | Nothing now; Stripe keys when you're ready |
| 5 | `platform/forum` | `SupabaseStore` behind the existing `CommunityStore`; public read, members post, owner-only boards, moderators, suspended users read-only. The preview's localStorage posts aren't migrated (they only ever lived in one browser). | Nothing |
| 6 | `platform/game-entitlement` | Edge middleware gate for `/play` (off by default), sign-in hand-off from the site to the game, `api/game/*` contract (session, entitlement, wallet read, transaction submit with idempotency keys), game boot check. Online saves and lives in gameplay documented as the remaining game work. | Decide when to switch the gate on |

Each PR: `npm run typecheck`, `npm test`, the site's typecheck and build, UI checked at 844×390 and 390×700 and desktop. CLAUDE.md work log updated. Merged only when you say "merge".

## 5. What you'll need to do (can't be done for you)

1. Create a Supabase project (free tier is fine to start). Give me the project URL and the anon (public) key.
2. Put the service role key into Vercel's environment variables yourself (Project → Settings → Environment Variables). Never paste it into chat or the repo.
3. Decca and leeko sign up on the site with the emails you've put on the admin allowlist, and verify them.
4. Decide on the repo's visibility (section 2.1).
5. Later: a Stripe account, keys into Vercel env, product prices, then `PAYMENTS_ENABLED=true`.
