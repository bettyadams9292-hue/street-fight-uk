/**
 * Hard Graft's cartoon series: Series 1, as it went out on YouTube (Shorts). Each episode plays from YouTube on
 * the Cartoons page's telly.
 *
 * `youtube` is the video's id, the part after "watch?v=" in its link. `minutes` is each episode's running time,
 * which keeps the guide's times honest; they're Shorts, so 1 is used until the real lengths are put in.
 * Titles are the episodes' own, from their YouTube titles (Leeko, 19 Dec 2026).
 */
export interface Episode {
  id: string;
  /** Episode number in its series; 0 for specials. */
  n: number;
  title: string;
  about: string;
  /** YouTube video id, or null until the link is added. */
  youtube: string | null;
  minutes: number;
  /** False for something announced but not out yet. */
  out: boolean;
  kind: 'episode' | 'trailer' | 'music' | 'song' | 'offair';
  /** A Spliffify song (DopeTV Music), played through the site's music player. */
  track?: string;
}

export const CHANNEL_URL: string | null = null; // the YouTube channel's link, once it's set

const ep = (n: number, title: string, about: string, youtube: string): Episode =>
  ({ id: `s1e${n}`, n, title, about, youtube, minutes: 1, out: true, kind: 'episode' });

export const SERIES_1: Episode[] = [
  ep(1, 'Di Fish', 'When a Jamaican downloads one game.', 'HrcokmBXuOk'),
  ep(2, 'Di Girlfriend', 'When your girlfriend makes you choose between her and gaming.', 'qz7z6QhNIkM'),
  ep(3, 'Di Alien', 'Jamaican man gets abducted by an alien.', 'j3W9uzkNQyc'),
  ep(4, 'Di Granny', 'When Jamaican Granny discovers gaming.', 'XDzNOabQqvo'),
  ep(5, 'Di Court Case', 'A pigeon goes to court.', '5fbyzfq8xlM'),
  ep(6, 'Di Driving Test', 'The world\u2019s maddest driving test.', 'oKAvGqKK7vo'),
  ep(7, 'Di Mayor', 'A fish becomes mayor.', '1Oqta5i-N2Q'),
  ep(8, 'Di Airport', 'Jamaican Granny starts a \u00a32.99 airline.', '5OkDjWF-RUU'),
  ep(9, 'Di Holiday', 'The worst all-inclusive holiday ever.', 'DoeHRFiHXZ4'),
  ep(10, 'Di Scotland', 'Grandpa buys Scotland for \u00a3500. The Series 1 finale.', 'L5sLSVxq9sQ'),
];

export const SPECIALS: Episode[] = [
  { id: 's1-trailer', n: 0, title: 'Series 1 Trailer', about: 'The whole first series in a minute, no spoilers.', youtube: null, minutes: 1, out: false, kind: 'trailer' },
  { id: 'pigeon-clan', n: 0, title: 'Di Pigeon Clan', about: 'The music video.', youtube: null, minutes: 3, out: false, kind: 'music' },
];

export const ALL_EPISODES: Episode[] = [...SERIES_1, ...SPECIALS];
export const episode = (id: string) => ALL_EPISODES.find((e) => e.id === id);
export const byNumber = (...ns: number[]) => ns.map((n) => SERIES_1[n - 1]);
