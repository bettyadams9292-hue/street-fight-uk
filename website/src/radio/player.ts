/**
 * Spliffify's playback engine: one <audio> element for the whole site, a queue, shuffle, repeat,
 * volume, favourites, recently played and your own playlists. It lives outside the router, so it keeps
 * playing between pages. Library state (favourites, recent, playlists, volume) is kept in this browser; a
 * signed-in backend would sync the same shapes (docs/WEBSITE.md, Music).
 */
import { audioUrl } from '../config.js';
import { Emitter, load, save } from '../lib/store.js';
import { track } from './catalogue.js';
import type { TrackData } from './types.js';

export type Repeat = 'off' | 'all' | 'one';

export interface UserPlaylist {
  id: string;
  title: string;
  ids: string[];
  created: number;
  about?: string;
}

interface Kept {
  queue: string[];
  index: number;
  shuffle: boolean;
  repeat: Repeat;
  volume: number;
  muted: boolean;
  position: number;
  source: string;
  context?: string;
}

class Player {
  readonly audio = new Audio();
  readonly changed = new Emitter<void>();
  readonly ticked = new Emitter<void>();

  queue: string[] = [];
  /** The order played in; equals `queue` unless shuffled. */
  private order: number[] = [];
  private at = -1;
  shuffle = false;
  repeat: Repeat = 'off';
  volume = 0.8;
  muted = false;
  /** Where the queue came from, for the "Playing from" line. */
  source = '';
  /** What the queue was started from (a playlist, an artist, a genre…), so its page can show it as playing. */
  context = '';
  loading = false;
  error = '';

  favourites: string[] = load('favourites', []);
  recent: string[] = load('recent', []);
  playlists: UserPlaylist[] = load('playlists', []);
  following: string[] = load('following', []);

  constructor() {
    this.audio.preload = 'metadata';
    const k = load<Kept | null>('player', null);
    if (k && k.queue.length) {
      this.queue = k.queue.filter((id) => track(id)?.playable);
      this.shuffle = k.shuffle;
      this.repeat = k.repeat;
      this.volume = k.volume;
      this.muted = k.muted;
      this.source = k.source;
      this.context = k.context ?? '';
      this.reorder(Math.min(k.index, this.queue.length - 1));
      // Load where you left off, paused: browsers refuse to start sound before a tap anyway.
      const t = this.current;
      if (t) {
        this.audio.src = audioUrl(t.audio);
        this.audio.currentTime = k.position || 0;
      }
    }
    this.applyVolume();
    const a = this.audio;
    a.addEventListener('timeupdate', () => this.ticked.emit());
    a.addEventListener('durationchange', () => this.ticked.emit());
    a.addEventListener('play', () => this.changed.emit());
    a.addEventListener('pause', () => {
      this.keep();
      this.changed.emit();
    });
    a.addEventListener('waiting', () => this.setLoading(true));
    a.addEventListener('playing', () => this.setLoading(false));
    a.addEventListener('canplay', () => this.setLoading(false));
    a.addEventListener('ended', () => this.ended());
    a.addEventListener('error', () => {
      if (!a.src) return;
      this.error = 'This track could not be loaded. Check your connection and try again.';
      this.setLoading(false);
      this.changed.emit();
    });
    addEventListener('pagehide', () => this.keep());
    this.mediaSession();
  }

  get current(): TrackData | undefined {
    const i = this.order[this.at];
    return i == null ? undefined : track(this.queue[i]);
  }
  get playing(): boolean {
    return !this.audio.paused && !this.audio.ended;
  }
  get position(): number {
    return this.audio.currentTime || 0;
  }
  get duration(): number {
    return isFinite(this.audio.duration) ? this.audio.duration : this.current?.duration ?? 0;
  }
  /** Tracks still to come, in play order. */
  get upNext(): TrackData[] {
    return this.order.slice(this.at + 1).map((i) => track(this.queue[i])!).filter(Boolean);
  }

  /** Play a list from a given track. Only playable tracks are queued. */
  playList(list: TrackData[], startId: string | null, source: string, context = ''): void {
    const ok = list.filter((t) => t.playable);
    if (!ok.length) return;
    this.queue = ok.map((t) => t.id);
    this.source = source;
    this.context = context;
    const start = startId ? Math.max(0, this.queue.indexOf(startId)) : this.shuffle ? Math.floor(Math.random() * this.queue.length) : 0;
    this.reorder(start);
    this.load(true);
  }

  toggle(): void {
    if (!this.current) return;
    if (this.playing) this.audio.pause();
    else this.resume();
  }

  private resume(): void {
    this.error = '';
    this.audio.play().catch(() => {
      /* autoplay refused: stays paused, the play button still works */
      this.changed.emit();
    });
  }

  next(): void {
    if (this.at < this.order.length - 1) this.at++;
    else if (this.repeat === 'all' || this.repeat === 'one') {
      if (this.shuffle) this.reorder(this.order[0], true);
      this.at = 0;
    } else return;
    this.load(true);
  }

  prev(): void {
    if (this.position > 3 || this.at === 0) {
      this.audio.currentTime = 0;
      return;
    }
    this.at--;
    this.load(true);
  }

  seek(sec: number): void {
    if (!this.current) return;
    this.audio.currentTime = Math.max(0, Math.min(sec, this.duration || sec));
    this.ticked.emit();
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    this.muted = this.volume === 0;
    this.applyVolume();
    this.keep();
    this.changed.emit();
  }

  toggleMute(): void {
    this.muted = !this.muted;
    if (!this.muted && this.volume === 0) this.volume = 0.6;
    this.applyVolume();
    this.keep();
    this.changed.emit();
  }

  toggleShuffle(): void {
    this.shuffle = !this.shuffle;
    if (this.current) this.reorder(this.order[this.at]);
    this.keep();
    this.changed.emit();
  }

  cycleRepeat(): void {
    this.repeat = this.repeat === 'off' ? 'all' : this.repeat === 'all' ? 'one' : 'off';
    this.keep();
    this.changed.emit();
  }

  /** Put a track straight after the one playing. */
  playNext(t: TrackData): void {
    if (!t.playable) return;
    if (!this.current) return this.playList([t], t.id, 'Your queue');
    this.queue.push(t.id);
    this.order.splice(this.at + 1, 0, this.queue.length - 1);
    this.keep();
    this.changed.emit();
  }

  addToQueue(t: TrackData): void {
    if (!t.playable) return;
    if (!this.current) return this.playList([t], t.id, 'Your queue');
    this.queue.push(t.id);
    this.order.push(this.queue.length - 1);
    this.keep();
    this.changed.emit();
  }

  /** Remove the n-th upcoming track. */
  removeUpcoming(n: number): void {
    this.order.splice(this.at + 1 + n, 1);
    this.keep();
    this.changed.emit();
  }

  /** Move an upcoming track up (-1) or down (+1). */
  moveUpcoming(n: number, by: -1 | 1): void {
    const a = this.at + 1 + n;
    const b = a + by;
    if (b <= this.at || b >= this.order.length) return;
    [this.order[a], this.order[b]] = [this.order[b], this.order[a]];
    this.keep();
    this.changed.emit();
  }

  /** Jump to the n-th upcoming track. */
  jumpTo(n: number): void {
    this.at = this.at + 1 + n;
    this.load(true);
  }

  clearUpcoming(): void {
    this.order.splice(this.at + 1);
    this.keep();
    this.changed.emit();
  }

  isFavourite(id: string): boolean {
    return this.favourites.includes(id);
  }

  toggleFavourite(id: string): boolean {
    const on = !this.isFavourite(id);
    this.favourites = on ? [id, ...this.favourites] : this.favourites.filter((f) => f !== id);
    save('favourites', this.favourites);
    this.changed.emit();
    return on;
  }

  createPlaylist(title: string, firstId?: string): UserPlaylist {
    const p: UserPlaylist = { id: 'p' + Date.now().toString(36), title: title.trim().slice(0, 60) || 'New playlist', ids: firstId ? [firstId] : [], created: Date.now() };
    this.playlists = [p, ...this.playlists];
    save('playlists', this.playlists);
    this.changed.emit();
    return p;
  }

  addToPlaylist(pid: string, id: string): void {
    const p = this.playlists.find((x) => x.id === pid);
    if (!p || p.ids.includes(id)) return;
    p.ids.push(id);
    save('playlists', this.playlists);
    this.changed.emit();
  }

  removeFromPlaylist(pid: string, id: string): void {
    const p = this.playlists.find((x) => x.id === pid);
    if (!p) return;
    p.ids = p.ids.filter((x) => x !== id);
    save('playlists', this.playlists);
    this.changed.emit();
  }

  renamePlaylist(pid: string, title: string, about?: string): void {
    const p = this.playlists.find((x) => x.id === pid);
    if (!p) return;
    p.title = title.trim().slice(0, 60) || p.title;
    if (about != null) p.about = about.trim().slice(0, 300);
    save('playlists', this.playlists);
    this.changed.emit();
  }

  /** Move a song in your playlist up (-1) or down (+1). */
  moveInPlaylist(pid: string, id: string, by: -1 | 1): void {
    const p = this.playlists.find((x) => x.id === pid);
    if (!p) return;
    const i = p.ids.indexOf(id);
    const j = i + by;
    if (i < 0 || j < 0 || j >= p.ids.length) return;
    [p.ids[i], p.ids[j]] = [p.ids[j], p.ids[i]];
    save('playlists', this.playlists);
    this.changed.emit();
  }

  isFollowing(artistId: string): boolean {
    return this.following.includes(artistId);
  }

  toggleFollow(artistId: string): boolean {
    const on = !this.isFollowing(artistId);
    this.following = on ? [artistId, ...this.following] : this.following.filter((a) => a !== artistId);
    save('following', this.following);
    this.changed.emit();
    return on;
  }

  deletePlaylist(pid: string): void {
    this.playlists = this.playlists.filter((x) => x.id !== pid);
    save('playlists', this.playlists);
    this.changed.emit();
  }

  // ------------------------------------------------------------------ internals
  private reorder(startIndex: number, avoidRepeat = false): void {
    const n = this.queue.length;
    const idx = [...Array(n).keys()];
    if (this.shuffle) {
      const rest = idx.filter((i) => i !== startIndex);
      for (let i = rest.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [rest[i], rest[j]] = [rest[j], rest[i]];
      }
      this.order = avoidRepeat ? rest.concat(startIndex) : [startIndex, ...rest];
      this.at = 0;
    } else {
      this.order = idx;
      this.at = Math.max(0, startIndex);
    }
  }

  private load(autoplay: boolean): void {
    const t = this.current;
    if (!t) return;
    this.error = '';
    this.audio.src = audioUrl(t.audio);
    this.applyVolume();
    this.recent = [t.id, ...this.recent.filter((r) => r !== t.id)].slice(0, 30);
    save('recent', this.recent);
    this.keep();
    this.updateSession();
    this.changed.emit();
    if (autoplay) {
      this.setLoading(true);
      this.resume();
    }
  }

  private ended(): void {
    if (this.repeat === 'one') {
      this.audio.currentTime = 0;
      this.resume();
      return;
    }
    if (this.at < this.order.length - 1 || this.repeat === 'all') this.next();
    else this.changed.emit();
  }

  private applyVolume(): void {
    // The game's scan levels every song to -16 LUFS; capped at 1 because an element can't amplify.
    const gain = Math.min(1, this.current?.gain ?? 1);
    this.audio.volume = this.muted ? 0 : this.volume * gain;
  }

  private setLoading(v: boolean): void {
    if (this.loading === v) return;
    this.loading = v;
    this.changed.emit();
  }

  private keep(): void {
    const k: Kept = {
      queue: this.order.map((i) => this.queue[i]),
      index: this.at,
      shuffle: false,
      repeat: this.repeat,
      volume: this.volume,
      muted: this.muted,
      position: this.position,
      source: this.source,
      context: this.context,
    };
    // Saved in play order (shuffle already folded in), so a reload resumes with the same next track.
    save('player', k);
    save('player.shuffle', this.shuffle);
  }

  private mediaSession(): void {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const on = (a: MediaSessionAction, fn: MediaSessionActionHandler) => {
      try {
        ms.setActionHandler(a, fn);
      } catch {
        /* unsupported action */
      }
    };
    on('play', () => this.resume());
    on('pause', () => this.audio.pause());
    on('nexttrack', () => this.next());
    on('previoustrack', () => this.prev());
    on('seekto', (d) => d.seekTime != null && this.seek(d.seekTime));
  }

  private updateSession(): void {
    const t = this.current;
    if (!t || !('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: t.title,
      artist: t.artist,
      album: 'Spliffify',
      artwork: [{ src: new URL(t.art, location.origin).href, sizes: '512x512', type: 'image/webp' }],
    });
  }
}

export const player = new Player();
// Shuffle is restored after construction so the saved play order is used as-is on reload.
player.shuffle = load('player.shuffle', false);
