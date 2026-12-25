# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Before launch (confirmed by Leeko, 19 Dec 2026), every kind of visitor arrives:

- people coming from TikTok and video clips (the Di Fish animated series promotes the game), mostly on phones;
- music listeners who want Leeko's tracks;
- players who have tried the browser build and follow development;
- industry and press: publishers, investors, journalists.

## Purpose

The official home of Hard Graft, a street-fighting game set in a British town, made by Cali Labs. It lets visitors discover the game, stream its original music (Spliffify), follow development news, talk in the community, and later buy in-game cash and lives.

**Primary action:** join the Community. Every page should lead a first-time visitor towards making a free account (Leeko, 25 Dec 2026): a pop-up on the first visit and every 30 minutes after until they join (a different message each time), a red band at the foot of each page, and Play going by way of Sign up.

## Positioning

The game is a whole British town with its own culture: twenty districts, a Metro, an in-game radio station (CaliLabs FM) with 33 original songs by Leeko and friends, its own brands, its own local paper (the Brack Evening Echo). The website is part of that world, not a brochure about it.

## Evidence

- Real gameplay screenshots captured from the browser build (Leeko's choice for proof).
- Leeko's painted key art: four streets, five fighters, the brush logo.
- 33 real songs with Leeko's own covers.
- Development history in the game repo's work log.

No invented testimonials, player counts, review scores, release dates or prices presented as final. The dates that are real are below (Dates).

## Constraints

- Brand palette (binding, from Leeko's brief): near-black #101010, charcoal #252525, industrial grey #414141, off-white #F1EDE8, primary red #D60912, deep red #85090D, concrete grey #A5A3A0.
- The brush HARD GRAFT logo and the game's own fonts (Big Shoulders, Inter) are brand assets.
- British English. The game is credited to Cali Labs, never to a person (Leeko, 20 Dec 2026). Leeko is named only as a musician, on his own songs.
- The browser game is live and free on an account (see One game).
- Hard Graft Online is not live; never imply it is.
- The Community and Store are previews until a backend exists; say so plainly.
- Must work well on phones and desktop.
- A separate project from the game: it must never change the game's code or deploys.

## Open decisions

- Store prices and packs (placeholders now).
- Backend for accounts, forum and payments.

## Voice

How the site talks (Leeko's copy brief, 25 Dec 2026). Every new line should read the same.

- Written to the player, not about the game. Don't explain what a thing is or list what it offers: put them in it ("Mo's texted", "Bear that in mind before you go asking what's in one") and stop early.
- A real person from a small British studio, straight-faced, a bit dry. "We" is Cali Labs, "you" is the player. British spelling and words, no put-on slang or accents, no gangster-film lines.
- Plain and specific: the place, the person, the price. If a line could sit on another game's website, it goes.
- Vary it. Not every line is a joke and not every heading is a threat; some just say what's there. Don't reuse a joke or a sentence shape on the same page.
- The bosses speak for themselves: use their own lines from `src/ai/bosses.ts`. Names, prices and who runs where come from the game's code, never from memory.
- Banned: "discover", "experience" (except the two labels under One game), "immersive", "dynamic", "unique", "engaging", "whether you're", "this is where", "designed to", "allows you to", "here's how it works", "more than just a game", "Your X. Your Y. Your Z."
- Clear beats clever for anything about money, licences, passwords, email, refunds, errors and forum rules. GraftWiki's leads have the voice; its facts stay plain.
- Straight about what isn't finished: "It isn't playable yet", "We're still building it". "Coming soon" only as a stamp label.
- Headings are short and sound said, not titled ("It never stops", "Who are you, then?").
- Lead with something only this game has: a name, a price, a rule, a thing that happens. "Jonno won't take money: put him on his back and he's yours" sells it; "The Firm are for hire" doesn't. Read each section and ask whether it could sit on another game's site.
- Watch the rhythm. The habit to break is setup, setup, dry punchline, over and over ("Bail's expensive. The cells are free."). Most paragraphs should just tell you something good and stop. No lists of three as a default.
- The site sells the game and the town, never the site. Don't say what a page is for or what a section will show.
- Say each thing once. The town's swiper is on the homepage, the phone has its own page: The Game doesn't repeat them.
- The 3D game (Leeko, 22 Dec 2026): what's shown is an early prototype with placeholder assets; the finished game will be fully ultra-realistic, with gorgeous graphics and smooth, lag-free play. Say that plainly, player to player, and never list what we're working on next: that's internal.
- Selling (Leeko, 25 Dec 2026): Store lines have to make somebody want the thing. Say what it gets you in Brack, with the real name and the real price ("The Codfather is £35,000"), never what a pack is good for in general ("a bit of breathing room"). Still nothing that isn't true: no made-up urgency (no "only 3 left", no sale that's always ending), no fake was-prices, and say when something isn't in the game yet.
- Product names are always written the same: Hard Graft, Cali Labs, Spliffify, DopeTV, CaliLabs FM, the Community.

## Announcing the game (Leeko, 25 Dec 2026: "you would never see a professional games studio writing this")

For the full game, early access, dates, platforms and anything on sale, write like a studio's own announcement: confident, short, and finished.

- Say what it is, when, and where. Two sentences is usually enough. Then stop.
- No chatty asides about our own work: not "we're still putting bits up", "it's grown a bit since", "it'll run without a stutter", "we're not getting rid of it".
- Prototype pictures carry the industry line: "Early prototype with placeholder assets. Not representative of the final game."
- Headings are names or statements ("Early access", "Get in amongst it"), not riddles ("The whole thing", "Brack from the inside", "First, the doors").
- Buttons say what happens ("See the game", "What's included"), not "Look round it" or "Suggest something".
- The dry humour belongs to the town, its people and the bosses, not to the product.

## Dates (Leeko, 25 Dec 2026)

- Early access for the full game opens at **midday UK time on Friday 15 October 2027**, on **Steam, PlayStation and Xbox**. The full release is **early 2028**: never a month or a day for that one.
- The licence sold here covers both, and we give the buyer a key for one of those shops. Say "in time for early access" for when the key comes, nothing closer.
- Early access is the unfinished game. Say so wherever somebody can buy it, and keep saying the pictures are an early prototype.
- Say "online comes with the full game". Don't say the servers are on for early access: nobody has decided that.
- The dates and shops live in `website/src/config.ts` (`EARLY_ACCESS`, `RELEASE`, `PLATFORMS`), and the clock in `website/src/pages/countdown.ts`. The news articles, `meta` descriptions and the Store's `need=game` note have them written out: search for "October" if they move.
- The clock is a real date, so it's allowed. It's the only one: no countdowns on sales or packs.

## One game (Leeko's positioning brief, 25 Dec 2026)

There is one game, Hard Graft. It started as a side-scroller in a browser and it's being built in 3D. Not a sequel, not a second game, not a paid version of a free one.

- **The full experience** is the 3D game, for PC (on Steam), PlayStation and Xbox. It leads: the homepage's first screen and first big section, the red buttons, the bar's button, the strip. In running copy: "the full game", or just Hard Graft "in 3D".
- **The original experience** is the browser game: free, playable, where it started. It has its own page (`/original`), a card low on the homepage and The Game, and a place in the Features menu. Its buttons are plain, never red, except on its own page. In running copy: "the original".
- Never "Hard Graft 2D", "Hard Graft 3D", "3D and Online", a free or premium edition, or the two side by side as a choice.
- Don't tell the history on every page. The homepage's intro, the original's card and `/original` do it.
- Early access, the full release and our keys all cover the same three: Steam, PlayStation and Xbox. No Microsoft Store (Leeko, 25 Dec 2026).
- Platforms are shown by their real logos, not their names (`PLATFORMS` in `config.ts`): plain white, never redrawn, stretched or recoloured.
- Leeko's reference lines set the tone and aren't used on the site (his copy brief, 25 Dec 2026): "Life's a fight. Get used to it.", "Every street has a story.", "Your streets are waiting." Write our own.
