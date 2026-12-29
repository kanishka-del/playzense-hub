// Passkeys (WebAuthn) for the hub: Face ID / Touch ID on iPhone, iPad and Mac; fingerprint or screen lock on Android.
// The phone keeps the private key; the server keeps only the public key and checks each sign-in's signature.
// POST {action:'regOptions'}                 signed in: options to create a passkey
// POST {action:'register', cred, name}       signed in: saves the new passkey
// POST {action:'list'} / {action:'remove', id}  signed in: your passkeys
// POST {action:'authOptions'}                anyone: a challenge to sign in with
// POST {action:'auth', cid, cred}            anyone: {token} if the passkey's signature checks out
const crypto = require('crypto');
const G = require('./_g');
const RP_ID = process.env.PASSKEY_RP_ID || 'playzense-hub.vercel.app';
const ORIGINS = (process.env.PASSKEY_ORIGINS || 'https://playzense-hub.vercel.app').split(',');
const b64u = b => Buffer.from(b).toString('base64url');
const unb64u = s => Buffer.from(String(s || ''), 'base64url');
const sha = b => crypto.createHash('sha256').update(b).digest();
const CH_TTL = 5 * 60e3;

/* ---- minimal CBOR reader (what WebAuthn attestation objects and COSE keys use) ---- */
function cbor(buf) {
  let i = 0;
  const len = ai => ai < 24 ? ai : ai === 24 ? buf[i++] : ai === 25 ? (i += 2, buf.readUInt16BE(i - 2)) : ai === 26 ? (i += 4, buf.readUInt32BE(i - 4)) : ai === 27 ? (i += 8, Number(buf.readBigUInt64BE(i - 8))) : (() => { throw new Error('cbor length') })();
  function item() {
    const b = buf[i++], mt = b >> 5, n = len(b & 31);
    if (mt === 0) return n;
    if (mt === 1) return -1 - n;
    if (mt === 2) { const v = buf.subarray(i, i + n); i += n; return v }
    if (mt === 3) { const v = buf.subarray(i, i + n).toString('utf8'); i += n; return v }
    if (mt === 4) { const a = []; for (let k = 0; k < n; k++) a.push(item()); return a }
    if (mt === 5) { const m = new Map(); for (let k = 0; k < n; k++) { const key = item(); m.set(key, item()) } return m }
    if (mt === 7) return n === 20 ? false : n === 21 ? true : null;
    throw new Error('cbor type ' + mt);
  }
  const v = item(); return { v, end: i };
}
// COSE public key -> Node KeyObject. ES256 (-7) and RS256 (-257), which iPhone, Android and Windows use.
function coseKey(m) {
  const kty = m.get(1), alg = m.get(3);
  if (kty === 2 && alg === -7 && m.get(-1) === 1) return { alg, jwk: { kty: 'EC', crv: 'P-256', x: b64u(m.get(-2)), y: b64u(m.get(-3)) } };
  if (kty === 3 && alg === -257) return { alg, jwk: { kty: 'RSA', n: b64u(m.get(-1)), e: b64u(m.get(-2)) } };
  throw new Error('Unsupported passkey type.');
}
function parseAuthData(ad, withCred) {
  const out = { rpIdHash: ad.subarray(0, 32), flags: ad[32], count: ad.readUInt32BE(33) };
  out.up = !!(out.flags & 1); out.uv = !!(out.flags & 4);
  if (withCred && out.flags & 64) {
    const idLen = ad.readUInt16BE(53); out.credId = ad.subarray(55, 55 + idLen);
    out.key = coseKey(cbor(ad.subarray(55 + idLen)).v);
  }
  return out;
}
function checkClient(cdj, type, challenge) {
  let c; try { c = JSON.parse(Buffer.from(cdj).toString('utf8')) } catch { throw G.err('The passkey reply couldn’t be read.') }
  if (c.type !== type) throw G.err('The passkey reply was for the wrong step.');
  if (c.challenge !== challenge) throw G.err('That passkey request expired. Try again.');
  if (!ORIGINS.includes(c.origin)) throw G.err('Passkeys only work on the hub’s own address.');
}
const credKey = id => 'srv/pk/' + sha(unb64u(id)).toString('hex').slice(0, 48);
const userKey = uid => 'srv/pku/' + String(uid).replace(/[^\w-]/g, '').slice(0, 128);
const listOf = async uid => (await G.getDoc(userKey(uid)))?.list || [];
const pub = l => l.map(({ id, name, at, last }) => ({ id, name, at, last: last || '' }));

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); G.useReq(req);
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  let body = req.body; try { if (typeof body === 'string') body = JSON.parse(body || '{}') } catch { body = {} } body = body || {};
  const a = body.action, now = Date.now();
  try {
    if (a === 'authOptions') {
      const cid = b64u(crypto.randomBytes(18)), challenge = b64u(crypto.randomBytes(32));
      await G.patchDoc('srv/pkch/' + cid, { c: challenge, exp: now + CH_TTL, kind: 'get' });
      return res.status(200).json({ cid, publicKey: { challenge, rpId: RP_ID, userVerification: 'required', timeout: 120000 } });
    }
    if (a === 'auth') {
      const cid = String(body.cid || '').replace(/[^\w-]/g, ''), ch = cid && await G.getDoc('srv/pkch/' + cid);
      if (cid) await G.delDoc('srv/pkch/' + cid);
      if (!ch || ch.kind !== 'get' || now > ch.exp) throw G.err('That passkey request expired. Try again.');
      const c = body.cred || {}, r = c.response || {};
      const rec = await G.getDoc(credKey(c.id));
      if (!rec) throw G.err('This passkey isn’t registered with the hub any more. Sign in another way and add it again.');
      const cdj = unb64u(r.clientDataJSON), ad = unb64u(r.authenticatorData), sig = unb64u(r.signature);
      checkClient(cdj, 'webauthn.get', ch.c);
      const info = parseAuthData(ad, false);
      if (!info.rpIdHash.equals(sha(RP_ID))) throw G.err('This passkey belongs to another site.');
      if (!info.up || !info.uv) throw G.err('Confirm with Face ID, your fingerprint or your screen lock.');
      const key = crypto.createPublicKey({ key: rec.jwk, format: 'jwk' });
      const ok = crypto.verify('sha256', Buffer.concat([ad, sha(cdj)]), rec.alg === -257 ? { key, padding: crypto.constants.RSA_PKCS1_PADDING } : key, sig);
      if (!ok) throw G.err('The passkey check failed. Try again.');
      if (rec.count && info.count && info.count <= rec.count) throw G.err('This passkey looks copied, so it was refused. Sign in another way.');
      const roles = await G.getDoc('org/roles');
      if (!G.access(roles, rec.email, rec.uid).member) throw G.err('This account no longer has access to the hub.');
      await G.patchDoc(credKey(c.id), { count: info.count, last: new Date().toISOString() });
      const L = await listOf(rec.uid); await G.patchDoc(userKey(rec.uid), { list: L.map(x => x.id === c.id ? { ...x, last: new Date().toISOString() } : x) });
      return res.status(200).json({ token: await G.customToken(rec.uid) });
    }
    // everything below needs a signed-in member
    const u = await G.userFrom(req);
    if (!u) return res.status(401).json({ error: 'Sign in first.' });
    if (a === 'list') return res.status(200).json({ list: pub(await listOf(u.uid)) });
    if (a === 'remove') {
      const L = await listOf(u.uid), x = L.find(p => p.id === body.id); if (!x) return res.status(404).json({ error: 'That passkey wasn’t found.' });
      await G.delDoc(credKey(x.id)); await G.patchDoc(userKey(u.uid), { list: L.filter(p => p.id !== x.id) });
      return res.status(200).json({ list: pub(L.filter(p => p.id !== x.id)) });
    }
    if (a === 'regOptions') {
      const challenge = b64u(crypto.randomBytes(32)), L = await listOf(u.uid);
      await G.patchDoc('srv/pkch/r-' + u.uid.replace(/[^\w-]/g, ''), { c: challenge, exp: now + CH_TTL, kind: 'create' });
      return res.status(200).json({ publicKey: {
        challenge, rp: { id: RP_ID, name: 'PlayZense Hub' },
        user: { id: b64u(Buffer.from(u.uid)), name: u.email, displayName: u.name || u.email },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { residentKey: 'required', requireResidentKey: true, userVerification: 'required' },
        attestation: 'none', timeout: 120000, excludeCredentials: L.map(p => ({ type: 'public-key', id: p.id }))
      } });
    }
    if (a === 'register') {
      const ck = 'srv/pkch/r-' + u.uid.replace(/[^\w-]/g, ''), ch = await G.getDoc(ck); await G.delDoc(ck);
      if (!ch || ch.kind !== 'create' || now > ch.exp) throw G.err('That request expired. Try adding the passkey again.');
      const c = body.cred || {}, r = c.response || {};
      const cdj = unb64u(r.clientDataJSON); checkClient(cdj, 'webauthn.create', ch.c);
      const att = cbor(unb64u(r.attestationObject)).v, ad = Buffer.from(att.get('authData'));
      const info = parseAuthData(ad, true);
      if (!info.rpIdHash.equals(sha(RP_ID))) throw G.err('This passkey was made for another site.');
      if (!info.up || !info.uv) throw G.err('Confirm with Face ID, your fingerprint or your screen lock.');
      if (!info.credId || b64u(info.credId) !== c.id) throw G.err('The passkey reply didn’t match.');
      const L = await listOf(u.uid); if (L.length >= 10) throw G.err('You already have 10 passkeys. Remove one first.');
      const name = String(body.name || 'Passkey').replace(/[<>]/g, '').slice(0, 60), at = new Date().toISOString();
      await G.patchDoc(credKey(c.id), { uid: u.uid, email: u.email, jwk: info.key.jwk, alg: info.key.alg, count: info.count, at });
      const list = [...L.filter(p => p.id !== c.id), { id: c.id, name, at }];
      await G.patchDoc(userKey(u.uid), { list });
      return res.status(200).json({ ok: true, list: pub(list) });
    }
    return res.status(400).json({ error: 'Unknown action.' });
  } catch (e) { return res.status(e.code ? 500 : 400).json({ error: e.code ? 'Something went wrong on the server. Try again.' : e.message }) }
};
module.exports._t = { cbor, parseAuthData, coseKey };
