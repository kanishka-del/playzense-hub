// Open tracking: a 1x1 transparent GIF.
const { okId, log } = require('./_t');
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
module.exports = async (req, res) => {
  const { c, r } = req.query || {};
  if (okId(c) && okId(r) && r !== 'test') await log(c, r, 'o');
  res.setHeader('Content-Type', 'image/gif');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.status(200).send(GIF);
};
