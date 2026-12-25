---
name: Hard Graft website
description: The official Hard Graft site, cinematic and image-led, in the game's own palette and type.
colors:
  ink: "#101010"
  ink-deep: "#0b0b0b"
  charcoal: "#252525"
  field: "#1b1b1b"
  iron: "#414141"
  bone: "#F1EDE8"
  red: "#D60912"
  red-hover: "#EC1A23"
  blood: "#85090D"
  concrete: "#A5A3A0"
  alert: "#FF6A62"
typography:
  display:
    fontFamily: "Big Shoulders, Arial Narrow, sans-serif"
    fontSize: "6rem"
    fontWeight: 900
    lineHeight: 0.88
    letterSpacing: "0em"
  headline:
    fontFamily: "Big Shoulders, Arial Narrow, sans-serif"
    fontSize: "2.4375rem"
    fontWeight: 800
    lineHeight: 0.95
  title:
    fontFamily: "Big Shoulders, Arial Narrow, sans-serif"
    fontSize: "1.8125rem"
    fontWeight: 900
    lineHeight: 1
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.6
  lede:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  none: "0px"
  round: "50%"
spacing:
  tap: "44px"
  gutter: "clamp(20px, 4vw, 56px)"
  section: "clamp(88px, 12vw, 176px)"
components:
  button-primary:
    backgroundColor: "{colors.red}"
    textColor: "{colors.bone}"
    typography: "{typography.title}"
    rounded: "{rounded.none}"
    height: "56px"
    padding: "0 28px"
  button-primary-hover:
    backgroundColor: "{colors.red-hover}"
  button-light:
    backgroundColor: "{colors.bone}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    height: "56px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.bone}"
    rounded: "{rounded.none}"
    height: "56px"
  input:
    backgroundColor: "{colors.field}"
    textColor: "{colors.bone}"
    rounded: "{rounded.none}"
    height: "{spacing.tap}"
  join-band:
    backgroundColor: "{colors.blood}"
    textColor: "{colors.bone}"
---

# Hard Graft website: design system

## Overview

**North star: the night shift.** The site looks like the game at its best moment: Leeko's painted, rain-wet British streets at night, full-bleed, with very few words over them. It is played straight in the manner of the big studios' game sites (GTA VI and Watch Dogs: Legion set the craft bar): image-led, huge type used sparingly, nothing that reads as a template. The paintings, the fighters, the brush logo and the music carry the identity; the page system stays quiet, dark and exact around them.

The site is dark because of its scene: people arrive at night, on phones, from video clips, into a world that is itself set after dark.

## Colors

The palette is Leeko's brand palette and is binding.

- **Ink #101010** is the ground everywhere. **Ink deep #0b0b0b** is the floor under the footer and the online band.
- **Bone #F1EDE8** is all text. Secondary text is bone at 74% (8.9:1 on ink); the faintest allowed is 58% (5.6:1 on ink, 5.1:1 on charcoal). Never use grey text below that.
- **Red #D60912** is for the primary action, big type and graphics (icons, the current-page bar, the stamp border). It is 3.5:1 on ink, so **never small red text**: labels, categories and the playing track use bone instead.
- **Blood #85090D** owns one whole region: the "Get in the community" band, because joining is the site's primary action. Bone on blood is 10:1.
- **Charcoal, field and iron** are for dialogs, inputs, menus and rules.
- **Alert #FF6A62** is for errors only (6.9:1 on ink).

## Typography

Two families, both the game's own: **Big Shoulders** (condensed display, uppercase for headings, 800–900) and **Inter** (reading, 400–700). Big Shoulders Stencil appears only in the COMING SOON stamp and the PLAY NOW button's second line.

The scale is a perfect fourth from 17 px; display text is capped at 6rem. Body text runs to 65ch at most, ledes to about 36ch. The one place Big Shoulders runs in sentence case is the homepage's intro statement.

## Layout

The page system is **scenes and ledgers** (Leeko's UI/UX brief, 25 Dec 2026; the end of `site.css`).

- **A scene** is a painting, the fighters or a swiper. It runs wide and keeps the huge type (up to 6rem). The hero, the town and boss swipers, the online band, the red join band and the close are scenes. No more than two in a row.
- **A ledger** (`ledger()` and `entryList()` in `pages/shared.ts`) is anything you'd look something up in: what it belongs to on the left, ruled entries on the right, no boxes. How it plays, GraftWiki's index, the phone's apps, online's plans and the Store's small print are all set this way. Several under one heading are `.part`s, split by a rule.
- **Three sizes of heading:** a scene's name (6rem), a section's (`.h-sec`, up to 4.5rem) and a list's (`.lg-name`, `.h-sub`, about 2.4rem). An entry's title is the smallest. If two things on a screen are the same size, one of them is wrong.
- **Page titles** have the name on the left and what the page is beside it, then go straight to the page. No empty first screen.
- The content column is 1320 px with a fluid gutter (20 to 56 px), left-aligned. Only the close is centred. On very wide screens the bar keeps to the same column.
- `--sec` (44 to 80 px) is above and below each section, so neighbours sit twice that apart.
- Boxes are for things you buy or fill in (packs, forms, the clock's panel), never for reading. No grids of identical cards with an icon on top.
- Phones are their own layout: body text a step quieter, news as rows with a thumbnail, the picture beside the words when the phone's sideways, the footer in two level columns.
- Breakpoints: 1160 px (the bar becomes the menu), 1000 px (ledgers stand side by side), 700 px (pictures go beside words), 560 px (phone).

## Elevation & Depth

Depth comes from the art and tonal layering, not boxes. Shadows are used only where something truly lifts: cover art (0 30px 80px), the full player's artwork, toasts, menus and dialogs, and the drop shadow under the fighters. There is no glass and no blur, apart from the player's blurred artwork backdrop. A still film grain (6%) sits over everything.

## Shapes

Square corners everywhere, avatars included. The only round things are the play buttons and the slider thumbs. The COMING SOON stamp is turned 2.5°.

## Components

- **Buttons:** 56 px tall, Big Shoulders uppercase. There are three kinds: red (the primary action, usually Join the community), light (the primary action on the red band) and ghost (2 px border at 26% bone, solid bone on hover). Small buttons are 44 px tall.
- **PLAY NOW:** a ghost button with "Play now" struck through in red and "Coming soon" in stencil underneath, until `LAUNCHED` in `src/config.ts`.
- **Navigation:** clear over the home hero with the logo hidden (the hero logo is the brand), solid ink once you scroll and on every other page. Going down the page, the red strip slides up behind the bar; scroll back up a little and it returns (`.nav.tucked`). Below 1160 px a full-screen menu: the game's own pages big, everything else in two columns under a rule, and the buttons at the foot. It fits a 320 x 568 phone without scrolling.
- **Swipers:** the panel you're on is lit and the others wait at 42%.
- **Motion:** see Motion below.
- **Track rows:** play button, 48 px thumbnail, title and artist, duration, favourite, a ⋯ menu. The playing row gets a red-tinted ground and a red play button.
- **The player:** a fixed bar with a 2 px red progress line along its top edge, and a full-screen player with a blurred-art backdrop and a queue pane.
- **Notes** (preview and closed notices): a full 1 px border on a faint bone tint with a leading lock icon. Never a coloured bar down one side.
- **The join band** (`joinBand` in `pages/join.ts`): the one blood-red region, above the footer on every page (part-way down the homepage) for anyone logged out. A light Sign up free button and a ghost Log in, with a line about what an account gets you on that page (`PITCH`).
- **The first-visit pop-up** (`openInvite` in `pages/join.ts`): a painted street and a fighter beside a one-box form; a sheet from the bottom on an upright phone. It waits until someone's had a look round, never covers a form, film or menu, and comes back at most twice, a fortnight apart.
- **Picture scroller** (`pages/photoScroller.ts`, `photos` on an article): one picture at a time in named groups, swiped or stepped with the arrows, each group a chip to jump to. Captions name the place, nothing more.
- **Dialogs:** the site's own `<dialog>` (`askText`, `confirmBox` in `pages/shared.ts`), never the browser's prompt or confirm.

## Motion

A night walk through Brack. Five moves, each with one job (`src/lib/motion.ts`, `static/css/motion.css`):

- **Walk:** the camera goes down a painted street, its near and far parts at different speeds. The first words on the homepage are the one long walk; every page's title stands in a street that does it gently (`src/lib/painting.ts`: the near parts are Leeko's own pixels, cut out by `scripts/make-depth.py`).
- **Shutter:** pictures are uncovered by a roller shutter going up, and so is each new page. A news picture grows into its article instead. The phone's menu comes down as one.
- **Rise:** headings come up from behind an edge, a line at a time.
- **Step out:** fighters come forward out of the dark.
- **Stamp:** the rubber stamps are stamped on.

Lists are dealt a row at a time. Rain, flickering lamps and the reel (`src/pages/reel.ts`) are the only things that move by themselves, only while they're on screen; the reel has a pause button.

Rules: only transform, opacity and clip-path move. Anything tied to the scroll is a CSS scroll-driven animation, never script (script stuttered on iPhones); browsers without them go without. Filtered pictures are moved by a box round them. `html.mo` turns everything on: with reduced motion every page is complete and still. A new page gets its motion from the list in `motion.ts` (`CAST`), not its own. `tools/site/film.mjs` films the site for looking at it.

## Do's and Don'ts

**Do**
- Let the paintings and real game imagery lead. Add real screenshots through `SCREENSHOTS` in `src/data/content.ts`; empty slots stay hidden.
- Point every page towards joining the Community.
- Serve responsive images (`lib/img.ts`, `scripts/make-images.mjs`); never send the 1672 px originals to phones.
- Keep targets at least 44 px on touch.

**Don't**
- Don't use small red text, gradient text, glass, or a coloured bar down one side of a box.
- Don't add labels above headings, big-number stat rows, or grids of identical cards.
- Don't add numbered section markers unless the content really is a sequence.
- Don't add a sixth kind of movement, move the same thing two ways at once, or put one reveal inside another (the inner one waits behind the outer). Don't move anything on scroll with script.
- Don't invent claims: release dates, player counts, prices presented as final, or live servers.
