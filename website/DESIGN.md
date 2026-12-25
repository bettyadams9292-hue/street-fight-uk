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

- The content column is 1320 px wide with a fluid gutter (20–56 px), left-aligned throughout. Only the closing call to action is centred.
- Sections breathe: 88–176 px apart. Images run full-bleed whenever they're the subject.
- **The signature: the town's stacked panels.** Each district is a full-screen painting that the next slides over as you scroll (pure CSS `position: sticky`). They appear on the homepage and on The Game.
- Lists are ruled rows (how it plays, the bosses, the forum boards, track lists), never grids of identical cards.
- Breakpoints: 1240 px (the navigation collapses to the full-screen menu), 860 px (two-column blocks stack), 760 px (phone hero), 640 px (track rows simplify), and short landscape (max-height 500 px) for phones held sideways.

## Elevation & Depth

Depth comes from the art and tonal layering, not boxes. Shadows are used only where something truly lifts: cover art (0 30px 80px), the full player's artwork, toasts, menus and dialogs, and the drop shadow under the fighters. There is no glass and no blur, apart from the player's blurred artwork backdrop. A still film grain (6%) sits over everything.

## Shapes

Square corners everywhere, avatars included. The only round things are the play buttons and the slider thumbs. The COMING SOON stamp is turned 2.5°.

## Components

- **Buttons:** 56 px tall, Big Shoulders uppercase. There are three kinds: red (the primary action, usually Join the community), light (the primary action on the red band) and ghost (2 px border at 26% bone, solid bone on hover). Small buttons are 44 px tall.
- **PLAY NOW:** a ghost button with "Play now" struck through in red and "Coming soon" in stencil underneath, until `LAUNCHED` in `src/config.ts`.
- **Navigation:** clear over the home hero with the logo hidden (the hero logo is the brand), solid ink once you scroll and on every other page. A red Join button always shows; below 1240 px a full-screen menu has huge stacked links.
- **Track rows:** play button, 48 px thumbnail, title and artist, duration, favourite, a ⋯ menu. The playing row gets a red-tinted ground and a red play button.
- **The player:** a fixed bar with a 2 px red progress line along its top edge, and a full-screen player with a blurred-art backdrop and a queue pane.
- **Notes** (preview and closed notices): a full 1 px border on a faint bone tint with a leading lock icon. Never a coloured bar down one side.
- **The join band** (`joinBand` in `pages/join.ts`): the one blood-red region, above the footer on every page (part-way down the homepage) for anyone logged out. A light Sign up free button and a ghost Log in, with a line about what an account gets you on that page (`PITCH`).
- **The first-visit pop-up** (`openInvite` in `pages/join.ts`): a painted street and a fighter beside a one-box form; a sheet from the bottom on an upright phone. It waits until someone's had a look round, never covers a form, film or menu, and comes back at most twice, a fortnight apart.
- **Picture scroller** (`pages/photoScroller.ts`, `photos` on an article): one picture at a time in named groups, swiped or stepped with the arrows, each group a chip to jump to. Captions name the place, nothing more.
- **Dialogs:** the site's own `<dialog>` (`askText`, `confirmBox` in `pages/shared.ts`), never the browser's prompt or confirm.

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
- Don't add motion beyond the hero's arrival, the slow crossfade and the stacked panels. Respect reduced motion: it turns those off and keeps the state changes.
- Don't invent claims: release dates, player counts, prices presented as final, or live servers.
