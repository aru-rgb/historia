#!/usr/bin/env python3
"""Fronteras año por año de «Países en el tiempo». Lee Cliopatria y escribe tiempo/. Explicación en LEEME.md.

  python3 construir.py prueba 1600     un solo año, a /tmp/fronteras/prueba.json
  python3 construir.py                 todo (unos minutos)
"""
import hashlib, json, os, sys, collections
from multiprocessing import Pool
import numba as nb
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from arcos import arcos
from relieve import R, W, H, NORTE, T, pinta

AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.dirname(os.path.dirname(AQUI))
Q = 250                 # las coordenadas se guardan en 1/250 de grado
COSTA = 6               # celdas (0,24 grados) en las que se corrige la costa de la fuente
R1, R2 = .08, .18       # hasta R1 la frontera se pega al río o a la divisoria; de R1 a R2, en parte


def filas():
    F = json.load(open(T + 'c.geojson'))['features']
    return [f for f in F if f['properties']['Type'] == 'POLITY' and f['properties']['Name'][0] != '(' and f['geometry']]


def prepara():
    b = np.load(T + 'base.npz')['tierra']
    g = {}
    g['tierra'] = b
    g['dmar'] = nd.distance_transform_cdt(b, 'chessboard').astype(np.int16)      # de la tierra al mar
    g['dtierra'] = nd.distance_transform_cdt(~b, 'chessboard').astype(np.int16)  # del mar a la tierra
    comp, n = nd.label(b, np.ones((3, 3))); tam = np.bincount(comp.ravel()); tam[0] = 0
    g['isla'] = (tam[comp] < 400) & b; g['comp'] = comp.astype(np.int32); g['tam'] = tam
    z = np.load(T + 'rasgos.npz'); P = np.concatenate([z['rios'], z['crestas']]); lo, la = np.radians(P[:, 0]), np.radians(P[:, 1]); c = np.cos(la)
    g['rasgos'] = P; g['arbol'] = cKDTree(np.stack([c * np.cos(lo), c * np.sin(lo), np.sin(la)], 1))
    return g


@nb.njit(cache=True)
def crece(L, zona, pasos):
    """Extiende las etiquetas a las celdas vacías de la zona, celda a celda."""
    H, W = L.shape; f = []
    for y in range(1, H - 1):
        for x in range(1, W - 1):
            if zona[y, x] and L[y, x] == 0 and (L[y - 1, x] > 0 or L[y + 1, x] > 0 or L[y, x - 1] > 0 or L[y, x + 1] > 0): f.append((y, x))
    for _ in range(pasos):
        n = []
        for y, x in f:
            if L[y, x]: continue
            for a, b in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if L[a, b] > 0: n.append((y, x, L[a, b])); break
        f = []
        for y, x, v in n: L[y, x] = v
        for y, x, v in n:
            for a, b in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 < a < H - 1 and 0 < b < W - 1 and zona[a, b] and L[a, b] == 0: f.append((a, b))
    return L


def etiquetas(V):
    """V: filas vivas, [(id, geometría, área)]. Devuelve la rejilla con el país de cada celda."""
    L = np.zeros((H, W), np.int32)
    for i, g, a in sorted(V, key=lambda v: -v[2]):
        for q in (g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]):
            A = np.array(q[0])[:, :2]; x0, y0 = ((A[:, 0].min() + 180) / R, (NORTE - A[:, 1].max()) / R); x1, y1 = ((A[:, 0].max() + 180) / R, (NORTE - A[:, 1].min()) / R)
            x0, y0, x1, y1 = max(0, int(x0) - 1), max(0, int(y0) - 1), min(W, int(x1) + 2), min(H, int(y1) + 2)
            if x1 <= x0 or y1 <= y0: continue
            im = Image.new("1", (x1 - x0, y1 - y0)); d = ImageDraw.Draw(im)
            for k, r in enumerate(q):
                if len(r) > 2: d.polygon([((p[0] + 180) / R - .5 - x0, (NORTE - p[1]) / R - .5 - y0) for p in r], fill=0 if k else 1)
            L[y0:y1, x0:x1][np.asarray(im)] = i
    b = G['tierra']; bruto = L.copy(); L[~b] = 0
    # islas pequeñas que la fuente dibuja algo desplazadas
    nueva = np.zeros(G['comp'].max() + 1, bool); nueva[np.unique(G['comp'][G['isla']])] = True; nueva[np.unique(G['comp'][(L > 0)])] = False
    obj = nueva[G['comp']] & b
    if obj.any():
        mx = nd.maximum_filter(bruto, 7); L[obj] = mx[obj]
    crece(L, b & (G['dmar'] <= COSTA), 4)
    # huecos pequeños entre un país y el mar (o dentro de él): son desajustes de la fuente, no tierra de nadie
    hueco, n = nd.label(b & (L == 0)); t = np.bincount(hueco.ravel(), minlength=n + 1); t[0] = 0; peq = (t > 0) & (t < 160)
    Z = np.where(peq[hueco], hueco, 0); yx = np.nonzero(Z); mn = np.full(n + 1, 1 << 30); mx = np.zeros(n + 1, int)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        v = L[np.clip(yx[0] + dy, 0, H - 1), np.clip(yx[1] + dx, 0, W - 1)]; k = v > 0; np.minimum.at(mn, Z[yx][k], v[k]); np.maximum.at(mx, Z[yx][k], v[k])
    uno = (mn == mx) & peq; L[yx] = np.where(uno[Z[yx]], mx[Z[yx]], L[yx])
    # islotes que la fuente no dibuja: van con la costa más cercana, si está a menos de 0,28 grados
    con = np.zeros(len(G['tam']), bool); con[np.unique(G['comp'][L > 0])] = True; obj = ~con[G['comp']] & b & (G['tam'][G['comp']] < 60); S = L.copy()
    for r in (5, 9, 15):
        if obj.any(): mx = nd.maximum_filter(S, r); L[obj & (L == 0)] = mx[obj & (L == 0)]
    # franja de mar: la web la recorta con la línea de costa exacta
    L[b & (L == 0)] = -1; crece2(L, ~b & (G['dtierra'] <= COSTA), COSTA); L[L < 0] = 0
    return L


@nb.njit(cache=True)
def crece2(L, zona, pasos):
    H, W = L.shape; f = []
    for y in range(1, H - 1):
        for x in range(1, W - 1):
            if zona[y, x] and (L[y - 1, x] or L[y + 1, x] or L[y, x - 1] or L[y, x + 1]): f.append((y, x))
    for _ in range(pasos):
        n = []
        for y, x in f:
            if L[y, x]: continue
            for a, b in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if L[a, b]: n.append((y, x, L[a, b])); break
        f = []
        for y, x, v in n: L[y, x] = v
        for y, x, v in n:
            for a, b in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 < a < H - 1 and 0 < b < W - 1 and zona[a, b] and L[a, b] == 0: f.append((a, b))


@nb.njit(cache=True)
def dp(P, tol):
    n = len(P); k = np.zeros(n, np.bool_); k[0] = k[-1] = True; S = [(0, n - 1)]
    while S:
        a, b = S.pop()
        if b - a < 2: continue
        dx, dy = P[b, 0] - P[a, 0], P[b, 1] - P[a, 1]; l = dx * dx + dy * dy; m = -1.; j = a
        for i in range(a + 1, b):
            px, py = P[i, 0] - P[a, 0], P[i, 1] - P[a, 1]
            if l > 0: t = max(0., min(1., (px * dx + py * dy) / l)); px -= t * dx; py -= t * dy
            e = px * px + py * py
            if e > m: m = e; j = i
        if m > tol * tol: k[j] = True; S.append((a, j)); S.append((j, b))
    return k


def ajusta(p):
    """Un arco de la rejilla, en grados: se alisan los escalones y se acerca al río o a la divisoria que lleva al lado."""
    gx = np.clip(p[:, 0], 0, W - 1); gy = np.clip(p[:, 1], 0, H - 1); mar = ~G['tierra'][gy, gx] & (G['dtierra'][gy, gx] > 1)
    A = np.stack([p[:, 0] * R - 180, NORTE - p[:, 1] * R], 1).astype(float); cer = (p[0] == p[-1]).all()
    if mar.all(): return A[dp(A, .07)]
    n = len(A); s = min(3.2, n / 14)
    if cer: B = nd.gaussian_filter1d(A[:-1], s, axis=0, mode='wrap'); B = np.concatenate([B, B[:1]])
    else:
        # extremos fijos: se alisa la separación respecto a la recta que los une
        t = np.linspace(0, 1, n)[:, None]; r = A[0] + (A[-1] - A[0]) * t; D = A - r; E = np.concatenate([-D[::-1][:-1], D, -D[::-1][1:]]); B = r + nd.gaussian_filter1d(E, s, axis=0)[n - 1:2 * n - 1]
    lo, la = np.radians(B[:, 0]), np.radians(B[:, 1]); c = np.cos(la)
    d, j = G['arbol'].query(np.stack([c * np.cos(lo), c * np.sin(lo), np.sin(la)], 1), k=24, distance_upper_bound=np.radians(R2))
    ok = np.isfinite(d); j = np.where(ok, j, 0); d = np.degrees(np.where(ok, d, 9)); F = G['rasgos'][j]
    if n > 8:
        t = np.gradient(nd.gaussian_filter1d(B, 2, axis=0, mode='nearest'), axis=0); t[:, 0] *= c; u = F[..., 2:].copy(); u[..., 0] *= c[:, None]
        al = np.abs((u * t[:, None]).sum(-1)) / (np.linalg.norm(u, axis=-1) * np.linalg.norm(t, axis=-1)[:, None] + 1e-12)
        d2 = np.where(al > .7, d, 9); 
        if not cer: d2[[0, -1]] = d[[0, -1]]
        d = d2
    m = d.argmin(1); k = np.arange(n); d = d[k, m]; f = F[k, m, :2]
    w = np.clip((R2 - d) / (R2 - R1), 0, 1); w[(d > R2)] = 0; D = (f - B) * w[:, None]
    if n > 8:
        e0, e1 = D[0].copy(), D[-1].copy(); M = nd.gaussian_filter1d((w > 0).astype(float), 1.5, mode='wrap' if cer else 'nearest'); D = nd.gaussian_filter1d(D, 1.2, axis=0, mode='wrap' if cer else 'nearest')
        if not cer: D[0], D[-1] = e0, e1
        else: D[-1] = D[0]
    B = B + D
    return B[dp(B, .009)]


def lugar(p):  # texto compacto: diferencias en zigzag, 5 bits por letra (como las polilíneas de Google)
    o = []; x = y = 0
    for a, b in p:
        for v in (a - x, b - y):
            v = (v << 1) ^ (v >> 31)
            while v >= 32: o.append(chr((32 | (v & 31)) + 63)); v >>= 5
            o.append(chr(v + 63))
        x, y = a, b
    return ''.join(o)


def anillos(A):
    """Une los arcos que rodean a cada país. A: [(izquierda, derecha, inicio, fin)]; los arcos al revés van como ~k."""
    D = collections.defaultdict(list)
    for k, (i, d, a, b) in enumerate(A):
        if i: D[i].append((~k, b, a))
        if d: D[d].append((k, a, b))
    O = {}
    for e, L in D.items():
        ini = collections.defaultdict(list)
        for t in L: ini[t[1]].append(t)
        usa = set(); O[e] = []
        for t in L:
            if t[0] in usa: continue
            r = []; q = t
            while q and q[0] not in usa:
                usa.add(q[0]); r.append(q[0])
                if q[2] == t[1]: break
                q = next((u for u in ini[q[2]] if u[0] not in usa), None)
            O[e].append(r)
    return O


MEMO = {}


def periodo(y):
    V = [(IDS[f['properties']['Name']] + 1, f['geometry'], f['properties']['Area']) for f in FILAS if f['properties']['FromYear'] <= y <= f['properties']['ToYear']]
    if not V: return y, [], {}, []
    L = etiquetas(V); A = arcos(L); txt = []; M = []
    for p, i, d in A:
        k = hashlib.md5(p.tobytes()).digest()
        if k not in MEMO: MEMO[k] = lugar(np.rint(ajusta(p) * Q).astype(int).tolist())
        txt.append(MEMO[k]); M.append((i, d, tuple(p[0]), tuple(p[-1])))
    vis = set(np.unique(L).tolist())
    return y, txt, {int(e) - 1: r for e, r in anillos(M).items()}, [v[0] - 1 for v in V if v[0] not in vis]


def arranca():
    global G, FILAS, IDS
    G = prepara(); FILAS = filas(); IDS = {n: i for i, n in enumerate(sorted({f['properties']['Name'] for f in FILAS}, key=lambda n: (min(f['properties']['FromYear'] for f in FILAS if f['properties']['Name'] == n), n)))} if not os.path.exists(T + 'ids.json') else json.load(open(T + 'ids.json'))


def guarda(nombre, o):
    json.dump(o, open(nombre, 'w'), ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    FILAS = filas(); ini = {}
    for f in FILAS: p = f['properties']; ini[p['Name']] = min(ini.get(p['Name'], 9999), p['FromYear'])
    guarda(T + 'ids.json', {n: i for i, n in enumerate(sorted(ini, key=lambda n: (ini[n], n)))})
    if sys.argv[1:2] == ['prueba']:
        arranca()
        for y in map(int, sys.argv[2:]): r = periodo(y); guarda(f'{T}p{y}.json', r); print(y, len(r[1]), 'arcos', sum(map(len, r[1])), 'letras; tapados', r[3])
        sys.exit()
    Y = sorted({f['properties']['FromYear'] for f in FILAS} | {f['properties']['ToYear'] + 1 for f in FILAS}); Y = [y for y in Y if y < 2025]
    with Pool(int(os.environ.get('N', 4)), arranca) as P:
        X = []
        for i, r in enumerate(P.imap(periodo, Y, chunksize=6), 1):
            X.append(r)
            if i % 50 == 0: print(i, '/', len(Y), flush=True)
    guarda(T + 'todo.json', X)
