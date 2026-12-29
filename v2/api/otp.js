// Sign-in with a 6-digit code sent by email.
// POST {action:'send', email}          -> emails a code (only to people who have access to the hub)
// POST {action:'verify', email, code}  -> {token}: a Firebase custom token for that person's account
// Codes are kept hashed in srv/otp (server-only), last 10 minutes, allow 5 tries, and are rate limited per email and per address.
const crypto = require('crypto');
const G = require('./_g');
const TTL = 10 * 60e3, TRIES = 5, GAP = 30e3, PER_HOUR = 5, IP_PER_HOUR = 20;
const h = s => crypto.createHash('sha256').update(s).digest('hex');
const okEmail = e => typeof e === 'string' && e.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const SAME = 'If this address has access to the hub, a code is on its way.';

function codeEmail(code) {
  const text = `Your PlayZense Hub sign-in code is ${code}\n\nIt works for 10 minutes. If you didn’t ask for it, you can ignore this email.`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:440px;margin:0 auto;padding:28px 24px;color:#1A1A32">
<div style="font:800 22px/1 Arial,Helvetica,sans-serif;color:#14196B;letter-spacing:-.02em;margin-bottom:24px">playzense</div>
<p style="margin:0 0 12px;font-size:16px">Your sign-in code for PlayZense Hub:</p>
<p style="margin:0 0 18px;font:800 34px/1.1 Arial,Helvetica,sans-serif;letter-spacing:.18em;color:#14196B">${code}</p>
<p style="margin:0;font-size:14px;color:#5E5E74">It works for 10 minutes. If you didn’t ask for it, you can ignore this email.</p></div>`;
  return { text, html };
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); G.useReq(req);
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  let body = req.body; try { if (typeof body === 'string') body = JSON.parse(body || '{}') } catch { body = {} } body = body || {};
  const email = String(body.email || '').trim().toLowerCase();
  if (!okEmail(email)) return res.status(400).json({ error: 'Check the email address.' });
  const key = 'srv/otp/' + h(email).slice(0, 40);
  const now = Date.now();
  try {
    if (body.action === 'send') {
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
      const ipKey = 'srv/otpip/' + h(ip).slice(0, 40), ipDoc = await G.getDoc(ipKey);
      const ipSent = (ipDoc?.t || []).filter(t => now - t < 3600e3);
      if (ipSent.length >= IP_PER_HOUR) return res.status(429).json({ error: 'Too many codes were asked for from here. Try again in an hour.' });
      const cur = await G.getDoc(key), sent = (cur?.sent || []).filter(t => now - t < 3600e3);
      if (sent.length && now - sent[sent.length - 1] < GAP) return res.status(429).json({ error: 'A code was just sent. Wait 30 seconds before asking for another.' });
      if (sent.length >= PER_HOUR) return res.status(429).json({ error: 'Too many codes for this address. Try again in an hour, or use Google.' });
      await G.patchDoc(ipKey, { t: [...ipSent, now] });
      // only people with access get a code; everyone else gets the same answer, so the hub doesn't reveal who has access
      const roles = await G.getDoc('org/roles');
      if (!G.access(roles, email, '').member) return res.status(200).json({ ok: true, note: SAME });
      const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0'), salt = crypto.randomBytes(12).toString('hex');
      await G.patchDoc(key, { h: h(salt + code), salt, exp: now + TTL, tries: 0, sent: [...sent, now] });
      const g = await G.gmailToken().catch(() => null);
      if (!g) { await G.delDoc(key); return res.status(503).json({ error: 'Email codes aren’t available right now. Use Google to sign in.' }) }
      const m = codeEmail(code);
      await G.send(g.t, { from: g.email, fromName: 'PlayZense Hub', to: email, subject: `${code} is your PlayZense sign-in code`, text: m.text, html: m.html });
      return res.status(200).json({ ok: true, note: SAME });
    }
    if (body.action === 'verify') {
      const code = String(body.code || '').replace(/\D/g, '');
      const cur = await G.getDoc(key);
      if (!cur?.h || now > cur.exp) { if (cur) await G.delDoc(key); return res.status(400).json({ error: 'That code has expired. Ask for a new one.' }) }
      if ((cur.tries || 0) >= TRIES) { await G.delDoc(key); return res.status(400).json({ error: 'Too many wrong tries. Ask for a new code.' }) }
      const good = code.length === 6 && crypto.timingSafeEqual(Buffer.from(h(cur.salt + code)), Buffer.from(cur.h));
      if (!good) { await G.patchDoc(key, { tries: (cur.tries || 0) + 1 }); const left = TRIES - (cur.tries || 0) - 1; return res.status(400).json({ error: left > 0 ? `That code isn’t right. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong tries. Ask for a new code.' }) }
      await G.delDoc(key);
      const roles = await G.getDoc('org/roles');
      if (!G.access(roles, email, '').member) return res.status(403).json({ error: 'This address no longer has access.' });
      const uid = await G.userForEmail(email);
      return res.status(200).json({ token: await G.customToken(uid) });
    }
    return res.status(400).json({ error: 'Unknown action.' });
  } catch (e) { return res.status(500).json({ error: 'Something went wrong. Try again, or use Google.', detail: e.code || '' }) }
};
