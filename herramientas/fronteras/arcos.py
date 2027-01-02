"""Rejilla de etiquetas -> líneas entre etiquetas (arcos). Dos vecinos comparten siempre la misma línea, así que no quedan huecos ni solapes."""
import numba as nb
import numpy as np


@nb.njit(cache=True)
def _traza(L):
    H, W = L.shape
    # h[y,x]: lado entre (y,x) y (y,x+1); v[y,x]: lado entre (y,x) y (y+1,x)
    h = np.zeros((H + 1, W + 1), np.uint8); v = np.zeros((H + 1, W + 1), np.uint8)
    for y in range(H + 1):
        for x in range(W + 1):
            if x < W and (L[y - 1, x] if y > 0 else 0) != (L[y, x] if y < H else 0): h[y, x] = 1
            if y < H and (L[y, x - 1] if x > 0 else 0) != (L[y, x] if x < W else 0): v[y, x] = 1

    def grado(y, x):
        return h[y, x] + v[y, x] + (h[y, x - 1] if x > 0 else 0) + (v[y - 1, x] if y > 0 else 0)
    fin = np.zeros((H + 1, W + 1), np.uint8)
    for y in range(H + 1):
        for x in range(W + 1):
            g = grado(y, x)
            if g and g != 2: fin[y, x] = 1
    P = []; I = [0]; LR = []
    DY = (0, 1, 0, -1); DX = (1, 0, -1, 0)
    for fase in range(2):
        for y0 in range(H + 1):
            for x0 in range(W + 1):
                if not (h[y0, x0] or v[y0, x0] or (x0 > 0 and h[y0, x0 - 1]) or (y0 > 0 and v[y0 - 1, x0])): continue
                if fase == 0 and not fin[y0, x0]: continue
                for d0 in range(4):
                    y, x, d = y0, x0, d0
                    n = 0
                    while True:
                        ok = (h[y, x] if d == 0 else v[y, x] if d == 1 else (x > 0 and h[y, x - 1]) if d == 2 else (y > 0 and v[y - 1, x]))
                        if not ok: break
                        if n == 0:
                            # etiquetas a izquierda y derecha del sentido de la marcha
                            if d == 0: a, b = (y - 1, x), (y, x)
                            elif d == 1: a, b = (y, x), (y, x - 1)
                            elif d == 2: a, b = (y, x - 1), (y - 1, x - 1)
                            else: a, b = (y - 1, x - 1), (y - 1, x)
                            la = L[a] if 0 <= a[0] < H and 0 <= a[1] < W else 0
                            lb = L[b] if 0 <= b[0] < H and 0 <= b[1] < W else 0
                            LR.append((la, lb)); P.append((x, y))
                        if d == 0: h[y, x] = 0
                        elif d == 1: v[y, x] = 0
                        elif d == 2: h[y, x - 1] = 0
                        else: v[y - 1, x] = 0
                        y += DY[d]; x += DX[d]; P.append((x, y)); n += 1
                        if fin[y, x] or (y == y0 and x == x0): break
                        for e in range(4):
                            if (h[y, x] if e == 0 else v[y, x] if e == 1 else (x > 0 and h[y, x - 1] > 0) if e == 2 else (y > 0 and v[y - 1, x] > 0)):
                                d = e; break
                    if n: I.append(len(P))
    return P, I, LR


def arcos(L):
    """Lista de (puntos en vértices de la rejilla, etiqueta izquierda, etiqueta derecha)."""
    if not L.any(): return []
    P, I, LR = _traza(L)
    P = np.array(P, np.int32)
    return [(P[I[k]:I[k + 1]], LR[k][0], LR[k][1]) for k in range(len(LR))]
