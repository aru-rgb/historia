"""Enciclopedias (Militar, Política, Arquitectura, Economía, Religión, Ciencia y Sociedad): crea el borrador de un documento con la plantilla de su categoría y
comprueba los datos. Las categorías y las plantillas están en <enciclopedia>.json; el mapa de
geopolítica, en geopolitica.json. Uso en LEEME.md."""
import argparse, html, json, os, re, sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ZONAS = set('EOFCIASPNMUG')
OBLIGATORIOS = ('id', 'k', 't', 'x', 'civ', 'y', 'f')
ENCICLOPEDIAS = {'militar': ('mil', 14), 'politica': ('pol', 12),
                 'arquitectura': ('arq', 12), 'economia': ('eco', 12), 'religion': ('rel', 11),
                 'ciencia': ('cie', 11), 'sociedad': ('soc', 12)}  # prefijo de los ids y número de categorías


def leer(nombre):
    with open(os.path.join(RAIZ, nombre), encoding='utf-8') as f:
        return json.load(f)


def apartados(datos, cat):
    return datos['comun']['ini'] + cat['p'] + datos['comun']['fin']


def nuevo(datos, args):
    cat = next((c for c in datos['cats'] if c['k'] == args.categoria), None)
    if not cat:
        sys.exit(f"No existe la categoría «{args.categoria}». Son: {', '.join(c['k'] for c in datos['cats'])}")
    if os.path.exists(args.salida):
        sys.exit(f'Ya existe {args.salida}: no se sobrescribe.')
    if os.path.realpath(args.salida).startswith(os.path.realpath(RAIZ) + os.sep):
        sys.exit('El repositorio es público: guarda el borrador fuera de él (ver LEEME.md).')
    e = html.escape
    filas = ''.join(f'<tr><th>{e(c)}</th><td></td></tr>\n' for c in cat['f'])
    partes = [f'<!-- {e(cat["n"])} · {e(args.titulo)}. Borra los apartados sin fuentes y todas las guías. -->']
    for i, (titulo, guia) in enumerate(apartados(datos, cat)):
        cuerpo = f'<table>\n{filas}</table>\n' if i == 0 else ''
        partes.append(f'<section class="hoja" data-blk="{e(cat["n"])}">\n<h2>{e(titulo)}</h2>\n'
                      f'<!-- GUÍA: {e(guia)} -->\n{cuerpo}<p></p>\n</section>')
    with open(args.salida, 'w', encoding='utf-8') as f:
        f.write('\n'.join(partes) + '\n')
    print(f'{args.salida}: {len(partes) - 1} apartados')


def puntos(g):
    """Todos los puntos [lon, lat] de la geometría de un elemento."""
    series = [g.get('a', []), g.get('l', [])] + g.get('ls', [])
    pares = [s[i:i + 2] for s in series for i in range(0, len(s), 2)]
    return pares + g.get('ps', []) + ([g['p']] if 'p' in g else [])


def comprobar_mapa():
    geo = leer('geopolitica.json')
    ids = {x['id'] for x in leer('catalog.json')['items']}
    capas = {c['k'] for c in geo['capas']}
    precision = {p['k'] for p in geo['precision']}
    fallos = [] if len(capas) == 12 else [f'Mapa: tiene que haber 12 capas y hay {len(capas)}']
    for caso in geo['casos']:
        vistos = set()
        pasos = [p['y'] for p in caso['pasos']]
        for antes, despues in zip(pasos, pasos[1:]):
            if antes[1] != despues[0]:
                fallos.append(f"Mapa {caso['id']}: hueco entre las etapas {antes} y {despues}")
        for e in caso['el']:
            quien = f"Mapa {caso['id']}, {e['id']}"
            if e['id'] in vistos:
                fallos.append(f'{quien}: id repetido')
            vistos.add(e['id'])
            if not e['k'] or not set(e['k']) <= capas:
                fallos.append(f'{quien}: capa desconocida')
            if e['p'] not in precision:
                fallos.append(f'{quien}: precisión desconocida')
            if (e['p'] == 'desc') == ('g' in e):
                fallos.append(f'{quien}: lo desconocido no lleva geometría, y todo lo demás sí')
            if not e.get('fu'):
                fallos.append(f'{quien}: falta la fuente')
            if e['y'][0] > e['y'][1] or e['y'][1] < pasos[0][0] or e['y'][0] > pasos[-1][1]:
                fallos.append(f'{quien}: años fuera de las etapas')
            for r in e.get('r', []):
                if r not in ids:
                    fallos.append(f'{quien}: «{r}» no está en catalog.json')
            for q in puntos(e.get('g', {})):
                if len(q) != 2 or not (-180 <= q[0] <= 180 and -90 <= q[1] <= 90):
                    fallos.append(f'{quien}: coordenada imposible {q} (se escribe [longitud, latitud])')
    return fallos


def comprobar(datos, args):
    prefijo, total = ENCICLOPEDIAS[args.enciclopedia]
    fallos = comprobar_mapa() if args.enciclopedia == 'politica' else []
    catalogo = leer('catalog.json')
    ids = {x['id'] for x in catalogo['items']}
    claves = [c['k'] for c in datos['cats']]
    if len(claves) != total or len(set(claves)) != total:
        fallos.append(f'Tiene que haber {total} categorías distintas y hay {len(set(claves))}')
    en_grupos = [k for g in datos['grupos'] for k in g['k']]
    if sorted(en_grupos) != sorted(claves):
        fallos.append('Cada categoría tiene que estar en un grupo del índice, y solo en uno')
    for c in datos['cats']:
        if not os.path.exists(os.path.join(RAIZ, c['im'])):
            fallos.append(f"{c['k']}: falta la imagen {c['im']}")
        titulos = [a[0] for a in apartados(datos, c)]
        if len(set(titulos)) != len(titulos):
            fallos.append(f"{c['k']}: apartados repetidos")
    vistos = set()
    for d in datos['docs']:
        quien = d.get('id', '(sin id)')
        faltan = [k for k in OBLIGATORIOS if not d.get(k)]
        if faltan:
            fallos.append(f"{quien}: falta {', '.join(faltan)}")
            continue
        if quien in vistos or quien in ids:
            fallos.append(f'{quien}: el id ya se usa')
        vistos.add(quien)
        if not re.fullmatch(prefijo + r'-[a-z0-9-]+', quien):
            fallos.append(f'{quien}: el id debe empezar por {prefijo}- y llevar solo minúsculas, números y guiones')
        if d['k'] not in claves:
            fallos.append(f"{quien}: categoría desconocida «{d['k']}»")
        for r in d['civ'] + d.get('ref', []):
            if r not in ids:
                fallos.append(f'{quien}: «{r}» no está en catalog.json')
        if not set(d.get('z', '')) <= ZONAS:
            fallos.append(f"{quien}: zona desconocida «{d['z']}»")
        if len(d['y']) != 2 or d['y'][0] > d['y'][1]:
            fallos.append(f"{quien}: años mal ordenados {d['y']}")
    if fallos:
        sys.exit('\n'.join(fallos))
    print(f"Correcto: {len(claves)} categorías y {len(datos['docs'])} documentos")


p = argparse.ArgumentParser(description=__doc__)
p.add_argument('enciclopedia', choices=ENCICLOPEDIAS)
s = p.add_subparsers(dest='orden', required=True)
n = s.add_parser('nuevo', help='crea el borrador de un documento')
n.add_argument('categoria')
n.add_argument('titulo')
n.add_argument('salida', help='archivo .html fuera del repositorio')
n.set_defaults(f=nuevo)
s.add_parser('comprobar', help='revisa los datos').set_defaults(f=comprobar)
a = p.parse_args()
a.f(leer(a.enciclopedia + '.json'), a)
