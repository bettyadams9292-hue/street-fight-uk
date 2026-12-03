/** Made by tools/radio/scan.py: every CaliLabs FM audio file on disk, its length in seconds and the gain that
 * brings it to -16 LUFS. Don't edit by hand: add the file, then run the script. */
export const RADIO_AUDIO: Readonly<Record<string, { duration: number; gain: number }>> = {
  "/audio/music_menu.mp3": { duration: 160.416, gain: 0.804 },
  "/audio/music_street.mp3": { duration: 166.176, gain: 1.0 },
  "/audio/radio/jingles/sting_long.mp3": { duration: 5.433, gain: 1.035 },
  "/audio/radio/jingles/sting_short.mp3": { duration: 3.239, gain: 0.912 },
  "/audio/song_bella_and_stella.mp3": { duration: 56.736, gain: 0.933 },
  "/audio/song_bottle_shop_philosopher.mp3": { duration: 199.608, gain: 0.776 },
  "/audio/song_hard_graft.mp3": { duration: 258.0, gain: 0.776 },
  "/audio/song_whompa_stompa.mp3": { duration: 116.448, gain: 0.832 },
};
