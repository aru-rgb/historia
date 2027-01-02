"""Ríos y divisorias de aguas a los que se ajustan las fronteras, y rejilla de tierra. Deja /tmp/fronteras/{base.npz,rasgos.npy}.
Datos: Natural Earth 1:10m (dominio público) y Terrain Tiles (Mapzen/AWS Open Data)."""
import heapq, json, os
import numba as nb
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from arcos import arcos

T = os.environ.get('FRONTERAS', '/tmp/fronteras') + '/'
R = .04; W, H, NORTE = 9000, 3600, 84.    # rejilla de 0,04 grados, de 84 N a 60 S
S = 8192


def pinta(g, im=None, v=1):
    im = im or Image.new('L', (W, H))
    d = ImageDraw.Draw(im)
    for q in (g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]):
        for k, r in enumerate(q):
            if len(r) > 2: d.polygon([((a[0] + 180) / R - .5, (NORTE - a[1]) / R - .5) for a in r], fill=0 if k else v)
    return im


@nb.njit(cache=True)
def cuencas(z, mar, umbral):
    """Inunda desde el mar hacia arriba (sin dejar pozos), acumula el agua y da a cada celda el tramo de río al que va."""
    H, W = z.shape; n = H * W; to = np.full(n, -1, np.int32); vis = np.zeros(n, np.uint8); orden = np.empty(n, np.int32); m = 0
    q = [(np.float32(0), np.int32(0))]; q.pop()
    for k in range(n):
        if mar.flat[k]:
            vis[k] = 1; y, x = k // W, k % W
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    yy, xx = y + dy, (x + dx) % W
                    if 0 <= yy < H and not mar[yy, xx]: heapq.heappush(q, (np.float32(-9999), np.int32(k))); break
                else: continue
                break
    while q:
        h, k = heapq.heappop(q); y, x = k // W, k % W
        if not mar.flat[k]: orden[m] = k; m += 1
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                yy, xx = y + dy, (x + dx) % W
                if yy < 0 or yy >= H: continue
                j = yy * W + xx
                if vis[j]: continue
                vis[j] = 1; to[j] = k; heapq.heappush(q, (max(h, z[yy, xx]), np.int32(j)))
    A = np.ones(n, np.float32)
    for i in range(m - 1, -1, -1):
        k = orden[i]
        if to[k] >= 0: A[to[k]] += A[k]
    ent = np.zeros(n, np.uint8)
    for i in range(m):
        k = orden[i]
        if A[k] >= umbral and to[k] >= 0 and ent[to[k]] < 200: ent[to[k]] += 1
    lab = np.zeros(n, np.int32); c = 0
    for i in range(m):
        k = orden[i]; t = to[k]
        if A[k] >= umbral:
            if t < 0 or mar.flat[t] or ent[t] > 1: c += 1; lab[k] = c
            else: lab[k] = lab[t]
        elif t >= 0 and not mar.flat[t]: lab[k] = lab[t]
    return lab.reshape(H, W)


def densa(P, paso=.01):
    o = []
    for p in P:
        d = np.hypot(*np.diff(p, axis=0).T); s = np.concatenate([[0], np.cumsum(d)])
        if s[-1] == 0: continue
        t = np.linspace(0, s[-1], max(2, int(s[-1] / paso))); o.append(np.stack([np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])], 1))
    return np.concatenate([np.concatenate([q, np.gradient(q, axis=0)], 1) for q in o]).astype(np.float32)  # lon, lat y dirección


if __name__ == '__main__':
    tierra = Image.new('L', (W, H))
    for f in ('land', 'minor_islands'):
        for x in json.load(open(f'{T}ne_10m_{f}.json'))['features']:
            for q in (x['geometry']['coordinates'] if x['geometry']['type'] == 'MultiPolygon' else [x['geometry']['coordinates']]):
                xs = [a[0] for a in q[0]]
                pinta({'type': 'Polygon', 'coordinates': q}, tierra)
    tierra = np.asarray(tierra) > 0
    a = np.zeros((S, S), np.float32)
    for x in range(32):
        for y in range(32):
            t = np.asarray(Image.open(f'{T}dem/{x}_{y}.png').convert('RGB'), np.float32); a[y * 256:y * 256 + 256, x * 256:x * 256 + 256] = t[..., 0] * 256 + t[..., 1] + t[..., 2] / 256 - 32768
    lat = NORTE - (np.arange(H) + .5) * R; m = (1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * S
    Y, X = np.meshgrid(m - .5, (np.arange(W) + .5) / W * S - .5, indexing='ij')
    z = nd.map_coordinates(nd.gaussian_filter(a, .8), [Y, X], order=1, mode='nearest').astype(np.float32); del a, X, Y
    desnivel = nd.maximum_filter(z, 11) - nd.minimum_filter(z, 11)
    lab = cuencas(z, ~tierra, 500.)
    C = []
    for p, i, d in arcos(lab):
        if not i or not d: continue
        p = p.astype(float)
        u = desnivel[np.clip(p[:, 1].astype(int), 0, H - 1), np.clip(p[:, 0].astype(int), 0, W - 1)]
        if len(p) < 8 or np.median(u) < 600: continue
        q = nd.gaussian_filter1d(p, 2, axis=0, mode='nearest'); q[0], q[-1] = p[0], p[-1]
        C.append(np.stack([q[:, 0] * R - 180, NORTE - q[:, 1] * R], 1))
    G = []
    for f in json.load(open(T + 'ne_10m_rivers_lake_centerlines.json'))['features']:
        if f['geometry'] and (f['properties'].get('scalerank') or 9) <= 7:
            g = f['geometry']; G += [np.array(l)[:, :2] for l in (g['coordinates'] if g['type'] == 'MultiLineString' else [g['coordinates']])]
    print('divisorias', len(C), 'rios', len(G))
    c, r = densa(C), densa(G); np.savez(T + 'rasgos.npz', crestas=c, rios=r); np.savez_compressed(T + 'base.npz', tierra=tierra)
    im = Image.fromarray(np.clip(desnivel / 10, 0, 255).astype('uint8')[700:1300, 4200:5400]).resize((2400, 1200)).convert('RGB'); px = im.load()
    for P, col in ((c, (255, 60, 60)), (r, (80, 140, 255))):
        x = ((P[:, 0] + 180) / R - 4200) * 2; y = ((NORTE - P[:, 1]) / R - 700) * 2
        for i, j in zip(x, y):
            if 0 <= i < 2399 and 0 <= j < 1199: px[int(i), int(j)] = col
    im.save(T + 'ver.png')
