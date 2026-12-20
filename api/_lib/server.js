// What the server functions share: their settings (Vercel environment variables, never in the repo), talking to
// the database with the service key, checking who's calling, and JSON replies. docs/PLATFORM.md, Store and payments.

export function settings() {
  const env = process.env;
  return {
    paymentsOn: env.PAYMENTS_ENABLED === 'true',
    supabaseUrl: env.SUPABASE_URL ?? '',
    serviceKey: env.SUPABASE_SERVICE_ROLE_KEY ?? '',
    stripeKey: env.STRIPE_SECRET_KEY ?? '',
    webhookSecret: env.STRIPE_WEBHOOK_SECRET ?? '',
    siteUrl: (env.SITE_URL ?? 'https://street-fight-uk.vercel.app').replace(/\/$/, ''),
  };
}

export function reply(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

/** Call a database function with the service key (server only). */
export async function serviceRpc(s, fn, args) {
  const res = await fetch(`${s.supabaseUrl}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: s.serviceKey, Authorization: `Bearer ${s.serviceKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const err = new Error(body?.message ?? `database ${res.status}`);
    err.code = body?.message;
    throw err;
  }
  return body;
}

/** Read rows with the service key (server only). */
export async function serviceSelect(s, table, query) {
  const res = await fetch(`${s.supabaseUrl}/rest/v1/${table}?${query}`, { headers: { apikey: s.serviceKey, Authorization: `Bearer ${s.serviceKey}` } });
  if (!res.ok) throw new Error(`database ${res.status}`);
  return res.json();
}

/** Who's calling, from their own session token; null if it isn't a live session. */
export async function caller(s, req) {
  const token = String(req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const res = await fetch(`${s.supabaseUrl}/auth/v1/user`, { headers: { apikey: s.serviceKey, Authorization: `Bearer ${token}` } });
  if (!res.ok) return null;
  const u = await res.json();
  return u?.id ? { id: u.id, email: u.email, verified: !!u.email_confirmed_at } : null;
}

export async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(typeof c === 'string' ? Buffer.from(c) : c);
  return Buffer.concat(chunks).toString('utf8');
}
