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
  /** The game's own music (the title screen's and the streets'): kept for the menus and the streets, never on
   * CaliLabs FM or in the phone's library (Leeko, 5 Dec: the station is the songs, nothing else). */
  game?: boolean;
}

export const TRACKS: readonly Track[] = [
  // The title screen's song: the file is the whole song (tools/audio/loop_music.py only marks its loop points).
  { id: 'hard_graft_pays_off', title: 'Hard Graft Pays Off', artist: 'Leeko', file: '/audio/music_menu.mp3', art: '/art/radio/hard_graft_pays_off.webp', genre: 'Grime', explicit: false, radio: false, game: true },
  // The streets' song.
  { id: 'backstreet_mood', title: 'Backstreet Mood', artist: 'Leeko', file: '/audio/music_street.mp3', art: '/art/radio/backstreet_mood.webp', genre: 'UK rap', explicit: false, radio: false, game: true },
  // Leeko's next four (3 Dec 2026). Genres and the explicit flags are first guesses from the titles: Leeko to check.
  { id: 'hard_graft', title: 'Hard Graft', artist: 'Leeko', file: '/audio/song_hard_graft.mp3', art: '/art/radio/hard_graft.webp', genre: 'Grime', explicit: false, radio: true },
  { id: 'whompa_stompa', title: 'Whompa Stompa', artist: 'Leeko', file: '/audio/song_whompa_stompa.mp3', art: '/art/radio/whompa_stompa.webp', genre: 'Grime', explicit: false, radio: true },
  { id: 'bottle_shop_philosopher', title: 'Bottle Shop Philosopher', artist: 'Leeko', file: '/audio/song_bottle_shop_philosopher.mp3', art: '/art/radio/bottle_shop_philosopher.webp', genre: 'UK rap', explicit: false, radio: true },
  { id: 'bella_and_stella', title: 'Bella and Stella', artist: 'Leeko', file: '/audio/song_bella_and_stella.mp3', art: '/art/radio/bella_and_stella.webp', genre: 'UK rap', explicit: false, radio: true },
  // Leeko's next twelve (4 Dec 2026). Genres and explicit flags are guesses again: Leeko to check.
  { id: 'no_handouts', title: "No Handouts", artist: 'Leeko', file: '/audio/song_no_handouts.mp3', art: '/art/radio/no_handouts.webp', genre: 'UK rap', explicit: false, radio: true },
  { id: 'council_estate_royalty', title: "Council Estate Royalty", artist: 'Leeko', file: '/audio/song_council_estate_royalty.mp3', art: '/art/radio/council_estate_royalty.webp', genre: 'Grime', explicit: false, radio: true },
  { id: 'mouth_full_of_trouble', title: "Mouth Full of Trouble", artist: 'Leeko', file: '/audio/song_mouth_full_of_trouble.mp3', art: '/art/radio/mouth_full_of_trouble.webp', genre: 'Grime', explicit: false, radio: true },
  { id: 'whos_that_then', title: "Who's That Then?", artist: 'Leeko', file: '/audio/song_whos_that_then.mp3', art: '/art/radio/whos_that_then.webp', genre: 'UK rap', explicit: false, radio: true },
  { id: 'say_less', title: "Say Less", artist: 'Leeko', file: '/audio/song_say_less.mp3', art: '/art/radio/say_less.webp', genre: 'UK rap', explicit: false, radio: true },
  { id: 'last_bus_home', title: "Last Bus Home", artist: 'Leeko', file: '/audio/song_last_bus_home.mp3', art: '/art/radio/last_bus_home.webp', genre: 'UK rap', explicit: false, radio: true },
  { id: 'no_visitors', title: "No Visitors", artist: 'Leeko', file: '/audio/song_no_visitors.mp3', art: '/art/radio/no_visitors.webp', genre: 'UK rap', explicit: false, radio: true },
  { id: 'estate_politics', title: "Estate Politics", artist: 'Leeko', file: '/audio/song_estate_politics.mp3', art: '/art/radio/estate_politics.webp', genre: 'Grime', explicit: false, radio: true },
  { id: 'loose_talk', title: "Loose Talk", artist: 'Leeko', file: '/audio/song_loose_talk.mp3', art: '/art/radio/loose_talk.webp', genre: 'UK rap', explicit: false, radio: true },
  { id: 'all_mouth', title: "All Mouth", artist: 'Leeko', file: '/audio/song_all_mouth.mp3', art: '/art/radio/all_mouth.webp', genre: 'Grime', explicit: false, radio: true },
  { id: 'bomboclaat_christmas', title: "Bomboclaat Christmas", artist: 'Leeko', file: '/audio/song_bomboclaat_christmas.mp3', art: '/art/radio/bomboclaat_christmas.webp', genre: 'UK rap', explicit: true, radio: true },
  { id: 'high_street_stories', title: "High Street Stories (NE28)", artist: 'Leeko', file: '/audio/song_high_street_stories.mp3', art: '/art/radio/high_street_stories.webp', genre: 'UK rap', explicit: false, radio: true },
  // Leeko's next five (5 Dec 2026). Titles from the file names; genres and explicit flags are guesses: Leeko to check.
  { id: 'still_building', title: "Leeko Still Building", artist: 'Leeko', file: '/audio/song_still_building.mp3', art: '/art/radio/still_building.webp', genre: 'UK rap', explicit: false, radio: true },
  { id: 'deccas_lost_the_plot', title: "Decca's Lost the Plot", artist: 'Leeko', file: '/audio/song_deccas_lost_the_plot.mp3', art: '/art/radio/deccas_lost_the_plot.webp', genre: 'UK rap', explicit: false, radio: true },
  { id: 'what_if_though', title: "Decca: What If Though", artist: 'Leeko', file: '/audio/song_what_if_though.mp3', art: '/art/radio/what_if_though.webp', genre: 'UK rap', explicit: false, radio: true },
  { id: 'stack_ps_cut', title: "Stack P's Cut", artist: 'Leeko', file: '/audio/song_stack_ps_cut.mp3', art: '/art/radio/stack_ps_cut.webp', genre: 'Grime', explicit: false, radio: true },
  { id: 'left_right_goodnight', title: "Left Right Goodnight", artist: 'Leeko', file: '/audio/song_left_right_goodnight.mp3', art: '/art/radio/left_right_goodnight.webp', genre: 'Grime', explicit: false, radio: true },
];

export const TRACK: Readonly<Record<string, Track>> = Object.fromEntries(TRACKS.map((t) => [t.id, t]));

/** Its length in seconds, or 0 when the file isn't on disk yet (then it's left out). */
export function trackLength(t: Track | string): number {
  const d = typeof t === 'string' ? TRACK[t] : t;
  return d ? RADIO_AUDIO[d.file]?.duration ?? 0 : 0;
}

/** Songs you can play now (their files are here). */
export function libraryTracks(): Track[] {
  return TRACKS.filter((t) => !t.game && trackLength(t) > 0);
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
