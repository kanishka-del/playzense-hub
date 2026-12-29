// Sequence engine. Runs every morning from Vercel's scheduler, and whenever an admin's hub asks it to
// (the hub asks every few minutes while it's open). It checks for replies and bounces, stops anyone who
// unsubscribed, sends the emails that are due from the connected Gmail account and creates tasks for manual steps.
const G = require('./_g');
const BASE = 'https://playzense-hub.vercel.app/';
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function local(now, tz) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'Asia/Colombo', weekday: 'short', hour: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  return { dow: DOW.indexOf(p.find(x => x.type === 'weekday')?.value), h: +(p.find(x => x.type === 'hour')?.value || 0) };
}
const win = s => ({ days: [1, 2, 3, 4, 5], from: 9, to: 17, tz: 'Asia/Colombo', ...(s.win || {}) });
const inWin = (s, now) => { const w = win(s), l = local(now, w.tz); return w.days.includes(l.dow) && l.h >= +w.from && l.h < +w.to };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function vals(c, sender) { const p = String(c.name || '').trim().split(/\s+/); return { FNAME: p[0] || 'there', LNAME: p.slice(1).join(' '), NAME: c.name || '', EMAIL: c.email || '', COMPANY: c.company || '', TITLE: c.title || '', SENDER: String(sender || '').split(/\s+/)[0] } }
const merge = (s, v) => String(s || '').replace(/\*\|([A-Z]+)\|\*/g, (m, k) => v[k] ?? m);
const toHtml = s => esc(s).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g, (m, t, u) => `<a href="${u.replace(/&amp;/g, '&')}">${t}</a>`).replace(/\n/g, '<br>');
const toText = s => String(s).replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1 ($2)');
function compose(seq, step, e, c, from) {
  const v = vals({ ...e, ...(c || {}) }, from.name), q = `c=sq-${encodeURIComponent(seq.id)}&r=${encodeURIComponent(e.c)}`, o = { track: true, unsub: true, ...(seq.opts || {}) };
  const body = merge(step.body, v) + (seq.sig ? '\n\n' + merge(seq.sig, v) : '');
  const unsub = `${BASE}api/u?${q}`;
  const text = toText(body) + (o.unsub ? `\n\n—\nIf you’d rather not hear from us, unsubscribe here: ${unsub}` : '');
  const html = `<div style="font:15px/1.6 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111">${toHtml(body)}${o.unsub ? `<p style="margin:22px 0 0;font-size:12px;color:#888">If you’d rather not hear from us, <a href="${unsub}" style="color:#888">unsubscribe</a>.</p>` : ''}${o.track ? `<img src="${BASE}api/o?${q}" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0">` : ''}</div>`;
  return { subject: merge(step.subject, v), text, html, headers: o.unsub ? { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : {} };
}
async function run({ max = 40 } = {}) {
  const now = new Date(), iso = now.toISOString(), day = iso.slice(0, 10);
  const lock = await G.getDoc('srv/lock'); if (lock?.until > iso) return { skipped: 'already running' };
  await G.patchDoc('srv/lock', { until: new Date(Date.now() + 75000).toISOString() });
  const out = { sent: 0, replied: 0, bounced: 0, unsub: 0, tasks: 0, finished: 0, errors: [] };
  try {
    const from = await G.gmailToken(), me = from.email.toLowerCase();
    const bg = (await G.getDoc('org/bg')) || {};
    const seqs = Object.fromEntries((await G.listDocs('fin/main/seq')).map(s => [s.id, s]));
    const E = (await G.listDocs('fin/main/enr')).filter(e => e.st === 'active');
    const C = Object.fromEntries((await G.listDocs('fin/main/contacts')).map(c => [c.id, c]));
    const U = new Set((await G.listDocs('mtrk')).filter(x => x.t === 'u').map(x => x.r));
    const ctr = (await G.getDoc('srv/day')) || {}; let today = ctr.d === day ? +ctr.n || 0 : 0; const cap = +bg.cap || 150;
    const stop = async (e, st, extra = {}) => { await G.patchDoc('fin/main/enr/' + e.id, { st, end: iso, task: null, ...extra }); e.st = st };
    // 1. replies and bounces in the threads we started
    for (const e of E.filter(e => e.thread).slice(0, 150)) {
      try {
        const th = await G.gm(from.t, `threads/${e.thread}?format=metadata&metadataHeaders=From`);
        const others = (th.messages || []).filter(m => !String((m.payload?.headers || []).find(h => h.name === 'From')?.value || '').toLowerCase().includes(me));
        if (!others.length) continue;
        const f = others.map(m => String((m.payload?.headers || []).find(h => h.name === 'From')?.value || '').toLowerCase());
        if (f.some(x => /mailer-daemon|postmaster|mail delivery/.test(x))) { await stop(e, 'bounced'); out.bounced++ }
        else if (seqs[e.seq]?.opts?.stopOnReply !== false) { await stop(e, 'replied', { repliedAt: new Date(+others[0].internalDate || Date.now()).toISOString() }); out.replied++ }
      } catch (err) { if (err.status !== 404) out.errors.push('Checking a thread: ' + err.message) }
    }
    // 2. due steps
    const due = E.filter(e => e.st === 'active' && String(e.next || '') <= iso).sort((a, b) => String(a.next).localeCompare(String(b.next)));
    for (const e of due) {
      const seq = seqs[e.seq]; if (!seq || seq.status !== 'active' || !inWin(seq, now)) continue;
      const c = C[e.c]; if (c?.mk === 'unsub' || U.has(e.c)) { if (c && c.mk !== 'unsub') await G.patchDoc('fin/main/contacts/' + e.c, { mk: 'unsub', mkAt: iso, mkVia: 'link' }); await stop(e, 'unsub'); out.unsub++; continue }
      const steps = seq.steps || [], i = +e.step || 0, step = steps[i];
      if (!step) { await stop(e, 'finished'); out.finished++; continue }
      if (step.t !== 'email') { if (!e.task) { await G.patchDoc('fin/main/enr/' + e.id, { task: { step: i, t: step.t, at: iso } }); out.tasks++ } continue }
      if (out.sent >= max || today >= cap) break;
      const to = String(c?.email || e.email || '').trim();
      if (!/^[^@\s<>,]+@[^@\s<>,]+\.[a-z]{2,}$/i.test(to)) { await stop(e, 'failed', { err: 'No valid email address' }); continue }
      const m = compose(seq, step, e, c, { ...from, name: seq.from?.name || from.name }), follow = step.thread !== false && e.thread;
      try {
        const r = await G.send(from.t, { from: from.email, fromName: seq.from?.name || from.name, to, subject: follow ? (/^re:/i.test(e.subj || '') ? e.subj : 'Re: ' + (e.subj || m.subject)) : m.subject, text: m.text, html: m.html, headers: m.headers, threadId: follow ? e.thread : undefined, inReplyTo: follow ? e.mid : undefined });
        let mid = e.mid || '';
        try { const g = await G.gm(from.t, `messages/${r.id}?format=metadata&metadataHeaders=Message-ID`); mid = (g.payload?.headers || []).find(h => /^message-id$/i.test(h.name))?.value || mid } catch (x) { }
        const nx = steps[i + 1], next = nx ? new Date(Date.now() + (+nx.wait || 0) * 864e5).toISOString() : '';
        await G.patchDoc('fin/main/enr/' + e.id, { step: i + 1, next, thread: r.threadId, mid, subj: follow ? e.subj : m.subject, sent: [...(e.sent || []), { s: i, at: iso, id: r.id }], st: nx ? 'active' : 'finished', ...(nx ? {} : { end: iso }), task: null, err: '' });
        out.sent++; today++; if (!nx) out.finished++;
      } catch (err) {
        if (err.status === 400) { await stop(e, 'failed', { err: String(err.message).slice(0, 200) }); out.errors.push(to + ': ' + err.message) }
        else { out.errors.push('Sending to ' + to + ': ' + err.message); if (err.status === 401 || err.status === 403 || err.status === 429) break }
      }
    }
    await G.patchDoc('srv/day', { d: day, n: today });
    await G.patchDoc('org/bg', { last: iso, lastOut: { sent: out.sent, replied: out.replied, bounced: out.bounced, tasks: out.tasks, errors: out.errors.length, err: out.errors[0] || '' }, today });
  } finally { await G.patchDoc('srv/lock', { until: '' }) }
  return out;
}
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  G.useReq(req);
  const cfg = G.configured();
  if (!cfg.sa || !cfg.secret) return res.status(200).json({ ok: false, configured: cfg, error: 'Background sending isn’t set up in Vercel yet.' });
  const cron = cfg.cron && req.headers.authorization === 'Bearer ' + process.env.CRON_SECRET;
  if (!cron) { let who = null; try { who = await G.adminFrom(req) } catch (e) { } if (!who) return res.status(403).json({ ok: false, error: 'Not allowed.' }) }
  try { const r = await run({ max: cron ? 45 : 25 }); res.status(200).json({ ok: true, ...r }) }
  catch (e) { try { await G.patchDoc('org/bg', { last: new Date().toISOString(), lastOut: { sent: 0, errors: 1, err: e.message } }) } catch (x) { } res.status(200).json({ ok: false, code: e.code || '', error: e.message }) }
};
