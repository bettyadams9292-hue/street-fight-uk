/**
 * Hard Graft's cartoon series: Series 1, as it went out on YouTube. Each episode plays from YouTube on the
 * Cartoons page's telly.
 *
 * TO FILL IN (Leeko): `youtube` is the video's id, the part after "watch?v=" (or after "youtu.be/") in its
 * link. Until it's set the episode shows on the guide with "Link coming" and the telly shows static. `minutes`
 * is each episode's running time, which keeps the guide's times honest; 3 is a stand-in until it's set.
 * Titles and lines below come from Leeko's own notes on the series; nothing is made up.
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
  kind: 'episode' | 'trailer' | 'music';
}

export const CHANNEL_URL: string | null = null; // the YouTube channel's link, once it's set

export const SERIES_1: Episode[] = [
  { id: 's1e1', n: 1, title: 'Di Fish', about: 'Where it all starts: a man, a dream and a fish that talks.', youtube: null, minutes: 3, out: true, kind: 'episode' },
  { id: 's1e2', n: 2, title: 'Episode 2', about: 'His girlfriend leaves.', youtube: null, minutes: 3, out: true, kind: 'episode' },
  { id: 's1e3', n: 3, title: 'Di Alien', about: 'Trevor, a pigeon, and something not from round here.', youtube: null, minutes: 3, out: true, kind: 'episode' },
  { id: 's1e4', n: 4, title: 'Di Granny', about: 'Granny gets involved.', youtube: null, minutes: 3, out: true, kind: 'episode' },
  { id: 's1e5', n: 5, title: 'Di Court Case', about: 'All rise.', youtube: null, minutes: 3, out: true, kind: 'episode' },
  { id: 's1e6', n: 6, title: 'Di Driving Test', about: 'Meet Dennis, the driving examiner.', youtube: null, minutes: 3, out: true, kind: 'episode' },
  { id: 's1e7', n: 7, title: 'Di Mayor', about: 'Town hall business.', youtube: null, minutes: 3, out: true, kind: 'episode' },
  { id: 's1e8', n: 8, title: 'Di Airport', about: 'Check-in goes about as well as you\u2019d think.', youtube: null, minutes: 3, out: true, kind: 'episode' },
  { id: 's1e9', n: 9, title: 'Di Holiday', about: 'Out of the town at last.', youtube: null, minutes: 3, out: true, kind: 'episode' },
  { id: 's1e10', n: 10, title: 'Di Scotland', about: 'The Series 1 finale.', youtube: null, minutes: 3, out: true, kind: 'episode' },
];

export const SPECIALS: Episode[] = [
  { id: 's1-trailer', n: 0, title: 'Series 1 Trailer', about: 'The whole first series in a minute, no spoilers.', youtube: null, minutes: 1, out: false, kind: 'trailer' },
  { id: 'pigeon-clan', n: 0, title: 'Di Pigeon Clan', about: 'The music video.', youtube: null, minutes: 3, out: false, kind: 'music' },
];

export const ALL_EPISODES: Episode[] = [...SERIES_1, ...SPECIALS];
export const episode = (id: string) => ALL_EPISODES.find((e) => e.id === id);
