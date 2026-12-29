/* PlayZense Global Hub — standalone runtime.
   Gives the hub the same small interface it has on claude.ai (db, user, assets, downloads, mcp),
   backed by Firebase (Auth, Firestore, Storage) and Google's Drive and Sheets APIs. */
const V = '13.5.1';
const CDN = `https://www.gstatic.com/firebasejs/${V}`;
const [{ initializeApp }, A, F, ST] = await Promise.all([
  import(`${CDN}/firebase-app.js`), import(`${CDN}/firebase-auth.js`),
  import(`${CDN}/firebase-firestore.js`), import(`${CDN}/firebase-storage.js`)]);

const cfg = window.PZ_CONFIG || {};
const OWNER = String(cfg.ownerEmail || '').toLowerCase();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ui = (() => {
  const el = document.createElement('div'); el.id = 'pzauth';
  el.innerHTML = `<style>
#pzauth{position:fixed;inset:0;z-index:100;display:flex;flex-direction:column;align-items:center;overflow:auto;padding:28px 24px 32px;background:light-dark(#fff,#071321);font:16px/1.55 Geist,system-ui,sans-serif;color:light-dark(#0a1d33,#e9f0f8)}
#pzauth[hidden]{display:none}
#pzauth *{box-sizing:border-box}#pzauth .pzhd,#pzauth .pzcol,#pzauth .pznote{border:0;background:none;box-shadow:none}
#pzauth .pzhd{width:min(360px,100%);display:flex;align-items:center;gap:10px;font-weight:600;font-size:15px;letter-spacing:-.01em}
#pzauth .pzmk{width:32px;height:32px;border-radius:9px;background:#ff5c8a;color:#fff;display:grid;place-items:center;font-weight:700;font-size:12.5px}
#pzauth .pzcol{width:min(360px,100%);margin:auto 0;padding:40px 0}
#pzauth h1{font-size:34px;letter-spacing:-.035em;margin:0 0 8px;line-height:1.1}
#pzauth p{margin:0 0 28px;color:light-dark(#4c5b6e,#9db0c4)}
#pzauth button,#pzauth input{font:inherit;width:100%;min-height:50px;border-radius:999px;padding:0 20px;box-sizing:border-box}
#pzauth button{border:0;background:#0a2540;color:#fff;font-weight:500;cursor:pointer;transition:background .15s,transform .1s}
#pzauth button:hover{background:#13355a}#pzauth button:active{transform:scale(.985)}
@media (prefers-color-scheme:dark){#pzauth button{background:#e9f0f8;color:#0a1d33}#pzauth button:hover{background:#fff}}
#pzauth button.alt{background:light-dark(#eef1f5,#112135);color:inherit}
#pzauth button.pzlnk{background:none;color:inherit;min-height:44px;width:auto;padding:0 4px;margin:12px auto 0;display:block;text-decoration:underline;text-underline-offset:3px;text-decoration-color:light-dark(#b8c2cf,#3a5068);font-weight:400;font-size:15px}
#pzauth button.pzlnk:hover{text-decoration-color:currentColor}
#pzauth input{border:1.5px solid light-dark(#cfd7e1,#2a4058);background:transparent;color:inherit;margin:0 0 10px}
#pzauth input:focus{border-color:#ff5c8a;outline:none}
#pzauth label{display:block;font-size:14px;margin:0 0 6px;color:light-dark(#4c5b6e,#9db0c4)}
#pzauth form{margin-top:20px}
#pzauth .msg{margin:14px 0 0;font-size:14.5px;min-height:1.2em;text-align:center}#pzauth .msg.err{color:light-dark(#c4245c,#ff8fb0)}
#pzauth .gi{display:flex;align-items:center;justify-content:center;gap:12px}
#pzauth .gi svg{background:#fff;border-radius:50%;padding:3px;box-sizing:content-box}
#pzauth .pznote{width:min(360px,100%);font-size:14px;color:light-dark(#5e6c7f,#8fa2b7);text-align:center;margin:0}
#pzauth :focus-visible{outline:2px solid #ff5c8a;outline-offset:3px}
</style><div class="pzhd"><span class="pzmk">PZ</span><span>${esc(cfg.companyName || 'PlayZense Global')}</span></div><div class="pzcol" role="dialog" aria-labelledby="pzt"><div id="pzb"></div></div><p class="pznote" id="pzn"></p>`;
  document.body.appendChild(el);
  const b = el.querySelector('#pzb');
  return {
    show(html, note = '') { el.hidden = false; b.innerHTML = html; el.querySelector('#pzn').textContent = note; b.querySelector('input')?.focus(); return b },
    hide() { el.hidden = true },
    msg(t, err) { const m = b.querySelector('.msg'); if (m) { m.textContent = t; m.className = 'msg' + (err ? ' err' : '') } }
  };
})();
const NAME = esc(cfg.companyName || 'PlayZense Global');

if (!cfg.apiKey) {
  ui.show(`<h1 id="pzt">Almost there</h1><p>This copy of the hub isn’t linked to a Firebase project yet. Add your project’s settings to <b>firebase-config.js</b> and deploy again.</p>`);
  throw new Error('PZ_CONFIG missing');
}

const app = initializeApp({ apiKey: cfg.apiKey, authDomain: cfg.authDomain, projectId: cfg.projectId, storageBucket: cfg.storageBucket, messagingSenderId: cfg.messagingSenderId, appId: cfg.appId });
const auth = A.getAuth(app), fs = F.getFirestore(app), st = ST.getStorage(app);
if (cfg.emulator) { A.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); F.connectFirestoreEmulator(fs, '127.0.0.1', 8080); ST.connectStorageEmulator(st, '127.0.0.1', 9199) }

/* ---------- sign-in ---------- */
const LINK_KEY = 'pz-signin-email';
function signInScreen(note) {
  const em = cfg.emailLink !== false;
  const b = ui.show(`<h1 id="pzt">Sign in</h1><p>${note ? esc(note) : 'Use your PlayZense Google account.'}</p>
  <button id="pzg" class="gi"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3A12 12 0 1124 12c3 0 5.8 1.2 7.9 3l5.7-5.7A20 20 0 1044 24c0-1.2-.1-2.3-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8A12 12 0 0124 12c3 0 5.8 1.2 7.9 3l5.7-5.7A20 20 0 006.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A12 12 0 0112.7 28l-6.5 5A20 20 0 0024 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3a12 12 0 01-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z"/></svg><span>Continue with Google</span></button>
  ${em ? `<button class="pzlnk" id="pzm" type="button">Use an email link instead</button>
  <form id="pzf" hidden><label for="pze">Work email</label><input id="pze" type="email" autocomplete="email" required placeholder="you@${esc(cfg.domain || 'company.com')}"><button class="alt" type="submit">Email me a sign-in link</button></form>` : ''}<p class="msg" role="status"></p>`,
  'No sign-up needed. Not on a PlayZense account? Ask an admin to invite you.');
  b.querySelector('#pzg').onclick = async () => {
    try { ui.msg('Opening Google…'); await A.signInWithPopup(auth, new A.GoogleAuthProvider()) }
    catch (e) { ui.msg(e?.code === 'auth/popup-closed-by-user' ? '' : e?.code === 'auth/popup-blocked' ? 'Your browser blocked the Google window. Allow pop-ups for this site and try again.' : 'Google sign-in didn’t work. Try again.', true) }
  };
  const f = b.querySelector('#pzf'), m = b.querySelector('#pzm');
  if (m) m.onclick = () => { m.hidden = true; f.hidden = false; f.querySelector('#pze').focus() };
  if (f) f.onsubmit = async ev => {
    ev.preventDefault(); const email = b.querySelector('#pze').value.trim().toLowerCase();
    try {
      await A.sendSignInLinkToEmail(auth, email, { url: location.origin + location.pathname, handleCodeInApp: true });
      try { localStorage.setItem(LINK_KEY, email) } catch { }
      ui.show(`<h1 id="pzt">Check your email</h1><p>We sent a sign-in link to <b>${esc(email)}</b>. Open it on this device. It works once.</p><button class="pzlnk" id="pzback" type="button">Back to sign in</button>`).querySelector('#pzback').onclick = () => signInScreen();
    } catch (e) { ui.msg(e?.code === 'auth/invalid-email' ? 'Check the email address.' : 'We couldn’t send the link. Try again in a minute.', true) }
  };
}
async function finishEmailLink() {
  if (!A.isSignInWithEmailLink(auth, location.href)) return;
  let email = ''; try { email = localStorage.getItem(LINK_KEY) || '' } catch { }
  if (!email) {
    email = await new Promise(res => {
      const b = ui.show(`<h1 id="pzt">Confirm your email</h1><p>Type the address the sign-in link was sent to.</p><form id="pzc"><label for="pzce">Email</label><input id="pzce" type="email" required autocomplete="email"><button type="submit">Sign in</button></form><p class="msg" role="status"></p>`);
      b.querySelector('#pzc').onsubmit = ev => { ev.preventDefault(); res(b.querySelector('#pzce').value.trim().toLowerCase()) };
    });
  }
  try { await A.signInWithEmailLink(auth, email, location.href); try { localStorage.removeItem(LINK_KEY) } catch { } }
  catch { signInScreen('That sign-in link has expired or was already used. Ask for a new one.') }
  history.replaceState(null, '', location.pathname + location.hash);
}

/* ---------- access ---------- */
const rolesRef = F.doc(fs, 'org/roles');
async function resolveAccess(u) {
  const email = String(u.email || '').toLowerCase();
  if (!u.emailVerified) { await A.signOut(auth); return signInScreen('Your Google account’s email isn’t verified. Use another account or an email link.') }
  let snap;
  try { snap = await F.getDoc(rolesRef) }
  catch (e) {
    const b = ui.show(`<h1 id="pzt">No access yet</h1><p><b>${esc(email)}</b> hasn’t been invited. Ask an admin to invite you, then sign in again.</p><button class="alt" id="pzo">Use another account</button>`);
    b.querySelector('#pzo').onclick = () => A.signOut(auth); return null;
  }
  if (!snap.exists()) {
    if (email !== OWNER) { const b = ui.show(`<h1 id="pzt">The hub isn’t set up yet</h1><p>${esc(OWNER || 'The owner')} needs to sign in first to set up ${NAME}.</p><button class="alt" id="pzo">Sign out</button>`); b.querySelector('#pzo').onclick = () => A.signOut(auth); return null }
    await new Promise(res => {
      const b = ui.show(`<h1 id="pzt">Set up ${NAME}</h1><p>You’re the owner. Setting up makes you the first admin. Anyone with an <b>@${esc(cfg.domain || 'your-company')}</b> address will be able to sign in as staff, and you can invite other emails afterwards.</p><button id="pzs">Set up the hub</button><p class="msg" role="status"></p>`);
      b.querySelector('#pzs').onclick = async () => {
        try { await F.setDoc(rolesRef, { owner: email, admins: [u.uid], emails: [], domains: cfg.domain ? [String(cfg.domain).toLowerCase()] : [], ids: {}, at: new Date().toISOString() }); res() }
        catch (e) { ui.msg('Setup didn’t go through: ' + (e?.message || e), true) }
      };
    });
    snap = await F.getDoc(rolesRef);
  }
  const r = snap.data() || {};
  const me = (r.ids || {})[email] || u.uid;
  return { me, email, admin: (r.admins || []).includes(me), roles: r };
}

/* ---------- db adapter (same shape as the claude.ai runtime) ---------- */
const clean = d => JSON.parse(JSON.stringify(d ?? {}));
const errMap = e => { const c = String(e?.code || ''); const out = new Error(c === 'permission-denied' ? 'You do not have permission to change this.' : (e?.message || 'Something went wrong. Try again.')); out.code = c.replace('-', '_'); return out };
const wrapDoc = s => ({ id: s.id, exists: s.exists(), data: () => s.data(), metadata: { fromCache: s.metadata.fromCache, hasPendingWrites: s.metadata.hasPendingWrites } });
const db = {
  doc(path) {
    const ref = F.doc(fs, path);
    return {
      id: ref.id, path,
      async get() { try { return wrapDoc(await F.getDoc(ref)) } catch (e) { throw errMap(e) } },
      async set(d) { try { await F.setDoc(ref, clean(d)) } catch (e) { throw errMap(e) } },
      async update(d) { try { await F.setDoc(ref, clean(d), { merge: true }) } catch (e) { throw errMap(e) } },
      async delete() { try { await F.deleteDoc(ref) } catch (e) { throw errMap(e) } },
      onSnapshot(next, err) { return F.onSnapshot(ref, { includeMetadataChanges: false }, s => next(wrapDoc(s)), e => err && err(errMap(e))) }
    };
  },
  collection(path) { return query(F.collection(fs, path), path, []) }
};
// Chainable query, same shape as the claude.ai runtime: where / orderBy / limit, then get or onSnapshot.
const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const qsnap = s => ({ docs: s.docs.map(d => ({ id: d.id, exists: true, data: () => d.data(), metadata: { hasPendingWrites: d.metadata.hasPendingWrites } })), size: s.size, empty: s.empty, metadata: { fromCache: s.metadata.fromCache, hasPendingWrites: s.metadata.hasPendingWrites } });
function query(ref, path, cons) {
  const q = () => cons.length ? F.query(ref, ...cons) : ref;
  return {
    path,
    where: (f, op, v) => query(ref, path, [...cons, F.where(f, op, v)]),
    orderBy: (f, dir) => query(ref, path, [...cons, F.orderBy(f, dir || 'asc')]),
    limit: n => query(ref, path, [...cons, F.limit(n)]),
    doc: id => db.doc(path + '/' + (id || genId())),
    async add(d) { const r = db.doc(path + '/' + genId()); await r.set(d); return r },
    // opts.meta: also call back when only the server's confirmation changes (for “Sending…” → “Delivered”).
    onSnapshot(next, err, opts) { return F.onSnapshot(q(), { includeMetadataChanges: !!opts?.meta }, s => next(qsnap(s)), e => err && err(errMap(e))) },
    async get() { try { return qsnap(await F.getDocs(q())) } catch (e) { throw errMap(e) } }
  };
}

/* ---------- uploads ---------- */
const assetsFor = acc => ({
  async upload(blob, o = {}) {
    if (blob.size > 10 * 1024 * 1024) { const e = new Error('File too large'); e.code = 'too_large'; throw e }
    const type = o.type || blob.type || 'application/octet-stream';
    const r = ST.ref(st, `uploads/${auth.currentUser.uid}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
    await ST.uploadBytes(r, blob, { contentType: type });
    const url = await ST.getDownloadURL(r);
    return { id: url, url, contentType: type, sizeBytes: blob.size };
  }
});

/* ---------- downloads ---------- */
const MIME = { csv: 'text/csv', json: 'application/json', html: 'text/html', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pdf: 'application/pdf', txt: 'text/plain' };
const downloads = {
  async save({ filename, data }) {
    const ext = String(filename).split('.').pop().toLowerCase();
    const blob = data instanceof Blob ? data : new Blob([data], { type: MIME[ext] || 'application/octet-stream' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1500); return { status: 'saved' };
  }
};

/* ---------- Google Drive & Sheets ---------- */
const SCOPES = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/spreadsheets';
let tok = null; try { tok = JSON.parse(sessionStorage.getItem('pz-gtok') || 'null') } catch { }
let gisReady = null;
const loadGis = () => gisReady ||= new Promise((res, rej) => { if (window.google?.accounts?.oauth2) return res(); const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = res; s.onerror = () => rej(new Error('Couldn’t reach Google. Check your connection.')); document.head.appendChild(s) });
async function gToken(force) {
  if (!force && tok && tok.exp > Date.now() + 60000) return tok.t;
  if (!cfg.googleClientId) throw new Error('Google Drive and Sheets aren’t set up for this hub yet. Add the Google client ID to firebase-config.js.');
  await loadGis();
  return new Promise((res, rej) => {
    const c = google.accounts.oauth2.initTokenClient({
      client_id: cfg.googleClientId, scope: SCOPES, login_hint: auth.currentUser?.email || '',
      callback: r => { if (r.error) { const e = new Error('Google access wasn’t granted.'); e.code = 'needs_reauth'; return rej(e) } tok = { t: r.access_token, exp: Date.now() + (r.expires_in || 3600) * 1000 }; try { sessionStorage.setItem('pz-gtok', JSON.stringify(tok)) } catch { } res(tok.t) },
      error_callback: () => { const e = new Error('The Google window was closed or blocked. Allow pop-ups for this site and try again.'); e.code = 'needs_reauth'; rej(e) }
    });
    c.requestAccessToken({ prompt: tok ? '' : 'consent' });
  });
}
async function gfetch(url, opt = {}, retry = true) {
  const t = await gToken();
  const r = await fetch(url, { ...opt, headers: { ...(opt.headers || {}), Authorization: 'Bearer ' + t } });
  if (r.status === 401 && retry) { tok = null; try { sessionStorage.removeItem('pz-gtok') } catch { } await gToken(true); return gfetch(url, opt, false) }
  const j = r.status === 204 ? {} : await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j?.error?.message || `Google returned an error (${r.status}).`); e.code = r.status === 403 ? 'forbidden' : r.status === 404 ? 'not_found' : 'google_error'; throw e }
  return j;
}
/* Gmail: sends invitations from the signed-in admin's own mailbox. Asked for separately, only when an admin sends one. */
let mtok = null;
async function mailToken(force) {
  if (!force && mtok && mtok.exp > Date.now() + 60000) return mtok.t;
  if (!cfg.googleClientId) { const e = new Error('Sending email isn’t set up for this hub yet.'); e.code = 'not_configured'; throw e }
  await loadGis();
  return new Promise((res, rej) => {
    const c = google.accounts.oauth2.initTokenClient({
      client_id: cfg.googleClientId, scope: 'https://www.googleapis.com/auth/gmail.send', include_granted_scopes: true, login_hint: auth.currentUser?.email || '',
      callback: r => { if (r.error || !google.accounts.oauth2.hasGrantedAllScopes(r, 'https://www.googleapis.com/auth/gmail.send')) { const e = new Error('Permission to send email wasn’t given.'); e.code = 'needs_reauth'; return rej(e) } mtok = { t: r.access_token, exp: Date.now() + (r.expires_in || 3600) * 1000 }; res(mtok.t) },
      error_callback: () => { const e = new Error('The Google window was closed or blocked. Allow pop-ups for this site and try again.'); e.code = 'needs_reauth'; rej(e) }
    });
    c.requestAccessToken({ prompt: mtok ? '' : 'consent' });
  });
}
const b64u = str => { const b = new TextEncoder().encode(str); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') };
const hdr = v => /^[\x20-\x7e]*$/.test(v) ? v : '=?UTF-8?B?' + btoa(String.fromCharCode(...new TextEncoder().encode(v))) + '?=';
async function sendMail({ to, subject, text, html, replyTo, fromName, headers, threadId }) {
  const addr = String(to || '').trim();
  if (!/^[^@\s<>,]+@[^@\s<>,]+\.[a-z]{2,}$/i.test(addr)) throw new Error('That email address doesn’t look right: ' + addr);
  const bnd = 'pz' + Math.random().toString(36).slice(2);
  const extra = Object.entries(headers || {}).filter(([k, v]) => /^[A-Za-z-]+$/.test(k) && v && !/[\r\n]/.test(v)).map(([k, v]) => `${k}: ${v}`);
  const from = fromName && auth.currentUser?.email ? `From: ${hdr(String(fromName).replace(/["\r\n<>]/g, ''))} <${auth.currentUser.email}>` : '';
  const raw = [from, `To: ${addr}`, `Subject: ${hdr(subject)}`, replyTo && !/[\r\n]/.test(replyTo) ? `Reply-To: ${replyTo}` : '', ...extra, 'MIME-Version: 1.0', `Content-Type: multipart/alternative; boundary="${bnd}"`, '',
    `--${bnd}`, 'Content-Type: text/plain; charset="UTF-8"', 'Content-Transfer-Encoding: base64', '', btoa(String.fromCharCode(...new TextEncoder().encode(text))).replace(/.{76}/g, '$&\r\n'),
    `--${bnd}`, 'Content-Type: text/html; charset="UTF-8"', 'Content-Transfer-Encoding: base64', '', btoa(String.fromCharCode(...new TextEncoder().encode(html || text))).replace(/.{76}/g, '$&\r\n'), `--${bnd}--`, ''].filter((l, i, a) => l !== '' || a.slice(0, i).some(x => x.startsWith('Content-Type: multipart'))).join('\r\n');
  for (let i = 0; i < 2; i++) {
    const t = await mailToken(i > 0);
    const r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', { method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify({ raw: b64u(raw), ...(threadId ? { threadId } : {}) }) });
    if (r.status === 401 && i === 0) { mtok = null; continue }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const m = j?.error?.message || '';
      const e = new Error(/has not been used|is disabled|SERVICE_DISABLED/i.test(m) ? 'Gmail sending isn’t switched on for this hub yet. Ask the owner to enable the Gmail API in Google Cloud.' : (m || `Gmail returned an error (${r.status}).`));
      e.code = /has not been used|is disabled|SERVICE_DISABLED/i.test(m) ? 'not_configured' : 'google_error'; throw e;
    }
    return { id: j.id, threadId: j.threadId };
  }
}


/* Background sending: the server keeps a lasting Gmail permission so sequences can send while the hub is closed. */
async function api(path, opt = {}) {
  const t = await auth.currentUser?.getIdToken();
  const r = await fetch(path, { ...opt, headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}), ...(opt.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok && !j.configured) { const e = new Error(j.error || 'The hub server returned an error (' + r.status + ').'); e.code = 'server'; throw e }
  return j;
}
async function connectGmailBg(name) {
  if (!cfg.googleClientId) throw new Error('Google isn’t set up for this hub yet.');
  await loadGis();
  const code = await new Promise((res, rej) => {
    const c = google.accounts.oauth2.initCodeClient({
      client_id: cfg.googleClientId, ux_mode: 'popup', login_hint: auth.currentUser?.email || '',
      scope: 'https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.readonly',
      callback: r => r.error ? rej(new Error('Gmail access wasn’t given.')) : res(r.code),
      error_callback: () => rej(new Error('The Google window was closed or blocked. Allow pop-ups for this site and try again.'))
    });
    c.requestCode();
  });
  return api('/api/gauth', { method: 'POST', body: JSON.stringify({ code, name }) });
}

const enc = encodeURIComponent, SH = 'https://sheets.googleapis.com/v4/spreadsheets/';
const CONVERT = { 'text/csv': 'application/vnd.google-apps.spreadsheet', 'text/html': 'application/vnd.google-apps.document' };
const TOOLS = {
  'Google Drive': {
    async create_file(i) {
      const type = i.contentMimeType || i.mimeType || (i.textContent != null ? 'text/plain' : 'application/octet-stream');
      const meta = { name: i.title || 'Untitled', ...(i.parentId ? { parents: [i.parentId] } : {}) };
      const F2 = 'fields=id,webViewLink,name,mimeType';
      if (type === 'application/vnd.google-apps.folder' || (i.textContent == null && i.base64Content == null)) {
        const r = await gfetch(`https://www.googleapis.com/drive/v3/files?${F2}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...meta, mimeType: type }) });
        return { id: r.id, viewUrl: r.webViewLink, webViewLink: r.webViewLink, title: r.name };
      }
      if (!i.disableConversionToGoogleType && CONVERT[type]) meta.mimeType = CONVERT[type];
      const B = 'pz' + Math.random().toString(36).slice(2);
      const body = `--${B}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${B}\r\nContent-Type: ${type}${i.base64Content != null ? '\r\nContent-Transfer-Encoding: base64' : ''}\r\n\r\n${i.base64Content != null ? i.base64Content : i.textContent}\r\n--${B}--`;
      const r = await gfetch(`https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&${F2}`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${B}` }, body });
      return { id: r.id, viewUrl: r.webViewLink, webViewLink: r.webViewLink, title: r.name };
    }
  },
  'Google Sheets': {
    get_spreadsheet: i => gfetch(`${SH}${enc(i.spreadsheetId)}?fields=${enc('sheets.properties(sheetId,title)')}`),
    update_spreadsheet: i => gfetch(`${SH}${enc(i.spreadsheetId)}:batchUpdate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requests: i.requests || [] }) }),
    batch_clear_values: i => gfetch(`${SH}${enc(i.spreadsheetId)}/values:batchClear`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ranges: i.ranges || [] }) }),
    update_values: i => gfetch(`${SH}${enc(i.spreadsheetId)}/values/${enc(i.range)}?valueInputOption=${i.valueInputOption || 'RAW'}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ values: i.values || [] }) }),
    get_values: i => gfetch(`${SH}${enc(i.spreadsheetId)}/values/${enc(i.range)}`)
  }
};
const mcp = { async callTool(server, tool, input) { const f = TOOLS[server]?.[tool]; if (!f) { const e = new Error(`${server} ${tool} isn’t available.`); e.code = 'tool_not_found'; throw e } return f(input || {}) } };

/* ---------- boot ---------- */
let ready;
const readyP = new Promise(r => ready = r);
window.PZ = {
  standalone: true,
  signOut: async () => { try { sessionStorage.removeItem('pz-gtok') } catch { } await A.signOut(auth); location.reload() },
  roles: null, email: '', config: { ownerEmail: OWNER, domain: cfg.domain || '' },
  googleReady: () => !!cfg.googleClientId,
  sendMail: o => sendMail(o),
  bgStatus: () => api('/api/gauth'),
  bgConnect: n => connectGmailBg(n),
  bgDisconnect: () => api('/api/gauth', { method: 'DELETE' }),
  seqRun: () => api('/api/seq', { method: 'POST', body: '{}' }),
  canMail: () => !!cfg.googleClientId,
  async importRaw(json) {
    const entries = Object.entries(json || {}).filter(([p]) => p.split('/').length % 2 === 0 && p !== 'org/roles');
    let n = 0; for (const [p, d] of entries) { await F.setDoc(F.doc(fs, p), clean(d), { merge: true }); n++ }
    if (entries.some(([p]) => p === 'org/settings')) await F.setDoc(F.doc(fs, 'org/settings'), { hrAdmins: F.arrayUnion(window.PZ.me) }, { merge: true });
    const ids = {}; for (const [p, d] of entries) { const [c, id] = p.split('/'); const em = String(d?.email || '').trim().toLowerCase(); if (c === 'staff' && /@/.test(em)) ids[em] = id }
    if (Object.keys(ids).length) {
      const mine = ids[window.PZ.email];
      await F.setDoc(rolesRef, { ids, ...(mine ? { admins: F.arrayUnion(mine) } : {}) }, { merge: true });
      if (mine && mine !== window.PZ.me) setTimeout(() => location.reload(), 800);
    }
    return n;
  }
};
await finishEmailLink();
let started = false;
A.onAuthStateChanged(auth, async u => {
  if (!u) { if (started) location.reload(); return signInScreen() }
  if (started) return;
  ui.show(`<h1 id="pzt">Signing you in…</h1><p>One moment.</p>`);
  const acc = await resolveAccess(u);
  if (!acc) return;
  started = true;
  window.PZ.email = acc.email; window.PZ.me = acc.me;
  F.onSnapshot(rolesRef, s => { window.PZ.roles = s.data() || null; window.dispatchEvent(new Event('pz-roles')) }, () => { });
  const user = { id: async () => acc.me, canEdit: async () => acc.admin, me: async () => ({ id: acc.me, name: u.displayName || acc.email.split('@')[0], email: acc.email }) };
  ready({ db, user, downloads, assets: assetsFor(acc), mcp: acc.admin ? mcp : null });
  ui.hide();
});
window.__pzResolve(name => readyP.then(rt => rt[name] ?? null));
