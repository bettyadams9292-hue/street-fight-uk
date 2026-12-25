/**
 * The site's words and media, kept out of the components so they can be changed (or moved to a CMS, see
 * docs/WEBSITE.md) without touching layout code. Every fact here comes from the game itself (CLAUDE.md,
 * docs/LIVING_WORLD.md, the source): nothing is promised that the game doesn't have.
 */
import { TOWN_3D } from './town3d.js';

/** The painted key art, by Leeko (responsive copies in static/img, see lib/img.ts). Streets 1–4, fighters 1–5. */
export const ART = {
  social: '/img/street-1-1672.webp',
  calilabs: '/art/radio/calilabs_fm.webp',
};

/**
 * Media slots waiting for real captures. A slot with `src: null` renders as a marked placeholder; fill in the
 * path (put the file in website/static/media/) and the page shows it, no component changes.
 */
export interface MediaSlot {
  id: string;
  label: string;
  src: string | null;
  alt: string;
}

export const TRAILER: { src: string | null; poster: number; still?: string } = { src: '/video/hard-graft-trailer.mp4', poster: 1, still: '/video/hard-graft-trailer.jpg' };

export const SCREENSHOTS: MediaSlot[] = [
  { id: 'shot-high-street', label: 'The High Street at night', src: null, alt: 'Gameplay on the High Street at night' },
  { id: 'shot-fight', label: 'A street fight with your crew', src: null, alt: 'A fight on Tanner Road Estate' },
  { id: 'shot-metro', label: 'A Brack Metro platform', src: null, alt: 'A train pulling into a Metro platform' },
  { id: 'shot-phone', label: 'Your phone and its apps', src: null, alt: 'The in-game CaliPhone open on Maps' },
  { id: 'shot-home', label: 'Home, the basement and the grow', src: null, alt: 'The player\u2019s house' },
  { id: 'shot-club', label: 'The Scrap Yard fight club', src: null, alt: 'The pit under Hard Knocks' },
];

export interface Place {
  name: string;
  line: string;
  /** Which street painting (1–4). */
  art: number;
}

export const PLACES: Place[] = [
  { name: "Tanner Road Estate", line: "You grew up here. So did the lads by the garages, and they’ve not forgotten you either.", art: 1 },
  { name: "The Back Alleys", line: "The quick way to the canal, if you don’t mind who else is using it.", art: 2 },
  { name: "Canal Docks", line: "Big Lenny lifts containers for a living. Bear that in mind before you go asking what’s in one.", art: 4 },
  { name: "The Neon Mile", line: "You’ll need a pass to get in and a good story to get home.", art: 3 },
];

export interface Feature {
  title: string;
  body: string;
  /** An icon name from lib/dom.ts. */
  icon?: string;
}

export const FEATURES: Feature[] = [
  { title: "Keep your hands up", icon: "fist", body: "You’ll feel it when one lands, whichever end of it you’re on. Time yours and they’ll run together. Hammer the buttons and you’ll be stood there flailing while he picks his spot. If it all goes wrong, there’s usually something lying about to hit him with." },
  { title: "Eight o’clock, Monday morning", icon: "clock", body: "That’s when it starts, and the town won’t wait for you. Shops shut. The street lamps come on. By two in the morning the only people out are the ones you’d cross the road to avoid. Friday’s payday, and it shows." },
  { title: "Earn it or take it", icon: "coins", body: "Ray pays nine quid an hour behind the bar. Dodgy Del’s work comes with fewer questions. Sooner or later you’ll want your own name over a door, and The Codfather comes up at £35,000." },
  { title: "Word gets round", icon: "people", body: "Help somebody on Hollins and they’ll shout you by name next time. Rob somebody on the High Street and the price of a pint goes up. They’ve got long memories round here." },
  { title: "Blue lights", icon: "siren", body: "Every copper in Brack has a name, and some of them have a price. Pick the wrong one to bribe and you’re explaining that as well. Bail’s expensive. The cells are free." },
  { title: "Check your phone", icon: "phone", body: "Mo’s texted. There’s a job going by the garages, a cab’s four minutes away and the Evening Echo has written something about you. It isn’t flattering." },
];

export interface Boss {
  name: string;
  /** The district they hold. */
  where: string;
  /** One line about them. */
  line: string;
  /** Which street painting sits behind their card (1–4). */
  art: number;
  /** The last one: stamped Final boss. */
  final?: true;
}

export const BOSSES: Boss[] = [
  { name: "The Gaffer", where: "The High Street", art: 1, line: "“This is my street, son. You pay to walk it.”" },
  { name: "Sully Kane", where: "Canal Side Works", art: 2, line: "“Twelve rounds with the best in the country. You won’t last three.”" },
  { name: "The Ratcatcher", where: "Market Square", art: 2, line: "“Everyone ends up on the floor with me. Everyone.”" },
  { name: "Big Lenny", where: "Canal Docks", art: 4, line: "“I lift containers for a living. What d’you think I’ll do to you?”" },
  { name: "Dean Pryce", where: "Kingsway Precinct", art: 3, line: "“Every shop in this precinct pays me. You owe me for walking in.”" },
  { name: "Simone", where: "The Neon Mile", art: 3, line: "“You’ve caused a lot of trouble in my clubs. Let’s settle it on the dance floor.”" },
  { name: "The Underground King", where: "The Deep Line", art: 4, line: "“Down here there’s no daylight and no rules. Just me.”" },
  { name: "Big Dunc", where: "The Pit", art: 1, line: "“Took you long enough. Let’s see what all the fuss is about.”" },
  { name: "Micky W", where: "All over Brack", art: 4, line: "“I’m the hardest man in Brack, son. And it’s the dogs you want to worry about.”", final: true },
];

export const ONLINE_FEATURES: Feature[] = [
  { title: "One town, everybody in it", body: "The lad outside Weatherspoons might be a real person. So might the one behind you. It’ll all run on our own servers." },
  { title: "Bring who you’ve built", body: "Same fighter, same coat, same name. Everything you earned in the story walks in with you." },
  { title: "They learn", body: "You know that trick you do every time? Real people will spot it by the second round." },
  { title: "Get your mates in", body: "Start a crew. Then go and find somebody else’s." },
  { title: "Rank you can’t buy", body: "It only goes up one way: beat somebody who was trying to beat you." },
  { title: "Big nights", body: "Some nights the whole server gets dragged into something. You’ll want to be on." },
];

// ------------------------------------------------------------------------------------------------- news
export type NewsCategory = 'Development diary' | 'Game update' | 'Music release' | 'Cartoons' | 'Online' | 'Community' | 'Patch notes';

/** Pictures that belong together in a scroller, under one name. */
export interface PhotoSet { name: string; shots: { src: string; caption: string }[] }

export interface Article {
  slug: string;
  title: string;
  date: string;
  category: NewsCategory;
  image: string;
  summary: string;
  body: string[];
  featured?: boolean;
  /** Pictures shown under the text, full width, each with a caption. */
  gallery?: { src: string; alt: string; caption: string }[];
  /** A scroller of pictures after the opening paragraph (pages/photoScroller.ts). */
  photos?: { sets: PhotoSet[]; label: string; note: string };
  /** What the forum's copy of the post says, when it should be its own words and not the whole article. */
  forum?: string[];
  /** A suggestions box under the article: account holders post ideas to the Community's Suggestions & Ideas board. */
  suggest?: { heading: string; intro: string };
}

/**
 * Written from the game's merged work (CLAUDE.md work log). New posts go to the top. Once the publishing
 * backend is in (docs/WEBSITE.md, News), this list is what it seeds from.
 */
export const ARTICLES: Article[] = [
  {
    slug: "early-access-october-2027",
    title: "Early access opens 15 October 2027",
    date: "2026-12-25",
    category: "Game update",
    image: "/img/street-3-1672.webp",
    summary: "We\u2019ve got a date. The full Hard Graft opens its doors on Steam, the Microsoft Store and Xbox, and the finished game follows in early 2028.",
    featured: true,
    body: [
      "People keep asking us when. It\u2019s Friday 15 October 2027, at midday UK time. That\u2019s when early access opens for the full Hard Graft, on Steam, the Microsoft Store and Xbox, and there\u2019s a clock on the front of the site if you\u2019d like to watch it with us.",
      "Early access means you\u2019re in before it\u2019s finished. You\u2019ll have Brack in 3D to walk round, and we\u2019ll still be working on it while you do. There\u2019ll be bugs. Some of it will change under your feet. You\u2019ll be able to tell us what\u2019s wrong with it while there\u2019s still time to put it right, and going by the forum, you will.",
      "The full release is early 2028. That one\u2019s on PlayStation as well. It\u2019s the finished town, fully ultra-realistic, and running smoothly without a stutter. The pictures we\u2019ve shown you up to now are an early prototype full of placeholders, so don\u2019t judge it on the curtains.",
      "If you buy Hard Graft here, it\u2019s \u00a39.99 once. That gets you into early access on the first day and the full game when it\u2019s out, with nothing more to pay. We\u2019ll give you a key for Steam, the Microsoft Store or Xbox in time for the doors opening. If you\u2019ve already got a licence, all of that\u2019s yours as well. You don\u2019t have to do anything.",
      "It\u2019s a long way off, we know. The original\u2019s free until then with a free Hard Graft account, and it\u2019s the same town with the same people running it. Get to know the Gaffer now and you\u2019ll recognise him when he\u2019s stood in front of you.",
    ],
    forum: [
      "Early access for the full Hard Graft opens at midday (UK time) on Friday 15 October 2027, on Steam, the Microsoft Store and Xbox. The full release is early 2028.",
      "It won\u2019t be finished when you first get in, which is the point of it. You\u2019ll be walking round Brack in 3D while we\u2019re still working on it, and you can tell us what needs putting right. A licence from our Store gets you both, with a key from us, and if you\u2019ve already bought one you\u2019re sorted.",
      "So, where are you going first? And who are you going with?",
    ],
  },
  {
    slug: "a-walk-round-the-3d-town",
    title: "A walk round the 3D town",
    date: "2026-12-25",
    category: "Development diary",
    image: "/img/news/3d-town/shops-05.webp",
    summary: "The pub, the shops, your own house and a lot more streets. Have a look round Brack in 3D.",
    body: [
      "A few days ago we showed you the first streets of Hard Graft in 3D. This time you can have a look inside.",
      "Weatherspoons used to be one long dark room. Now there\u2019s a proper bar, a carpet you\u2019ll swear you\u2019ve stood on before, and the Firm sat round the tables in the back waiting for somebody to hire them. JD Streets has changing rooms. The police station has a front counter, and a cell round the back that you\u2019ll want to stay out of. The Grand Gamble has a car on a stand in the middle of the floor, and no, you probably won\u2019t win it.",
      "Your own house at 14 Tanner Road is a proper terrace now. There\u2019s a hall with stairs going up, a bedroom at the top of them, the kitchen out the back and a door under the stairs that goes down to the cellar. Do well for yourself and there are better places to buy. One\u2019s got a swimming pool.",
      "We want Brack to look like the North East, so that\u2019s what we\u2019ve been building outside: Tyneside flats with their two front doors side by side, pit cottages, pebbledash council terraces, and yards full of scaffolding and old tyres. The baker\u2019s got stotties in. We\u2019ve even been back over the hedges, fences and brickwork, which sounds daft until you\u2019ve seen the old ones.",
      "It\u2019s still an early prototype. These pictures are from the tools we build it with, not from somebody playing, and everything in them is a placeholder, people included. The finished game will be fully ultra-realistic, with gorgeous graphics and smooth, lag-free play on PC and console.",
      "There\u2019s a lot more of Brack to come, and we\u2019ll keep showing you round as it goes up. Online play comes with the full game, so you\u2019ll be able to walk these streets with other people on them. Early access opens on Friday 15 October 2027, and the full release is early 2028.",
      "Until then, the original\u2019s free. Make a Hard Graft account and you can play it tonight, and tell us below what you want to find when you can walk round the place.",
    ],
    photos: { sets: TOWN_3D, label: "The 3D town", note: "Early prototype, placeholder assets. Not gameplay." },
    forum: [
      "We\u2019ve been building the insides of the 3D town: the pub, the shops, the police station, and your own house with its stairs and its cellar. There are new streets outside too, with Tyneside flats, pit cottages and a baker that sells stotties.",
      "There are a hundred pictures on the news page, with some befores and afters so you can see how far it\u2019s come. It\u2019s still an early prototype and everything in them is a placeholder. The finished game will look a world away from this.",
      "Have a look round, then tell us which place you\u2019d go in first and what you\u2019d want to find there.",
    ],
    suggest: { heading: "Where would you go first?", intro: "Tell us which places you want to walk into and what should be in them. You need a free account to post, and your suggestion goes on the Community\u2019s Suggestions & Ideas board, where others can reply." },
  },
  {
    slug: "hard-graft-is-going-3d",
    title: "Hard Graft is going 3D",
    date: "2026-12-22",
    category: "Development diary",
    image: "/img/news/going-3d-hollins-high-street.webp",
    summary: "We\u2019ve started building Hard Graft in 3D. Here\u2019s a first look at a very early prototype.",
    body: [
      "Hard Graft is going 3D. Since the start it\u2019s been a side-scroller, walking left and right along one long street. Now you’re stood in the middle of it, with the camera at your fighter’s back and the whole street going on round you.",
      "This is the very beginning. The screenshots below come from our first prototype, and everything in them is a placeholder: the buildings, the cars, the people, the lot. The finished game will be fully ultra-realistic, so expect it to look a world away from what you see here.",
      "It’s going to look gorgeous, and it’s going to run smoothly on PC and console without a stutter. That takes a while to get right. We could have kept quiet until it was finished, but we’re no good at keeping quiet.",
      "In the meantime, the original side-scroller is still on this site, free to play with a free Hard Graft account. The full game comes with online play. Early access opens on 15 October 2027, and a licence bought now gets you in from the first day.",
      "What would you like to see in the 3D town? Tell us below. We read every suggestion.",
    ],
    suggest: { heading: "What would you like to see?", intro: "Places you\u2019d like to walk round, things you\u2019d like to do, anything from the side-scroller you want us to get right. You need a free account to post, and your suggestion goes on the Community\u2019s Suggestions & Ideas board, where others can reply." },
    gallery: [
      { src: "/img/news/going-3d-estate-pavement.webp", alt: "The fighter walking along a pavement past bay-windowed terraces, skips and a shopping trolley, with the subway sign across the road", caption: "The estate in the first prototype. Placeholder assets." },
      { src: "/img/news/going-3d-terraced-road.webp", alt: "A long straight road of red-brick terraces and corner shops stretching into the distance ahead of the fighter", caption: "A terraced road in the first prototype. Placeholder assets." },
      { src: "/img/news/going-3d-hollins-terraces.webp", alt: "The fighter on the road beside bay-windowed terraces with parked blue cars and street lamps", caption: "Hollins in the first prototype. Placeholder assets." },
    ],
  },
  {
    slug: "series-1-on-dopetv",
    title: "Series 1 is now on DopeTV",
    date: "2026-12-19",
    category: "Cartoons",
    image: "https://i.ytimg.com/vi/HrcokmBXuOk/hqdefault.jpg",
    summary: "A talking fish, a pigeon in court and Grandpa buying Scotland. All ten episodes are on.",
    body: [
      "Remember flicking through the satellite box at one in the morning with nothing on? DopeTV is that, except there’s something on. Eight channels, running all day and night. Land on one halfway through an episode and that’s your own fault.",
      "There are ten episodes in Series 1. A man downloads one game and ends up with a talking fish. By the end of it Grandpa’s bought Scotland for £500, and Di Granny’s running an airline. It makes sense at the time.",
      "If you’d rather do it properly, Box Sets has them in order. The Series 1 trailer and the Di Pigeon Clan video are on their way.",
    ],
  },
  {
    slug: "the-website-is-here",
    title: "Welcome to the new Hard Graft website",
    date: "2026-12-19",
    category: "Community",
    image: "/img/street-3-1024.webp",
    summary: "The game’s got a proper home at last. Come in, mind the step.",
    body: [
      "We’ve been sending people links to a half-built game for weeks, so it’s about time there was a front door. There’s a map of Brack to get lost in, every song from the game on Spliffify and the cartoons on DopeTV.",
      "Press Play now and you’re on Tanner Road, straight in your browser. We’re still building it, so if a wall’s moved since last week, that was us.",
      "The Community forum is open in preview too. You can already post and reply, but until player accounts go live, your posts are only saved in your own browser.",
    ],
  },
  {
    slug: "ten-new-tracks",
    title: "Ten new tracks on CaliLabs FM",
    date: "2026-12-13",
    category: "Music release",
    image: "/art/radio/worldwide_squelch.webp",
    summary: "Ten more from Leeko, DECCA and VINI x MAD DECCA. Kilowatt’s going to need a longer shift.",
    body: [
      "Kilowatt’s got ten new records on the desk. They’re on CaliLabs FM now and in the music on your phone, and every one’s got its own cover.",
      "Cash Is King (Yorkshire Mix) and Swing Then are DECCA’s. Brasil to the Toon is VINI x MAD DECCA, and it goes exactly where it says. The rest are Leeko’s, Different Calibre and Worldwide Squelch among them.",
      "You don’t have to go and stand by a radio in Brack to hear them. They’re all on Spliffify.",
    ],
  },
  {
    slug: "kilowatt-on-air",
    title: "Meet Kilowatt, the voice of CaliLabs FM",
    date: "2026-12-05",
    category: "Game update",
    image: "/art/radio/calilabs_fm.webp",
    summary: "He’s got sixty things to say between records, and some of them are about you.",
    body: [
      "Somebody’s finally switched the microphone on at CaliLabs FM. His name’s Kilowatt. He’s got 60 links between songs, 14 adverts for the sort of businesses that need them, and a news bulletin that mentions what you did last night. Yes, that.",
      "Take your earbuds out when you get in and the radio in the kitchen will be on the same song, at the same bit. Go down to the basement and you’ll hear it through the floor.",
      "You’ll need CaliPods to listen while you’re out. The radio comes with the house.",
    ],
  },
  {
    slug: "twelve-songs-and-the-house-radio",
    title: "Twelve more songs, and a radio for every home",
    date: "2026-12-04",
    category: "Music release",
    image: "/art/radio/council_estate_royalty.webp",
    summary: "Council Estate Royalty, Last Bus Home, High Street Stories (NE28) and nine others you’ll be humming in the shower.",
    body: [
      "Leeko’s been busy. There are twelve more of his on CaliLabs FM, and Kilowatt’s got something to say before every one.",
      "There’s a CaliLabs radio in every house now as well. Put it where you like and paint it what colour you like. Don’t try and sell it. We’ve told every shop in town.",
    ],
  },
  {
    slug: "living-world-side-streets",
    title: "Development diary: from one street to a whole town",
    date: "2026-11-28",
    category: "Development diary",
    image: "/img/street-2-1024.webp",
    summary: "Ten side streets, a clock that doesn’t wait for you, and a wallet on the pavement that might not be your lucky day.",
    body: [
      "Hard Graft used to be one long street. You could walk it end to end, and that was your lot. Now it’s the main road, and there are ten ways off it.",
      "Somebody’s hidden something down every one of them. Somebody’s usually stood near it, too. Mill Lane, the Canal Towpath, Chandler’s Lane, Neon Alley: walk into the junction and you’re round the corner.",
      "It’s got a clock as well. You start at eight on Monday morning and it runs from there. It gets dark, the lamps come on and people go home. Most people.",
      "Then there’s everything you didn’t plan for. Happy hour, payday Friday, match day, chucking-out time. A wallet on the pavement with nobody near it, which is either your lucky day or it isn’t.",
    ],
  },
  {
    slug: "the-brack-metro",
    title: "All aboard the Brack Metro",
    date: "2026-11-28",
    category: "Game update",
    image: "/img/street-4-1024.webp",
    summary: "Seven stations and a train every ninety seconds. That’s how you know it’s made up.",
    body: [
      "Those stairwells go somewhere now. There’s a ticket hall at the bottom, a platform, and a train every ninety seconds that waits twenty-four with its doors open. Miss it and you’ll have to stand there not making eye contact until the next one.",
      "There aren’t any barriers. You pay when you get on, cash or card. The shutters are down at most of them to begin with, and they stay down until you’ve had a word with whoever runs that end of town.",
    ],
  },
  {
    slug: "getting-nicked",
    title: "Police, bail and a night in the cells",
    date: "2026-11-26",
    category: "Game update",
    image: "/img/street-1-1024.webp",
    summary: "They’ve all got names now. A few of them have got prices.",
    body: [
      "There are six officers on every patch, and you’ll get to know them. When one catches up with you, you can go quietly, you can swing for him, or you can find out what he’d take to look the other way. Ask an honest one and you’ve just made it worse. Don’t expect to outgrow them either. However good you get, they turn up better.",
      "If you’re nicked, you pay the bail or you do the time, and there are bars on the cell now. Really push it and there’s a manhunt: no cabs, no Metro, nowhere to sit it out. It stops when they’ve got you.",
    ],
  },
];
