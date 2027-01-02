#!/usr/bin/env python3
"""Fondo pergamino de los tres mapas (#mapa, #mapa/batallas, #mapa/paises).

Lee tiles/ (Natural Earth, dominio público; lo siguen usando los juegos) y escribe tiles-p/
con los mismos nombres. No cambia ninguna forma: solo colorea el relieve, el agua y la costa.

  python3 herramientas/mapas/pergamino.py              todas las teselas (unos minutos)
  python3 herramientas/mapas/pergamino.py 4b/9_2 ...   solo esas

Necesita Pillow y numpy.
"""
import os, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageFilter as F, ImageOps

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
S, D = R + '/tiles/', R + '/tiles-p/'
PAD = 64  # margen tomado de las teselas vecinas para que no se noten las uniones
TIERRA, MAR = ['#cfb07a', '#e0c897', '#efdfb9'], ['#a9a987', '#b7b592', '#c3bf9d']
RIO, COSTA = '#8f8d6b', '#5b3d1e'


def hx(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)


def rampa(t, cs):
    t = np.clip(t, 0, 1) * (len(cs) - 1)
    c = np.array([hx(x) for x in cs])
    return np.stack([np.interp(t, range(len(cs)), c[:, i]) for i in range(3)], -1).astype(np.float32)


def fil(m, *fs):
    im = Image.fromarray((np.clip(m, 0, 1) * 255).astype('uint8'))
    for f in fs: im = im.filter(f)
    return np.asarray(im, np.float32) / 255


def colorea(im, e=1):
    """e = aumento respecto al nivel 3: el relieve y los ríos salen más gruesos al ampliar."""
    a = np.asarray(im, np.float32)
    L = (a @ np.array([.3, .59, .11], np.float32)) / 255
    agua = np.clip((a[..., 2] - a[..., 0] - 26) / 26, 0, 1)
    k = {1: 5, 2: 9, 4: 15}[e]
    mar = fil(agua, F.MinFilter(k), F.MaxFilter(k))      # sin los ríos
    det = L - fil(L, F.BoxBlur(22 * e))                  # relieve
    b = fil(mar, F.GaussianBlur(1.1))
    costa = np.clip(4 * b * (1 - b), 0, 1) ** 2 * .8
    orilla = (1 - fil(mar, F.GaussianBlur(11))) * .75
    rio = np.clip(agua - mar, 0, 1) * .8
    o = rampa((L - .55) / .42, TIERRA) * (1 + {1: 1.7, 2: 1.35, 4: 1.1}[e] * det[..., None])
    o += (hx(RIO) - o) * rio[..., None]
    m = rampa((L - .5) / .3, MAR) - hx('#40381f') * orilla[..., None]
    o += (m - o) * mar[..., None]
    o += (hx(COSTA) - o) * costa[..., None]
    return Image.fromarray(np.clip(o, 0, 255).astype('uint8'))


def nivel(d): return int(d[0])


def abre(d, x, y):
    """La tesela, o el trozo del nivel anterior si en ese nivel no existe."""
    n = nivel(d); x %= 2 ** (n + 1) if n < 4 else 2 ** n
    p = f'{S}{d}/{x}_{y}.webp'
    if os.path.exists(p): return Image.open(p).convert('RGB')
    T = 2048
    ds, ts = ('4b', 2048) if n == 5 else ('3', 1024)
    f = 16 / 2 ** n  # los niveles 3 y 4 tienen 16 columnas; el 5, 32
    px, py = int(x * f), int(y * f); im = abre(ds, px, py)
    a, b, l = (x * f - px) * ts, (y * f - py) * ts, ts * f
    return im.crop((int(a), int(b), int(a + l), int(b + l))).resize((T, T), Image.BICUBIC)


def tesela(k):
    if k == 'base':
        colorea(Image.open(S + 'base.jpg').convert('RGB')).save(D + 'base.jpg', quality=90, optimize=True); return k
    d, xy = k.split('/'); x, y = map(int, xy.split('_')); n = nivel(d)
    filas = 2 ** n if n < 4 else 2 ** (n - 1)
    c = abre(d, x, y); T = c.width
    b = Image.new('RGB', (T + 2 * PAD,) * 2)
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            v = c if not (i or j) else abre(d, x + i, y + j) if 0 <= y + j < filas else ImageOps.flip(abre(d, x + i, y))
            q = (T - PAD if i < 0 else 0, T - PAD if j < 0 else 0, T if i < 1 else PAD, T if j < 1 else PAD)
            b.paste(v.crop(q), (0 if i < 0 else PAD + i * T, 0 if j < 0 else PAD + j * T))
    o = colorea(b, {4: 2, 5: 4}.get(n, 1)).crop((PAD, PAD, PAD + T, PAD + T))
    os.makedirs(D + d, exist_ok=True); o.save(f'{D}{d}/{x}_{y}.webp', quality=78, method=4); return k


if __name__ == '__main__':
    os.makedirs(D, exist_ok=True)
    K = sys.argv[1:] or ['base'] + [f'{d}/{f[:-5]}' for d in ('5b', '4b', '3', '2', '1', '0') for f in sorted(os.listdir(S + d))]
    with Pool() as p:
        for i, k in enumerate(p.imap_unordered(tesela, K), 1):
            if i % 50 == 0 or i == len(K): print(i, '/', len(K), flush=True)
