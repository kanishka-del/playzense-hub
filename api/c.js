// Click tracking: looks the link up in the campaign's own list (so this can't be used to redirect anywhere else).
const { okId, log, links } = require('./_t');
module.exports = async (req, res) => {
  const { c, r, l } = req.query || {};
  const i = parseInt(l, 10);
  let url = '';
  if (okId(c) && Number.isInteger(i) && i >= 0 && i < 200) url = (await links(c))[i] || '';
  if (!/^https?:\/\//i.test(url)) { res.status(404).setHeader('Content-Type', 'text/plain; charset=utf-8'); return res.send('This link has expired.') }
  if (okId(r) && r !== 'test') await log(c, r, 'c', i);
  res.setHeader('Cache-Control', 'no-store');
  res.writeHead(302, { Location: url }); res.end();
};
