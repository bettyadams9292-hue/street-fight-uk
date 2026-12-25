/**
 * Free accounts and game ownership (docs/PLATFORM.md): Sign Up, Log In, forgotten and new passwords, the Account
 * page and Activate Licence. Built from the site's own pieces (page header, .field, .btn, .note, .fm-card) so they
 * look like the rest of it.
 *
 * A free account is the site and the community; a licence is the full game. Nothing here decides who owns what:
 * the database does, and these pages show what it says.
 */
import { amAdmin } from '../lib/staff.js';
import { PLAY_URL } from '../config.js';
import { AuthError, currentUser, explain, ready, resendVerification, rpc, select, sendReset, setPassword, signIn, signOut, signUp, takeArrival } from '../lib/auth.js';
import { fmtDate, h, icon, toast } from '../lib/dom.js';
import { fighterImg } from '../lib/img.js';
import { painting } from '../lib/painting.js';
import { PURCHASE_QUERY, purchases, type OrderRow, type Purchase } from '../lib/purchases.js';
import { logInHref, markMember, pickedName, safeNext, signUpHref, wasMember } from '../lib/join.js';
import { go, type Page } from '../lib/router.js';
import { load, save } from '../lib/store.js';
import { nameProblem, USERNAME_MSG } from '../lib/username.js';
import { giftsCard, myGifts, type Gift } from './gifts.js';
import { EARLY_ACCESS, RELEASE } from '../config.js';
import { clock } from './countdown.js';
import { accountNudge } from './nudge.js';
import { pageHead } from './shared.js';

const PENDING_PROMO = 'pendingPromo';

interface Entitlement {
  status: 'active' | 'suspended' | null;
  owns_game: boolean;
  game_access: boolean;
  activated_at: string | null;
  licence_hint: string | null;
  reserved: boolean;
}

// ------------------------------------------------------------------------------------------- pieces
function shell(title: string, lede: string, street: number, ...body: (HTMLElement | null)[]): HTMLElement {
  return h('div', pageHead(title, lede, street), h('section.sec.acct-sec', h('div.wrap', ...body)));
}

/** Sign up and Log in on a wide screen: the form on the left, a street and somebody stood in it on the right. */
function besideStreet(form: HTMLElement, street: number, fighter: number): HTMLElement {
  return h('div.acct-split', form, h('div.acct-art', { 'aria-hidden': 'true' },
    painting(street, { sizes: '50vw', cls: 'idle' }), fighterImg(fighter, '30vw', { class: 'acct-fig' })));
}

function field(id: string, label: string, attrs: Record<string, unknown>, hint?: string): { wrap: HTMLElement; input: HTMLInputElement; err: HTMLElement } {
  const err = h('p.err', { id: `${id}-err`, role: 'alert' });
  const input = h('input', { id, name: id, ...attrs }) as HTMLInputElement;
  const wrap = h('div.field', h('label', { for: id }, label), input, hint ? h('span.hint', { id: `${id}-hint` }, hint) : null, err);
  return { wrap, input, err };
}

function setError(f: { input: HTMLInputElement; err: HTMLElement }, text: string): void {
  f.err.textContent = text;
  if (text) {
    f.input.setAttribute('aria-invalid', 'true');
    f.input.setAttribute('aria-describedby', `${f.input.id}-err`);
  } else {
    f.input.removeAttribute('aria-invalid');
  }
}

function busy(btn: HTMLButtonElement, on: boolean, label: string): void {
  btn.disabled = on;
  btn.textContent = on ? 'One moment\u2026' : label;
}

const note = (...kids: (string | HTMLElement)[]) => h('div.note', { role: 'status' }, h('p', ...kids));

/** How strong a password looks, in words (the server's own rules are what count). */
function strength(pw: string): { ok: boolean; text: string } {
  if (!pw) return { ok: false, text: 'At least 8 characters. Mix letters, numbers and symbols.' };
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (pw.length < 8) return { ok: false, text: 'Too short: at least 8 characters.' };
  if (score <= 2) return { ok: true, text: 'Strength: weak. Add numbers, capitals or symbols.' };
  if (score === 3) return { ok: true, text: 'Strength: good.' };
  return { ok: true, text: 'Strength: strong.' };
}

const LICENCE_MSG: Record<string, string> = {
  invalid: 'That isn\u2019t a valid licence code. Check it and try again: it looks like HG-XXXX-XXXX-XXXX-XXXX.',
  already_redeemed: 'That code has already been used. Each licence works for one account only.',
  revoked: 'That licence has been cancelled and can\u2019t be used.',
  unavailable: 'That licence can\u2019t be used.',
  already_owned: 'You already own Hard Graft on this account.',
  email_not_verified: 'Verify your email first: follow the link we sent you, then come back.',
  account_restricted: 'This account is restricted, so it can\u2019t activate a licence. Contact the team on the forum.',
  rate_limited: 'Too many wrong codes. Wait an hour and try again.',
  not_signed_in: 'Log in first.',
  too_late: 'We couldn\u2019t add that code to your new account. Once you\u2019ve verified your email, add it on the Activate page.',
  no_account: 'We couldn\u2019t add that code to your new account. Once you\u2019ve verified your email, add it on the Activate page.',
};

const PROMO_MSG: Record<string, string> = {
  invalid: 'That promo code isn\u2019t valid.',
  expired: 'That promo code has run out.',
  used_up: 'That promo code has been used up.',
  already_used: 'You\u2019ve already used that promo code.',
  email_not_verified: 'Verify your email first, then try the code again.',
  account_restricted: 'This account is restricted, so it can\u2019t use promo codes.',
  rate_limited: 'Too many wrong codes. Wait an hour and try again.',
};

const looksLikeLicence = (s: string) => s.replace(/[^0-9a-z]/gi, '').length >= 16;

/** Go on to where they were heading. The game is its own page, outside the site's router. */
const isGame = (path: string) => /^\/play(\/|$|\?)/.test(path);
const onward = (dest: string, replace = false): void => (isGame(dest) ? location.replace(dest) : go(dest, replace));

/** A button in a password box's corner to see what you've typed, instead of typing it twice. */
function withReveal(f: { wrap: HTMLElement; input: HTMLInputElement }): void {
  const b = h('button.pw-show', { type: 'button', 'aria-pressed': 'false', 'aria-controls': f.input.id }, 'Show') as HTMLButtonElement;
  b.setAttribute('aria-label', 'Show what I\u2019ve typed');
  b.addEventListener('click', () => {
    const on = f.input.type === 'password';
    f.input.type = on ? 'text' : 'password';
    b.textContent = on ? 'Hide' : 'Show';
    b.setAttribute('aria-pressed', String(on));
  });
  const box = h('div.pw-box');
  f.input.replaceWith(box);
  box.append(f.input, b);
}

// ------------------------------------------------------------------------------------------- sign up
export function signUpPage(): Page {
  const dest = safeNext('/account');
  if (currentUser()) queueMicrotask(() => onward(dest, true));
  const toPlay = isGame(dest);
  const user = field('su-name', 'Username', { required: true, minlength: '3', maxlength: '20', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', pattern: '[A-Za-z0-9_]{3,20}' }, 'Shown on the forum. 3 to 20 letters, numbers or underscores.');
  const email = field('su-email', 'Email', { type: 'email', required: true, autocomplete: 'email' });
  const email2 = field('su-email2', 'Email again', { type: 'email', required: true, autocomplete: 'email' });
  const pw = field('su-pw', 'Password', { type: 'password', required: true, minlength: '8', autocomplete: 'new-password' }, strength('').text);
  withReveal(pw);
  user.input.value = pickedName();
  const promo = field('su-promo', 'Promo code (optional)', { autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: '24' });
  const licence = field('su-licence', 'Game licence code (optional)', { autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: '32', placeholder: 'HG-XXXX-XXXX-XXXX-XXXX' }, 'Bought the game? Add your code now, or later on the Activate page.');
  const formErr = h('p.err', { role: 'alert' });
  const submit = h('button.btn.red.wide', { type: 'submit' }, 'Create my account') as HTMLButtonElement;

  pw.input.addEventListener('input', () => {
    const hint = pw.wrap.querySelector('.hint');
    if (hint) hint.textContent = strength(pw.input.value).text;
  });
  let nameCheck = 0;
  user.input.addEventListener('input', () => setError(user, ''));
  user.input.addEventListener('blur', async () => {
    const v = user.input.value.trim();
    if (!v) return;
    const n = ++nameCheck;
    const bad = await nameProblem(v, rpc);
    if (n === nameCheck) setError(user, bad);
  });

  const root = h('div');
  const form = h('form.acct-form', { novalidate: true, on: { submit: async (e: Event) => {
    e.preventDefault();
    formErr.textContent = '';
    const name = user.input.value.trim();
    const mail = email.input.value.trim();
    let bad: HTMLInputElement | null = null;
    const check = (f: typeof user, msg: string) => { setError(f, msg); if (msg && !bad) bad = f.input; };
    check(user, /^[A-Za-z0-9_]{3,20}$/.test(name) ? user.err.textContent ?? '' : USERNAME_MSG.username_invalid);
    check(email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail) ? '' : 'Enter a real email address.');
    check(email2, email2.input.value.trim().toLowerCase() === mail.toLowerCase() ? '' : 'The two emails don\u2019t match.');
    check(pw, strength(pw.input.value).ok ? '' : 'At least 8 characters.');
    const code = licence.input.value.trim();
    check(licence, !code || looksLikeLicence(code) ? '' : LICENCE_MSG.invalid);
    if (bad) return (bad as HTMLInputElement).focus();

    busy(submit, true, 'Create my account');
    try {
      const nameOk = await rpc<string>('check_username', { name });
      if (nameOk !== 'ok' && nameOk !== 'username_reserved') {
        setError(user, USERNAME_MSG[nameOk] ?? 'Try another username.');
        user.input.focus();
        return;
      }
      const res = await signUp(mail, pw.input.value, name);
      markMember();
      const promoCode = promo.input.value.trim();
      if (promoCode) save(PENDING_PROMO, promoCode);

      let licenceNote = '';
      if (code) {
        try {
          const r = res.signedIn
            ? await rpc<{ ok: boolean; error?: string }>('redeem_licence', { code })
            : res.user
              ? await rpc<{ ok: boolean; error?: string; redeemed?: boolean }>('claim_licence_at_signup', { p_user: res.user.id, code })
              : { ok: false, error: 'too_late' };
          licenceNote = r.ok
            ? (res.signedIn ? 'Your licence is active: you own Hard Graft.' : 'Your licence code is saved. It becomes yours the moment you verify your email.')
            : LICENCE_MSG[r.error ?? ''] ?? LICENCE_MSG.unavailable;
        } catch {
          licenceNote = LICENCE_MSG.too_late;
        }
      }
      if (res.signedIn) {
        toast(`You’re in, ${name}. Mind how you go.`);
        if (licenceNote) toast(licenceNote);
        onward(dest);
        return;
      }
      root.replaceChildren(shell('Check your email', `Nearly there, ${name}.`, 3,
        h('div.acct',
          note(h('b', 'We\u2019ve sent a link to '), mail, '. Follow it to verify your email and finish making your account. It can take a minute; check your spam folder too.'),
          licenceNote ? note(licenceNote) : null,
          promoCode ? note('Your promo code is saved in this browser. It\u2019s added when you first log in after verifying.') : null,
          h('div.controls-row', { style: { marginTop: '24px' } },
            h('a.btn.red', { href: logInHref(toPlay ? dest : null) }, 'Log in'),
            resendButton(mail)))));
    } catch (err) {
      formErr.textContent = explain(err);
      if (err instanceof AuthError && /database error saving new user/i.test(err.message)) {
        setError(user, USERNAME_MSG.username_reserved);
        formErr.textContent = '';
        user.input.focus();
      }
      if (err instanceof AuthError && /already/i.test(err.message)) email.input.focus();
    } finally {
      busy(submit, false, 'Create my account');
    }
  } } },
    user.wrap, email.wrap, email2.wrap, pw.wrap,
    h('details.acct-more',
      h('summary', 'Got a promo or licence code?'), promo.wrap, licence.wrap),
    formErr, submit,
    h('p.muted.acct-small', 'It’s free, and it covers the original game, the forum and anything you buy later. By signing up you agree to play fair and follow the community rules.'),
    h('p.acct-links', h('span.muted', 'Already have an account?'), h('a', { href: logInHref(dest === '/account' ? null : dest) }, 'Log in')));

  root.append(shell('Sign up', toPlay ? 'Pick a name. Brack’s through the next door.' : 'It’s free, and it takes less time than the walk to Weatherspoons.', 3, besideStreet(h('div.acct', form), 1, 2)));
  return { el: root, meta: { title: 'Sign up', description: 'Get a free Hard Graft account and you can be on Tanner Road in a couple of minutes.' } };
}


function resendButton(mail: string): HTMLElement {
  const b = h('button.btn', { type: 'button' }, 'Send the link again') as HTMLButtonElement;
  b.addEventListener('click', async () => {
    busy(b, true, 'Send the link again');
    try {
      await resendVerification(mail);
      toast('Sent. Check your inbox.');
    } catch (e) {
      toast(explain(e));
    } finally {
      busy(b, false, 'Send the link again');
    }
  });
  return b;
}

// ------------------------------------------------------------------------------------------- log in
export function logInPage(): Page {
  const dest = safeNext('/account');
  if (currentUser()) queueMicrotask(() => onward(dest, true));
  const signUpTo = signUpHref(dest === '/account' ? null : dest);
  // The game's gate and the forum send everyone here, with an account or not.
  const newHere = wasMember() ? null : h('div.acct-new',
    h('h2', 'First time here?'),
    h('p', isGame(dest) ? 'You need an account to play the original. Both are free.' : 'You\u2019ll need an account for that. It\u2019s free.'),
    h('a.btn.light', { href: signUpTo }, 'Sign up free'));
  const arrived = takeArrival();
  const email = field('li-email', 'Email', { type: 'email', required: true, autocomplete: 'email' });
  const pw = field('li-pw', 'Password', { type: 'password', required: true, autocomplete: 'current-password' });
  const formErr = h('p.err', { role: 'alert' });
  const extra = h('div');
  const submit = h('button.btn.red.wide', { type: 'submit' }, 'Log in') as HTMLButtonElement;
  const form = h('form.acct-form', { novalidate: true, on: { submit: async (e: Event) => {
    e.preventDefault();
    formErr.textContent = '';
    extra.replaceChildren();
    if (!email.input.value.trim() || !pw.input.value) {
      formErr.textContent = 'Enter your email and password.';
      return;
    }
    busy(submit, true, 'Log in');
    try {
      const u = await signIn(email.input.value.trim(), pw.input.value);
      toast(`Welcome back${u.username ? `, ${u.username}` : ''}.`);
      onward(dest);
    } catch (err) {
      formErr.textContent = explain(err);
      if (err instanceof AuthError && /not.confirmed/i.test(err.code + err.message)) extra.append(resendButton(email.input.value.trim()));
    } finally {
      busy(submit, false, 'Log in');
    }
  } } },
    email.wrap, pw.wrap, formErr, extra, submit,
    h('p.acct-links', h('a', { href: '/forgot' }, 'Forgotten your password?'), h('a', { href: signUpTo }, 'Make a free account')));
  return {
    el: shell('Log in', wasMember() ? 'Back again. Good.' : 'Who is it?', 2, besideStreet(h('div.acct', arrived?.kind === 'error' ? note(arrived.message ?? '') : null, dest === '/account' ? null : newHere, form), 2, 3)),
    meta: { title: 'Log in', description: 'Log in to your Hard Graft account.' },
  };
}

// ------------------------------------------------------------------------------------------- passwords
export function forgotPage(): Page {
  const email = field('fg-email', 'Email', { type: 'email', required: true, autocomplete: 'email' });
  const formErr = h('p.err', { role: 'alert' });
  const submit = h('button.btn.red.wide', { type: 'submit' }, 'Send me a link') as HTMLButtonElement;
  const box = h('div.acct');
  const form = h('form.acct-form', { novalidate: true, on: { submit: async (e: Event) => {
    e.preventDefault();
    const mail = email.input.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return setError(email, 'Enter the email you signed up with.');
    setError(email, '');
    busy(submit, true, 'Send me a link');
    try {
      await sendReset(mail);
      box.replaceChildren(note('If there\u2019s an account for ', h('b', mail), ', a link to choose a new password is on its way. It works once and runs out after an hour.'),
        h('p.acct-links', h('a', { href: '/login' }, 'Back to log in')));
    } catch (err) {
      formErr.textContent = explain(err);
    } finally {
      busy(submit, false, 'Send me a link');
    }
  } } }, email.wrap, formErr, submit, h('p.acct-links', h('a', { href: '/login' }, 'Back to log in')));
  box.append(form);
  return { el: shell('Forgotten password', 'We\u2019ll email you a link to choose a new one.', 2, box), meta: { title: 'Forgotten password', description: 'Reset your Hard Graft password.' } };
}

export function resetPage(): Page {
  const arrived = takeArrival();
  const box = h('div.acct');
  const pw = field('rs-pw', 'New password', { type: 'password', required: true, minlength: '8', autocomplete: 'new-password' }, strength('').text);
  const pw2 = field('rs-pw2', 'New password again', { type: 'password', required: true, autocomplete: 'new-password' });
  pw.input.addEventListener('input', () => { const hint = pw.wrap.querySelector('.hint'); if (hint) hint.textContent = strength(pw.input.value).text; });
  const formErr = h('p.err', { role: 'alert' });
  const submit = h('button.btn.red.wide', { type: 'submit' }, 'Save my new password') as HTMLButtonElement;
  const form = h('form.acct-form', { novalidate: true, on: { submit: async (e: Event) => {
    e.preventDefault();
    setError(pw, strength(pw.input.value).ok ? '' : 'At least 8 characters.');
    setError(pw2, pw2.input.value === pw.input.value ? '' : 'The two passwords don\u2019t match.');
    if (pw.err.textContent || pw2.err.textContent) return;
    busy(submit, true, 'Save my new password');
    try {
      await setPassword(pw.input.value);
      toast('Password changed.');
      go('/account');
    } catch (err) {
      formErr.textContent = explain(err);
    } finally {
      busy(submit, false, 'Save my new password');
    }
  } } }, pw.wrap, pw2.wrap, formErr, submit);
  const show = () => {
    if (arrived?.kind === 'error') box.replaceChildren(note(arrived.message ?? ''), h('p.acct-links', h('a', { href: '/forgot' }, 'Ask for a new link')));
    else if (currentUser()) box.replaceChildren(form);
    else box.replaceChildren(note('Open the link from your password email to choose a new password here.'), h('p.acct-links', h('a', { href: '/forgot' }, 'Ask for a link')));
  };
  show();
  void ready.then(show);
  return { el: shell('New password', 'Choose a new password for your account.', 2, box), meta: { title: 'New password', description: 'Choose a new Hard Graft password.' } };
}

// ------------------------------------------------------------------------------------------- account
function signedOut(title: string, lede: string, why: string, next: string): HTMLElement {
  return shell(title, lede, 1, h('div.acct',
    note(why),
    h('div.controls-row', { style: { marginTop: '24px' } },
      h('a.btn.red', { href: `/login?next=${encodeURIComponent(next)}` }, 'Log in'),
      h('a.btn', { href: signUpHref(next) }, 'Sign up free'))));
}

async function redeemPendingPromo(): Promise<string | null> {
  const code = load<string | null>(PENDING_PROMO, null);
  if (!code) return null;
  try {
    const r = await rpc<{ ok: boolean; error?: string; cash?: number; lives?: number }>('redeem_promo', { p_code: code });
    if (r.error === 'email_not_verified') return null;
    save(PENDING_PROMO, null);
    return r.ok ? `Promo code ${code.toUpperCase()} added.` : PROMO_MSG[r.error ?? ''] ?? 'That promo code couldn\u2019t be used.';
  } catch {
    return null;
  }
}

/** Your purchases: one line each, what it was, what it cost, when, and what it gave. Receipts come from Stripe by email. */
function purchasesCard(list: Purchase[]): HTMLElement {
  return h('div.fm-card.acct-card',
    h('h2', 'Purchases'),
    list.length
      ? h('ul.acct-purchases', list.map((p) => h('li',
        h('b', p.title), ' ', h('span', `${p.price} \u00b7 ${p.status} \u00b7 ${fmtDate(p.day)}`),
        p.gave ? h('br') : null, p.gave ? h('small.muted', p.gave) : null)))
      : h('p', 'Nothing bought yet.'),
    list.length ? h('p.muted.acct-small', 'Your receipts come by email from Stripe, who take the payments.') : null,
    h('a', { href: '/store' }, 'Visit the Store'));
}

export function accountPage(): Page {
  const root = h('div');
  const arrived = takeArrival();
  const render = async () => {
    await ready;
    const me = currentUser();
    if (!me) {
      root.replaceChildren(signedOut('Your account', 'Log in to see your account.', arrived?.kind === 'error' ? arrived.message ?? '' : 'You\u2019re not logged in.', '/account'));
      return;
    }
    root.replaceChildren(shell('Your account', me.username || 'Your account', 1, h('div.acct', note('Loading your account\u2026'))));
    let ent: Entitlement, profile: { username: string; created_at: string; status: string } | undefined, wallet: { cash: number; lives: number } | undefined;
    let orders: OrderRow[] = [];
    let gifts: Gift[] = [];
    try {
      [ent, [profile], [wallet], orders, gifts] = await Promise.all([
        rpc<Entitlement>('my_entitlement'),
        select<{ username: string; created_at: string; status: string }>('profiles', `select=username,created_at,status&id=eq.${me.id}`),
        select<{ cash: number; lives: number }>('wallets', `select=cash,lives&user_id=eq.${me.id}`),
        select<OrderRow>('orders', PURCHASE_QUERY),
        myGifts(),
      ]);
    } catch (err) {
      root.replaceChildren(shell('Your account', '', 1, h('div.acct', note(explain(err)), h('div.controls-row', { style: { marginTop: '20px' } }, logOutButton()))));
      return;
    }
    const promoMsg = me.verified ? await redeemPendingPromo() : null;
    if (promoMsg) {
      [wallet] = await select<{ cash: number; lives: number }>('wallets', `select=cash,lives&user_id=eq.${me.id}`).catch(() => [wallet]);
    }
    const name = profile?.username ?? me.username;
    const nudge = await accountNudge({
      owns: ent.owns_game, reserved: ent.reserved, restricted: (profile?.status ?? ent.status) === 'suspended',
      cash: Number(wallet?.cash ?? 0), lives: Number(wallet?.lives ?? 0),
    }).catch(() => null);

    const game = ent.owns_game
      ? h('div.fm-card.acct-card',
        h('h2', 'You own Hard Graft'),
        h('p', ent.game_access ? `Early access opens ${EARLY_ACCESS.short}, with the full release in ${RELEASE}. Your key will be ready in time.` : 'Your licence is on this account, but the account is restricted, so it\u2019s locked for now.'),
        ent.game_access ? clock('.small') : null,
        h('p.muted', `Activated ${ent.activated_at ? fmtDate(ent.activated_at.slice(0, 10)) : ''}${ent.licence_hint ? ` \u00b7 licence ending ${ent.licence_hint}` : ''}`),
        ent.game_access && PLAY_URL ? h('a.btn.red.small', { href: PLAY_URL }, 'Play the original') : null)
      : h('div.fm-card.acct-card',
        h('h2', 'Play the original free'),
        h('p', ent.reserved
          ? 'Your licence code is saved and becomes yours when your email is verified. In the meantime the original is free to play.'
          : nudge ? 'Mo will show you the basics, and then you’re on your own. Your save stays in the browser you play in.'
            : 'Mo will show you the basics, and then you’re on your own. Early access to the full game opens on 15 October 2027.'),
        h('div.controls-row', PLAY_URL ? h('a.btn.red.small', { href: PLAY_URL }, 'Play the original') : null, nudge ? null : h('a.btn.small', { href: '/store' }, 'Get in early'), h('a.btn.small', { href: '/activate' }, 'Activate a licence')));

    const promoField = field('ac-promo', 'Promo code', { autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: '24' });
    const promoBtn = h('button.btn.small', { type: 'submit' }, 'Add code') as HTMLButtonElement;
    const promoForm = h('form.acct-inline', { novalidate: true, on: { submit: async (e: Event) => {
      e.preventDefault();
      const c = promoField.input.value.trim();
      if (!c) return setError(promoField, 'Type a code first.');
      busy(promoBtn, true, 'Add code');
      try {
        const r = await rpc<{ ok: boolean; error?: string }>('redeem_promo', { p_code: c });
        if (r.ok) {
          toast(`Promo code ${c.toUpperCase()} added.`);
          void render();
        } else setError(promoField, PROMO_MSG[r.error ?? ''] ?? 'That code couldn\u2019t be used.');
      } catch (err) {
        setError(promoField, explain(err));
      } finally {
        busy(promoBtn, false, 'Add code');
      }
    } } }, promoField.wrap, promoBtn);

    root.replaceChildren(shell('Your account', name, 1,
      h('div.acct-wide',
        arrived?.kind === 'verified' ? note(h('b', 'Email verified. '), 'Welcome to Hard Graft, ', name, '.') : null,
        promoMsg ? note(promoMsg) : null,
        profile?.status === 'suspended' ? note(h('b', 'This account is restricted. '), 'You can read the site, but posting, codes and the game are off. Contact the team on the forum if you think this is a mistake.') : null,
        !me.verified ? note(h('b', 'Verify your email. '), 'Follow the link we sent to ', me.email, ' to use codes and post on the forum.') : null,
        await amAdmin()
          ? h('a.acct-admin', { href: '/admin' },
            h('span.acct-admin-mark', { 'aria-hidden': 'true' }, icon('grid', 20)),
            h('span', h('b', 'Control centre'), h('small', 'You\u2019re an admin. Players, licences, codes, the store and reports.')),
            h('span.acct-admin-go', 'Open \u2192'))
          : null,
        nudge,
        h('div.acct-grid',
          game,
          giftsCard(gifts),
          h('div.fm-card.acct-card',
            h('h2', 'Your details'),
            h('p', h('b', 'Username: '), name),
            h('p', h('b', 'Email: '), me.email, me.verified ? '' : ' (not verified yet)'),
            profile ? h('p', h('b', 'Member since: '), fmtDate(profile.created_at.slice(0, 10))) : null,
            h('div.controls-row', logOutButton())),
          h('div.fm-card.acct-card',
            h('h2', 'Cash and lives'),
            h('p', h('b', 'Cash: '), `\u00a3${Number(wallet?.cash ?? 0).toLocaleString('en-GB')}`, h('br'), h('b', 'Lives: '), String(wallet?.lives ?? 0)),
            h('p.muted', 'These are kept on your account. They\u2019ll reach the game in a future update; your game\u2019s own money still lives in its save for now.'),
            promoForm),
          purchasesCard(purchases(orders, ent.licence_hint))))));
  };
  void render();
  return { el: root, meta: { title: 'Your account', description: 'Your Hard Graft account: licence, cash, lives and what you’ve bought.' } };
}

function logOutButton(): HTMLElement {
  const b = h('button.btn.small', { type: 'button' }, 'Log out') as HTMLButtonElement;
  b.addEventListener('click', async () => {
    busy(b, true, 'Log out');
    await signOut();
    toast('Logged out.');
    go('/');
  });
  return b;
}

// ------------------------------------------------------------------------------------------- activate
export function activatePage(): Page {
  const root = h('div');
  const render = async () => {
    await ready;
    const me = currentUser();
    if (!me) {
      root.replaceChildren(signedOut('Activate your licence', 'Add your game licence to your account.', 'Log in (or make a free account) first: the licence is added to the account you\u2019re logged in to, for good.', '/activate'));
      return;
    }
    let ent: Entitlement;
    try {
      ent = await rpc<Entitlement>('my_entitlement');
    } catch (err) {
      root.replaceChildren(shell('Activate your licence', '', 4, h('div.acct', note(explain(err)))));
      return;
    }
    if (ent.owns_game) {
      root.replaceChildren(shell('Activate your licence', 'You\u2019re all set.', 4, h('div.acct',
        h('div.fm-card.acct-card',
          h('h2', 'You own Hard Graft'),
          h('p', `Your licence${ent.licence_hint ? ` ending ${ent.licence_hint}` : ''} is active on this account${ent.activated_at ? ` since ${fmtDate(ent.activated_at.slice(0, 10))}` : ''}. One licence per account: you don\u2019t need another.`),
          h('div.controls-row', PLAY_URL && ent.game_access ? h('a.btn.red.small', { href: PLAY_URL }, 'Play now') : null, h('a.btn.small', { href: '/account' }, 'Your account'))))));
      return;
    }
    const code = field('act-code', 'Licence code', { required: true, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: '32', placeholder: 'HG-XXXX-XXXX-XXXX-XXXX' },
      'The code from whoever bought you the game, or from your card. Dashes and spaces don\u2019t matter.');
    const submit = h('button.btn.red.wide', { type: 'submit' }, 'Activate') as HTMLButtonElement;
    const form = h('form.acct-form', { novalidate: true, on: { submit: async (e: Event) => {
      e.preventDefault();
      const v = code.input.value.trim();
      if (!looksLikeLicence(v)) return setError(code, LICENCE_MSG.invalid);
      setError(code, '');
      busy(submit, true, 'Activate');
      try {
        const r = await rpc<{ ok: boolean; error?: string }>('redeem_licence', { code: v });
        if (r.ok) {
          toast('That’s you in. Hard Graft’s yours.');
          void render();
        } else setError(code, LICENCE_MSG[r.error ?? ''] ?? LICENCE_MSG.unavailable);
      } catch (err) {
        setError(code, explain(err));
      } finally {
        busy(submit, false, 'Activate');
      }
    } } }, code.wrap, submit,
      h('p.muted.acct-small', 'A licence belongs to the account it\u2019s activated on, for good. It can\u2019t be moved to another account or used twice.'),
      h('p.acct-links', h('span.muted', 'No licence yet?'), h('a', { href: '/store' }, 'Get the game')));
    root.replaceChildren(shell('Activate your licence', 'Add your game licence to this account to unlock the full game.', 4, h('div.acct',
      !me.verified ? note(h('b', 'Verify your email first. '), 'Follow the link we sent to ', me.email, ', then come back here.') : null,
      ent.reserved ? note('Your code from sign-up is saved. It becomes yours when your email is verified.') : null,
      form)));
  };
  void render();
  return { el: root, meta: { title: 'Activate your licence', description: 'Add your Hard Graft game licence to your account.' } };
}
