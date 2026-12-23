#!/usr/bin/env python3
"""Monta docs/<id>.html (documento general) desde textos sencillos. Ver LEEME.md.
Uso: python3 herramientas/general/construir.py sumer [--salida archivo.html]"""
import argparse, glob, json, os, re, sys
AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(AQUI))

CATALOGO = set(re.findall(r'"id": ?"([^"]+)"', open(f'{RAIZ}/catalog.json', encoding='utf-8').read()))

def enlinea(t, fallos):
    def enl(m):
        i, x = m.group(1), m.group(2)
        if i not in CATALOGO: fallos.append(f'enlace sin ficha en el catálogo: {i}')
        return f'<a href="#doc-{i}">{x}</a>'
    t = re.sub(r'\[\[([^|\]]+)\|([^\]]+)\]\]', enl, t)
    t = re.sub(r'\{f(\d+)\}', r'<span class="ia-ref">fig. \1</span>', t)
    t = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', t)
    t = re.sub(r'\*(.+?)\*', r'<i>\1</i>', t)
    return t

def montar(ident):
    car = f'{AQUI}/{ident}'
    bloques = json.load(open(f'{car}/bloques.json'))
    marco = json.load(open(f'{car}/marco.json'))   # inicio y etiquetas <section> en orden
    fallos, usados, ids, sal = [], [], [], [marco['inicio']]
    n, lista, caja = 0, False, None
    f = lambda t: enlinea(t, fallos)
    for ruta in sorted(glob.glob(f'{car}/[0-9]*.txt')):
        for l in open(ruta, encoding='utf-8').read().split('\n'):
            l = l.strip()
            if lista and not l.startswith('- '):
                if not l: continue
                sal.append('</ul>'); lista = False
            if not l: continue
            if caja is not None:
                if l == '%%': sal.append('<div class="box">' + ''.join(caja) + '</div>'); caja = None
                else: caja.append(f'<p>{f(l)}</p>')
                continue
            if l.startswith('=== '):
                if n: sal.append('</section>\n')
                if n >= len(marco['secciones']): sys.exit('sobran secciones: ' + l)
                s = marco['secciones'][n]; n += 1
                if f'data-blk="{l[4:]}"' not in s: fallos.append(f'sección {n}: {l[4:]} no es {s[:70]}')
                sal.append(s)
            elif re.match(r'###? ', l):
                h = 'h3' if l.startswith('###') else 'h2'
                i, t = l.lstrip('# ').split('|', 1); ids.append((h, i)); sal.append(f'<{h} id="{i}">{t}</{h}>')
            elif l.startswith('! '): sal.append(f'<p class="sm-lead">{f(l[2:])}</p>')
            elif l.startswith('~ '): sal.append(f'<p class="nota">{f(l[2:])}</p>')
            elif l.startswith('- '):
                if not lista: sal.append('<ul>'); lista = True
                sal.append(f'<li>{f(l[2:])}</li>')
            elif re.fullmatch(r'@@\d+', l): usados.append(l[2:]); sal.append(bloques[l[2:]])
            elif l.startswith('%% '): caja = [f'<h4>{l[3:]}</h4>']
            elif l.startswith('<'): sal.append(f(l))
            else: sal.append(f'<p>{f(l)}</p>')
    if lista: sal.append('</ul>')
    sal.append('</section>\n')
    if n != len(marco['secciones']): fallos.append(f'secciones: {n} de {len(marco["secciones"])}')
    falta = set(bloques) - set(usados) - set(marco.get('sin_usar', []))
    if falta: fallos.append(f'bloques sin colocar: {sorted(falta, key=int)}')
    rep = {b for b in usados if usados.count(b) > 1}
    if rep: fallos.append(f'bloques repetidos: {rep}')
    html = '\n'.join(sal)
    v = [i for _, i in ids]
    if len(v) != len(set(v)): fallos.append(f'ids repetidos: { {i for i in v if v.count(i) > 1} }')
    for i in marco['ids']:
        if f'id="{i}"' not in html: fallos.append(f'falta el id: {i}')
    figs = [int(x) for x in re.findall(r'Figura (\d+)[.<]', html)]
    if figs != sorted(figs): fallos.append('figuras desordenadas: ' + str(figs))
    texto = re.sub(r'<(style|svg)[\s\S]*?</\1>', '', html); texto = re.sub(r'<[^>]+>', ' ', texto)
    for m in re.findall(r'.{20}(?:@@|\*\*|\[\[|\]\]|%%|\{f).{10}', texto): fallos.append('marca suelta: ' + m)
    return html, fallos, len(texto.split()), figs

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('id'); ap.add_argument('--salida')
    a = ap.parse_args()
    html, fallos, pal, figs = montar(a.id)
    for x in fallos: print('FALLO', x)
    if fallos: sys.exit(1)
    open(a.salida or f'{RAIZ}/docs/{a.id}.html', 'w', encoding='utf-8').write(html)
    print(a.id, pal, 'palabras,', len(figs), 'figuras')
