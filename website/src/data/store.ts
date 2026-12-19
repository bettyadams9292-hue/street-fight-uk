/**
 * The Store's catalogue. Packs and prices live here so they can be changed without touching the page.
 *
 * PRICES ARE PLACEHOLDERS for Leeko to set. Nothing can be bought yet: there is no payment provider, no player
 * accounts and no way to credit a save (docs/WEBSITE.md, Store). `SALES_OPEN` stays false until all three exist.
 *
 * Lives don't exist in the game yet; they're listed so the page is ready for the update that adds them.
 */
export const SALES_OPEN = false;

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

export const PRODUCTS: Product[] = [
  { id: 'cash-10k', kind: 'cash', name: 'Pocket money', amount: 10_000, pricePence: 99, note: 'A bit of breathing room.' },
  { id: 'cash-50k', kind: 'cash', name: 'A good week', amount: 50_000, pricePence: 399, note: 'Kit, a cab or two and the rent.', bonus: 5_000 },
  { id: 'cash-150k', kind: 'cash', name: 'Cash in hand', amount: 150_000, pricePence: 999, note: 'Enough for a lease on a business.', bonus: 25_000, highlight: true },
  { id: 'cash-500k', kind: 'cash', name: 'The big earner', amount: 500_000, pricePence: 2499, note: 'Most of the way to a house on Ashcombe Park.', bonus: 100_000 },

  { id: 'lives-1', kind: 'lives', name: 'One more go', amount: 1, pricePence: 49, note: 'Back on your feet once.' },
  { id: 'lives-5', kind: 'lives', name: 'Five lives', amount: 5, pricePence: 199, note: 'For a hard run at a boss.', highlight: true },
  { id: 'lives-12', kind: 'lives', name: 'Twelve lives', amount: 12, pricePence: 399, note: 'A full night out on the Neon Mile.' },
];

export const gbp = (pence: number): string => `\u00a3${(pence / 100).toFixed(2)}`;
export const inGame = (n: number): string => `\u00a3${n.toLocaleString('en-GB')}`;
