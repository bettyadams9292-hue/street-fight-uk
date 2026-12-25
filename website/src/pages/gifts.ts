/**
 * Games bought for a friend (docs/PLATFORM.md, Gifts): the code to pass on, shown after paying and on Your account.
 * Only the buyer can see it, and the database wipes it once it's been used.
 */
import { rpc } from '../lib/auth.js';
import { fmtDate, h, icon, toast } from '../lib/dom.js';

export interface Gift { order_id: string; bought_at: string; status: 'ready' | 'held' | 'used' | 'cancelled'; code: string | null }

/** The caller's gifts, newest first. None if the database hasn't got gifts yet (migration 15). */
export const myGifts = (): Promise<Gift[]> => rpc<Gift[]>('my_gifts').then((g) => g ?? []).catch(() => []);

const message = (code: string) =>
  `I\u2019ve got you Hard Graft. Make a free account at ${location.origin}/signup, then put this code in at ${location.origin}/activate: ${code}`;

async function copy(text: string, said: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast(said);
  } catch {
    toast('Couldn\u2019t copy it. Press and hold the code to copy it yourself.');
  }
}

export function giftCode(code: string): HTMLElement {
  return h('div.gift-code',
    h('code', code),
    h('div.controls-row',
      h('button.btn.red.small', { type: 'button', on: { click: () => void copy(message(code), 'Message copied. Paste it to your friend.') } }, icon('share', 18), 'Copy a message'),
      h('button.btn.small', { type: 'button', on: { click: () => void copy(code, 'Code copied.') } }, 'Copy the code')));
}

/** The card on Your account; null if they've never bought one. */
export function giftsCard(gifts: Gift[]): HTMLElement | null {
  if (!gifts.length) return null;
  const line: Record<Gift['status'], string> = {
    ready: 'Not used yet. Send your friend the code; it works once.',
    held: 'Your friend has put the code in. It\u2019s theirs once they\u2019ve verified their email.',
    used: 'Your friend\u2019s got it. It\u2019s on their account now.',
    cancelled: 'Refunded, so the code doesn\u2019t work any more.',
  };
  return h('div.fm-card.acct-card', { id: 'gifts' },
    h('h2', 'Games you\u2019ve bought for friends'),
    h('ul.acct-purchases', gifts.map((g) => h('li',
      h('b', `Bought ${fmtDate(g.bought_at.slice(0, 10))}`), h('br'), h('small.muted', line[g.status]),
      g.status === 'ready' && g.code ? giftCode(g.code) : null))));
}
