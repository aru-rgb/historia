"""Monta los documentos complementarios de una civilización (ciudades, personajes, acontecimientos, dinastías).
Los textos están en textos/<id>.txt, con la notación de LEEME.md. No gasta créditos: reutiliza las figuras ya
aprobadas de docs/<civilización>.html y las fotografías libres de fotos.json.

  python3 herramientas/complementarios/construir.py              # todos los de textos/
  python3 herramientas/complementarios/construir.py urukagina    # solo uno
  python3 herramientas/complementarios/construir.py --comprobar  # no escribe; sale con 1 si hay fallos
  python3 herramientas/complementarios/construir.py --texto /ruta/privada/x.txt --salida /ruta/privada/x.html
"""
import argparse, glob, html, json, os, re, sys, unicodedata

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(AQUI))
ESTILO = """
.lt{list-style:none!important;margin:18px 0!important;padding:0 0 0 22px!important;border-left:3px solid var(--hc)}
.lt li{position:relative;margin:0 0 16px!important;padding:0!important;list-style:none!important}
.lt li::before{content:"";position:absolute;left:-30px;top:6px;width:13px;height:13px;border-radius:50%;background:#fff;border:3px solid var(--hc);box-sizing:border-box}
.lt b{display:block;font:600 14px Outfit,sans-serif;color:var(--hc)}
"""


AVISO_IA = {
    'mixto': 'Reconstrucción generada con IA: lo esencial está documentado; algunos detalles son hipotéticos.',
    'hipotetico': 'Reconstrucción hipotética generada con IA, basada en indicios indirectos.',
    None: 'Reconstrucción generada con IA a partir de hallazgos y fuentes de la época.',
}


def figura_ia(fid, f, civ):
    """Imagen de IA propia de los complementarios, con el mismo marcado que las del documento general."""
    t, base = html.escape(f['titulo']), f'img/civ/{civ}/{fid}'
    medidas = f'width="{f["ancho"]}" height="{f["alto"]}" loading="lazy" decoding="async"'
    return (f'<figure class="ia" id="{fid}" style="--ar:{f["ancho"] / f["alto"]:.4f}"><details>'
            f'<summary title="Ampliar imagen" aria-label="Ampliar imagen: {t}"><div class="ia-m"><div class="ia-l">'
            f'<img src="{base}-1600.webp" srcset="{base}-640.webp 640w, {base}-1600.webp 1600w" '
            f'sizes="(max-width: 960px) 100vw, 960px" {medidas} alt="{t}. {html.escape(f["pie"])}"></div></div>'
            f'<span class="ia-lupa" aria-hidden="true">+</span></summary><div class="ia-zv" role="dialog" aria-label="{t}">'
            f'<div class="ia-m"><div class="ia-l"><img src="{base}-2048.webp" {medidas} alt=""></div></div></div></details>'
            f'<figcaption><span class="ia-n">Figura 0.</span><b>{t}</b>. {html.escape(f["pie"])}'
            f'<span class="ia-fu">Fuentes: {html.escape(f["fuentes"])}</span>'
            f'<span class="ia-av">{AVISO_IA[f.get("documentacion")]}</span></figcaption></figure>')


def leer(ruta):
    with open(ruta, encoding='utf-8') as f:
        return f.read()


def slug(t):
    t = unicodedata.normalize('NFD', t.lower())
    return re.sub(r'[^a-z0-9]+', '-', ''.join(c for c in t if not unicodedata.combining(c))).strip('-')


class Documento:
    def __init__(self, texto, catalogo, fotos, civ, ia, imagenes=RAIZ):
        self.catalogo, self.fotos, self.fallos = catalogo, fotos, []
        self.ia, self.civ, self.imagenes = ia, civ, imagenes
        self.datos, cuerpo = {}, texto
        cab, sep, resto = texto.partition('\n---\n')
        if sep:
            cuerpo = resto
            for l in cab.splitlines():
                if l.strip():
                    k, _, v = l.partition(':')
                    self.datos[k.strip()] = v.strip()
        self.origen = leer(os.path.join(RAIZ, 'docs', civ + '.html'))
        self.figuras = re.findall(r'^!fig (\S+)', cuerpo, re.M)
        repetidas = {f for f in self.figuras if self.figuras.count(f) > 1}
        if repetidas:
            self.fallos.append(f'figuras repetidas: {sorted(repetidas)}')
        self.html = self.montar(cuerpo)

    def linea(self, t):
        t = html.escape(t, quote=False)

        def enlace(m):
            destino = m[2]
            if destino.startswith('arboles/') or destino.startswith('mapa/'):
                return f'<a href="#{destino}">{m[1]}</a>'
            if destino not in self.catalogo:
                self.fallos.append(f'enlace a una ficha que no existe: {destino}')
            return f'<a href="#doc-{destino}">{m[1]}</a>'

        def ref(m):
            if m[1] not in self.figuras:
                self.fallos.append(f'referencia a una figura que no está: {m[1]}')
                return ''
            return f'<span class="ia-ref">fig. {self.figuras.index(m[1]) + 1}</span>'

        t = re.sub(r'\{fig ([^}]+)\}', ref, t)
        t = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', enlace, t)
        t = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', t)
        return re.sub(r'\*(.+?)\*', r'<i>\1</i>', t)

    def figura(self, fid, pie):
        n = self.figuras.index(fid) + 1
        if fid in self.fotos:
            f = self.fotos[fid]
            if not os.path.exists(os.path.join(RAIZ, f['archivo'])):
                self.fallos.append(f"falta la fotografía {f['archivo']}")
            t = html.escape(f['titulo'])
            img = (f'<img src="{f["archivo"]}" width="{f["ancho"]}" height="{f["alto"]}" loading="lazy" '
                   f'decoding="async" alt="{t}">')
            return (f'<figure class="ia {f.get("clase", "")}" id="{fid}" style="--ar:{f["ancho"] / f["alto"]:.4f}"><details>'
                    f'<summary title="Ampliar imagen" aria-label="Ampliar imagen: {t}"><div class="ia-m">{img}</div>'
                    f'<span class="ia-lupa" aria-hidden="true">+</span></summary><div class="ia-zv" role="dialog" '
                    f'aria-label="{t}"><div class="ia-m">{img}</div></div></details><figcaption><span class="ia-n">Figura {n}.'
                    f'</span><b>{t}</b>. {self.linea(pie or f["pie"])}<span class="ia-av ia-av-no">{html.escape(f["credito"])}'
                    f'</span></figcaption></figure>')
        origen = self.origen
        if fid in self.ia:
            origen = figura_ia(fid, self.ia[fid], self.civ)
            for ancho in (640, 1600, 2048):
                if not any(os.path.exists(os.path.join(r, f'img/civ/{self.civ}/{fid}-{ancho}.webp')) for r in (RAIZ, self.imagenes)):
                    self.fallos.append(f'falta la imagen {fid}-{ancho}.webp')
        m = re.search(rf'<figure class="ia[^>]*id="{re.escape(fid)}".*?</figure>', origen, re.S)
        if not m:
            self.fallos.append(f'no existe la figura {fid}')
            return ''
        f = re.sub(r'Figura \d+\.', f'Figura {n}.', m[0])
        if pie:
            f = re.sub(r'(<figcaption>.*?</b>\. ).*?(?=<span class="ia-(?:fu|av))',
                       lambda k: k[1] + self.linea(pie), f, count=1, flags=re.S)
        return f

    def montar(self, cuerpo):
        sal, vistos = [], {}
        abierta = caja = False
        lineas = cuerpo.strip().splitlines()
        i = 0

        def bloque(cond):
            nonlocal i
            g = []
            while i < len(lineas) and cond(lineas[i]):
                g.append(lineas[i])
                i += 1
            return g

        def cabecera(nivel, t):
            s = slug(t)
            vistos[s] = vistos.get(s, 0) + 1
            if vistos[s] > 1:
                self.fallos.append(f'título repetido: {t}')
            return f'<h{nivel} id="{s}">{self.linea(t)}</h{nivel}>'

        while i < len(lineas):
            l = lineas[i]
            if not l.strip():
                i += 1
            elif l.startswith('# '):
                if abierta:
                    sal.append('</section>')
                t = html.escape(l[2:].strip())
                sal.append(f'<section class="hoja" data-blk="{t}">\n<span class="hb">{t}</span>')
                abierta = True
                i += 1
            elif l.startswith('## ') or l.startswith('### '):
                nivel = 2 if l.startswith('## ') else 3
                sal.append(cabecera(nivel, l[nivel + 1:].strip()))
                i += 1
            elif l.startswith('!fig '):
                p = l[5:].split(' ', 1)
                sal.append(self.figura(p[0], p[1] if len(p) > 1 else ''))
                i += 1
            elif l.startswith('!caja '):
                sal.append(f'<div class="box"><h4>{self.linea(l[6:])}</h4>')
                caja = True
                i += 1
            elif l.startswith('!fin'):
                if not caja:
                    self.fallos.append('«!fin» sin caja abierta')
                sal.append('</div>')
                caja = False
                i += 1
            elif l.startswith('!nota '):
                sal.append(f'<p class="nota">{self.linea(l[6:])}</p>')
                i += 1
            elif l.startswith('!entrada '):
                sal.append(f'<p class="sm-lead">{self.linea(l[9:])}</p>')
                i += 1
            elif l.startswith('|'):
                g = [[c.strip() for c in f.strip().strip('|').split('|')] for f in bloque(lambda x: x.startswith('|'))]
                if len({len(f) for f in g}) != 1:
                    self.fallos.append(f'tabla con filas desiguales: {g[0]}')
                sal.append('<table class="sm-tab"><thead><tr>' + ''.join(f'<th>{self.linea(c)}</th>' for c in g[0]) +
                           '</tr></thead><tbody>' + ''.join('<tr>' + ''.join(f'<td>{self.linea(c)}</td>' for c in f) +
                                                            '</tr>' for f in g[1:]) + '</tbody></table>')
            elif l.startswith(': '):
                pares = [x[2:].split(' = ', 1) for x in bloque(lambda x: x.startswith(': '))]
                sal.append('<div class="box"><dl class="sm-ficha">' + ''.join(
                    f'<dt>{self.linea(a)}</dt><dd>{self.linea(b)}</dd>' for a, b in pares) + '</dl></div>')
            elif l.startswith('> '):
                pares = [x[2:].split(' = ', 1) for x in bloque(lambda x: x.startswith('> '))]
                sal.append('<ol class="lt">' + ''.join(
                    f'<li><b>{self.linea(a)}</b>{self.linea(b)}</li>' for a, b in pares) + '</ol>')
            elif l.startswith('- '):
                sal.append('<ul>' + ''.join(f'<li>{self.linea(x[2:])}</li>' for x in bloque(lambda x: x.startswith('- '))) + '</ul>')
            else:
                sal.append(f'<p>{self.linea(l)}</p>')
                i += 1
        if caja:
            self.fallos.append('hay una caja sin cerrar')
        if abierta:
            sal.append('</section>')
        estilo = re.search(r'<style>(.*?)</style>', self.origen, re.S)[1]
        return f'<style>{estilo}{ESTILO}</style>\n' + '\n'.join(sal) + '\n'


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('ids', nargs='*')
    ap.add_argument('--civ', default='sumer')
    ap.add_argument('--comprobar', action='store_true')
    ap.add_argument('--texto')
    ap.add_argument('--salida')
    ap.add_argument('--figuras', help='JSON con las imágenes de los textos reservados; sus archivos van en img/ junto a él')
    a = ap.parse_args()
    ruta_cat = os.path.join(RAIZ, 'catalog.json')
    datos = json.loads(leer(ruta_cat))
    catalogo = {x['id']: x for x in datos['items']}
    fotos = json.loads(leer(os.path.join(AQUI, 'fotos.json')))
    ia = json.loads(leer(os.path.join(AQUI, 'figuras_ia.json')))
    if a.texto:
        if not a.salida or os.path.realpath(a.salida).startswith(os.path.realpath(RAIZ) + os.sep):
            sys.exit('Los textos reservados se guardan fuera del repositorio, que es público: indica --salida.')
        reservadas = json.loads(leer(a.figuras)) if a.figuras else {}
        d = Documento(leer(a.texto), catalogo, fotos, a.civ, {**ia, **reservadas}, os.path.dirname(a.figuras or a.texto))
        if d.fallos:
            sys.exit('\n'.join(d.fallos))
        with open(a.salida, 'w', encoding='utf-8') as f:
            f.write(d.html)
        print(a.salida)
        return
    ids = a.ids or sorted(os.path.basename(f)[:-4] for f in glob.glob(os.path.join(AQUI, 'textos', '*.txt')))
    mal = False
    for i in ids:
        if i not in catalogo:
            sys.exit(f'{i} no está en catalog.json')
        d = Documento(leer(os.path.join(AQUI, 'textos', i + '.txt')), catalogo, fotos, a.civ, ia)
        ficha = catalogo[i]
        nuevo = dict(ficha, s=2)
        if 'resumen' in d.datos:
            nuevo['x'] = d.datos['resumen']
        if 'relacionados' in d.datos:
            nuevo['r'] = d.datos['relacionados'].split()
            d.fallos += [f'relacionado que no existe: {r}' for r in nuevo['r'] if r not in catalogo]
        palabras = len(re.sub(r'<[^>]+>', ' ', re.sub(r'<style>.*?</style>', '', d.html, flags=re.S)).split())
        print(f'{i}: {palabras} palabras, {len(d.figuras)} figuras' + (' · FALLOS: ' + '; '.join(d.fallos) if d.fallos else ''))
        destino = os.path.join(RAIZ, 'docs', i + '.html')
        if d.fallos:
            mal = True
        elif a.comprobar:
            if not os.path.exists(destino) or leer(destino) != d.html or nuevo != ficha:
                print('  sin construir o desactualizado')
                mal = True
        else:
            with open(destino, 'w', encoding='utf-8') as f:
                f.write(d.html)
            ficha.update(nuevo)
    if not a.comprobar and not mal:
        crudo = leer(ruta_cat)
        with open(ruta_cat, 'w', encoding='utf-8') as f:
            f.write(json.dumps(datos, ensure_ascii=False, separators=(',', ':')) + ('\n' if crudo.endswith('\n') else ''))
    sys.exit(1 if mal else 0)


if __name__ == '__main__':
    main()
