/**
 * /admin: the Hard Graft control room for Decca and leeko (docs/PLATFORM.md). Overview, accounts, licences, promo
 * codes, orders and the audit log, all on the database's admin_* functions. The page is linked from nowhere public
 * and shows nothing to anyone who isn't an admin, but that's courtesy: every function checks the caller itself.
 *
 * Built from the site's own pieces (page head, .chips, .fm-card, .field, .btn, .note, .dialog); see site.css's
 * accounts block for the little layout it adds.
 */
import { currentUser, explain, ready, rpc, select } from '../lib/auth.js';
import { h, toast } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { confirmBox, pageHead } from './shared.js';

type Section = 'overview' | 'accounts' | 'licences' | 'promos' | 'orders' | 'audit';
const TABS: [Section, string, string][] = [
  ['overview', 'Overview', '/admin'],
  ['accounts', 'Accounts', '/admin/accounts'],
  ['licences', 'Licences', '/admin/licences'],
  ['promos', 'Promo codes', '/admin/promos'],
  ['orders', 'Orders', '/admin/orders'],
  ['audit', 'Audit log', '/admin/audit'],
];

// ------------------------------------------------------------------------------------------- helpers
const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '\u2014');
const cash = (n: number | string | null | undefined) => `\u00a3${Number(n ?? 0).toLocaleString('en-GB')}`;
const pence = (p: number) => `\u00a3${(p / 100).toFixed(2)}`;
const note = (...kids: (string | Node)[]) => h('div.note', { role: 'status' }, h('p', ...kids));

function table(head: string[], rows: (string | Node | null)[][], empty = 'Nothing yet.'): HTMLElement {
  if (!rows.length) return h('p.muted', empty);
  return h('div.adm-scroll', h('table.adm-table',
    h('thead', h('tr', head.map((t) => h('th', { scope: 'col' }, t)))),
    h('tbody', rows.map((r) => h('tr', r.map((c) => h('td', c ?? '\u2014')))))));
}

function field(id: string, label: string, input: HTMLElement, hint?: string): HTMLElement {
  return h('div.field', h('label', { for: id }, label), input, hint ? h('span.hint', hint) : null);
}

const inputEl = (id: string, attrs: Record<string, unknown> = {}) => h('input', { id, name: id, autocomplete: 'off', ...attrs }) as HTMLInputElement;
const selectEl = (id: string, opts: [string, string][]) => h('select', { id, name: id }, opts.map(([v, l]) => h('option', { value: v }, l))) as HTMLSelectElement;

/** Ask for a reason (and confirm), in the site's own dialog. Resolves null when cancelled. */
function askReason(title: string, text: string, action: string): Promise<string | null> {
  return new Promise((resolve) => {
    const input = h('input', { id: 'rsn-in', maxlength: '200', required: true, autocomplete: 'off' }) as HTMLInputElement;
    const err = h('p.err', { role: 'alert' });
    const dlg = h('dialog.dialog', { 'aria-labelledby': 'rsn-t' }) as HTMLDialogElement;
    let result: string | null = null;
    const form = h('form', { method: 'dialog' },
      h('h2', { id: 'rsn-t' }, title), h('p', text),
      h('div.field', h('label', { for: 'rsn-in' }, 'Reason (kept in the audit log)'), input, err),
      h('div.acts', h('button.btn.small', { type: 'button', on: { click: () => dlg.close() } }, 'Cancel'), h('button.btn.red.small', { type: 'submit' }, action)));
    form.addEventListener('submit', (e) => {
      if (input.value.trim().length < 3) {
        e.preventDefault();
        err.textContent = 'Give a reason of at least 3 characters.';
        return;
      }
      result = input.value.trim();
    });
    dlg.append(form);
    dlg.addEventListener('close', () => { dlg.remove(); resolve(result); });
    document.body.append(dlg);
    dlg.showModal();
    input.focus();
  });
}

async function attempt<T>(btn: HTMLButtonElement | null, fn: () => Promise<T>): Promise<T | undefined> {
  const label = btn?.textContent ?? '';
  if (btn) { btn.disabled = true; btn.textContent = 'One moment\u2026'; }
  try {
    return await fn();
  } catch (e) {
    toast(explain(e));
    return undefined;
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = label; }
  }
}

// ------------------------------------------------------------------------------------------- page
export function adminPage(section: Section = 'overview', id?: string): Page {
  const root = h('div');
  const body = h('div.adm-body');
  const render = async () => {
    await ready;
    const me = currentUser();
    let allowed = false;
    if (me) allowed = await rpc<boolean>('is_admin').catch(() => false);
    if (!allowed) {
      // Say nothing about what this page is to anyone who isn't an admin, the tab's title included.
      document.title = 'Page not found | Hard Graft';
      root.replaceChildren(h('div', pageHead('Not found', 'There\u2019s nothing here.', 2),
        h('section.sec.acct-sec', h('div.wrap', h('div.acct', h('a.btn', { href: '/' }, 'Go home'))))));
      return;
    }
    document.title = 'Admin | Hard Graft';
    root.replaceChildren(h('div',
      pageHead('Admin', 'The Hard Graft control room. Everything you change here is checked by the database and written to the audit log.', 2),
      h('section.sec.acct-sec', h('div.wrap',
        h('nav.chips.adm-tabs', { 'aria-label': 'Admin sections' }, TABS.map(([s, label, href]) =>
          h('a.chip', { href, 'aria-current': s === section ? 'page' : null }, label))),
        body))));
    body.replaceChildren(note('Loading\u2026'));
    try {
      const view = section === 'accounts' ? (id ? await accountDetail(id, render) : accounts())
        : section === 'licences' ? licences()
        : section === 'promos' ? await promos()
        : section === 'orders' ? await orders()
        : section === 'audit' ? audit()
        : await overview();
      body.replaceChildren(view);
    } catch (e) {
      body.replaceChildren(note(explain(e)));
    }
  };
  void render();
  return { el: root, meta: { title: 'Hard Graft', description: 'Hard Graft: the official site.' } };
}

// ------------------------------------------------------------------------------------------- overview
interface Overview {
  users: number; verified: number; active: number; suspended: number; licensed: number; unlicensed: number;
  licences_available: number; licences_reserved: number; licences_redeemed: number; licences_revoked: number;
  licences_paid: number; licences_complimentary: number; licences_test: number;
  cash_in_circulation: number; lives_in_circulation: number; payments_enabled: boolean;
  recent_users: { id: string; username: string; created_at: string }[];
  recent_orders: { id: string; product_id: string; status: string; amount_pence: number; created_at: string }[];
  recent_redemptions: { license_id: string; username: string | null; created_at: string }[];
  recent_wallet: { id: string; username: string; currency: string; amount: number; kind: string; reason: string; created_at: string }[];
}

async function overview(): Promise<HTMLElement> {
  const o = await rpc<Overview>('admin_overview');
  const stat = (label: string, value: string | number, sub?: string) =>
    h('div.fm-card.adm-stat', h('span.muted', label), h('b', String(value)), sub ? h('span.muted', sub) : null);
  return h('div',
    o.payments_enabled ? null : note(h('b', 'Payments are off. '), 'Nobody can buy anything yet, and no order can be marked paid. Licences come only from here until Stripe is set up (docs/PLATFORM.md).'),
    h('h2.h-sub.adm-h', 'Accounts'),
    h('div.adm-stats',
      stat('Registered', o.users), stat('Verified', o.verified), stat('Active', o.active), stat('Suspended', o.suspended),
      stat('Own the game', o.licensed), stat('Free accounts', o.unlicensed)),
    h('h2.h-sub.adm-h', 'Licences'),
    h('div.adm-stats',
      stat('Available', o.licences_available), stat('Held at sign-up', o.licences_reserved), stat('Redeemed', o.licences_redeemed),
      stat('Revoked', o.licences_revoked), stat('Paid', o.licences_paid), stat('Complimentary', o.licences_complimentary), stat('Test', o.licences_test)),
    h('h2.h-sub.adm-h', 'Wallets'),
    h('div.adm-stats', stat('Cash in circulation', cash(o.cash_in_circulation)), stat('Lives in circulation', o.lives_in_circulation)),
    h('div.acct-grid.adm-recent',
      h('div.fm-card', h('h2', 'New accounts'), table(['Username', 'Joined'],
        o.recent_users.map((u) => [h('a', { href: `/admin/accounts/${u.id}` }, u.username), when(u.created_at)]))),
      h('div.fm-card', h('h2', 'Licences redeemed'), table(['Who', 'When'],
        o.recent_redemptions.map((r) => [r.username ?? '\u2014', when(r.created_at)]))),
      h('div.fm-card', h('h2', 'Wallet changes'), table(['Who', 'Change', 'Why', 'When'],
        o.recent_wallet.map((t) => [t.username, `${t.amount > 0 ? '+' : ''}${t.currency === 'cash' ? cash(t.amount) : `${t.amount} lives`}`, t.reason, when(t.created_at)]))),
      h('div.fm-card', h('h2', 'Orders'), table(['Product', 'Amount', 'Status', 'When'],
        o.recent_orders.map((r) => [r.product_id, pence(r.amount_pence), r.status, when(r.created_at)]), 'No orders: payments are off.'))));
}

// ------------------------------------------------------------------------------------------- accounts
interface UserRow { id: string; username: string; email: string; email_verified: boolean; status: string; roles: string[]; owns_game: boolean; cash: number; lives: number; created_at: string; last_login_at: string | null }

function accounts(): HTMLElement {
  const q = inputEl('adm-q', { type: 'search', placeholder: 'Username, email or account ID' });
  const results = h('div');
  const go = async () => {
    results.replaceChildren(note('Searching\u2026'));
    try {
      const rows = await rpc<UserRow[]>('admin_search_users', { p_query: q.value.trim() || null, p_limit: 100, p_offset: 0 });
      results.replaceChildren(table(['Username', 'Email', 'Status', 'Game', 'Cash', 'Lives', 'Joined'],
        rows.map((u) => [
          h('a', { href: `/admin/accounts/${u.id}` }, u.username),
          `${u.email}${u.email_verified ? '' : ' (unverified)'}`,
          `${u.status}${u.roles.length ? ` \u00b7 ${u.roles.join(', ')}` : ''}`,
          u.owns_game ? 'Owns it' : 'Free', cash(u.cash), String(u.lives), when(u.created_at),
        ]), 'No accounts match.'));
    } catch (e) {
      results.replaceChildren(note(explain(e)));
    }
  };
  const form = h('form.acct-inline.adm-search', { on: { submit: (e: Event) => { e.preventDefault(); void go(); } } },
    field('adm-q', 'Find an account', q), h('button.btn.small', { type: 'submit' }, 'Search'));
  void go();
  return h('div', form, results);
}

interface Detail {
  profile: { id: string; username: string; status: string; status_reason: string | null; created_at: string; last_login_at: string | null };
  email: string; email_verified: boolean; roles: string[];
  wallet: { cash: number; lives: number } | null;
  licence: { id: string; hint: string; status: string; source: string; activated_at: string | null; order_id: string | null } | null;
  transactions: { id: string; currency: string; amount: number; balance_before: number; balance_after: number; kind: string; reason: string; created_at: string }[];
  orders: { id: string; product_id: string; status: string; amount_pence: number; created_at: string }[];
  promos: { code: string; at: string; cash: number; lives: number }[];
  audit: { action: string; actor_username: string | null; reason: string | null; created_at: string }[];
}

async function accountDetail(id: string, refresh: () => void): Promise<HTMLElement> {
  const d = await rpc<Detail | null>('admin_user_detail', { p_user: id });
  if (!d) return note('No such account.');
  const p = d.profile;
  const self = currentUser()?.id === p.id;

  // Status
  const suspended = p.status === 'suspended';
  const statusBtn = h('button.btn.small', { type: 'button', disabled: self }, suspended ? 'Reactivate' : 'Suspend') as HTMLButtonElement;
  statusBtn.addEventListener('click', async () => {
    const reason = await askReason(suspended ? `Reactivate ${p.username}?` : `Suspend ${p.username}?`,
      suspended ? 'They\u2019ll be able to post, use codes and play again.' : 'They\u2019ll keep reading the site but lose the game, the forum and codes until reactivated.',
      suspended ? 'Reactivate' : 'Suspend');
    if (!reason) return;
    if (await attempt(statusBtn, () => rpc('admin_set_account_status', { p_user: p.id, p_status: suspended ? 'active' : 'suspended', reason })) !== undefined) {
      toast(suspended ? 'Account reactivated.' : 'Account suspended.');
      refresh();
    }
  });

  // Roles
  const roleBtn = (role: 'admin' | 'moderator') => {
    const has = d.roles.includes(role);
    const b = h('button.btn.small', { type: 'button', disabled: self && role === 'admin' && has }, `${has ? 'Remove' : 'Make'} ${role}`) as HTMLButtonElement;
    b.addEventListener('click', async () => {
      const reason = await askReason(`${has ? 'Remove' : 'Give'} ${role} for ${p.username}?`,
        role === 'admin' ? 'Admins can do everything on this page.' : 'Moderators can pin, lock and remove forum posts.', has ? 'Remove' : 'Give');
      if (!reason) return;
      if (await attempt(b, () => rpc('admin_set_role', { p_user: p.id, p_role: role, p_grant: !has, reason })) !== undefined) {
        toast('Roles updated.');
        refresh();
      }
    });
    return b;
  };

  // Wallet
  let key = crypto.randomUUID();
  const cur = selectEl('adm-cur', [['cash', 'Cash (\u00a3)'], ['lives', 'Lives']]);
  const amt = inputEl('adm-amt', { type: 'number', step: '1', inputmode: 'numeric', placeholder: 'e.g. 500 or -200' });
  const why = inputEl('adm-why', { maxlength: '200', placeholder: 'Why (required)' });
  const walletBtn = h('button.btn.red.small', { type: 'submit' }, 'Apply') as HTMLButtonElement;
  const walletErr = h('p.err', { role: 'alert' });
  const walletForm = h('form.adm-form', { novalidate: true, on: { submit: async (e: Event) => {
    e.preventDefault();
    const n = Math.trunc(Number(amt.value));
    walletErr.textContent = '';
    if (!n) return void (walletErr.textContent = 'Enter an amount: positive to add, negative to remove.');
    if (why.value.trim().length < 3) return void (walletErr.textContent = 'Give a reason of at least 3 characters.');
    const what = cur.value === 'cash' ? cash(Math.abs(n)) : `${Math.abs(n)} lives`;
    if (!(await confirmBox(`${n > 0 ? 'Add' : 'Remove'} ${what}?`, `${n > 0 ? 'Adds' : 'Removes'} ${what} ${n > 0 ? 'to' : 'from'} ${p.username}\u2019s account. It\u2019s recorded in their ledger and the audit log.`, n > 0 ? 'Add it' : 'Remove it'))) return;
    const ok = await attempt(walletBtn, () => rpc('admin_adjust_wallet', { p_user: p.id, p_currency: cur.value, p_amount: n, reason: why.value.trim(), p_key: `admin:${key}` }));
    if (ok !== undefined) {
      key = crypto.randomUUID();
      toast('Wallet updated.');
      refresh();
    }
  } } },
    h('div.adm-row', field('adm-cur', 'What', cur), field('adm-amt', 'Amount', amt), field('adm-why', 'Reason', why)), walletErr, walletBtn);

  // Licence
  let licenceBox: HTMLElement;
  if (d.licence && d.licence.status === 'redeemed') {
    const revoke = h('button.btn.small', { type: 'button' }, 'Revoke licence') as HTMLButtonElement;
    revoke.addEventListener('click', async () => {
      const reason = await askReason('Revoke this licence?', `${p.username} loses the game. The licence\u2019s history is kept, and it can never be used again.`, 'Revoke');
      if (!reason) return;
      if (await attempt(revoke, () => rpc('admin_revoke_licence', { p_licence: d.licence!.id, reason })) !== undefined) {
        toast('Licence revoked.');
        refresh();
      }
    });
    licenceBox = h('div', h('p', `Owns the game: licence ending ${d.licence.hint} (${d.licence.source}), activated ${when(d.licence.activated_at)}.`), revoke);
  } else {
    const src = selectEl('adm-src', [['complimentary', 'Complimentary'], ['migration', 'Existing player'], ['test', 'Test']]);
    const give = h('button.btn.red.small', { type: 'button' }, 'Give them the game') as HTMLButtonElement;
    give.addEventListener('click', async () => {
      const reason = await askReason(`Give ${p.username} the game?`, `A new ${src.value} licence is made and added to their account for good.`, 'Give it');
      if (!reason) return;
      const r = await attempt(give, () => rpc<{ ok: boolean; error?: string }>('admin_issue_licence', { p_user: p.id, p_source: src.value, reason }));
      if (r?.ok) { toast('Licence issued.'); refresh(); } else if (r) toast(r.error === 'already_owned' ? 'They already own it.' : 'Couldn\u2019t issue it.');
    });
    licenceBox = h('div', h('p', d.licence ? `No active licence (last one ${d.licence.status}).` : 'No licence: a free account.'), h('div.adm-row', field('adm-src', 'Kind', src)), give);
  }

  return h('div',
    h('p', h('a', { href: '/admin/accounts' }, '\u2190 All accounts')),
    h('h2.h-sec.adm-title', p.username),
    suspended ? note(h('b', 'Suspended. '), p.status_reason ?? '') : null,
    h('div.acct-grid',
      h('div.fm-card',
        h('h2', 'Account'),
        h('p', h('b', 'Email: '), d.email, d.email_verified ? ' (verified)' : ' (not verified)'),
        h('p', h('b', 'Joined: '), when(p.created_at), h('br'), h('b', 'Last log-in: '), when(p.last_login_at)),
        h('p', h('b', 'Roles: '), d.roles.length ? d.roles.join(', ') : 'member'),
        h('p.muted', h('b', 'ID: '), p.id),
        h('div.controls-row', statusBtn, roleBtn('moderator'), roleBtn('admin')),
        self ? h('p.muted', 'You can\u2019t suspend yourself or drop your own admin role.') : null),
      h('div.fm-card', h('h2', 'Game licence'), licenceBox),
      h('div.fm-card',
        h('h2', 'Cash and lives'),
        h('p', h('b', 'Cash: '), cash(d.wallet?.cash), h('br'), h('b', 'Lives: '), String(d.wallet?.lives ?? 0)),
        walletForm)),
    h('h2.h-sub.adm-h', 'Wallet history'),
    table(['When', 'What', 'Change', 'Before', 'After', 'Kind', 'Reason'], d.transactions.map((t) => [
      when(t.created_at), t.currency, `${t.amount > 0 ? '+' : ''}${t.amount}`, String(t.balance_before), String(t.balance_after), t.kind, t.reason])),
    h('h2.h-sub.adm-h', 'Orders'),
    table(['When', 'Product', 'Amount', 'Status'], d.orders.map((o) => [when(o.created_at), o.product_id, pence(o.amount_pence), o.status])),
    h('h2.h-sub.adm-h', 'Promo codes used'),
    table(['When', 'Code', 'Cash', 'Lives'], d.promos.map((r) => [when(r.at), r.code, cash(r.cash), String(r.lives)])),
    h('h2.h-sub.adm-h', 'Audit log for this account'),
    table(['When', 'Action', 'By', 'Reason'], d.audit.map((a) => [when(a.created_at), a.action, a.actor_username ?? '\u2014', a.reason ?? ''])));
}

// ------------------------------------------------------------------------------------------- licences
interface LicenceRow { id: string; code_hint: string; status: string; source: string; owner_id: string | null; owner_username: string | null; batch_id: string | null; order_id: string | null; created_at: string; activated_at: string | null; revoked_at: string | null; note: string | null }

function licences(): HTMLElement {
  // Generate
  const qty = inputEl('adm-qty', { type: 'number', min: '1', max: '1000', value: '1', inputmode: 'numeric' });
  const src = selectEl('adm-gsrc', [['complimentary', 'Complimentary'], ['test', 'Test']]);
  const gnote = inputEl('adm-gnote', { maxlength: '200', placeholder: 'e.g. Launch giveaway' });
  const genBtn = h('button.btn.red.small', { type: 'submit' }, 'Generate') as HTMLButtonElement;
  const genErr = h('p.err', { role: 'alert' });
  const out = h('div');
  const gen = h('form.adm-form', { novalidate: true, on: { submit: async (e: Event) => {
    e.preventDefault();
    const n = Math.trunc(Number(qty.value));
    genErr.textContent = '';
    if (!(n >= 1 && n <= 1000)) return void (genErr.textContent = 'Between 1 and 1,000 at a time.');
    if (!(await confirmBox(`Generate ${n} ${src.value} licence${n === 1 ? '' : 's'}?`, 'Each one gives the full game to whoever redeems it. The codes are shown once, here, and can\u2019t be shown again.', 'Generate'))) return;
    const rows = await attempt(genBtn, () => rpc<{ license_id: string; code: string }[]>('admin_generate_licences', { qty: n, p_source: src.value, p_note: gnote.value.trim() || null }));
    if (!rows) return;
    const text = rows.map((r) => r.code).join('\n');
    const area = h('textarea.adm-codes', { readonly: true, rows: String(Math.min(12, rows.length + 1)), 'aria-label': 'New licence codes' }, text) as HTMLTextAreaElement;
    const copy = h('button.btn.small', { type: 'button', on: { click: async () => { await navigator.clipboard.writeText(text).catch(() => area.select()); toast('Copied.'); } } }, 'Copy all');
    const dl = h('button.btn.small', { type: 'button', on: { click: () => {
      const a = h('a', { href: URL.createObjectURL(new Blob([text + '\n'], { type: 'text/plain' })), download: `hard-graft-licences-${new Date().toISOString().slice(0, 10)}.txt` }) as HTMLAnchorElement;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } } }, 'Download .txt');
    out.replaceChildren(h('div.fm-card.adm-out',
      h('h2', `${rows.length} new licence${rows.length === 1 ? '' : 's'}`),
      note(h('b', 'Copy these now. '), 'Only a fingerprint of each code is stored: they can\u2019t be shown again. Keep them somewhere safe until they\u2019re handed out.'),
      area, h('div.controls-row', copy, dl)));
    void find();
  } } },
    h('div.adm-row', field('adm-qty', 'How many', qty, '1 to 1,000'), field('adm-gsrc', 'Kind', src), field('adm-gnote', 'Note (optional)', gnote)), genErr, genBtn);

  // Find
  const q = inputEl('adm-lq', { type: 'search', placeholder: 'Last four, whole code, username or ID' });
  const st = selectEl('adm-lst', [['', 'Any status'], ['available', 'Available'], ['reserved', 'Held at sign-up'], ['redeemed', 'Redeemed'], ['revoked', 'Revoked'], ['cancelled', 'Cancelled']]);
  const results = h('div');
  const find = async () => {
    results.replaceChildren(note('Searching\u2026'));
    try {
      const rows = await rpc<LicenceRow[]>('admin_find_licences', { p_query: q.value.trim() || null, p_status: st.value || null, p_limit: 200, p_offset: 0 });
      results.replaceChildren(table(['Ends', 'Status', 'Kind', 'Owner', 'Made', 'Activated', 'Note', ''], rows.map((l) => [
        l.code_hint, l.status, l.source,
        l.owner_id ? h('a', { href: `/admin/accounts/${l.owner_id}` }, l.owner_username ?? 'account') : '\u2014',
        when(l.created_at), when(l.activated_at), l.note ?? '', licenceActions(l, find),
      ]), 'No licences match.'));
    } catch (e) {
      results.replaceChildren(note(explain(e)));
    }
  };
  const search = h('form.acct-inline.adm-search', { on: { submit: (e: Event) => { e.preventDefault(); void find(); } } },
    field('adm-lq', 'Find licences', q), field('adm-lst', 'Status', st), h('button.btn.small', { type: 'submit' }, 'Search'));
  void find();
  return h('div',
    h('div.fm-card', h('h2', 'Generate licences'), h('p.muted', 'Complimentary and test licences only: paid ones are made when a verified payment arrives.'), gen),
    out,
    h('h2.h-sub.adm-h', 'All licences'), search, results);
}

function licenceActions(l: LicenceRow, again: () => void): HTMLElement {
  const box = h('div.adm-acts');
  const hist = h('button.textbtn', { type: 'button' }, 'History') as HTMLButtonElement;
  hist.addEventListener('click', async () => {
    const rows = await attempt(hist, () => rpc<{ action: string; detail: string | null; created_at: string }[]>('admin_licence_history', { p_licence: l.id }));
    if (rows) box.append(h('ul.adm-hist', rows.map((r) => h('li', `${when(r.created_at)}: ${r.action}${r.detail ? ` (${r.detail})` : ''}`))));
    hist.remove();
  });
  box.append(hist);
  if (l.status !== 'revoked' && l.status !== 'cancelled') {
    const rv = h('button.textbtn', { type: 'button' }, 'Revoke') as HTMLButtonElement;
    rv.addEventListener('click', async () => {
      const reason = await askReason(`Revoke the licence ending ${l.code_hint}?`, l.owner_username ? `${l.owner_username} loses the game. The history is kept.` : 'It can never be redeemed. The history is kept.', 'Revoke');
      if (!reason) return;
      if (await attempt(rv, () => rpc('admin_revoke_licence', { p_licence: l.id, reason })) !== undefined) { toast('Licence revoked.'); again(); }
    });
    box.append(rv);
  }
  return box;
}

// ------------------------------------------------------------------------------------------- promo codes
interface Promo { id: string; code: string; description: string | null; reward_cash: number; reward_lives: number; discount_percent: number; reward_key: string | null; starts_at: string | null; expires_at: string | null; max_redemptions: number | null; per_user_limit: number; redemption_count: number; active: boolean; created_at: string }

async function promos(): Promise<HTMLElement> {
  const list = await select<Promo>('promotional_codes', 'select=*&order=created_at.desc');
  const recent = await select<{ created_at: string; cash: number; lives: number; promotional_codes: { code: string } | null; profiles: { username: string } | null }>(
    'promotional_code_redemptions', 'select=created_at,cash,lives,promotional_codes(code),profiles(username)&order=created_at.desc&limit=50');

  const f = {
    code: inputEl('pc-code', { maxlength: '24', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'e.g. DECCA100' }),
    desc: inputEl('pc-desc', { maxlength: '200' }),
    cash: inputEl('pc-cash', { type: 'number', min: '0', value: '0', inputmode: 'numeric' }),
    lives: inputEl('pc-lives', { type: 'number', min: '0', value: '0', inputmode: 'numeric' }),
    disc: inputEl('pc-disc', { type: 'number', min: '0', max: '90', value: '0', inputmode: 'numeric' }),
    key: inputEl('pc-key', { maxlength: '64', spellcheck: 'false', placeholder: 'optional, e.g. skin.gold' }),
    starts: inputEl('pc-starts', { type: 'datetime-local' }),
    expires: inputEl('pc-expires', { type: 'datetime-local' }),
    max: inputEl('pc-max', { type: 'number', min: '1', inputmode: 'numeric', placeholder: 'no limit' }),
    per: inputEl('pc-per', { type: 'number', min: '1', value: '1', inputmode: 'numeric' }),
  };
  const active = h('input', { id: 'pc-active', type: 'checkbox' }) as HTMLInputElement;
  const err = h('p.err', { role: 'alert' });
  const save = h('button.btn.red.small', { type: 'submit' }, 'Create code') as HTMLButtonElement;
  const iso = (v: string) => (v ? new Date(v).toISOString() : null);
  const form = h('form.adm-form', { novalidate: true, on: { submit: async (e: Event) => {
    e.preventDefault();
    err.textContent = '';
    const code = f.code.value.trim().toUpperCase();
    if (!/^[A-Z0-9]{3,24}$/.test(code)) return void (err.textContent = 'Codes are 3 to 24 letters and numbers.');
    const c = Number(f.cash.value) || 0, l = Number(f.lives.value) || 0, d = Number(f.disc.value) || 0;
    if (!c && !l && !d && !f.key.value.trim()) return void (err.textContent = 'A code has to give something: cash, lives, a discount or an unlock.');
    const r = await attempt(save, () => rpc('admin_save_promo', {
      p_id: null, p_code: code, p_description: f.desc.value.trim() || null, p_cash: c, p_lives: l, p_discount: d,
      p_reward_key: f.key.value.trim() || null, p_starts: iso(f.starts.value), p_expires: iso(f.expires.value),
      p_max: f.max.value ? Number(f.max.value) : null, p_per_user: Number(f.per.value) || 1, p_active: active.checked,
    }));
    if (r !== undefined) { toast(`${code} created${active.checked ? ' and switched on' : ' (switched off)'}.`); location.reload(); }
  } } },
    h('div.adm-row', field('pc-code', 'Code', f.code), field('pc-desc', 'Description', f.desc)),
    h('div.adm-row', field('pc-cash', 'Cash (\u00a3)', f.cash), field('pc-lives', 'Lives', f.lives), field('pc-disc', 'Store discount %', f.disc), field('pc-key', 'Unlock key', f.key)),
    h('div.adm-row', field('pc-starts', 'Starts', f.starts, 'Empty: straight away'), field('pc-expires', 'Ends', f.expires, 'Empty: never'), field('pc-max', 'Total uses', f.max), field('pc-per', 'Uses per person', f.per)),
    h('label.adm-check', active, ' Switch it on now'),
    err, save);

  const toggle = (p: Promo) => {
    const b = h('button.textbtn', { type: 'button' }, p.active ? 'Switch off' : 'Switch on') as HTMLButtonElement;
    b.addEventListener('click', async () => {
      if (p.active && !(await confirmBox(`Switch ${p.code} off?`, 'Nobody can use it from now until it\u2019s switched on again.', 'Switch off'))) return;
      if (await attempt(b, () => rpc('admin_set_promo_active', { p_id: p.id, p_active: !p.active, reason: null })) !== undefined) {
        toast(`${p.code} switched ${p.active ? 'off' : 'on'}.`);
        location.reload();
      }
    });
    return b;
  };
  const gives = (p: Promo) => [p.reward_cash ? cash(p.reward_cash) : '', p.reward_lives ? `${p.reward_lives} lives` : '', p.discount_percent ? `${p.discount_percent}% off` : '', p.reward_key ?? ''].filter(Boolean).join(', ');
  return h('div',
    note('Promo codes give cash, lives, a store discount or an unlock. They never give the game: use a complimentary licence for that.'),
    h('div.fm-card', h('h2', 'New promo code'), form),
    h('h2.h-sub.adm-h', 'Codes'),
    table(['Code', 'Gives', 'Used', 'Limits', 'Runs', 'On?', ''], list.map((p) => [
      h('b', p.code), gives(p), String(p.redemption_count),
      `${p.max_redemptions ? `${p.max_redemptions} total` : 'no total'} \u00b7 ${p.per_user_limit} each`,
      `${p.starts_at ? when(p.starts_at) : 'now'} \u2013 ${p.expires_at ? when(p.expires_at) : 'no end'}`,
      p.active ? 'On' : 'Off', toggle(p),
    ]), 'No promo codes yet.'),
    h('h2.h-sub.adm-h', 'Recently used'),
    table(['When', 'Code', 'Who', 'Cash', 'Lives'], recent.map((r) => [when(r.created_at), r.promotional_codes?.code ?? '', r.profiles?.username ?? '', cash(r.cash), String(r.lives)])));
}

// ------------------------------------------------------------------------------------------- orders
async function orders(): Promise<HTMLElement> {
  const [rows, events, on] = await Promise.all([
    select<{ id: string; product_id: string; status: string; amount_pence: number; email: string | null; provider_payment_ref: string | null; created_at: string; paid_at: string | null; refunded_at: string | null; profiles: { username: string } | null }>(
      'orders', 'select=id,product_id,status,amount_pence,email,provider_payment_ref,created_at,paid_at,refunded_at,profiles(username)&order=created_at.desc&limit=200'),
    select<{ id: string; event_type: string; result: string | null; received_at: string }>('payment_events', 'select=id,event_type,result,received_at&order=received_at.desc&limit=50'),
    rpc<boolean>('payments_enabled'),
  ]);
  return h('div',
    on ? null : note(h('b', 'Payments are off. '), 'There\u2019s no checkout yet, so no orders can exist. This page fills in once Stripe is set up and payments are switched on (docs/PLATFORM.md, Store and payments).'),
    h('h2.h-sub.adm-h', 'Orders'),
    table(['When', 'Who', 'Product', 'Amount', 'Status', 'Paid', 'Refunded', 'Payment ref'], rows.map((o) => [
      when(o.created_at), o.profiles?.username ?? o.email ?? '', o.product_id, pence(o.amount_pence), o.status, when(o.paid_at), when(o.refunded_at), o.provider_payment_ref ?? '',
    ]), 'No orders.'),
    h('h2.h-sub.adm-h', 'Payment events'),
    table(['When', 'Event', 'Result', 'ID'], events.map((e) => [when(e.received_at), e.event_type, e.result ?? '', e.id]), 'No payment events.'));
}

// ------------------------------------------------------------------------------------------- audit
function audit(): HTMLElement {
  const filter = selectEl('adm-af', [['', 'Everything'], ['licence', 'Licences'], ['wallet', 'Wallets'], ['promo', 'Promo codes'], ['account', 'Account status'], ['role', 'Roles'], ['forum', 'Forum moderation']]);
  const out = h('div');
  const load = async () => {
    out.replaceChildren(note('Loading\u2026'));
    try {
      const rows = await rpc<{ action: string; actor_username: string | null; target_user_id: string | null; before: unknown; after: unknown; reason: string | null; created_at: string }[]>(
        'admin_audit', { p_limit: 300, p_offset: 0, p_action: filter.value || null });
      const show = (v: unknown) => (v == null ? '' : JSON.stringify(v));
      out.replaceChildren(table(['When', 'Action', 'By', 'Account', 'Before', 'After', 'Reason'], rows.map((a) => [
        when(a.created_at), a.action, a.actor_username ?? '\u2014',
        a.target_user_id ? h('a', { href: `/admin/accounts/${a.target_user_id}` }, 'open') : '',
        h('code', show(a.before)), h('code', show(a.after)), a.reason ?? '',
      ]), 'Nothing logged yet.'));
    } catch (e) {
      out.replaceChildren(note(explain(e)));
    }
  };
  filter.addEventListener('change', () => void load());
  void load();
  return h('div', note('Every admin action and every automatic role grant, newest first. Nobody can change or delete these entries.'), h('div.adm-row', field('adm-af', 'Show', filter)), out);
}
