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
  { id: 'cash-10k', kind: 'cash', name: 'Head start', amount: 10_000, pricePence: 99, note: 'Everybody else turns up in Brack skint. Turn up with ten grand.' },
  { id: 'cash-25k', kind: 'cash', name: 'Launderette money', amount: 25_000, pricePence: 199, note: 'Suds Up on Hollins is \u00a318,000. That\u2019s your first business, and change for a decent coat.' },
  { id: 'cash-50k', kind: 'cash', name: 'Chippy money', amount: 50_000, pricePence: 399, note: 'The Codfather is \u00a335,000. Buy it, then spend the rest looking like you own a chippy.', bonus: 5_000 },
  { id: 'cash-100k', kind: 'cash', name: 'High Street money', amount: 100_000, pricePence: 699, note: 'The chippy and the tanning salon come to \u00a380,000. Two tills filling up while you\u2019re out fighting.', bonus: 15_000, highlight: true },
  { id: 'cash-250k', kind: 'cash', name: 'Own the lot', amount: 250_000, pricePence: 1499, note: 'All five businesses in Brack cost \u00a3196,000. Buy every one and you\u2019ve still got six figures.', bonus: 50_000 },

  { id: 'lives-1', kind: 'lives', name: 'One more go', amount: 1, pricePence: 49, note: 'He had one punch left in him. So did you. Get up and prove it.' },
  { id: 'lives-3', kind: 'lives', name: 'Best of three', amount: 3, pricePence: 129, note: 'Lose the first, work out what he\u2019s doing, then go back and do him.' },
  { id: 'lives-5', kind: 'lives', name: 'Boss fight', amount: 5, pricePence: 199, note: 'Big Dunc has flattened better than you. Take five goes at him.', highlight: true },
  { id: 'lives-12', kind: 'lives', name: 'Big night out', amount: 12, pricePence: 399, note: 'Start at one end of the Neon Mile and pick a fight with all of it.' },
];

/** Off sale (25 Dec 2026), kept so an old purchase still reads properly on Your account. */
export const RETIRED: Product[] = [
  { id: 'cash-150k', kind: 'cash', name: 'Cash in hand', amount: 150_000, pricePence: 999, note: '', bonus: 25_000 },
  { id: 'cash-500k', kind: 'cash', name: 'The big earner', amount: 500_000, pricePence: 2499, note: '', bonus: 100_000 },
];

export const gbp = (pence: number): string => `\u00a3${(pence / 100).toFixed(2)}`;
export const inGame = (n: number): string => `\u00a3${n.toLocaleString('en-GB')}`;
