// Connects (or disconnects) the Gmail account that background sequences send from. Admins only.
// The long-lasting Gmail permission is kept in srv/gmail, which no browser can read (see firestore.rules).
const G = require('./_g');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  G.useReq(req);
  const cfg = G.configured();
  // ?check=1: is the keyless Google sign-in working? Shows only what the Vercel token says about itself.
  if (req.method === 'GET' && /[?&]check=1/.test(req.url || '')) {
    let google = 'ok', signing = 'ok', users = 'ok'; try { await G.saToken() } catch (e) { google = e.message }
    try { await G.customToken('selftest') } catch (e) { signing = e.message }
    try { await G.idt('accounts:lookup', { email: ['nobody@example.invalid'] }) } catch (e) { users = e.message }
    return res.status(200).json({ configured: cfg, vercel: G.oidcInfo(), google, signing, users });
  }
  if (!cfg.sa) return res.status(200).json({ configured: cfg, connected: null, admin: null });
  let who = null;
  try { who = await G.adminFrom(req) } catch (e) { return res.status(500).json({ error: e.message, configured: cfg }) }
  if (!who) return res.status(403).json({ error: 'Only hub admins can change background sending.', configured: cfg });
  try {
    if (req.method === 'GET') {
      const g = await G.getDoc('srv/gmail');
      return res.status(200).json({ configured: cfg, connected: g?.rt ? { email: g.email, at: g.at, by: g.by } : null, admin: who.email });
    }
    if (req.method === 'DELETE') {
      const g = await G.getDoc('srv/gmail');
      if (g?.rt) await fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(g.rt), { method: 'POST' }).catch(() => { });
      await G.delDoc('srv/gmail'); await G.patchDoc('org/bg', { on: false, email: '', at: new Date().toISOString(), by: who.me });
      return res.status(200).json({ ok: true });
    }
    if (req.method === 'POST') {
      if (!cfg.secret) return res.status(400).json({ error: 'GOOGLE_CLIENT_SECRET isn’t set in Vercel yet.', configured: cfg });
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      if (!body.code || typeof body.code !== 'string' || body.code.length > 2000) return res.status(400).json({ error: 'No Google permission code was sent.' });
      const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code: body.code, client_id: G.CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, redirect_uri: 'postmessage', grant_type: 'authorization_code' }) });
      const j = await r.json();
      if (!r.ok) return res.status(400).json({ error: 'Google didn’t accept the permission: ' + (j.error_description || j.error || r.status) });
      const sc = String(j.scope || '');
      if (!/gmail\.send/.test(sc) || !/gmail\.readonly/.test(sc)) return res.status(400).json({ error: 'Both “send email” and “read email” need to be ticked on the Google screen. Try again and tick both.' });
      if (!j.refresh_token) return res.status(400).json({ error: 'Google didn’t give a lasting permission. Remove PlayZense Hub at myaccount.google.com/permissions, then connect again.' });
      const prof = await G.gm(j.access_token, 'profile');
      const at = new Date().toISOString();
      await G.patchDoc('srv/gmail', { rt: j.refresh_token, email: prof.emailAddress, name: String(body.name || '').slice(0, 80), at, by: who.me });
      await G.patchDoc('org/bg', { on: true, email: prof.emailAddress, at, by: who.me });
      return res.status(200).json({ ok: true, email: prof.emailAddress });
    }
    res.status(405).json({ error: 'Method not allowed' });
  } catch (e) { res.status(500).json({ error: e.message }) }
};
