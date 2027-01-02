#!/usr/bin/env python3
"""Último paso: junta /tmp/fronteras/todo.json con los nombres y escribe tiempo/ (lo que descarga la web). Explicación en LEEME.md."""
import collections, glob, json, os
import shapely
from shapely.geometry.polygon import orient
from shapely.geometry import box, shape
from shapely.ops import unary_union
from construir import AQUI, RAIZ, T, filas, guarda, lugar

S = RAIZ + '/tiempo/'; TROZO = 420_000; QC = 500


def lee(n): return [l.rstrip('\n').split('|') for l in open(f'{AQUI}/{n}') if l.strip() and l[0] != '#']


def tierra():
    G = [shape(f['geometry']).buffer(0) for n in ('land', 'minor_islands') for f in json.load(open(f'{T}ne_10m_{n}.json'))['features']]; U = unary_union(G)
    def txt(g):
        g = [g] if g.geom_type == 'Polygon' else getattr(g, 'geoms', [])
        return [lugar([(round((x + 180) * QC), round((90 - y) * QC)) for x, y in r.coords[:-1]]) for p in g if p.geom_type == "Polygon" for p in [orient(p)] for r in [p.exterior, *p.interiors]]
    lejos = [p for p in U.simplify(.07).geoms if p.area > .015]; guarda(S + 'costa/lejos.json', txt(shapely.MultiPolygon(lejos)))
    U = U.simplify(.006); hay = []
    for x in range(12):
        for y in range(6):
            # cada celda se pasa un poco de su borde para que no se vea la junta
            c = shapely.intersection(U, box(-180 + 30 * x - .02, 60 - 30 * y - .02, -150 + 30 * x + .02, 90 - 30 * y + .02))
            if not c.is_empty: guarda(f'{S}costa/{x}_{y}.json', txt(c)); hay.append(f'{x}_{y}')
    return hay


def indice():
    ids = json.load(open(T + 'ids.json')); ES = {a: b for a, b in lee('nombres.txt')}; wd = json.load(open(AQUI + '/wikidata.json'))
    fi = {}
    for a, b in lee('fichas.txt'): n, _, d = a.partition('@'); fi[n] = [b, int(d)] if d else b
    P = json.load(open(RAIZ + '/paises.json')); fil = {}
    for f in filas(): p = f['properties']; fil.setdefault(p['Name'], []).append((p['FromYear'], p['ToYear'], round(p['Area']), p['Wikidata'] or ''))
    malos = [n for n in [*ES, *fi] if n not in ids] + [b for b in (v if isinstance(v, str) else v[0] for v in fi.values()) if b != '-' and b not in P]
    if malos: raise SystemExit(f'No existen: {malos}')
    E = []
    for n in sorted(ids, key=ids.get):
        es = ES.get(n) or wd.get(fil[n][0][3], ''); es = es[:1].upper() + es[1:]
        if not es: raise SystemExit(f'Sin nombre en español: {n}')
        r = []
        for a, b, k, _ in sorted(fil[n]):
            if r and r[-1][1] >= a - 1 and abs(r[-1][2] - k) <= max(1, k * .002): r[-1][1] = b
            else: r.append([a, b, k])
        o = [es, n, [v for q in r for v in q]]; k = fi.get(n, es if es in P else '-')
        if k != '-': o.append(k)
        E.append(o)
    return E


def colores(D, n):
    """Un tono (0 a 11) por país, siempre el mismo, lo más distinto posible de los de todos los que llegan a ser sus vecinos."""
    V = [collections.Counter() for _ in range(n)]
    for _, _, R, _ in D:
        d = {}
        for e, r in R.items():
            for a in {k if k >= 0 else ~k for q in r for k in q}: d.setdefault(a, []).append(int(e))
        for u in {tuple(sorted(p)) for p in d.values() if len(p) == 2}: V[u[0]][u[1]] += 1; V[u[1]][u[0]] += 1
    c = [-1] * n; uso = [0] * 12
    for e in sorted(range(n), key=lambda e: -sum(V[e].values())):
        def coste(t): return sum(w * {0: 12, 1: 5, 2: 1}.get(min((t - c[v]) % 12, (c[v] - t) % 12), 0) for v, w in V[e].items() if c[v] >= 0) + uso[t] * .01
        c[e] = min(range(12), key=coste); uso[c[e]] += 1
    return c


if __name__ == '__main__':
    os.makedirs(S + 'costa', exist_ok=True)
    for f in glob.glob(S + '**/*.json', recursive=True): os.remove(f)
    D = json.load(open(T + 'todo.json')); E = indice(); C = colores(D, len(E)); costa = tierra(); Y = [d[0] for d in D]; tr = []; i = 0
    while i < len(D):
        A = {}; tam = 0; an = {}; dif = []; i0 = i; nom = lambda t: A.setdefault(t, len(A))
        while i < len(D) and (i == i0 or tam < TROZO):
            _, txt, R, _ = D[i]; n0 = len(A); g = [nom(t) for t in txt]
            tam += sum(len(t) + 3 for t in list(A)[n0:])
            R = {k: [[g[a] if a >= 0 else ~g[~a] for a in r] for r in v] for k, v in R.items()}
            d = {k: v for k, v in R.items() if an.get(k) != v}; d.update({k: 0 for k in an if k not in R}); dif.append(d); tam += len(json.dumps(d, separators=(',', ':'))); an = R; i += 1
        guarda(f'{S}{len(tr)}.json', {'a': list(A), 'd': dif}); tr.append(i0)
    guarda(S + 'indice.json', {'y': Y, 'fin': 2024, 't': tr, 'e': E, 'c': C, 'costa': costa})
    print(len(Y), 'mapas,', len(tr), 'trozos,', len(E), 'países')
