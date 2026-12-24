// Unsubscribe. GET shows a confirm button (so link scanners don't unsubscribe people by accident);
// POST unsubscribes, including one-click unsubscribe from Gmail and other mail apps (RFC 8058).
const { okId, log } = require('./_t');
const page = (title, body) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#eef1f6;font:16px/1.55 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#0e1626}main{background:#fff;max-width:440px;margin:24px;padding:36px 32px;border-radius:20px;box-shadow:0 20px 50px -30px rgba(14,22,38,.45);text-align:center}h1{font-size:22px;margin:16px 0 8px;letter-spacing:-.02em}p{margin:0 0 20px;color:#4a5568}.m{display:inline-grid;place-items:center;width:44px;height:44px;border-radius:13px;background:#0e1626;color:#c9f36a;font-weight:700}button{font:600 15px/1 inherit;background:#0e1626;color:#fff;border:0;border-radius:999px;padding:14px 24px;cursor:pointer}</style></head><body><main><span class="m">PZ</span>${body}</main></body></html>`;
module.exports = async (req, res) => {
  const { c, r } = req.query || {};
  const ok = okId(c) && okId(r);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (!ok) return res.status(400).send(page('Link not recognised', '<h1>This link isn’t valid</h1><p>Reply to the email you received and ask to be removed, and we’ll take you off the list.</p>'));
  if (req.method === 'POST') {
    if (r !== 'test') await log(c, r, 'u');
    return res.status(200).send(page('Unsubscribed', '<h1>You’re unsubscribed</h1><p>You won’t get any more marketing emails from PlayZense Global. It can take a few minutes to update.</p>'));
  }
  const q = `c=${encodeURIComponent(c)}&r=${encodeURIComponent(r)}`;
  return res.status(200).send(page('Unsubscribe', `<h1>Unsubscribe from our emails?</h1><p>You’ll stop getting marketing emails from PlayZense Global.</p><form method="post" action="/api/u?${q}"><button type="submit">Unsubscribe</button></form>`));
};
