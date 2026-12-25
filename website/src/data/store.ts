/**
 * The Store's catalogue. Packs and prices live here so they can be changed without touching the page.
 *
 * PRICES ARE PLACEHOLDERS for Leeko to set. What a purchase actually costs is the database's `products` table
 * (supabase/migrations): keep the two in step. Whether anything can be bought is the database's `payments_enabled`
 * and the server's PAYMENTS_ENABLED, both off (docs/PLATFORM.md, Store and payments).
 *
 * Lives don't exist in the game yet; they're listed so the page is ready for the update that adds them.
 */

export type ProductKind = 'cash' | 'lives';

export interface Product {
  id: string;
  kind: ProductKind;
  name: string;
  /** What lands in the game: in-game pounds, or a number of lives. */
  amount: number;
  /** Price in pence, GBP, VAT included. */
  pricePence: number;
  /** A short line under the name. */
  note: string;
  /** Extra given on top, shown as its own line (never folded into a fake "was" price). */
  bonus?: number;
  highlight?: boolean;
}

/** The game itself: a licence, one per account, for good. Shown here; what's charged is the database's products row (keep them the same). */
export const GAME_LICENCE = { id: 'game-licence', name: 'Hard Graft', pricePence: 999 as number | null };

/** The game bought for somebody else: a code to pass on, at the game's price (migration 15 copies it). */
export const GAME_GIFT = { id: 'game-gift', name: 'Hard Graft for a friend', pricePence: GAME_LICENCE.pricePence };

export const PRODUCTS: Product[] = [
  { id: 'cash-10k', kind: 'cash', name: 'Pocket money', amount: 10_000, pricePence: 99, note: 'A bit of breathing room.' },
  { id: 'cash-25k', kind: 'cash', name: 'A few quid', amount: 25_000, pricePence: 199, note: 'Some decent clothes and change for the pub.' },
  { id: 'cash-50k', kind: 'cash', name: 'A good week', amount: 50_000, pricePence: 399, note: 'Kit, a cab or two and the rent.', bonus: 5_000 },
  { id: 'cash-100k', kind: 'cash', name: 'Cash in hand', amount: 100_000, pricePence: 699, note: 'Enough for a lease on a business.', bonus: 15_000, highlight: true },
  { id: 'cash-250k', kind: 'cash', name: 'The big earner', amount: 250_000, pricePence: 1499, note: 'A few leases, and somebody else behind the till.', bonus: 50_000 },

  { id: 'lives-1', kind: 'lives', name: 'One more go', amount: 1, pricePence: 49, note: 'Back on your feet once.' },
  { id: 'lives-3', kind: 'lives', name: 'Three lives', amount: 3, pricePence: 129, note: 'Room for a couple of mistakes.' },
  { id: 'lives-5', kind: 'lives', name: 'Five lives', amount: 5, pricePence: 199, note: 'For a hard run at a boss.', highlight: true },
  { id: 'lives-12', kind: 'lives', name: 'Twelve lives', amount: 12, pricePence: 399, note: 'A full night out on the Neon Mile.' },
];

/** Off sale (25 Dec 2026), kept so an old purchase still reads properly on Your account. */
export const RETIRED: Product[] = [
  { id: 'cash-150k', kind: 'cash', name: 'Cash in hand', amount: 150_000, pricePence: 999, note: '', bonus: 25_000 },
  { id: 'cash-500k', kind: 'cash', name: 'The big earner', amount: 500_000, pricePence: 2499, note: '', bonus: 100_000 },
];

export const gbp = (pence: number): string => `\u00a3${(pence / 100).toFixed(2)}`;
export const inGame = (n: number): string => `\u00a3${n.toLocaleString('en-GB')}`;
