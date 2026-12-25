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
  { id: 'shot-club', label: 'The Arches fight club', src: null, alt: 'The pit under Kane\u2019s Boxing' },
];

export interface Place {
  name: string;
  line: string;
  /** Which street painting (1–4). */
  art: number;
}

export const PLACES: Place[] = [
  { name: "Tanner Road Estate", line: "Home, for now. Tower blocks, lock-up garages and a lot of lads who don\u2019t like the look of you. Everybody starts here. Nobody with any sense stays long.", art: 1 },
  { name: "The Back Alleys", line: "Behind the shops, where the street lights don\u2019t reach. If you need something sorted and you\u2019d rather nobody asked questions, this is where you go.", art: 2 },
  { name: "Canal Docks", line: "Old wharves and warehouses along the water. Everything that comes into town goes past Big Lenny first, and he\u2019ll want to know who you are.", art: 4 },
  { name: "The Neon Mile", line: "The town after dark: clubs, a casino and bright lights, all of it Simone\u2019s. The best nights out start here. So do the worst ones.", art: 3 },
];

export interface Feature {
  title: string;
  body: string;
  /** An icon name from lib/dom.ts. */
  icon?: string;
}

export const FEATURES: Feature[] = [
  { title: "Every hit lands", icon: "fist", body: "The fighting is built from real motion capture, so every punch, kick, grab and finisher has proper weight behind it. Time your attacks and they flow into combos. Mash the buttons and you\u2019ll flail about and leave yourself wide open. And when things get desperate, there are 36 weapons to pick up and swing or throw." },
  { title: "A town that keeps its own time", icon: "clock", body: "The clock starts at eight on Monday morning and never stops. Shops open and close, the street lamps come on at dusk, the streets go quiet late at night and fill right back up on payday Friday. There\u2019s always something going on." },
  { title: "Make your money your way", icon: "coins", body: "Pull pints behind the bar, take on jobs from five local contacts, run your own chippy or car wash, or climb the ladder at the Arches fight club for a \u00a33,000 title belt. How you get rich is up to you." },
  { title: "People remember you", icon: "people", body: "Every district makes up its own mind about you. Win them over and doors start opening and prices come down. Get on their wrong side and you\u2019ll feel it every time you walk into a shop." },
  { title: "Trouble follows you", icon: "siren", body: "The police, the locals and the gangs are all watching what you get up to. Push your luck and you could be arrested and spending a night in the cells. Push it too far and the whole town comes looking for you." },
  { title: "Your phone does it all", icon: "phone", body: "Maps, taxis, your bank, the radio and a browser full of the town\u2019s own websites, all in your pocket. Download more apps as you go and set it up the way you like." },
];

export interface Boss {
  name: string;
  /** The district they hold. */
  where: string;
  /** One line about them. */
  line: string;
  /** Which street painting sits behind their card (1–4). */
  art: number;
}

export const BOSSES: Boss[] = [
  { name: "Sully", where: "The Arches", art: 2, line: "Sully runs the fight card in the cellar under Kane\u2019s Boxing. Put him down and the pit is yours to fight in." },
  { name: "The Gaffer", where: "Tanner Road and the High Street", art: 1, line: "He\u2019s held the estate and the High Street for years, and he isn\u2019t about to share them with a new face." },
  { name: "The Ratcatcher", where: "Market Square", art: 2, line: "Nothing moves through the market without the Ratcatcher hearing about it first." },
  { name: "Big Lenny", where: "Canal Docks", art: 4, line: "Everything that comes in on the water goes past Big Lenny. He\u2019ll want to know who you are, and he won\u2019t like the answer." },
  { name: "Dean Pryce", where: "The Riverside Centre", art: 3, line: "The shopping centre looks respectable from the outside. Dean Pryce makes sure it stays that way, whatever it takes." },
  { name: "Simone", where: "The Neon Mile", art: 3, line: "The clubs, the casino and the bright lights all belong to Simone. On the Neon Mile, her word is final." },
  { name: "Big Dunc", where: "Hale House", art: 1, line: "Behind the gates of Hale House, Big Dunc waits for anyone who\u2019s made it this far. Not many have." },
  { name: "The Underground King", where: "The Deep Line", art: 4, line: "Somebody has been running things from the dark at the end of the Metro line. You\u2019ll have to go down there to find out who." },
];

export const ONLINE_FEATURES: Feature[] = [
  { title: "Our own servers", body: "Shared towns run on servers we look after, not on another player\u2019s machine." },
  { title: "Bring your fighter", body: "The character you built in the story comes with you, with your level, your gear and your name." },
  { title: "Real opponents", body: "The same fighting you know from the story, against real people who\u2019ll start to learn your habits." },
  { title: "Crews", body: "Team up with your mates and take on everyone else\u2019s." },
  { title: "Rankings that mean something", body: "Your rank only goes up by beating people who can fight back." },
  { title: "Event nights", body: "Special nights when something big happens across the whole server." },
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
    slug: "a-walk-round-the-3d-town",
    title: "A walk round the 3D town",
    date: "2026-12-25",
    category: "Development diary",
    image: "/img/news/3d-town/shops-05.webp",
    summary: "The pub, the shops, your own house and a lot more streets. Have a look round the 3D version of Brack.",
    featured: true,
    body: [
      "A few days ago we showed you the first streets of Hard Graft in 3D. This time you can have a look inside.",
      "Weatherspoons used to be one long dark room. Now there\u2019s a proper bar, a carpet you\u2019ll swear you\u2019ve stood on before, and the Firm sat round the tables in the back waiting for somebody to hire them. JD Streets has changing rooms. The police station has a front counter, and a cell round the back that you\u2019ll want to stay out of. The Grand Gamble has a car on a stand in the middle of the floor, and no, you probably won\u2019t win it.",
      "Your own house at 14 Tanner Road is a proper terrace now. There\u2019s a hall with stairs going up, a bedroom at the top of them, the kitchen out the back and a door under the stairs that goes down to the cellar. Do well for yourself and there are better places to buy. One\u2019s got a swimming pool.",
      "We want Brack to look like the North East, so that\u2019s what we\u2019ve been building outside: Tyneside flats with their two front doors side by side, pit cottages, pebbledash council terraces, and yards full of scaffolding and old tyres. The baker\u2019s got stotties in. We\u2019ve even been back over the hedges, fences and brickwork, which sounds daft until you\u2019ve seen the old ones.",
      "It\u2019s still an early prototype. These pictures are from the tools we build it with, not from somebody playing, and everything in them is a placeholder, people included. The finished game will be fully ultra-realistic, with gorgeous graphics and smooth, lag-free play on your phone or your computer.",
      "There\u2019s a lot more of Brack to come, and we\u2019ll keep showing you round as it goes up. Online play arrives with the 3D game, so you\u2019ll be able to walk these streets with other people on them. We haven\u2019t set a date. You\u2019ll hear it here first when we do.",
      "Until then, the 2D game is free. Make a Hard Graft account and you can play it tonight, and tell us below what you want to find when you get to the 3D one.",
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
      "Hard Graft is going 3D. Since the start it\u2019s been a side-scroller, walking left and right along one long street. Now we\u2019re building it as a full 3D town, with the camera behind your fighter and the whole street around you.",
      "This is the very beginning. The screenshots below come from our first prototype, and everything in them is a placeholder: the buildings, the cars, the people, the lot. The finished game will be fully ultra-realistic, so expect it to look a world away from what you see here.",
      "We\u2019re making Hard Graft 3D to look gorgeous and play beautifully, smooth and lag-free on your phone or your computer. Getting it right takes time, and we\u2019d rather show you early than keep it to ourselves.",
      "In the meantime, the 2D game on this site is free to play with a free Hard Graft account. When the 3D game is ready it comes with online play, as Hard Graft 3D and Online, and a licence bought now is on your account for the day it arrives.",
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
    summary: "All ten episodes, from Di Fish to Di Scotland, are on air now across eight channels that run all day.",
    body: [
      "Our cartoon series has found a home. DopeTV is a TV guide inspired by the old satellite boxes, with eight channels each playing their own run of episodes around the clock. Pick a channel and you join whatever\u2019s on, right where it\u2019s got to.",
      "Series 1 is ten short episodes set in the world of Hard Graft. It kicks off with a man who downloads one game and ends up with a talking fish, and it finishes with Grandpa buying Scotland for \u00a3500. Somewhere in between, Di Granny starts her own airline.",
      "Want to watch from the beginning? Box Sets has every episode in order. The Series 1 trailer and the Di Pigeon Clan video are coming next.",
    ],
  },
  {
    slug: "the-website-is-here",
    title: "Welcome to the new Hard Graft website",
    date: "2026-12-19",
    category: "Community",
    image: "/img/street-3-1024.webp",
    summary: "The game, the music, the cartoons and the community, all in one place.",
    body: [
      "Hard Graft finally has a proper home. This is where you can find out about the town, stream every song from the game on Spliffify, catch the cartoons on DopeTV and keep up with everything we\u2019re working on.",
      "Hit Play now and you\u2019re straight into the game, right in your browser. We\u2019re still building it, so expect something new most weeks.",
      "The Community forum is open in preview too. You can already post and reply, but until player accounts go live, your posts are only saved in your own browser.",
    ],
  },
  {
    slug: "ten-new-tracks",
    title: "Ten new tracks on CaliLabs FM",
    date: "2026-12-13",
    category: "Music release",
    image: "/art/radio/worldwide_squelch.webp",
    summary: "Our biggest music drop yet, with new songs from Leeko, DECCA and VINI x MAD DECCA.",
    body: [
      "CaliLabs FM, the radio station inside the game, has just had its biggest update yet. Ten brand-new songs are playing on air and in your phone\u2019s music library, each with its own cover art.",
      "DECCA brings Cash Is King (Yorkshire Mix) and Swing Then, VINI x MAD DECCA team up on Brasil to the Toon, and Leeko delivers the rest, including Different Calibre and Worldwide Squelch.",
      "Can\u2019t wait to hear them in the game? All ten are streaming on Spliffify right now.",
    ],
  },
  {
    slug: "kilowatt-on-air",
    title: "Meet Kilowatt, the voice of CaliLabs FM",
    date: "2026-12-05",
    category: "Game update",
    image: "/art/radio/calilabs_fm.webp",
    summary: "The station has a presenter, with chat between songs, adverts for local businesses and news about what you\u2019ve been up to.",
    body: [
      "CaliLabs FM has a voice. Kilowatt is the station\u2019s presenter, and he\u2019s got plenty to say: 60 links between songs, 14 adverts for businesses around town, and news bulletins about the things you\u2019ve actually done in your game.",
      "The whole station runs on one schedule, so switching from your earbuds to the radio at home picks the song up right where you left it. Radios sound like they\u2019re really in the room with you, and muffled if you\u2019re down in the basement.",
      "You\u2019ll need a pair of CaliPods to listen on your phone. Every house comes with its own radio.",
    ],
  },
  {
    slug: "twelve-songs-and-the-house-radio",
    title: "Twelve more songs, and a radio for every home",
    date: "2026-12-04",
    category: "Music release",
    image: "/art/radio/council_estate_royalty.webp",
    summary: "Council Estate Royalty, Last Bus Home, High Street Stories (NE28) and nine more are on the station.",
    body: [
      "Twelve more of Leeko\u2019s songs have landed on CaliLabs FM, each with its own cover art and an intro from Kilowatt.",
      "Every house in the game now comes with its own CaliLabs radio, too. Move it, store it or give it a new colour. Just don\u2019t try to sell it.",
    ],
  },
  {
    slug: "living-world-side-streets",
    title: "Development diary: from one street to a whole town",
    date: "2026-11-28",
    category: "Development diary",
    image: "/img/street-2-1024.webp",
    summary: "The main road gets ten side streets, a working clock and events that change your day.",
    body: [
      "Hard Graft started out as one long street. This round of work turns it into a proper town. That long street is now the main road, with ten side streets branching off it and joining back up further along.",
      "Every side street has its own hidden stashes, things to search and a fight you can take on or walk away from. Explore Mill Lane, the Canal Towpath, Chandler\u2019s Lane, Neon Alley and more. To turn down one, just walk into the junction.",
      "The town keeps time now as well. The clock starts at eight on Monday morning, the light changes through the day, street lamps and windows glow after dark, and everything quietens down late at night.",
      "On top of that, we\u2019ve added street events: happy hour, payday Friday, match day, closing time at the pub, a wallet lying on the pavement. Every time you visit a street, there might be something going on.",
    ],
  },
  {
    slug: "the-brack-metro",
    title: "All aboard the Brack Metro",
    date: "2026-11-28",
    category: "Game update",
    image: "/img/street-4-1024.webp",
    summary: "Seven stations, a train every ninety seconds and passengers getting on and off.",
    body: [
      "Head down any subway stairwell and you\u2019ll find a real station underneath, with a ticket hall, a platform and trains that run to a timetable. A new one pulls in every ninety seconds and waits twenty-four seconds with its doors open.",
      "There are no ticket barriers. You pay as you board, with cash or your card. Each station stays shut until you\u2019ve beaten the boss who runs that district, so the Metro grows as you do.",
    ],
  },
  {
    slug: "getting-nicked",
    title: "Police, bail and a night in the cells",
    date: "2026-11-26",
    category: "Game update",
    image: "/img/street-1-1024.webp",
    summary: "Every officer has a name now, not all of them are honest, and the cells have bars.",
    body: [
      "The police in Hard Graft just got a lot more personal. Each district has six named officers, and not all of them play by the rules. When they catch up with you, you can try to pay them off, go quietly or put up a fight. They always stay a step ahead of you, so you\u2019ll never simply outgrow them.",
      "Get arrested and you\u2019ll either pay your bail or serve your time behind bars. Keep pushing your luck and it turns into a full manhunt: no taxis, no Metro and no lying low until they\u2019ve caught you.",
    ],
  },
];
