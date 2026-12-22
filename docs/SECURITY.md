# Hard Graft security: how it works and what's left

A plain-English summary for the owner, from the security review of 22 Dec 2026. The technical detail is in
docs/PLATFORM.md; the hand steps are in CLAUDE.md's FIRST PRIORITY list.

## How paying, licences and playing fit together

1. **Paying.** The Store's buttons call `/api/checkout` with your login. The server (not the browser) makes an order
   in the database at the database's own price, then opens a Stripe Checkout page. Nothing on the site can mark an
   order paid. Only Stripe's webhook (`/api/stripe-webhook`) can, and the server checks Stripe's signature on every
   message and refuses anything older than five minutes. Each Stripe event is handled once, however many times it's
   sent, and an order is only paid if Stripe's total matches the order's.
2. **The licence.** When an order for the game is paid, the database makes a licence and gives it straight to the
   buyer's account. Codes made for gifts and testers (`HG-XXXX-XXXX-XXXX-XXXX`) are 80 random bits: there are more
   possible codes than grains of sand on Earth, so guessing one doesn't work, and each account gets 10 wrong tries an
   hour anyway.
3. **How licences are stored.** Only a fingerprint of each code (SHA-256) and its last four characters are kept. The
   full code is shown once, to the admin who made it, and is never stored. Someone who stole the whole database
   still couldn't read the codes. A licence never changes owner and an account holds at most one; the database
   itself refuses anything else, whoever asks.
4. **Playing.** With the gate on (`GAME_PAYWALL=true`; off since 22 Dec 2026, the 2D game being free), `/play` checks your login against the
   database before sending the game. An owner gets the game and a signed 24-hour pass; the game's code only goes to a
   browser holding that pass. Everyone else is sent to log in or to the Store.
5. **Cash and lives** live on the server. The game can only ever take them away (never add), once per spend, never
   below zero, and only for an account that owns the game. Everything that adds them (the Store, promo codes, an
   admin) happens on the server and is written in the audit log.

## Can the site be hacked?

What's protected, and how:

- **Accounts and data.** Every table has Row Level Security. Visitors and members can read only their own rows, and
  can't write to any table directly; every change goes through a database function that checks who's asking and
  logs it. A test (`tests/platformDb.test.ts`) holds the exact list of functions visitors and members can call, and
  checks nothing is writable. Live check (22 Dec): every private table (emails, wallets, orders, payment events,
  licences, the audit log, the admin list) answers "permission denied" to visitors.
- **Admin.** Only accounts on the admin allow-list, with a verified email, become admins. Nobody can make themselves
  one, give themselves a licence, cash or lives, or use a promo code twice.
- **Logins.** Supabase handles passwords (never stored by us). The server checks every login token with Supabase
  itself; it never trusts what the browser says about who it is.
- **The website** builds every page from text, never from HTML, so a forum post or a username can't run code
  (no cross-site scripting found). Links in posts can only be web links.
- **Security headers** (`vercel.json`, from 22 Dec): a Content Security Policy (the browser only runs our own
  scripts and only talks to our own server, Supabase and YouTube's embed), no framing of the site by other sites
  (stops click-jacking of the login), HTTPS only, no MIME sniffing, a strict referrer policy, and camera, microphone
  and location switched off. Checked locally: the website's pages and the game run with no policy errors.
- **Secrets.** No secret keys are in the repository or its history, or in the site's files. Only the publishable
  Supabase key is public, which is how Supabase is meant to work.

## Can someone play without paying?

Fixed on 22 Dec:

- **A broken cookie let anyone in.** The gate let the game load whenever its check of the database failed, and a
  login cookie with an odd character in it made that check fail. Anyone could have set that cookie in their browser
  and played. Now anything a visitor can send that isn't a real login is refused; only a real outage on our side
  (the database down) lets people in, so paying players are never locked out (set `GAME_GATE_STRICT=true` to refuse
  then too).
- **The game's code was a public file.** Only the page at `/play` was checked; the game's 3 MB script under
  `/assets/` could be loaded from any page on the site, and with the browser's tools it ran. Now the scripts need the
  signed pass that only an owner gets.
- **Source maps** (the game's original source, readable) were published with every build. They're off now.

What can't be fully stopped, and why:

- **The repository is public.** Anyone can download the game's source from GitHub and run their own copy, free,
  on their own computer. Nothing on the website can stop that. **The fix is to make the GitHub repository private**
  (Vercel keeps deploying from a private repository). This is the biggest gap left.
- **A browser game runs on the player's computer.** Once an owner has the game in their browser, they can save its
  files and share them, or change how it behaves on their own machine. Every game on the web is like this. What we
  can do, and do: the code only goes to owners, the pass runs out after a day and stops working when a licence is
  revoked (within that day), and anything worth having (cash, lives, the licence) lives on the server, so editing
  the game changes nothing that counts. Saves are still kept in the browser, so single-player progress can be
  edited; that matters only once there's anything online to compete in.

## Still to do (the friend's dashboards; see CLAUDE.md FIRST PRIORITY)

- **Vercel:** add `GAME_GATE_SECRET` (a long random string, Production only) so game passes don't depend on the
  service key. Keep `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` as Production-only,
  "Sensitive" variables.
- **Supabase:** apply migration 11 (`20261222000100_security_hardening.sql`). In Authentication: turn on leaked
  password protection, set a minimum password length of 8 or more, keep "Secure email change" on, and turn on
  CAPTCHA (Turnstile or hCaptcha) for sign-up and password reset if fake sign-ups start. Turn on two-step login (MFA)
  for Leeko's and Decca's accounts in the Supabase dashboard itself, and for the Vercel, Stripe and GitHub accounts.
- **Stripe:** the webhook endpoint should listen only to the events the site uses (`checkout.session.completed`,
  `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`,
  `charge.refunded`, `charge.dispute.closed`). Use restricted keys where possible and keep test and live keys apart.
- **GitHub:** make the repository private (above).

## Smaller things noted

- Promo codes are short words, so a determined person with many verified accounts could guess some (10 wrong tries an
  hour per account). Use long, random codes for anything valuable, cap redemptions, and switch codes off when done.
- The login token is kept in the browser's storage (as Supabase's own library does). A cross-site scripting bug
  would expose it; none was found, and the Content Security Policy makes one much harder to use.
- The sign-up licence hold (`claim_licence_at_signup`) can be called for any brand-new, unverified account by its id.
  It can only ever give that account a licence, never take one; the worst case is using up that account's wrong-code
  tries for an hour.
