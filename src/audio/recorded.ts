/**
 * Loads the recorded sound effects (src/assets/audioManifest.ts) through the
 * asset store, after the game is up, and hands each one to the audio engine.
 * Until a file arrives, or if it can't load, that sound stays synthesised.
 */
import { AUDIO_ASSETS } from '../assets/audioManifest';
import { assets } from '../render/characterModels';
import type { AudioManager } from './AudioManager';

assets.register('audio', async (entry) => {
  const res = await fetch(entry.url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.arrayBuffer();
});

export function loadRecordedSounds(audio: AudioManager): void {
  const all = AUDIO_ASSETS.map((a) => a.id);
  // The sound effects and the title music now; the other songs (about 4 MB each) a little later, so the first load
  // isn't carrying music nobody's hearing yet. Until a song's in, that part of the game is quiet.
  const later = all.filter((id) => id.startsWith('sfx_music_') && id !== 'sfx_music_menu');
  const now = all.filter((id) => !later.includes(id));
  const load = (ids: string[]) =>
    assets.load(ids).then(() => {
      for (const id of ids) {
        const data = assets.get<ArrayBuffer>(id);
        if (data) audio.addRecorded(id, data);
      }
    });
  void load(now).then(() => new Promise((r) => setTimeout(r, 6000))).then(() => load(later));
}
