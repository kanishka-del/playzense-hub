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
      {"key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=()"}]},
    {"source": "/(index.html|firebase-config.js|pz-runtime.js)?", "headers": [{"key": "Cache-Control", "value": "no-cache"}]}
  ]}, indent=2))
print('built', OUT / 'index.html', len(html))
