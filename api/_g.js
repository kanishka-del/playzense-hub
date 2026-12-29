// Server helpers for background sending. No packages: Google's REST APIs and Node's crypto only.
// Needs three Vercel environment variables, set by the owner:
//   FB_SA                 the Firebase service account key (JSON), so the server can read and write hub data
//   GOOGLE_CLIENT_SECRET  the OAuth client secret, so the server can keep Gmail permission
//   CRON_SECRET           any long random text; Vercel sends it with the daily job
const crypto = require('crypto');
const PROJECT = 'playzense-app';
const API_KEY = process.env.FB_KEY || 'AIzaSyC7gu9JPqRGJnhGt0--r8iRrrO7HDVSp7Q';
const CLIENT_ID = '248059323697-3vjmtmadcn5elcjrur3b21dmhl4lf7pi.apps.googleusercontent.com';
const DOCS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

const configured = () => ({ sa: !!sa(), secret: !!process.env.GOOGLE_CLIENT_SECRET, cron: !!process.env.CRON_SECRET });
function sa() { try { const j = JSON.parse(process.env.FB_SA || ''); return j.client_email && j.private_key ? j : null } catch (e) { return null } }

/* ---- service-account access token (cached for the life of the function) ---- */
let saTok = null;
async function saToken() {
  if (saTok && saTok.exp > Date.now() + 60000) return saTok.t;
  const k = sa(); if (!k) throw Object.assign(new Error('The server key (FB_SA) isn’t set in Vercel yet.'), { code: 'not_configured' });
  const now = Math.floor(Date.now() / 1000), b = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const head = b({ alg: 'RS256', typ: 'JWT' }), body = b({ iss: k.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const sig = crypto.createSign('RSA-SHA256').update(head + '.' + body).sign(k.private_key).toString('base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${body}.${sig}` }) });
  const j = await r.json(); if (!r.ok) throw new Error('The server key was refused: ' + (j.error_description || j.error || r.status));
  saTok = { t: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 }; return saTok.t;
}
/* ---- Firestore values ---- */
const toV = v => v === null || v === undefined ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : typeof v === 'string' ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(toV) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, toV(x)])) } };
const fromV = v => 'stringValue' in v ? v.stringValue : 'integerValue' in v ? Number(v.integerValue) : 'doubleValue' in v ? v.doubleValue : 'booleanValue' in v ? v.booleanValue : 'nullValue' in v ? null
  : 'arrayValue' in v ? (v.arrayValue.values || []).map(fromV) : 'mapValue' in v ? fromF(v.mapValue.fields || {}) : 'timestampValue' in v ? v.timestampValue : null;
const fromF = f => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, fromV(v)]));
async function fs(path, opt = {}) {
  const t = await saToken();
  const r = await fetch(`${DOCS}/${path}`, { ...opt, headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
  if (r.status === 404) return null;
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('Firestore: ' + (j.error?.message || r.status)); return j;
}
const getDoc = async p => { const j = await fs(p); return j ? { id: p.split('/').pop(), ...fromF(j.fields || {}) } : null };
const listDocs = async p => { const out = []; let tok = ''; do { const j = await fs(`${p}?pageSize=300${tok ? '&pageToken=' + tok : ''}`); for (const d of j?.documents || []) out.push({ id: d.name.split('/').pop(), ...fromF(d.fields || {}) }); tok = j?.nextPageToken || '' } while (tok); return out };
// merge-update the given top-level fields only
const patchDoc = (p, data) => fs(`${p}?${Object.keys(data).map(k => 'updateMask.fieldPaths=' + encodeURIComponent('`' + k.replace(/`/g, '') + '`')).join('&')}`, { method: 'PATCH', body: JSON.stringify({ fields: toV(data).mapValue.fields }) });
const delDoc = p => fs(p, { method: 'DELETE' });

/* ---- who is calling: verifies the Firebase sign-in and checks they're an admin ---- */
async function adminFrom(req) {
  const id = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (!id) return null;
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${API_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Referer: 'https://playzense-hub.vercel.app/' }, body: JSON.stringify({ idToken: id }) });
  const j = await r.json().catch(() => ({})); const u = j.users?.[0]; if (!r.ok || !u || !u.emailVerified) return null;
  const roles = await getDoc('org/roles'); const email = String(u.email || '').toLowerCase();
  const me = roles?.ids?.[email] || u.localId;
  return (roles?.admins || []).includes(me) ? { me, email } : null;
}
/* ---- Gmail through the saved permission ---- */
async function gmailToken() {
  const g = await getDoc('srv/gmail'); if (!g?.rt) throw Object.assign(new Error('Background sending isn’t connected to Gmail yet.'), { code: 'not_connected' });
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET || '', refresh_token: g.rt, grant_type: 'refresh_token' }) });
  const j = await r.json(); if (!r.ok) { const e = new Error('Gmail permission has expired or was removed. Connect Gmail again in Sequences.'); e.code = 'needs_reconnect'; throw e }
  return { t: j.access_token, email: g.email, name: g.name || '' };
}
async function gm(t, path, opt = {}) {
  const r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/' + path, { ...opt, headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error?.message || 'Gmail error ' + r.status), { status: r.status }); return j;
}
const hdr = v => /^[\x20-\x7e]*$/.test(v) ? v : '=?UTF-8?B?' + Buffer.from(v).toString('base64') + '?=';
const b64 = s => Buffer.from(s).toString('base64').replace(/.{76}/g, '$&\r\n');
async function send(t, { from, fromName, to, subject, text, html, threadId, inReplyTo, headers = {} }) {
  const bnd = 'pz' + crypto.randomBytes(8).toString('hex');
  const extra = Object.entries(headers).filter(([k, v]) => /^[A-Za-z-]+$/.test(k) && v && !/[\r\n]/.test(v)).map(([k, v]) => `${k}: ${v}`);
  const raw = [`From: ${fromName ? hdr(String(fromName).replace(/["\r\n<>]/g, '')) + ' ' : ''}<${from}>`, `To: ${to}`, `Subject: ${hdr(subject)}`, ...(inReplyTo ? [`In-Reply-To: ${inReplyTo}`, `References: ${inReplyTo}`] : []), ...extra,
    'MIME-Version: 1.0', `Content-Type: multipart/alternative; boundary="${bnd}"`, '', `--${bnd}`, 'Content-Type: text/plain; charset="UTF-8"', 'Content-Transfer-Encoding: base64', '', b64(text),
    `--${bnd}`, 'Content-Type: text/html; charset="UTF-8"', 'Content-Transfer-Encoding: base64', '', b64(html), `--${bnd}--`, ''].join('\r\n');
  return gm(t, 'messages/send', { method: 'POST', body: JSON.stringify({ raw: Buffer.from(raw).toString('base64url'), ...(threadId ? { threadId } : {}) }) });
}
module.exports = { configured, getDoc, listDocs, patchDoc, delDoc, adminFrom, gmailToken, gm, send, CLIENT_ID, toV };
