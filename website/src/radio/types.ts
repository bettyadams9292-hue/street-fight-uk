/** The music catalogue's shape. A backend (see docs/WEBSITE.md) returns the same shape from its API. */
export interface TrackData {
  id: string;
  title: string;
  artist: string;
  /** Served path of the audio file on the media host (src/config.ts `audioUrl`). */
  audio: string;
  /** Served path of the square cover. */
  art: string;
  genre: string;
  explicit: boolean;
  /** On CaliLabs FM, the in-game station. */
  station: boolean;
  /** The game's own music (title screen, streets). */
  fromGame: boolean;
  /** Seconds; 0 when the file isn't there yet. */
  duration: number;
  /** Loudness gain to -16 LUFS, from the game's scan. */
  gain: number;
  /** ISO date, or null when not recorded. */
  released: string | null;
  album: string | null;
  /** False until the audio file exists: never shown as playable. */
  playable: boolean;
}

export interface AlbumData {
  id: string;
  title: string;
  artist: string;
  kind: 'Album' | 'EP' | 'Single';
  art: string;
  released: string;
  ids: string[];
}

export interface ArtistData {
  id: string;
  name: string;
  bio: string;
}

export interface PlaylistData {
  id: string;
  title: string;
  about: string;
  ids?: string[];
  rule?: { genre?: string; clean?: boolean };
}

export interface CatalogueData {
  tracks: TrackData[];
  albums: AlbumData[];
  artists: ArtistData[];
  playlists: PlaylistData[];
}
