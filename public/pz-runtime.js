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
#pzauth{position:fixed;inset:0;z-index:100;display:flex;flex-direction:column;align-items:center;overflow:auto;padding:28px 24px 32px;background:light-dark(#F6F5F2,#0E0E1E);font:16px/1.55 "Plus Jakarta Sans",system-ui,sans-serif;color:light-dark(#1A1A32,#EFEEEA)}
#pzauth[hidden]{display:none}
#pzauth *{box-sizing:border-box}
#pzauth .pzhd{width:min(380px,100%);line-height:0;color:light-dark(#14196B,#FFFFFF)}#pzauth .pzhd svg{height:40px;width:auto}
#pzauth .pzcol{width:min(380px,100%);margin:auto 0;padding:40px 0}
#pzauth h1{font:800 52px/0.95 "Barlow Condensed","Futura Condensed ExtraBold",sans-serif;letter-spacing:.005em;margin:0 0 12px;color:light-dark(#14196B,#FFFFFF)}
#pzauth p{margin:0 0 28px;color:light-dark(#4E4E66,#A6A5B8)}
#pzauth p b{color:light-dark(#1A1A32,#EFEEEA)}
#pzauth button,#pzauth input[type=email],#pzauth input[type=text]{font:inherit;width:100%;min-height:52px;border-radius:999px;padding:0 20px}
#pzauth button{border:0;background:#14196B;color:#fff;font-weight:600;cursor:pointer;transition:background .15s,transform .1s,border-color .15s}
#pzauth button:hover{background:#232A8C}#pzauth button:active{transform:scale(.985)}
#pzauth button:disabled{opacity:.55;cursor:default;transform:none}
#pzauth button.alt{background:light-dark(#FFFFFF,#191930);color:light-dark(#14196B,#EFEEEA);border:1.5px solid light-dark(#D9D7EC,#34345A);margin-top:10px}
#pzauth button.alt:hover{border-color:light-dark(#14196B,#B2A1FF);background:light-dark(#FFFFFF,#191930)}
@media (prefers-color-scheme:dark){#pzauth button:not(.alt):not(.pzlnk){background:#B2A1FF;color:#14196B}#pzauth button:not(.alt):not(.pzlnk):hover{background:#C9BDFF}}
#pzauth button.pzlnk{background:none!important;color:inherit!important;min-height:44px;width:auto;padding:0 4px;margin:14px auto 0;display:block;text-decoration:underline;text-underline-offset:3px;text-decoration-color:light-dark(#B9B7CF,#46466A);font-weight:500;font-size:15px;border:0}
#pzauth button.pzlnk:hover{text-decoration-color:currentColor}
#pzauth .pzrow{display:flex;justify-content:center;gap:18px;flex-wrap:wrap}#pzauth .pzrow .pzlnk{margin:10px 0 0}
#pzauth input[type=email],#pzauth input[type=text]{border:1.5px solid light-dark(#D9D7D0,#34345A);background:light-dark(#FFFFFF,#191930);color:inherit;margin:0 0 10px}
#pzauth input:focus{border-color:#FF5F35;outline:none}
#pzauth input.pzcode{font:800 30px/1 "Plus Jakarta Sans",system-ui,sans-serif;letter-spacing:.35em;text-align:center;padding-left:.35em}
#pzauth label{display:block;font-size:14px;font-weight:500;margin:0 0 6px;color:light-dark(#4E4E66,#A6A5B8)}
#pzauth form{margin-top:18px}
#pzauth .pzrem{display:flex;align-items:center;gap:10px;justify-content:center;margin:22px 0 0;font-size:15px;color:light-dark(#4E4E66,#A6A5B8);cursor:pointer}
#pzauth .pzrem input{width:20px;height:20px;margin:0;accent-color:#14196B;cursor:pointer}
@media (prefers-color-scheme:dark){#pzauth .pzrem input{accent-color:#B2A1FF}}
#pzauth .msg{margin:14px 0 0;font-size:14.5px;min-height:1.2em;text-align:center}#pzauth .msg.err{color:light-dark(#BF4728,#FD7D5D)}
#pzauth .gi{display:flex;align-items:center;justify-content:center;gap:12px}
#pzauth .gi svg{background:#fff;border-radius:50%;padding:3px;box-sizing:content-box;flex:none}
#pzauth .gi .pk{background:none;padding:0;border-radius:0}
#pzauth .pznote{width:min(380px,100%);font-size:14px;color:light-dark(#5E5E74,#8F8EA6);text-align:center;margin:0}
#pzauth :focus-visible{outline:2px solid #FF5F35;outline-offset:3px}
</style><div class="pzhd" aria-label="PlayZense"><svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1040 545"><path fill="currentColor" fill-rule="evenodd" d="M719.6 544.0C703.2 541.9 689.6 537.8 674.7 530.4C659.1 522.6 644.0 510.9 644.0 506.6C644.0 503.6 675.7 472.0 678.8 472.0C680.0 472.0 683.8 474.2 687.1 476.9C698.7 486.3 712.6 491.6 728.4 492.7C739.5 493.5 747.2 491.8 751.9 487.5C755.0 484.6 755.5 483.6 755.5 479.5C755.5 475.4 755.0 474.4 751.8 471.5C748.1 468.0 746.8 467.6 710.5 456.5C680.7 447.4 663.9 433.6 658.8 414.1C656.6 405.6 656.4 387.6 658.5 379.5C661.1 369.2 665.8 361.2 674.0 353.0C688.8 338.1 711.7 330.0 739.0 330.0C760.8 330.0 782.5 335.5 799.4 345.2C807.6 350.0 821.0 362.4 821.0 365.2C821.0 366.4 814.5 373.9 804.4 384.4C795.2 393.8 787.4 401.6 786.9 401.8C786.5 402.0 783.2 399.7 779.7 396.7C772.0 390.2 765.1 386.7 754.6 384.0C736.0 379.3 720.0 383.9 720.0 394.0C720.0 401.3 726.0 405.2 746.5 411.0C778.7 420.1 790.6 425.6 801.5 436.5C814.4 449.2 818.5 461.0 817.7 482.0C817.3 491.2 816.7 496.1 815.1 500.4C807.6 521.6 788.5 536.7 762.5 542.1C752.1 544.3 729.8 545.3 719.6 544.0ZM283.4 543.0C256.6 539.2 234.1 528.2 217.5 510.8C200.1 492.7 191.4 473.6 189.0 448.1C187.0 427.0 190.5 407.5 199.4 389.5C210.7 366.8 228.4 350.1 251.9 340.1C277.7 329.1 313.2 328.5 338.9 338.6C367.3 349.8 390.0 375.6 397.3 405.0C399.7 414.3 401.2 431.3 400.5 439.5C399.6 449.3 398.0 457.4 396.6 458.2C396.0 458.6 364.1 459.0 325.8 459.0C287.5 459.0 255.5 459.3 254.6 459.6C252.3 460.5 252.6 462.5 256.2 469.2C262.4 480.9 274.4 489.9 288.0 493.1C295.5 494.8 310.1 494.6 318.0 492.6C327.0 490.3 337.9 484.8 343.8 479.5C346.5 477.0 349.4 475.0 350.2 475.0C350.9 475.0 358.9 482.4 367.9 491.4C382.5 506.0 384.2 508.1 383.6 510.4C382.8 513.7 369.8 524.6 360.3 530.1C351.9 534.8 339.4 539.4 328.7 541.6C320.1 543.3 291.9 544.2 283.4 543.0ZM921.5 542.9C882.9 537.9 849.6 513.7 835.6 480.2C823.7 452.2 824.5 417.3 837.5 390.3C856.9 350.2 899.6 327.5 947.3 331.9C961.8 333.3 972.3 336.0 982.8 341.0C1004.5 351.4 1018.6 365.2 1029.1 386.5C1031.8 392.0 1035.0 400.1 1036.1 404.5C1040.1 419.5 1039.7 454.5 1035.6 457.9C1034.7 458.6 1011.0 459.1 963.4 459.2C895.8 459.5 892.5 459.6 892.2 461.3C891.6 464.4 897.3 474.2 903.0 480.0C913.1 490.0 924.5 494.3 941.0 494.3C957.0 494.3 972.0 488.9 982.7 479.5C985.5 477.0 988.4 475.0 989.2 475.0C991.1 475.0 1023.0 507.2 1023.0 509.1C1023.0 511.4 1009.6 523.9 1002.4 528.3C981.2 541.2 950.9 546.6 921.5 542.9ZM1.0 520.2L1.0 501.3L44.1 447.1C70.8 413.4 87.0 392.3 86.6 391.4C86.1 390.2 79.8 390.0 45.0 390.0L4.0 390.0L4.0 245.5L4.0 101.0L34.5 101.0L65.0 101.0L65.0 105.9C65.0 112.5 66.6 113.7 71.4 110.4C77.1 106.5 88.7 101.3 96.0 99.3C101.2 97.9 106.2 97.5 120.5 97.6C137.1 97.6 139.2 97.8 147.3 100.3C181.4 110.8 205.9 137.6 215.2 174.5C218.2 186.4 218.5 216.1 215.8 228.2C206.8 268.4 177.6 298.4 140.0 306.2C127.2 308.9 104.2 308.3 93.2 305.1C85.8 302.9 75.8 298.3 70.8 294.9C65.0 290.7 64.9 290.9 65.2 314.2L65.5 335.5L123.2 335.8L181.0 336.0L181.0 355.1L181.0 374.2L138.0 428.0C114.4 457.6 95.0 482.5 95.0 483.4C95.0 484.8 99.1 485.0 136.2 485.2L177.5 485.5L177.8 512.2L178.0 539.0L89.5 539.0L1.0 539.0L1.0 520.2ZM425.0 437.5L425.0 336.0L456.8 336.2L488.5 336.5L488.8 342.3C489.0 346.2 489.6 348.3 490.6 348.7C491.4 349.0 494.8 347.4 498.3 345.2C511.4 336.7 523.4 333.1 541.5 332.3C558.2 331.6 567.9 333.4 580.5 339.5C596.7 347.4 607.5 358.1 615.6 374.5C623.8 391.3 623.5 387.3 623.5 467.5L623.5 538.5L591.5 538.5L559.5 538.5L559.0 476.0L558.5 413.5L556.2 408.5C549.7 394.3 532.8 385.9 517.3 389.0C504.5 391.6 494.6 400.2 491.0 411.7C489.1 417.9 489.0 420.9 489.0 478.6L489.0 539.0L457.0 539.0L425.0 539.0L425.0 437.5ZM338.2 413.2C339.7 411.7 337.0 404.3 332.3 397.2C321.4 381.0 297.3 375.7 277.2 385.0C269.0 388.8 260.0 397.4 255.9 405.4C250.4 416.0 247.5 415.3 295.5 414.8C325.0 414.5 337.3 414.1 338.2 413.2ZM968.5 414.1C977.3 413.5 977.5 413.5 977.2 411.0C976.7 406.3 972.1 398.0 967.0 392.6C956.3 381.3 940.0 377.7 922.0 382.7C910.7 385.8 900.8 394.1 895.0 405.2C889.6 415.6 887.7 415.0 926.2 414.9C944.5 414.8 963.5 414.5 968.5 414.1ZM398.8 307.0C376.7 303.2 354.3 289.1 340.0 270.0C325.6 250.6 319.0 229.4 319.0 202.5C319.0 174.4 326.6 151.3 342.5 131.3C350.8 120.8 361.5 112.2 374.5 105.9C387.7 99.4 398.9 97.0 415.8 97.0C435.4 97.0 448.1 100.4 462.3 109.6C466.0 112.0 469.7 114.0 470.5 114.0C471.5 114.0 472.0 112.3 472.2 107.7L472.5 101.5L535.2 101.2L597.9 101.0L616.6 127.0C629.5 145.2 635.7 153.0 636.9 152.8C637.7 152.6 646.8 140.9 656.9 126.7L675.4 101.0L709.7 101.0C741.7 101.0 744.0 101.1 744.0 102.8C744.0 103.7 711.9 149.3 672.6 204.0L601.3 303.5L536.9 303.5L472.5 303.5L472.2 297.2C471.8 289.7 471.2 289.5 463.5 294.9C456.3 300.0 445.6 304.4 435.8 306.4C427.6 308.1 407.3 308.4 398.8 307.0ZM234.7 303.3C234.3 303.0 234.0 235.1 234.0 152.5C234.0 26.5 234.2 2.1 235.4 1.1C236.3 0.3 245.7 0.0 267.6 0.2L298.5 0.5L298.5 152.0L298.5 303.5L266.9 303.8C249.6 303.9 235.1 303.7 234.7 303.3ZM566.2 249.0C584.2 224.0 598.8 203.0 598.7 202.3C598.2 199.5 533.4 110.1 531.9 110.0C531.0 110.0 529.9 110.7 529.6 111.6C528.8 113.7 528.8 291.4 529.6 293.5C530.0 294.4 531.0 295.0 531.9 294.8C532.8 294.6 548.2 274.0 566.2 249.0ZM123.1 255.0C132.1 253.3 140.6 248.6 147.4 241.7C170.2 218.5 167.4 177.9 141.8 158.5C119.5 141.7 88.0 150.2 75.1 176.5C59.6 208.1 74.7 246.0 106.1 254.4C112.7 256.2 116.1 256.3 123.1 255.0ZM438.5 251.0C456.0 242.7 467.0 223.8 467.0 202.2C467.0 186.3 461.9 173.7 451.1 162.9C440.3 152.2 427.1 147.5 413.9 149.9C395.0 153.2 380.3 167.8 375.0 188.6C368.0 215.9 382.2 244.2 407.5 253.3C411.3 254.6 414.8 255.0 422.0 254.7C430.4 254.4 432.3 254.0 438.5 251.0Z"/></svg></div><div class="pzcol" role="dialog" aria-labelledby="pzt"><div id="pzb"></div></div><p class="pznote" id="pzn"></p>`;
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
/* ---------- passkeys (WebAuthn) ---------- */
const PK_OK = !!(window.PublicKeyCredential && navigator.credentials?.create);
const bu = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ub = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s).length + 3) % 4)), c => c.charCodeAt(0));
const PK_ICON = `<svg class="pk" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="4"/><path d="M2 21c0-3.3 2.7-6 6-6 1.3 0 2.5.4 3.5 1.1"/><circle cx="17" cy="15" r="2.2"/><path d="M17 17.2V22M17 19.6h1.8"/></svg>`;
const deviceName = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android phone' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows PC' : 'This device' };
async function post(path, body, withToken) {
  const t = withToken ? await auth.currentUser?.getIdToken() : null;
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong. Try again.'), { status: r.status }); return j;
}
const pkErr = e => e?.name === 'NotAllowedError' ? '' : e?.name === 'InvalidStateError' ? 'This device already has a passkey for the hub.' : (e?.message || 'The passkey didn’t work. Try again.');
async function passkeySignIn() {
  const o = await post('/api/passkey', { action: 'authOptions' });
  const pk = o.publicKey;
  const c = await navigator.credentials.get({ publicKey: { ...pk, challenge: ub(pk.challenge) } });
  const r = c.response;
  const j = await post('/api/passkey', { action: 'auth', cid: o.cid, cred: { id: c.id, type: c.type, response: { clientDataJSON: bu(r.clientDataJSON), authenticatorData: bu(r.authenticatorData), signature: bu(r.signature), userHandle: r.userHandle ? bu(r.userHandle) : null } } });
  await A.signInWithCustomToken(auth, j.token);
}
const passkeys = {
  supported: PK_OK,
  list: () => post('/api/passkey', { action: 'list' }, true).then(j => j.list || []),
  remove: id => post('/api/passkey', { action: 'remove', id }, true).then(j => j.list || []),
  async add(name) {
    const o = await post('/api/passkey', { action: 'regOptions' }, true), pk = o.publicKey;
    const c = await navigator.credentials.create({ publicKey: { ...pk, challenge: ub(pk.challenge), user: { ...pk.user, id: ub(pk.user.id) }, excludeCredentials: (pk.excludeCredentials || []).map(x => ({ ...x, id: ub(x.id) })) } });
    const r = c.response;
    const j = await post('/api/passkey', { action: 'register', name: name || deviceName(), cred: { id: c.id, type: c.type, response: { clientDataJSON: bu(r.clientDataJSON), attestationObject: bu(r.attestationObject) } } }, true);
    try { localStorage.setItem('pz-pk-ask', 'done') } catch { }
    return j.list || [];
  }
};

/* ---------- sign-in screen ---------- */
const REM_KEY = 'pz-remember';
const remembered = () => { try { return localStorage.getItem(REM_KEY) !== '0' } catch { return true } };
async function persist(b) {
  const keep = b.querySelector('#pzr') ? b.querySelector('#pzr').checked : remembered();
  try { localStorage.setItem(REM_KEY, keep ? '1' : '0') } catch { }
  await A.setPersistence(auth, keep ? A.browserLocalPersistence : A.browserSessionPersistence);
}
const NOTE = 'No sign-up needed. Not on a PlayZense account? Ask an admin to invite you.';
function signInScreen(note) {
  const em = cfg.emailCode !== false;
  const b = ui.show(`<h1 id="pzt">Sign in</h1><p>${note ? esc(note) : 'Welcome to the PlayZense Hub.'}</p>
  <button id="pzg" class="gi"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3A12 12 0 1124 12c3 0 5.8 1.2 7.9 3l5.7-5.7A20 20 0 1044 24c0-1.2-.1-2.3-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8A12 12 0 0124 12c3 0 5.8 1.2 7.9 3l5.7-5.7A20 20 0 006.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A12 12 0 0112.7 28l-6.5 5A20 20 0 0024 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3a12 12 0 01-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z"/></svg><span>Continue with Google</span></button>
  ${PK_OK ? `<button id="pzp" class="gi alt" type="button">${PK_ICON}<span>Sign in with a passkey</span></button>` : ''}
  ${em ? `<button class="pzlnk" id="pzm" type="button">Get a code by email instead</button>
  <form id="pzf" hidden><label for="pze">Work email</label><input id="pze" type="email" autocomplete="email" inputmode="email" required placeholder="you@${esc(cfg.domain || 'company.com')}"><button type="submit">Email me a code</button></form>` : ''}
  <label class="pzrem"><input type="checkbox" id="pzr" ${remembered() ? 'checked' : ''}><span>Remember me on this device</span></label>
  <p class="msg" role="status"></p>`, NOTE);
  b.querySelector('#pzg').onclick = async () => {
    try { await persist(b); ui.msg('Opening Google…'); await A.signInWithPopup(auth, new A.GoogleAuthProvider()) }
    catch (e) { ui.msg(e?.code === 'auth/popup-closed-by-user' ? '' : e?.code === 'auth/popup-blocked' ? 'Your browser blocked the Google window. Allow pop-ups for this site and try again.' : 'Google sign-in didn’t work. Try again.', true) }
  };
  const pb = b.querySelector('#pzp');
  if (pb) pb.onclick = async () => {
    pb.disabled = true;
    try { await persist(b); ui.msg('Waiting for your passkey…'); await passkeySignIn() }
    catch (e) { ui.msg(pkErr(e), true) } finally { pb.disabled = false }
  };
  const f = b.querySelector('#pzf'), m = b.querySelector('#pzm');
  if (m) m.onclick = () => { m.hidden = true; f.hidden = false; f.querySelector('#pze').focus() };
  if (f) f.onsubmit = async ev => {
    ev.preventDefault(); const email = b.querySelector('#pze').value.trim().toLowerCase(), btn = f.querySelector('button');
    btn.disabled = true; ui.msg('Sending…');
    try { await persist(b); await post('/api/otp', { action: 'send', email }); codeScreen(email) }
    catch (e) { ui.msg(e.message, true) } finally { btn.disabled = false }
  };
}
function codeScreen(email) {
  const b = ui.show(`<h1 id="pzt">Check your email</h1><p>We sent a 6-digit code to <b>${esc(email)}</b>. It works for 10 minutes.</p>
  <form id="pzk"><label for="pzc">Code</label><input id="pzc" class="pzcode" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required><button type="submit">Sign in</button></form>
  <div class="pzrow"><button class="pzlnk" id="pzre" type="button">Send a new code</button><button class="pzlnk" id="pzback" type="button">Use a different email</button></div>
  <p class="msg" role="status"></p>`, 'Can’t find it? Check your spam folder, or sign in with Google.');
  const f = b.querySelector('#pzk'), inp = b.querySelector('#pzc'), btn = f.querySelector('button');
  inp.oninput = () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 6); if (inp.value.length === 6) f.requestSubmit() };
  f.onsubmit = async ev => {
    ev.preventDefault(); if (btn.disabled) return; btn.disabled = true; ui.msg('Checking…');
    try { const j = await post('/api/otp', { action: 'verify', email, code: inp.value }); await A.signInWithCustomToken(auth, j.token) }
    catch (e) { ui.msg(e.message, true); inp.select() } finally { btn.disabled = false }
  };
  const re = b.querySelector('#pzre');
  re.onclick = async () => {
    re.disabled = true;
    try { await post('/api/otp', { action: 'send', email }); ui.msg('A new code is on its way.') } catch (e) { ui.msg(e.message, true) }
    setTimeout(() => { re.disabled = false }, 30000);
  };
  b.querySelector('#pzback').onclick = () => signInScreen();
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


/* ---------- passkeys on the profile page, and a one-time offer after signing in ---------- */
function pkPanel(el) {
  el.dataset.on = '1';
  const when = t => t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const draw = (list, msg = '', err = false) => {
    el.innerHTML = `<h2 id="pkp-h" style="margin:0 0 6px">Passkeys</h2><p class="mute" style="margin:0 0 14px">Sign in with Face ID, Touch ID, your fingerprint or your screen lock, on iPhone, iPad, Android and computers. No password or code needed.</p>
    ${!PK_OK ? '<p>This browser doesn’t support passkeys. Open the hub in Safari on iPhone, or Chrome on Android.</p>' : ''}
    ${list.length ? `<ul class="pkl" style="list-style:none;margin:0 0 14px;padding:0;display:grid;gap:8px">${list.map(x => `<li style="display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid var(--glb);border-radius:12px"><span style="flex:1"><b>${esc(x.name)}</b><br><span class="small mute">Added ${when(x.at)}${x.last ? ' · last used ' + when(x.last) : ''}</span></span><button class="btn s" data-pkrm="${esc(x.id)}" aria-label="Remove passkey ${esc(x.name)}">Remove</button></li>`).join('')}</ul>` : (PK_OK ? '<p class="small mute" style="margin:0 0 14px">You haven’t added a passkey yet.</p>' : '')}
    ${PK_OK ? `<button class="btn p" data-pkadd type="button">Add a passkey on this device</button>` : ''}<p class="small" role="status" style="margin:10px 0 0;${err ? 'color:var(--pinkink)' : ''}">${esc(msg)}</p>`;
    el.querySelector('[data-pkadd]')?.addEventListener('click', async ev => { ev.target.disabled = true; try { draw(await passkeys.add(), 'Passkey added. Next time, choose “Sign in with a passkey”.') } catch (e) { const m = pkErr(e); draw(list, m || 'Cancelled.', !!m) } });
    el.querySelectorAll('[data-pkrm]').forEach(b => b.addEventListener('click', async () => { if (!confirm('Remove this passkey? You can add it again later.')) return; try { draw(await passkeys.remove(b.dataset.pkrm), 'Passkey removed.') } catch (e) { draw(list, e.message, true) } }));
  };
  draw([], 'Loading…'); passkeys.list().then(l => draw(l)).catch(e => draw([], e.message, true));
}
new MutationObserver(() => { const el = document.getElementById('pkp'); if (el && !el.dataset.on) pkPanel(el) }).observe(document.documentElement, { childList: true, subtree: true });
async function offerPasskey() {
  try { if (!PK_OK || localStorage.getItem('pz-pk-ask')) return } catch { return }
  try { if (!(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())) return } catch { return }
  let list = []; try { list = await passkeys.list() } catch { return } if (list.length) { try { localStorage.setItem('pz-pk-ask', 'done') } catch { } return }
  const d = document.createElement('div'); d.className = 'pzpko'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-labelledby', 'pzpko-h');
  d.innerHTML = `<style>.pzpko{position:fixed;right:20px;bottom:20px;z-index:90;width:min(360px,calc(100vw - 40px));background:#14196B;color:#fff;border-radius:18px;padding:20px 20px 16px;font-family:"Plus Jakarta Sans",system-ui,sans-serif}.pzpko h2{margin:0 0 6px;font:800 26px/1 "Barlow Condensed",sans-serif;color:#C6F221}.pzpko p{margin:0 0 14px;font-size:14.5px;color:#D8D8EE}.pzpko div{display:flex;gap:8px}.pzpko button{flex:1;min-height:44px;border-radius:999px;border:0;font:600 14.5px "Plus Jakarta Sans",system-ui,sans-serif;cursor:pointer}.pzpko .y{background:#C6F221;color:#14196B}.pzpko .n{background:rgba(255,255,255,.12);color:#fff}@media (max-width:600px){.pzpko{left:12px;right:12px;bottom:12px;width:auto}}</style>
  <h2 id="pzpko-h">Sign in faster</h2><p>Add a passkey, and next time just use Face ID, your fingerprint or your screen lock.</p><div><button class="n" type="button">Not now</button><button class="y" type="button">Add a passkey</button></div><p class="m" role="status" style="margin:10px 0 0;min-height:0"></p>`;
  document.body.appendChild(d);
  const done = () => { try { localStorage.setItem('pz-pk-ask', 'done') } catch { } d.remove() };
  d.querySelector('.n').onclick = done;
  d.querySelector('.y').onclick = async () => { try { await passkeys.add(); d.querySelector('.m').textContent = 'Passkey added.'; setTimeout(done, 1400) } catch (e) { d.querySelector('.m').textContent = pkErr(e) || 'Cancelled.' } };
}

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
  passkeys,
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
  setTimeout(offerPasskey, 4000);
});
window.__pzResolve(name => readyP.then(rt => rt[name] ?? null));
