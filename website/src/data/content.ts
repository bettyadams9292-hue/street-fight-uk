/**
 * The site's words and media, kept out of the components so they can be changed (or moved to a CMS, see
 * docs/WEBSITE.md) without touching layout code. Every fact here comes from the game itself (CLAUDE.md,
 * docs/LIVING_WORLD.md, the source): nothing is promised that the game doesn't have.
 */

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

export const TRAILER: { src: string | null; poster: number } = { src: null, poster: 1 };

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
  { name: 'Tanner Road Estate', line: 'Where you start. Tower blocks, a row of lock-up garages and lads who don\u2019t take to new faces.', art: 1 },
  { name: 'The Back Alleys', line: 'Cobbles, bins and back doors. Dodgy Del and Nails do their business down here.', art: 2 },
  { name: 'Canal Docks', line: 'Wharves and warehouses along the water. Big Lenny runs it, and he knows who comes and goes.', art: 4 },
  { name: 'The Neon Mile', line: 'Clubs, the casino and Simone. Busy after dark, and worse just before it gets light.', art: 3 },
];

export interface Feature {
  title: string;
  body: string;
}

export const FEATURES: Feature[] = [
  { title: 'Fighting that has weight to it', body: 'Punches, kicks, grabs and finishers, all from motion capture. Time your presses and the strings link up. Mash the buttons and you flail and leave yourself open. Thirty-six weapons, swung or thrown. No guns.' },
  { title: 'The clock keeps running', body: 'The day starts at eight on Monday morning. Lamps come on at dusk, shops shut at night, the streets empty out late and fill up again on payday Friday.' },
  { title: 'More than one way to earn', body: 'Pull pints at Weatherspoons, run jobs for five contacts, take the lease on a chippy or a car wash, or fight your way to the \u00a33,000 title at the Arches.' },
  { title: 'Your name gets about', body: 'Each district keeps its own opinion of you. Get known and doors open. Get hated and the shops put their prices up.' },
  { title: 'The Old Bill keep score', body: 'So do the locals and the gangs. Some coppers take a bung and some don\u2019t. Get nicked and it\u2019s bail or a night in the cells.' },
  { title: 'A phone in your pocket', body: 'Maps, cabs, your bank, the radio and a browser full of the town\u2019s own websites, with more apps to download from CaliStore.' },
];

export interface Boss {
  name: string;
  where: string;
}

export const BOSSES: Boss[] = [
  { name: 'Sully', where: 'runs the card at the Arches' },
  { name: 'The Gaffer', where: 'Tanner Road and the High Street' },
  { name: 'The Ratcatcher', where: 'Market Square' },
  { name: 'Big Lenny', where: 'Canal Docks' },
  { name: 'Dean Pryce', where: 'the Riverside Centre' },
  { name: 'Simone', where: 'the Neon Mile' },
  { name: 'Big Dunc', where: 'Hale House' },
  { name: 'The Underground King', where: 'the Deep Line' },
];

export const ONLINE_FEATURES: Feature[] = [
  { title: 'Our own servers', body: 'Shared towns run on our servers, not on somebody\u2019s laptop.' },
  { title: 'The fighter you already have', body: 'Your character from the story comes with you: level, kit, name and all.' },
  { title: 'Real opponents', body: 'The same fighting as the story, against people who learn your habits.' },
  { title: 'Crews', body: 'Run with your mates, and fall out with theirs.' },
  { title: 'A standing that means something', body: 'It only goes up by beating people who can fight back.' },
  { title: 'Event nights', body: 'Set nights when something happens across the whole server.' },
];

// ------------------------------------------------------------------------------------------------- news
export type NewsCategory = 'Development diary' | 'Game update' | 'Music release' | 'Cartoons' | 'Online' | 'Community' | 'Patch notes';

export interface Article {
  slug: string;
  title: string;
  date: string;
  category: NewsCategory;
  image: string;
  summary: string;
  body: string[];
  featured?: boolean;
}

/**
 * Written from the game's merged work (CLAUDE.md work log). New posts go to the top. Once the publishing
 * backend is in (docs/WEBSITE.md, News), this list is what it seeds from.
 */
export const ARTICLES: Article[] = [
  {
    slug: 'series-1-on-dopetv',
    title: 'Series 1 is on DopeTV',
    date: '2026-12-19',
    category: 'Cartoons',
    image: 'https://i.ytimg.com/vi/HrcokmBXuOk/hqdefault.jpg',
    summary: 'All ten episodes, from Di Fish to Di Scotland, on eight channels that run all day.',
    body: [
      'Our cartoon series has a home on the site. DopeTV is a programme guide in the style of the old satellite boxes: eight channels, each looping its own run of episodes, and a telly that joins whatever\u2019s on where it\u2019s got to.',
      'Series 1 is ten short episodes set in the same world as the game. It starts with a man who downloads one game and a fish that talks, and ends with Grandpa buying Scotland for \u00a3500. Di Granny gets an airline in between.',
      'If you\u2019d rather start at the beginning, Box Sets has every episode in order. The Series 1 trailer and the Di Pigeon Clan video are next.',
    ],
  },
  {
    slug: 'the-website-is-here',
    title: 'The Hard Graft website is up',
    date: '2026-12-19',
    category: 'Community',
    image: '/img/street-3-1024.webp',
    summary: 'The game, the music, the cartoons and the forum, in one place.',
    body: [
      'Hard Graft has a proper home now. Read about the town, listen to every song from the game on Spliffify, watch the cartoons on DopeTV and follow how the game is coming along here on the News page.',
      'Play now takes you straight into the game in your browser. We\u2019re still building it, so it changes most weeks.',
      'The Community forum is open in preview. You can post and reply, but until accounts go live your posts are only kept in your own browser.',
    ],
  },
  {
    slug: 'ten-new-tracks',
    title: 'Ten new tracks on CaliLabs FM',
    date: '2026-12-13',
    category: 'Music release',
    image: '/art/radio/worldwide_squelch.webp',
    summary: 'Leeko, DECCA and VINI x MAD DECCA add ten songs to the station, from Brasil to the Toon to Worldwide Squelch.',
    featured: true,
    body: [
      'The station inside the game has its biggest drop yet: ten new songs, each with its own cover, playing on CaliLabs FM and in your phone\u2019s library.',
      'DECCA brings Cash Is King (Yorkshire Mix) and Swing Then, and VINI x MAD DECCA bring Brasil to the Toon. The rest are Leeko\u2019s, Different Calibre and Worldwide Squelch among them.',
      'You can stream all ten on Spliffify now.',
    ],
  },
  {
    slug: 'kilowatt-on-air',
    title: 'Kilowatt is on the air',
    date: '2026-12-05',
    category: 'Game update',
    image: '/art/radio/calilabs_fm.webp',
    summary: 'CaliLabs FM has a presenter, with links between songs, late-night chat, the town\u2019s adverts and news about what you\u2019ve been up to.',
    body: [
      'CaliLabs FM is a proper station now. Kilowatt, the presenter, has 60 links and 14 adverts for businesses in town, and his news bulletins only cover what\u2019s happened in your own game.',
      'The whole station runs from one running order, so swapping your earbuds for the radio at home never starts a song again. A radio in a room sounds like it\u2019s in that room, and muffled from the basement.',
      'You\u2019ll need CaliPods for the phone app. Every house comes with a radio of its own.',
    ],
  },
  {
    slug: 'twelve-songs-and-the-house-radio',
    title: 'Twelve more songs, and a radio in every house',
    date: '2026-12-04',
    category: 'Music release',
    image: '/art/radio/council_estate_royalty.webp',
    summary: 'Council Estate Royalty, Last Bus Home, High Street Stories (NE28) and nine more join the station.',
    body: [
      'Leeko\u2019s next twelve songs are on CaliLabs FM, each with its own cover and an intro from Kilowatt.',
      'Every house now comes with a CaliLabs radio. You can move it, put it away or change its colour. You can\u2019t sell it.',
    ],
  },
  {
    slug: 'living-world-side-streets',
    title: 'Development diary: side streets and a living town',
    date: '2026-11-28',
    category: 'Development diary',
    image: '/img/street-2-1024.webp',
    summary: 'The long street becomes a main road, with ten side streets, a clock and street events.',
    body: [
      'Hard Graft started life as one long street. This round of work turns it into a town. The long street stays as the main road, and ten side streets now leave it at junctions and join it again further along.',
      'Each side street has its own stashes, things to search and a fight you can take or walk past: Mill Lane, the Canal Towpath, Chandler\u2019s Lane, Neon Alley and the rest. Walk into the mouth of a junction and you turn in.',
      'The town keeps time now too. The clock starts at eight on Monday morning, the light changes through the day, lamps and windows come on after dark and the streets quieten down late.',
      'Then there are street events: happy hour, payday Friday, match day, chucking-out time, a wallet on the pavement. You\u2019ll get one at most each time you visit a street.',
    ],
  },
  {
    slug: 'the-brack-metro',
    title: 'The Brack Metro runs to a timetable',
    date: '2026-11-28',
    category: 'Game update',
    image: '/img/street-4-1024.webp',
    summary: 'Seven stations, a train every ninety seconds, and people getting on and off it.',
    body: [
      'Every subway stairwell now leads down to a real station, with a ticket hall, a platform and a train on a timetable. One pulls in every ninety seconds and waits twenty-four with its doors open.',
      'There are no barriers. You pay as you get on, in cash or on your card. Each station stays shuttered until you\u2019ve dealt with that district\u2019s boss.',
    ],
  },
  {
    slug: 'getting-nicked',
    title: 'Getting nicked: custody, bail and bent coppers',
    date: '2026-11-26',
    category: 'Game update',
    image: '/img/street-1-1024.webp',
    summary: 'The Old Bill have names now. Some of them take a bung, and the cells have bars.',
    body: [
      'Every district has six named officers, and some of them are bent. When they turn up you can offer a bung, come quietly or have a go. They\u2019re always built a step ahead of you, so you can\u2019t outgrow them.',
      'Once you\u2019re booked in, you pay bail or do your time in a cell. Push your heat all the way up and it turns into a manhunt: no cabs, no Metro and no sleeping it off until they\u2019ve got you.',
    ],
  },
];
