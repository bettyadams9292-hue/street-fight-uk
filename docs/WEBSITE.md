# The Hard Graft website

The official site: the game, Hard Graft Online, Spliffify (the music), Cartoons, the Community, News and the Store. Its code lives in `website/`, apart from the game's, and it shares the game's art, fonts and music.

**One deployment (Leeko, 19 Dec 2026).** The game's Vercel project serves both: the website at `/` and the game at `/play`. PLAY NOW opens `/play`. The root `vercel.json` runs `npm run build:site` (the game's own build, then the website's, then `website/scripts/merge-into-game.mjs`, which moves the game's page to `dist/play/index.html` and puts the website's files at the root) and rewrites the website's addresses to its page. `npm run dev`, `npm run build` and CI still build the game alone, at `/`. The game's manifest starts at `/play`.

## What's real, what's a preview, what needs a backend

| Feature | State | Notes |
|---|---|---|
| Homepage, The Game, Online teaser, News | **Working** | Words in `website/src/data/content.ts`, art from `public/art/menu`. |
| PLAY NOW | **Working** | Opens the game at `/play` on the same deployment (`LAUNCHED`, `PLAY_URL` in `website/src/config.ts`; set `LAUNCHED` to false to show COMING SOON again). |
| Spliffify (`/music`) | **Working** | The music app, wearing Leeko's Spliffify logo (`static/img/brand/spliffify-*`; green #30D96A), laid out like Spotify: library sidebar, Home with shelves, Search with Browse all, Your Library, playlist, artist, genre and drop pages with colour taken from the cover, Liked Songs, follow artists, create, rename, reorder and delete playlists, a now-playing panel, a tab bar on phones. All 33 songs play: queue, shuffle, repeat, seek, volume, mini and full-screen player, lock-screen controls, music carries on between pages. Old `/radio` links redirect. |
| Cartoons (`/cartoons`) | **Working** | DopeTV, an old-telly programme guide: eight channels with Leeko's DopeTV logos (`static/img/brand/dopetv-*`). 1 DopeTV (Series 1 in order), 2 Cartoons (mixed), 3 Music (every Spliffify song, played through the site's player with the cover on the telly), 4 Crime 24/7, 5 Sport (off air), 6 Movie Channel, 7 Gaming, 8 Reality. A CRT telly plays what you tune to, joining it where the "broadcast" has got to; Box Sets plays any episode from the start. All ten Series 1 episodes play from YouTube (`website/src/data/cartoons.ts`: ids, titles; each is down as 1 minute until the real lengths are put in). |
| Music library (Liked Songs, follows, recently played, your playlists) | **Working, this browser only** | Kept in localStorage. Syncing across devices needs accounts (below). |
| Music catalogue | **Working, built from the game** | `scripts/build.mjs` reads `src/radio/library.ts` and `audio.generated.ts`, so a song added to the game is on the site at the next build. |
| Accounts | **Working** | Sign up (`/signup`), Log in, forgotten and new password, Your account (`/account`) and Activate licence (`/activate`), on the Supabase backend (`docs/PLATFORM.md`). `src/lib/auth.ts` talks to Supabase's REST endpoints directly, so the site still has no runtime packages. Free accounts get the site and the community; a licence unlocks the game. |
| Community forum | **Preview** | Every screen works (feed with unread markers, boards sidebar, threads, replies, quote, edit and delete your own posts, formatting with preview, drafts kept while you write, reactions, sorting, search, reporting), but posts stay in the visitor's own browser. The official posts are real. Moderation tools are built but only show for moderator and admin roles, and a preview account is always an ordinary member. |
| Store | **Laid out, closed** | Packs and placeholder prices in `website/src/data/store.ts`. `SALES_OPEN` is false: no payment details are taken and nothing is charged. |
| Trailer, screenshots | **Placeholders** | Marked slots in `content.ts` (`TRAILER`, `SCREENSHOTS`). Add a file path and the page shows it. |

## Running it

```
cd website
npm install          # TypeScript only; the site has no runtime dependencies
npm run dev          # builds, then serves on http://localhost:4173
npm run typecheck
npm run build        # into website/dist
```

Node 22.13 or newer (the build uses Node's own TypeScript type stripping to read the game's music library). Locally the songs are served from `public/audio`. Online they stream from the same deployment (`MEDIA_HOST` in `config.ts`, empty: same origin).

## Deploying

Nothing to set up: the game's Vercel project picks up the root `vercel.json` when this is merged into `dev`, and from then on https://street-fight-uk.vercel.app is the website, with the game at `/play`. Each PR's Vercel preview shows the same, so it can be checked before merging. (`website/vercel.json` is still there for running the site as a project of its own, if that's ever wanted.)

## How it's built

- Plain TypeScript and the DOM, compiled by `tsc`. No framework, bundler or runtime packages, matching the game's own approach. About 150 KB of JavaScript in all, unminified (gzip on Vercel brings it well under that).
- `src/main.ts` boots the shell (navigation, mobile menu, footer, player) and the routes. `src/lib/router.ts` swaps pages over the History API, so the player stays put. `vercel.json` sends every page path to `index.html`.
- One stylesheet, `static/css/site.css`, with the tokens at the top: the brand palette, Big Shoulders for display, Inter for reading.
- Pages in `src/pages/`, the radio in `src/radio/`, the forum's data layer in `src/community/store.ts`, words and media in `src/data/`.
- Checked at phone portrait (390×760), phone landscape (844×390) and desktop (1440×900). Keyboard focus is visible everywhere; dialogs and the full player trap focus and close on Escape; reduced motion turns off the hero's crossfade and parallax.

## Images and design

- `static/img/` holds responsive copies of Leeko's art (streets at 640, 1024 and 1672 px, fighters at 700 and 1200 px high, the Cali Labs logo, and 128 px cover thumbnails). They're made by `node scripts/make-images.mjs` (needs `sharp`) and committed, so the build never needs it. Rerun it when the art changes.
- `website/DESIGN.md` records the design system (palette rules, type, layout, components, do's and don'ts), and `website/PRODUCT.md` the product facts it serves. Read both before changing the look.
- Signing up is the site's primary action: the red Sign up button in the navigation, the hero and the community band (`joinButton` in `pages/shared.ts`, which shows Your account once you're logged in). `/join` goes to `/signup`; the forum preview's own name picker is at `/community/join` until the forum moves onto real accounts.

## Everyday changes

- **A new song:** add it to the game's library as `docs/RADIO.md` says, then add its release date to `website/src/data/releases.json` and build.
- **A news post:** add it to the top of `ARTICLES` in `content.ts`. It shows on the homepage, the News page and as a thread in Official Announcements.
- **Screenshots or the trailer:** put the files in `website/static/media/` and fill in `src` on the slot in `content.ts`.
- **Store prices and packs:** `website/src/data/store.ts`.
- **Launch:** set `LAUNCHED = true` and `PLAY_URL` in `config.ts`.

## The backend (needs Leeko's approval before anything is set up)

Stage 1 of this is now built: the database (accounts, licences, wallet, promo codes, orders, forum, admin), in `supabase/migrations/`, described in `docs/PLATFORM.md`. No Supabase project exists yet and the site doesn't use it. The rest of this section is the original outline; prices quoted are approximate.

**Accounts and profiles.** Sign-in (email link, Google, Apple, Discord), usernames, avatars and roles (member, moderator, admin, official), set on the server only. A suggested fit is Supabase (Postgres, auth, storage and row-level security in one). The free tier covers early traffic; the paid tier is about $25 a month. Firebase or Clerk would also work.

**Community.** Tables for threads, posts, reactions and reports, with row-level security so only moderators can pin, lock or remove. Write a `SupabaseStore` with the same methods as `CommunityStore` in `src/community/store.ts` and swap it in on the last line. Add rate limits and a word filter at the database.

**Music.** The catalogue can stay generated from the game. To move the audio off the game's deployment, put the files in object storage (Supabase Storage, Cloudflare R2 with free egress, or S3) and change `MEDIA_HOST`. Favourites, recently played and playlists move from localStorage to tables keyed by user, in the same shapes as `player.ts`.

**News publishing.** Either keep it in `content.ts` (a commit is the publish button) or add an admin page that writes to a `posts` table. A headless CMS (Sanity's free tier) is the other option.

**Store and payments.** This one needs care:

1. Accounts first: a purchase has to land on a player account, not a browser.
2. A payment provider: Stripe Checkout is the usual choice (about 1.5% + 20p per UK card payment, no monthly fee). Paddle or Lemon Squeezy act as merchant of record and handle VAT for you, for a bigger cut (about 5% + 50p).
3. A server function (a Vercel or Supabase function) creates the checkout session, and a webhook credits the account only after payment is confirmed. Prices are set on the server, never trusted from the browser.
4. The game reads the account's balance and lives when it loads, so it needs online saves. Today saves live in the browser (`src/save/SaveStore.ts`), so this is game work as well as website work.
5. Before selling: UK consumer rules for digital content (clear prices with VAT, a refund policy, what happens on chargebacks), age guidance for players under 18, and the PEGI "In-game purchases" label when the game is rated.
6. Economy: in-game cash on sale changes the pacing in `docs/ECONOMY.md` (the first mansion is about 28 hours of play). Pack sizes should be checked with `tools/economy/model.ts` before prices are final.

**Moderation.** A reports queue for moderators (the data is already collected by `report()`), bans, and an audit log of moderator actions.

## Not done in this pass

- The UI Skills toolkit (`npx ui-skills add …`) couldn't be installed: package downloads are blocked in the session that built the site. The site was built to the same standards by hand (accessibility, motion, performance); install it in a normal terminal if you want its checks.
- No real gameplay screenshots or trailer yet: the slots are marked.
- No sitemap yet: add one with the real domain once it's chosen. `og:image` paths become absolute on whatever domain serves the site.
- Not tried on a real iPhone or iPad.
