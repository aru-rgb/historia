#!/usr/bin/env python3
"""Talla el monte de la subida al Olimpo y hornea lo que el navegador no puede calcular en directo.

Uso: python3 hornear.py <carpeta de salida>     (pip install numpy pillow embreex)
Escribe malla.bin (posiciones), relieve.webp (normales) y sombra.webp (R: oclusión, G: hueco o arista, B: cara al cielo) y nube.bin (ruido 3D).
Las medidas del camino son las mismas que en niveles/olimpo3d.js: si cambian allí, hay que cambiarlas aquí y volver a hornear."""
import sys, struct, numpy as np
from PIL import Image

N, PASO, R0, R1, SUBE, ANCHO = 50, 6.5, 46., 19.5, 1.5, 4.8
CIMA = SUBE * N + 2.6; I0, I1 = -58., N + 1.5
W, H = 4096, 512          # lo horneado
GW, GH = 1281, 113        # la malla
LAD = .93                 # hasta aquí la ladera; el resto, la repisa del camino
rng = np.random.default_rng(7); PERM = rng.permutation(256).astype(np.int32); PERM = np.concatenate([PERM, PERM, PERM])
G = rng.normal(size=(256, 3)); G /= np.linalg.norm(G, axis=1, keepdims=True); G = G.astype(np.float32); C3 = rng.random((256, 3)).astype(np.float32)

radio = lambda i: R0 - (R0 - R1) * i / N
giro = lambda i: -PASO * N / (R0 - R1) * np.log(radio(i) / R0)
altura = lambda i: np.where(i < 0, i * .42, i * SUBE)
VUELTA = np.exp(-2 * np.pi * (R0 - R1) / (PASO * N)); encima = lambda i: (R0 - radio(i) * VUELTA) * N / (R0 - R1)
suave = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mezcla = lambda a, b, k: a + (b - a) * k

def ruido(x, y, z):
    X, Y, Z = (np.floor(a).astype(np.int32) for a in (x, y, z)); x, y, z = x - X, y - Y, z - Z; X &= 255; Y &= 255; Z &= 255
    u, v, w = (a * a * a * (a * (a * 6 - 15) + 10) for a in (x, y, z))
    def g(i, j, k): q = G[PERM[PERM[PERM[X + i] + Y + j] + Z + k]]; return q[..., 0] * (x - i) + q[..., 1] * (y - j) + q[..., 2] * (z - k)
    a = mezcla(mezcla(mezcla(g(0,0,0), g(1,0,0), u), mezcla(g(0,1,0), g(1,1,0), u), v), mezcla(mezcla(g(0,0,1), g(1,0,1), u), mezcla(g(0,1,1), g(1,1,1), u), v), w)
    return a * 1.5
def fbm(p, f, n, g=.5, l=2.03):
    s = 0; a = 1; t = 0
    for k in range(n): s = s + a * ruido(p[0] * f + 17 * k, p[1] * f + 31 * k, p[2] * f + 53 * k); t += a; a *= g; f *= l
    return s / t
def aristas(p, f, n, g=.52, l=2.07):
    s = 0; a = 1; t = 0; w = 1
    for k in range(n): r = (1 - np.abs(ruido(p[0] * f + 7 * k, p[1] * f + 13 * k, p[2] * f + 29 * k))) ** 2; s = s + a * r * w; w = np.clip(r * 1.4, 0, 1); t += a; a *= g; f *= l
    return s / t
def bloques(p, f):
    """distancia a la junta entre dos bloques de roca y un valor propio de cada bloque"""
    x, y, z = (a * f for a in p); X, Y, Z = (np.floor(a).astype(np.int32) for a in (x, y, z)); d1 = np.full(x.shape, 9., np.float32); d2 = d1.copy(); v = np.zeros(x.shape, np.float32)
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            for k in (-1, 0, 1):
                h = PERM[PERM[PERM[(X + i) & 255] + ((Y + j) & 255)] + ((Z + k) & 255)]; c = C3[h]
                d = np.sqrt((X + i + c[..., 0] - x) ** 2 + (Y + j + c[..., 1] - y) ** 2 + (Z + k + c[..., 2] - z) ** 2); m = d < d1
                d2 = np.where(m, d1, np.minimum(d2, d)); v = np.where(m, C3[(h + 91) & 255][..., 0], v); d1 = np.where(m, d, d1)
    return d2 - d1, v

def superficie(w, h):
    i = np.linspace(I0, I1, w)[None, :]; v = np.linspace(0, 1, h)[:, None]; i2 = encima(i); a = giro(i); ox, oz = np.cos(a), -np.sin(a)
    r1 = radio(i) - ANCHO / 2 - .45; y1 = altura(i) - .3
    t = np.minimum(i2, N + .6); k = np.clip((i2 - N - .6) / 3, 0, 1); r2 = mezcla(radio(t) + ANCHO / 2 + .75, 14.2, k); y2 = mezcla(altura(t) - .5, CIMA - .5, k)
    r3 = np.where(i2 < N + .6, radio(t) - ANCHO / 2 - .45, 2.); y3 = np.where(i2 < N + .6, altura(t) - .3, CIMA - .5)
    q = np.clip(v / LAD, 0, 1); e = np.sin(np.pi * q); s = np.clip((v - LAD) / (1 - LAD), 0, 1)
    r = r1 + (r2 - r1) * q ** .8; y = np.broadcast_to(y1 + (y2 - y1) * q, r.shape); p = [np.float32(ox * r), np.float32(y), np.float32(oz * r)]
    # contrafuertes y canales de agua, alargados hacia abajo
    al = [p[0], p[1] * .3, p[2]]; warp = fbm(p, .045, 3) * 9; al = [al[0] + warp, al[1], al[2] - warp]
    gordo = (aristas(al, .038, 5) - .42) * 24; canal = -suave(.72, .97, 1 - np.abs(ruido(al[0] * .11, al[1] * .11, al[2] * .11)) ) * 2.6
    # estratos inclinados, que sobresalen y se retranquean
    ye = p[1] + .16 * p[0] - .09 * p[2] + fbm(p, .06, 3) * 5; capa = lambda t, a, b: (lambda f: suave(0, a, f) * (1 - suave(b, 1, f)))(t - np.floor(t))
    dura = .35 + .65 * suave(-.25, .35, fbm(p, .05, 2)); est = (capa(ye / 4.3, .10, .72) * 1.9 + capa(ye / 1.37 + .3, .12, .7) * .62 + capa(ye / .46, .2, .7) * .16) * dura
    # juntas y bloques sueltos
    pe = [p[0], ye * 1.25, p[2]]; b1, v1 = bloques([x + fbm(p, .3, 2) * .8 for x in pe], .24); b2, v2 = bloques(pe, .8)
    junta = -(1 - suave(0, .16, b1)) * .95 - (1 - suave(0, .15, b2)) * .26 + (v1 - .5) * 1.5 + (v2 - .5) * .42
    fino = fbm(p, .5, 5, .56) * .85 + (aristas(p, 1.1, 4) - .45) * .5
    sube_e = np.minimum(1, e * 1.8); tam = .4 + .6 * np.minimum(1, r / 34)
    tope = (r1 - r) * .8 + .1; g = sube_e * tam * (gordo + canal); g = np.where(g > tope - 3, tope - 3 + 3 * np.tanh((g - tope + 3) / 3), g)      # lo grueso nunca tapa el camino de abajo
    d = g + np.minimum(1, e * 4 + .1) * (est + junta + fino - 3.1)                      # y el detalle siempre talla hacia dentro
    dy = sube_e * fbm([p[0] + 90, p[1], p[2]], .16, 4) * 1.7
    # la repisa
    rep = fbm(p, .9, 4) * .16; R = np.where(s > 0, r2 + (r3 - r2) * s, np.maximum(r + d, 2)); Y = np.where(s > 0, y2 + (y3 - y2) * s + rep, y + dy + rep * (1 - e))
    return np.stack([ox * R, Y, oz * R], -1).astype(np.float32)

def normales(P):
    du = np.gradient(P, axis=1); dv = np.gradient(P, axis=0); n = np.cross(du, dv); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
    fu = P.copy(); fu[..., 1] = 0; fu /= np.linalg.norm(fu, axis=-1, keepdims=True); m = (n * fu).sum(-1) + n[..., 1]; return n * np.sign(np.median(m))

def main(sal):
    P = superficie(W, H); n = normales(P); print("tallado", P.reshape(-1, 3).min(0), P.reshape(-1, 3).max(0))
    Image.fromarray(np.uint8(np.clip(n * .5 + .5, 0, 1) * 255 + .5)).save(f"{sal}/relieve.webp", quality=92, method=6)
    # oclusión: rayos desde cada punto contra el monte entero
    from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
    b = P[::2, ::4]; hh, ww = b.shape[:2]; ix = np.arange(hh * ww).reshape(hh, ww); T = np.concatenate([np.stack([ix[:-1, :-1], ix[1:, :-1], ix[:-1, 1:]], -1).reshape(-1, 3), np.stack([ix[:-1, 1:], ix[1:, :-1], ix[1:, 1:]], -1).reshape(-1, 3)])
    esc = rs.EmbreeScene(); TriangleMesh(esc, b.reshape(-1, 3), T.astype(np.int32))
    O = P[::2, ::4].reshape(-1, 3); nn = n[::2, ::4].reshape(-1, 3); K = 72; oc = np.zeros(len(O), np.float32); cielo = oc.copy(); peso = oc.copy(); r2 = np.random.default_rng(3)
    for k in range(K):
        z = r2.normal(size=O.shape).astype(np.float32); z /= np.linalg.norm(z, axis=1, keepdims=True); d = nn + z * .98; d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-6
        t = esc.run((O + nn * .25).astype(np.float32), d.astype(np.float32), query="DISTANCE"); lib = np.clip(t / 26, 0, 1) ** .6; oc += lib; up = np.clip(d[:, 1] + .15, 0, 1); cielo += (t > 200) * up; peso += up
    oc = (oc / K).reshape(hh, ww); cielo = (cielo / (peso + 1e-4)).reshape(hh, ww)
    # curvatura: lo que sobresale queda claro, lo hundido oscuro
    f = np.hypot(P[..., 0], P[..., 2])
    def des(a, s):
        k = np.exp(-np.arange(-3 * s, 3 * s + 1) ** 2 / (2 * s * s)); k /= k.sum(); a = np.apply_along_axis(lambda x: np.convolve(np.pad(x, 3 * s, mode="edge"), k, "valid"), 0, a); return np.apply_along_axis(lambda x: np.convolve(np.pad(x, 3 * s, mode="edge"), k, "valid"), 1, a)
    cur = np.clip(.5 + (f - des(f, 5)) * .55, 0, 1)
    am = lambda a: np.asarray(Image.fromarray(np.float32(a)).resize((W, H), Image.BICUBIC)).clip(0, 1)
    S = np.stack([am(oc), cur, am(cielo)], -1); Image.fromarray(np.uint8(S * 255 + .5)).save(f"{sal}/sombra.webp", quality=88, method=6); print("oclusión", oc.mean(), cielo.mean())
    yy = np.linspace(0, H - 1, GH).round().astype(int); xx = np.linspace(0, W - 1, GW).round().astype(int); M = P[yy][:, xx].transpose(1, 0, 2); lo, hi = M.reshape(-1, 3).min(0), M.reshape(-1, 3).max(0)
    with open(f"{sal}/malla.bin", "wb") as f: f.write(struct.pack("<2I6f", GW, GH, *lo, *hi)); f.write(np.uint16((M - lo) / (hi - lo) * 65535 + .5).tobytes())

def nubes(sal, n=64):
    """ruido 3D que casa por los bordes: bolas de algodón (Worley invertido) sobre ondas suaves"""
    g = (np.arange(n) + .5) / n; x, y, z = np.meshgrid(g, g, g, indexing="ij"); q = np.stack([x, y, z], -1).reshape(-1, 3); r = np.random.default_rng(11); tot = 0
    from numpy.linalg import norm
    def worley(c):
        pts = (np.stack(np.meshgrid(*[np.arange(c)] * 3, indexing="ij"), -1).reshape(-1, 3) + r.random((c ** 3, 3))) / c; cel = pts.reshape(c, c, c, 3); b = np.floor(q * c).astype(int); d = np.full(len(q), 9.)
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                for k in (-1, 0, 1): v = b + [i, j, k]; m = v % c; d = np.minimum(d, norm(cel[m[:, 0], m[:, 1], m[:, 2]] + (v - m) / c - q, axis=1) * c)
        return 1 - np.clip(d, 0, 1)
    def onda(c):
        t = r.random((c, c, c)); b = np.floor(q * c).astype(int); f = q * c - b; f = f * f * (3 - 2 * f); s = 0
        for i in (0, 1):
            for j in (0, 1):
                for k in (0, 1): m = (b + [i, j, k]) % c; s = s + t[m[:, 0], m[:, 1], m[:, 2]] * np.where(i, f[:, 0], 1 - f[:, 0]) * np.where(j, f[:, 1], 1 - f[:, 1]) * np.where(k, f[:, 2], 1 - f[:, 2])
        return s
    w = worley(4) * .55 + worley(8) * .28 + worley(16) * .17; p = onda(4) * .5 + onda(8) * .3 + onda(16) * .2; v = w * .62 + p * .55; v = (v - np.percentile(v, .5)) / (np.percentile(v, 99.5) - np.percentile(v, .5))
    np.uint8(np.clip(v, 0, 1) * 255 + .5).tofile(f"{sal}/nube.bin")

if __name__ == "__main__": main(sys.argv[1]); nubes(sys.argv[1])
