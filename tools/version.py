#!/usr/bin/env python3
"""Cache-busting de Doctor. Correr antes de cada commit que cambie la app:
   python3 tools/version.py
- Pone ?v=<hash corto> en los .js/.css que carga index.html.
- Reescribe la lista de sw.js con esas mismas URLs y sube la versión de la caché (doctor-vN).
"""
import hashlib, pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent
index = root / 'index.html'
sw = root / 'sw.js'

def h(name):
    return hashlib.md5((root / name).read_bytes()).hexdigest()[:8]

html = index.read_text()
local = re.findall(r'(?:src|href)="\./([\w.-]+\.(?:js|css))(?:\?v=[\w]+)?"', html)
for name in local:
    html = re.sub(r'(\./%s)(\?v=[\w]+)?"' % re.escape(name), r'\1?v=%s"' % h(name), html)
index.write_text(html)

versioned = [f'./{n}?v={h(n)}' for n in local]
static = ['./', './index.html', './manifest.webmanifest', './pose.js',
          './doctor-180.png', './doctor-192.png', './doctor-512.png', './doctor-maskable-512.png']
static += sorted(f'./{p.name}' for p in root.glob('pose_*'))
static += sorted(f'./fonts/{p.name}' for p in (root / 'fonts').glob('*.woff2'))
assets = versioned + static

src = sw.read_text()
n = int(re.search(r"doctor-v(\d+)", src).group(1)) + 1
src = re.sub(r"const assets=\[.*?\];", 'const assets=[' + ','.join(f'"{a}"' for a in assets) + '];', src, flags=re.S)
src = re.sub(r"doctor-v\d+", f'doctor-v{n}', src, count=1)
sw.write_text(src)
print(f'caché doctor-v{n} · {len(assets)} archivos')
