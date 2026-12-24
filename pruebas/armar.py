"""Junta index.html y la carpeta js en un solo archivo: publicar/index.html"""
import re, pathlib
base = pathlib.Path(__file__).resolve().parent.parent
html = (base / 'index.html').read_text(encoding='utf8')
def meter(m):
    js = (base / m.group(1)).read_text(encoding='utf8')
    assert '</script' not in js.lower(), m.group(1)
    return '<script>\n' + js + '\n</script>'
html, n = re.subn(r'<script src="(js/[^"]+)"></script>', meter, html)
assert n == 13 and 'src="js/' not in html, n
sal = base / 'publicar'; sal.mkdir(exist_ok=True)
(sal / 'index.html').write_text(html, encoding='utf8', newline='\n')
print('ok', n, 'archivos juntos,', (sal / 'index.html').stat().st_size, 'bytes')
