/**
 * The Hard Graft music library (CaliLabs FM): every original song, by Leeko. One entry a song; the
 * file's length and level come from `RADIO_AUDIO` (tools/radio/scan.py), so a song only plays once its file is
 * really on disk. A new song: put the mp3 in public/audio (name it song_<id>.mp3), its cover in public/art/radio
 * (tools/radio/art.py makes one from a painting), add a line below, then run tools/radio/scan.py. It's in the
 * phone's library at once, and on the radio if `radio` is true. See docs/RADIO.md.
 */
import { RADIO_AUDIO } from './audio.generated';

export type Genre = 'Grime' | 'UK rap' | 'Hip-hop' | 'Drill' | 'Garage' | 'Instrumental';

export interface Track {
  id: string;
  title: string;
  artist: string;
  /** Served path of the audio file. */
  file: string;
  /** Served path of the cover (square). */
  art: string;
  genre: Genre;
  explicit: boolean;
  /** In CaliLabs FM's rotation (it's in the library either way). */
  radio: boolean;
}

export const TRACKS: readonly Track[] = [
  // The title screen's song: the file is the whole song (tools/audio/loop_music.py only marks its loop points).
  { id: 'hard_graft_pays_off', title: 'Hard Graft Pays Off', artist: 'Leeko', file: '/audio/music_menu.mp3', art: '/art/radio/hard_graft_pays_off.webp', genre: 'Grime', explicit: false, radio: true },
  // The streets' song.
  { id: 'backstreet_mood', title: 'Backstreet Mood', artist: 'Leeko', file: '/audio/music_street.mp3', art: '/art/radio/backstreet_mood.webp', genre: 'UK rap', explicit: false, radio: true },
  // Leeko's next four (3 Dec 2026). Genres and the explicit flags are first guesses from the titles: Leeko to check.
  { id: 'hard_graft', title: 'Hard Graft', artist: 'Leeko', file: '/audio/song_hard_graft.mp3', art: '/art/radio/hard_graft.webp', genre: 'Grime', explicit: false, radio: true },
  { id: 'whompa_stompa', title: 'Whompa Stompa', artist: 'Leeko', file: '/audio/song_whompa_stompa.mp3', art: '/art/radio/whompa_stompa.webp', genre: 'Grime', explicit: false, radio: true },
  { id: 'bottle_shop_philosopher', title: 'Bottle Shop Philosopher', artist: 'Leeko', file: '/audio/song_bottle_shop_philosopher.mp3', art: '/art/radio/bottle_shop_philosopher.webp', genre: 'UK rap', explicit: false, radio: true },
  { id: 'bella_and_stella', title: 'Bella and Stella', artist: 'Leeko', file: '/audio/song_bella_and_stella.mp3', art: '/art/radio/bella_and_stella.webp', genre: 'UK rap', explicit: false, radio: true },
];

export const TRACK: Readonly<Record<string, Track>> = Object.fromEntries(TRACKS.map((t) => [t.id, t]));

/** Its length in seconds, or 0 when the file isn't on disk yet (then it's left out). */
export function trackLength(t: Track | string): number {
  const d = typeof t === 'string' ? TRACK[t] : t;
  return d ? RADIO_AUDIO[d.file]?.duration ?? 0 : 0;
}

/** Songs you can play now (their files are here). */
export function libraryTracks(): Track[] {
  return TRACKS.filter((t) => trackLength(t) > 0);
}

/** In the radio's rotation and on disk. */
export function rotationTracks(): Track[] {
  return libraryTracks().filter((t) => t.radio);
}

/** "2:40". */
export function clockText(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
