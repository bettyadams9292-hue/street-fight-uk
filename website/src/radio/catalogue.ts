/** Reads over the music catalogue. Everything the Radio pages show goes through here. */
import { CATALOGUE } from '../data/catalogue.generated.js';
import type { AlbumData, ArtistData, PlaylistData, TrackData } from './types.js';

export const tracks: TrackData[] = CATALOGUE.tracks;
const byId = new Map(tracks.map((t) => [t.id, t]));

export const track = (id: string): TrackData | undefined => byId.get(id);
export const playable = (): TrackData[] => tracks.filter((t) => t.playable);

export function slug(s: string): string {
  return s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Artists: the ones described in releases.json plus anyone credited on a track. */
export function artists(): (ArtistData & { tracks: TrackData[] })[] {
  const out = new Map<string, ArtistData & { tracks: TrackData[] }>();
  for (const a of CATALOGUE.artists) out.set(a.id, { ...a, tracks: [] });
  for (const t of tracks) {
    const id = slug(t.artist);
    if (!out.has(id)) out.set(id, { id, name: t.artist, bio: '', tracks: [] });
    out.get(id)!.tracks.push(t);
  }
  return [...out.values()].filter((a) => a.tracks.length).sort((a, b) => b.tracks.length - a.tracks.length);
}

export const artist = (id: string) => artists().find((a) => a.id === id);
export const artistIdOf = (t: TrackData): string => slug(t.artist);

export const albums = (): AlbumData[] => CATALOGUE.albums;

export function playlists(): (PlaylistData & { tracks: TrackData[] })[] {
  return CATALOGUE.playlists.map((p) => ({ ...p, tracks: resolvePlaylist(p) }));
}

function resolvePlaylist(p: PlaylistData): TrackData[] {
  if (p.ids) return p.ids.map((id) => byId.get(id)).filter((t): t is TrackData => !!t);
  return tracks.filter((t) => (!p.rule?.genre || t.genre === p.rule.genre) && (!p.rule?.clean || !t.explicit));
}

/** Release drops: tracks that came out on the same day, newest first. */
export function drops(): { date: string; tracks: TrackData[] }[] {
  const m = new Map<string, TrackData[]>();
  for (const t of tracks) if (t.released) m.set(t.released, [...(m.get(t.released) ?? []), t]);
  return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([date, tracks]) => ({ date, tracks }));
}

export const latest = (): TrackData[] => drops()[0]?.tracks ?? [];
export const genres = (): string[] => [...new Set(tracks.map((t) => t.genre))].sort();

export function search(q: string): TrackData[] {
  const n = q.trim().toLowerCase();
  if (!n) return [];
  return tracks.filter((t) => [t.title, t.artist, t.genre].some((f) => f.toLowerCase().includes(n)));
}

export const totalMinutes = (list: TrackData[]): number => Math.round(list.reduce((s, t) => s + t.duration, 0) / 60);

/** The small cover for rows and the mini player (static/img/covers, made by scripts/make-images.mjs). */
export const thumb = (t: TrackData): string => t.art.replace('/art/radio/', '/img/covers/');
