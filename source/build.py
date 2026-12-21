"""Build the standalone PlayZense Global Hub from the claude.ai version."""
import json, shutil, sys, pathlib
ROOT = pathlib.Path(__file__).parent
SRC = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/home/claude/erp/index.html')
OUT = ROOT / 'public'; OUT.mkdir(exist_ok=True)
html = SRC.read_text()
HEAD = """<script src="/firebase-config.js"></script>
<script>/* standalone bridge: the hub asks window.claude for its services; pz-runtime.js answers once you're signed in */
(function(){var q=[],f=null;window.claude={use:function(n){return f?f(n):new Promise(function(r){q.push([n,r])})}};
window.__pzResolve=function(fn){f=fn;q.splice(0).forEach(function(x){x[1](fn(x[0]))})};})();</script>
<script type="module" src="/pz-runtime.js"></script>
"""
assert html.find('<head>') < 200
html = html.replace('<head>', '<head>\n' + HEAD, 1)
html = html.replace('<meta name="claude:search"', '<meta name="description"', 1)
import re, hashlib, base64
hashes = ["'sha256-%s'" % base64.b64encode(hashlib.sha256(m.encode()).digest()).decode()
          for m in re.findall(r'<script>(.*?)</script>', html, re.S)]
CSP = "; ".join([
  "default-src 'self'",
  "script-src 'self' " + " ".join(hashes) + " https://www.gstatic.com https://apis.google.com https://accounts.google.com https://cdnjs.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://firebasestorage.googleapis.com https://www.gstatic.com https://accounts.google.com https://cdnjs.cloudflare.com",
  "frame-src https://*.firebaseapp.com https://accounts.google.com https://firebasestorage.googleapis.com blob:",
  "worker-src 'self' blob:",
  "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'", "upgrade-insecure-requests"])
(OUT / 'index.html').write_text(html)
shutil.copy(ROOT / 'src' / 'pz-runtime.js', OUT / 'pz-runtime.js')
cfg = ROOT / 'firebase-config.js'
if not cfg.exists(): shutil.copy(ROOT / 'src' / 'firebase-config.template.js', cfg)
shutil.copy(cfg, OUT / 'firebase-config.js')
(OUT / '..' / 'vercel.json').resolve().write_text(json.dumps({
  "outputDirectory": "public", "cleanUrls": True,
  "headers": [
    {"source": "/(.*)", "headers": [
      {"key": "X-Content-Type-Options", "value": "nosniff"},
      {"key": "Referrer-Policy", "value": "strict-origin-when-cross-origin"},
      {"key": "X-Frame-Options", "value": "DENY"},
      {"key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=(), payment=(), usb=()"},
      {"key": "Strict-Transport-Security", "value": "max-age=63072000; includeSubDomains"},
      {"key": "Cross-Origin-Opener-Policy", "value": "same-origin-allow-popups"},
      {"key": "Content-Security-Policy", "value": CSP}]},
    {"source": "/(index.html|firebase-config.js|pz-runtime.js)?", "headers": [{"key": "Cache-Control", "value": "no-cache"}]}
  ]}, indent=2))
print('built', OUT / 'index.html', len(html))
