"""Builds the single-file game.

  python tools/build.py

Outputs:
  dist/KickPrank.html              standalone file, loads Three.js r128 from the cdnjs CDN
  app/src/main/assets/index.html     Android copy, loads the bundled three.min.js (works offline)
"""
import glob
import os
import shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CDN = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'

tpl = open(os.path.join(ROOT, 'src', 'template.html'), encoding='utf-8').read()
js = '\n'.join(open(f, encoding='utf-8').read() for f in sorted(glob.glob(os.path.join(ROOT, 'src', 'js', '*.js'))))
js = js.replace('</script>', '<\\/script>')


def build(three_tag, out):
    html = tpl.replace('<!--@@THREE@@-->', three_tag).replace('/*@@JS@@*/', js)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, 'w', encoding='utf-8', newline='\n') as f:
        f.write(html)
    print('wrote', os.path.relpath(out, ROOT), len(html) // 1024, 'KB')


build(f'<script src="{CDN}"></script>', os.path.join(ROOT, 'dist', 'KickPrank.html'))
assets = os.path.join(ROOT, 'app', 'src', 'main', 'assets')
build('<script src="three.min.js"></script>', os.path.join(assets, 'index.html'))
shutil.copy(os.path.join(ROOT, 'vendor', 'three.min.js'), os.path.join(assets, 'three.min.js'))
# local preview copy next to dist (uses the local three.js so it works without network)
build('<script src="three.min.js"></script>', os.path.join(ROOT, 'dist', 'preview.html'))
shutil.copy(os.path.join(ROOT, 'vendor', 'three.min.js'), os.path.join(ROOT, 'dist', 'three.min.js'))
