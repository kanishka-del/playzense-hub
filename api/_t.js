// Shared helpers for campaign tracking. Events are written to Firestore's public, create-only "mtrk" collection;
// the security rules accept only these small fields, and only admins can read them back.
const P = 'playzense-app', K = process.env.FB_KEY || 'AIzaSyC7gu9JPqRGJnhGt0--r8iRrrO7HDVSp7Q';
const DOCS = `https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/documents`;
const okId = s => typeof s === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(s);
async function log(c, r, t, l) {
  const fields = { c: { stringValue: c }, r: { stringValue: r }, t: { stringValue: t }, at: { stringValue: new Date().toISOString() } };
  if (Number.isInteger(l)) fields.l = { integerValue: String(l) };
  try {
    await fetch(`${DOCS}/mtrk?key=${K}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Referer: 'https://playzense-hub.vercel.app/' }, body: JSON.stringify({ fields }) });
  } catch (e) { }
}
async function links(c) {
  try {
    const r = await fetch(`${DOCS}/mlink/${encodeURIComponent(c)}?key=${K}`, { headers: { Referer: 'https://playzense-hub.vercel.app/' } });
    if (!r.ok) return [];
    const j = await r.json();
    return (j.fields?.u?.arrayValue?.values || []).map(v => v.stringValue || '');
  } catch (e) { return [] }
}
module.exports = { okId, log, links };
