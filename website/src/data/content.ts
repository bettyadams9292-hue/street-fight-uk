/**
 * The site's words and media, kept out of the components so they can be changed (or moved to a CMS, see
 * docs/WEBSITE.md) without touching layout code. Every fact here comes from the game itself (CLAUDE.md,
 * docs/LIVING_WORLD.md, the source): nothing is promised that the game doesn't have.
 */

/** The painted key art in the game's public/art/menu, by Leeko. */
export const ART = {
  logo: '/art/menu/logo-hard-graft.webp',
  streets: ['/art/menu/street-1.webp', '/art/menu/street-2.webp', '/art/menu/street-3.webp', '/art/menu/street-4.webp'],
  fighters: ['/art/menu/fighter-1.webp', '/art/menu/fighter-2.webp', '/art/menu/fighter-3.webp', '/art/menu/fighter-4.webp', '/art/menu/fighter-5.webp'],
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

export const TRAILER: { src: string | null; poster: string } = { src: null, poster: ART.streets[0] };

export const SCREENSHOTS: MediaSlot[] = [
  { id: 'shot-high-street', label: 'The High Street at night', src: null, alt: 'Gameplay on the High Street at night' },
  { id: 'shot-fight', label: 'A street fight with your crew', src: null, alt: 'A fight on Tanner Road Estate' },
  { id: 'shot-metro', label: 'A Brack Metro platform', src: null, alt: 'A train pulling into a Metro platform' },
  { id: 'shot-phone', label: 'Your phone and its apps', src: null, alt: 'The in-game CaliPhone open on Maps' },
  { id: 'shot-home', label: 'Home, the basement and the grow', src: null, alt: 'The player\u2019s house' },
  { id: 'shot-club', label: 'The Arches fight club', src: null, alt: 'The pit under Kane\u2019s Boxing' },
];

/** Counted from the game's source on 19 Dec 2026 (docs/LIVING_WORLD.md audit and later work). */
export const NUMBERS: [string, string][] = [
  ['20', 'districts along the main road'],
  ['10', 'side streets off it'],
  ['7', 'Metro stations under the town'],
  ['33', 'original tracks on the radio'],
];

export interface Place {
  name: string;
  line: string;
  art: string;
}

export const PLACES: Place[] = [
  { name: 'Tanner Road Estate', line: 'Where it starts. Garages, tower blocks and lads who don\u2019t like new faces.', art: ART.streets[0] },
  { name: 'The Back Alleys', line: 'Setts, bins and back doors. Dodgy Del and Nails do business down here.', art: ART.streets[1] },
  { name: 'Canal Docks', line: 'Wharves, warehouses and Big Lenny\u2019s patch along the water.', art: ART.streets[3] },
  { name: 'The Neon Mile', line: 'Clubs, the casino and Simone. Busy after dark, dangerous before dawn.', art: ART.streets[2] },
];

export interface Feature {
  title: string;
  body: string;
}

export const FEATURES: Feature[] = [
  { title: 'Fights with weight', body: 'Motion-captured punches, kicks, grabs and finishers. Strings link one press at a time; mash and you flail. 36 weapons, all swung or thrown, never guns.' },
  { title: 'A town that keeps time', body: 'A clock runs from Monday morning. Lamps come on, shops shut for the night, the crowd thins out late, and payday Friday brings everyone out.' },
  { title: 'Earn it, any way you like', body: 'Shifts behind the bar, jobs for five contacts, leases on a chippy or a car wash, or a fight-club title worth \u00a33,000.' },
  { title: 'Your name means something', body: 'Every district remembers you. Get known and the doors open; get hated and the shopkeepers charge you for it.' },
  { title: 'Heat, and the Old Bill', body: 'Police, locals and the gangs each keep score. Bent coppers take a bung. Get nicked and you pay bail or do your time.' },
  { title: 'A phone in your pocket', body: 'Maps, cabs, your bank, the radio, a web browser with the town\u2019s own sites, and apps to download from CaliStore.' },
];

export interface Boss {
  name: string;
  where: string;
}

export const BOSSES: Boss[] = [
  { name: 'Sully', where: 'opens the Arches fight club' },
  { name: 'The Gaffer', where: 'Tanner Road and the High Street' },
  { name: 'The Ratcatcher', where: 'Market Square' },
  { name: 'Big Lenny', where: 'Canal Docks' },
  { name: 'Dean Pryce', where: 'the Riverside Centre' },
  { name: 'Simone', where: 'the Neon Mile' },
  { name: 'Big Dunc', where: 'Hale House' },
  { name: 'The Underground King', where: 'the Deep Line' },
];

export const ONLINE_FEATURES: Feature[] = [
  { title: 'Dedicated servers', body: 'Shared towns hosted by us, not on a player\u2019s machine.' },
  { title: 'Bring your character', body: 'The fighter you built in the story, with their level, kit and name.' },
  { title: 'Player against player', body: 'The same fighting system, against people who read you back.' },
  { title: 'Crews and rivalries', body: 'Run with your mates. Hold a grudge against theirs.' },
  { title: 'Competitive progression', body: 'Standing that only goes up by beating people who can fight.' },
  { title: 'Online events', body: 'Nights when something is happening across the whole server.' },
];

// ------------------------------------------------------------------------------------------------- news
export type NewsCategory = 'Development diary' | 'Game update' | 'Music release' | 'Online' | 'Community' | 'Patch notes';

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
    slug: 'the-website-is-here',
    title: 'The Hard Graft website is here',
    date: '2026-12-19',
    category: 'Community',
    image: '/art/menu/street-3.webp',
    summary: 'One place for the game, the music, the news and the people who play it.',
    body: [
      'Hard Graft has its own home now. You can read about the town, listen to every original track on Hard Graft Radio, follow development here, and talk about the game in the Community.',
      'The game isn\u2019t out yet, so the Play button says Coming soon. When that changes, it\u2019ll say so here first.',
      'The Community is open in preview: you can try posting and replying now, but posts are only kept in your own browser until accounts go live.',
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
      'The in-game station takes its biggest drop yet: ten new songs, each with its own cover, all playing on CaliLabs FM and in your phone\u2019s library.',
      'DECCA brings Cash Is King (Yorkshire Mix) and Swing Then, and VINI x MAD DECCA bring Brasil to the Toon. The rest are Leeko\u2019s, including Different Calibre and Worldwide Squelch.',
      'All of them are on Hard Graft Radio now.',
    ],
  },
  {
    slug: 'kilowatt-on-air',
    title: 'Kilowatt is on the air',
    date: '2026-12-05',
    category: 'Game update',
    image: '/art/radio/calilabs_fm.webp',
    summary: 'CaliLabs FM has a presenter: idents, links, news, late-night chat and the town\u2019s adverts.',
    body: [
      'CaliLabs FM is a proper station now. Kilowatt, the presenter, reads 60 links and 14 adverts for the businesses in town, with news that only fits what you\u2019ve done in your own game.',
      'The station plays from one running order, so switching between your earbuds and a radio at home never restarts a song. You hear a room radio from where it stands, muffled from the basement.',
      'You need CaliPods for the phone app. Every house has its own radio from the start.',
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
      'Leeko\u2019s next twelve songs are on CaliLabs FM, each with a cover and its own intro from Kilowatt.',
      'Every house now comes with a CaliLabs radio. You can move it, store it and recolour it, but you can\u2019t sell it.',
    ],
  },
  {
    slug: 'living-world-side-streets',
    title: 'Development diary: side streets and a living town',
    date: '2026-11-28',
    category: 'Development diary',
    image: '/art/menu/street-2.webp',
    summary: 'The long street becomes a main road, with ten side streets, a clock and street events.',
    body: [
      'Hard Graft started as one long street. The Living World work turns it into a town. The long street stays as the main road, and ten side streets leave it at junctions and come back onto it somewhere else.',
      'Each side street has its own stashes, things to search and a fight you can take or leave: Mill Lane, the Canal Towpath, Chandler\u2019s Lane, Neon Alley and more. Walk into a junction\u2019s mouth and you turn in.',
      'The town now keeps time too. The clock starts at 08:00 on Monday, the light changes through the day, lamps and windows come on after dark, and fewer people are about late at night.',
      'There are street events as well: happy hour, payday Friday, match day, chucking-out time, a dropped wallet. At most one happens on a visit.',
    ],
  },
  {
    slug: 'the-brack-metro',
    title: 'The Brack Metro runs to a timetable',
    date: '2026-11-28',
    category: 'Game update',
    image: '/art/menu/street-4.webp',
    summary: 'Seven stations, a train every 90 seconds, and passengers getting on and off.',
    body: [
      'Every subway stairwell now goes down to a real station: a ticket hall, a platform and a train that runs to a timetable. One pulls in every 90 seconds and waits 24 seconds with its doors open.',
      'There are no barriers. You pay as you board, with cash or your card. Each station stays shuttered until you\u2019ve put down its district\u2019s boss.',
    ],
  },
  {
    slug: 'getting-nicked',
    title: 'Getting nicked: custody, bail and bent coppers',
    date: '2026-11-26',
    category: 'Game update',
    image: '/art/menu/street-1.webp',
    summary: 'The Old Bill have names, some of them take a bung, and the cells are real.',
    body: [
      'Every district has six named officers. Some are bent. When they turn up you can offer a bung, come quietly or fight, and they\u2019re built to match you, so there\u2019s never a point where you can simply overpower them.',
      'Booked in, you pay bail or do your time in a barred cell. Push your heat all the way and it becomes a manhunt: no cabs, no Metro, no sleeping it off.',
    ],
  },
];
