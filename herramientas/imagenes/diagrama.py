#!/usr/bin/env python3
"""Unidades militares · diseño C · Esquema de organización militar.

Dibuja por código, sin OpenAI, un diagrama enciclopédico de la estructura de un
ejército a partir de herramientas/imagenes/organizacion/<id>.json: niveles de
mayor a menor, con bloques de figuras de soldados, efectivos, mando y fuentes.
En cada nivel se resalta el primer grupo, que es el que se amplía en el nivel
siguiente. Todo el texto sale del JSON: exacto y traducible.

Uso:
  python herramientas/imagenes/diagrama.py legion-romana-alto-imperio [--salida RUTA]
"""
import argparse
import json
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

DIR = Path(__file__).resolve().parent
RAIZ = DIR.parent.parent
K = 4  # se dibuja a ×4 y se reduce: líneas y figuras pequeñas salen nítidas


def rgb(h, a=255):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (a,)


def fuente(est, tam, peso="Regular"):
    f = ImageFont.truetype(str(RAIZ / est["fuente"]), round(tam * K))
    try:
        f.set_variation_by_name(peso)
    except Exception:
        pass
    return f


def partir(d, texto, f, ancho):
    lineas, actual = [], ""
    for p in texto.split():
        prueba = (actual + " " + p).strip()
        if d.textlength(prueba, font=f) <= ancho or not actual:
            actual = prueba
        else:
            lineas.append(actual)
            actual = p
    return lineas + ([actual] if actual else [])


def texto(d, xy, t, f, color, ancho=None, interlineado=1.3, espaciado=0):
    """Escribe con salto de línea si hace falta; devuelve la y final (px finales)."""
    x, y = xy
    lineas = partir(d, t, f, ancho * K) if ancho else [t]
    for l in lineas:
        if espaciado:
            cx = x * K
            for c in l:
                d.text((cx, y * K), c, font=f, fill=color, anchor="la")
                cx += d.textlength(c, font=f) + espaciado * K
        else:
            d.text((x * K, y * K), l, font=f, fill=color, anchor="la")
        y += f.size * interlineado / K
    return y


def figura(d, x, y, w, h, color, fondo):
    """Pictograma clásico de persona, centrado en la caja (x, y, w, h) en px finales:
    cabeza redonda, cuerpo con hombros redondeados, brazos separados por una ranura
    fina y piernas separadas. `fondo` es el color sobre el que va (para las ranuras)."""
    u = h * K / 512                                   # unidad: la figura mide 512 de alto
    cx = (x + w / 2) * K
    Y = y * K
    X = lambda v: cx + (v - 256) * u
    Yv = lambda v: Y + v * u
    d.ellipse([X(219), Yv(0), X(293), Yv(74)], fill=color)                                 # cabeza
    d.rounded_rectangle([X(153), Yv(86), X(359), Yv(292)], radius=44 * u, fill=color)      # tronco y brazos
    d.rounded_rectangle([X(197), Yv(200), X(315), Yv(512)], radius=20 * u, fill=color)     # piernas
    ranura = max(1, round(10 * u))
    for xv in (197, 315):                                                                  # brazos sueltos
        d.line([(X(xv), Yv(150)), (X(xv), Yv(292))], fill=fondo, width=ranura)
    d.line([(X(256), Yv(288)), (X(256), Yv(512))], fill=fondo, width=ranura)               # entrepierna


def bloque(d, caja, filas, columnas, color, fondo, fondo_color=None, borde=None):
    """Bloque ordenado de filas × columnas figuras, centrado en la caja."""
    x0, y0, x1, y1 = caja
    if fondo_color or borde:
        d.rounded_rectangle([x0 * K, y0 * K, x1 * K, y1 * K], radius=5 * K,
                            fill=fondo_color, outline=borde, width=max(1, round(1.2 * K)) if borde else 0)
    pad = 6
    aw, ah = x1 - x0 - 2 * pad, y1 - y0 - 2 * pad
    alto = min(ah / filas, (aw / columnas) / 0.56)
    ancho = alto * 0.56
    ox = x0 + pad + (aw - columnas * ancho) / 2
    oy = y0 + pad + (ah - filas * alto) / 2
    for f in range(filas):
        for c in range(columnas):
            figura(d, ox + c * ancho, oy + f * alto + alto * 0.06, ancho, alto * 0.88, color,
                   fondo_color or fondo)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("id")
    ap.add_argument("--salida")
    a = ap.parse_args()
    cfg = json.loads((DIR / "config.json").read_text(encoding="utf-8"))
    est = cfg["perfiles"]["organizacion"]["estilo"]
    datos = json.loads((DIR / "organizacion" / f"{a.id}.json").read_text(encoding="utf-8"))

    W, H = est["ancho"], est["alto"]
    lienzo = Image.new("RGBA", (W * K, H * K), rgb(est["fondo"]))
    d = ImageDraw.Draw(lienzo, "RGBA")
    c_txt, c_sec, c_lin = rgb(est["color_texto"]), rgb(est["color_secundario"]), rgb(est["color_linea"])
    c_tenue = rgb(est["color_texto"], 95)
    c_panel = rgb("#F0D5AF")

    M = 56
    d.text((W / 2 * K, 62 * K), datos["titulo"].upper(), font=fuente(est, 42, "SemiBold"), fill=c_txt, anchor="mm")
    d.text((W / 2 * K, 104 * K), datos["subtitulo"], font=fuente(est, 20), fill=c_sec, anchor="mm")
    d.line([M * K, 134 * K, (W - M) * K, 134 * K], fill=c_lin, width=round(1.5 * K))
    d.line([M * K, 139 * K, (W - M) * K, 139 * K], fill=rgb(est["color_linea"], 110), width=K)

    niveles = datos["niveles"]
    top, pie = 160, 132
    alto_nivel = (H - top - pie) / len(niveles)
    gx0, gx1 = M + 18, 588       # a la izquierda queda el pasillo de las flechas
    tx0, tx1 = 628, W - M
    f_num_niv = fuente(est, 13, "SemiBold")
    f_nom, f_cifra = fuente(est, 28, "SemiBold"), fuente(est, 40, "SemiBold")
    f_det, f_pq, f_et = fuente(est, 18), fuente(est, 15), fuente(est, 12, "Medium")
    resaltados, entradas = [], []
    for i, nv in enumerate(niveles):
        y0 = top + i * alto_nivel
        y1 = y0 + alto_nivel
        if i:
            d.line([M * K, y0 * K, (W - M) * K, y0 * K], fill=rgb(est["color_linea"], 70), width=K)
        g = nv["grafico"]
        n, cg = g["grupos"], g["columnas_grupos"]
        fg = math.ceil(n / cg)
        rot = nv.get("rotulos_grupos")
        alto_rot = 16 if rot else 0
        hueco = 12
        area = (gx0, y0 + 28, gx1, y1 - 34)
        gw = (area[2] - area[0] - hueco * (cg - 1)) / cg
        gh = (area[3] - area[1] - hueco * (fg - 1) - alto_rot * fg) / fg
        prop = (g["columnas"] * 0.56) / g["filas"]
        bw, bh = (gw, gw / prop) if gw / prop <= gh else (gh * prop, gh)
        bw, bh = min(bw + 12, gw), min(bh + 12, gh)
        if n == 1:
            bw = min(bw, (gx1 - gx0) * 0.8)
        total_w = cg * bw + (cg - 1) * hueco
        ox = area[0] + (area[2] - area[0] - total_w) / 2
        total_h = fg * (bh + alto_rot) + (fg - 1) * hueco
        oy = area[1] + (area[3] - area[1] - total_h) / 2
        for k in range(n):
            fr, fc = divmod(k, cg)
            bx = ox + fc * (bw + hueco)
            by = oy + fr * (bh + hueco + alto_rot)
            primero = k == 0 and n > 1
            bloque(d, (bx, by, bx + bw, by + bh), g["filas"], g["columnas"],
                   c_txt if (primero or n == 1) else c_tenue, rgb(est["fondo"]),
                   fondo_color=c_panel if primero else None,
                   borde=c_lin if primero else None)
            if primero:
                resaltados.append((bx, by + bh / 2))
            if k == 0:
                entradas.append((bx, by + bh / 2))
            if rot:
                d.text(((bx + bw / 2) * K, (by + bh + 4) * K), rot[k], font=f_et,
                       fill=c_txt if primero else c_sec, anchor="ma")
        if n == 1:
            resaltados.append(None)
        if g.get("escala", 1) != 1:
            texto(d, (gx0, y1 - 26), f"Cada figura = {g['escala']} hombres", f_pq, c_sec)
        y = y0 + 26
        texto(d, (tx0, y), f"NIVEL {i + 1}", f_num_niv, c_sec, espaciado=1.6)
        y += 22
        d.text((tx0 * K, y * K), nv["nombre"].upper(), font=f_nom, fill=c_txt, anchor="la")
        y += 40
        color_cifra = c_txt if nv.get("seguro", True) else c_sec
        fc_ = f_cifra
        while (d.textlength(nv["efectivos"], font=fc_) + d.textlength(" hombres", font=f_det)) / K + 10 > tx1 - tx0:
            fc_ = fc_.font_variant(size=fc_.size - K)
            try:
                fc_.set_variation_by_name("SemiBold")
            except Exception:
                pass
        d.text((tx0 * K, (y + (f_cifra.size - fc_.size) / K * 0.8) * K), nv["efectivos"], font=fc_, fill=color_cifra, anchor="la")
        ancho_c = d.textlength(nv["efectivos"], font=fc_) / K
        d.text(((tx0 + ancho_c + 10) * K, (y + 17) * K), "hombres", font=f_det, fill=c_sec, anchor="la")
        y += 58
        d.line([tx0 * K, y * K, (tx0 + 36) * K, y * K], fill=c_lin, width=round(1.5 * K))
        y += 12
        y = texto(d, (tx0, y), nv["composicion"], f_det, c_txt, tx1 - tx0) + 4
        if nv.get("mando"):
            y = texto(d, (tx0, y), "Mando: " + nv["mando"], f_det, c_sec, tx1 - tx0) + 4
        for e in nv.get("extras", []):
            y = texto(d, (tx0, y), e, f_pq, c_sec, tx1 - tx0) + 3

    xp = M - 4                                         # pasillo vertical de las flechas
    lw = round(1.4 * K)
    for i in range(len(niveles) - 1):
        r = resaltados[i]
        if not r:
            continue
        (xa, ya), (xb, yb) = r, entradas[i + 1]
        pts = [(xa - 3, ya), (xp, ya), (xp, yb), (xb - 9, yb)]
        d.line([(px * K, py * K) for px, py in pts], fill=c_lin, width=lw, joint="curve")
        d.ellipse([(xa - 6) * K, (ya - 3) * K, xa * K, (ya + 3) * K], fill=c_lin)
        d.polygon([((xb - 10) * K, (yb - 5) * K), ((xb - 10) * K, (yb + 5) * K), ((xb - 2) * K, yb * K)], fill=c_lin)

    yp = H - pie + 16
    d.line([M * K, yp * K, (W - M) * K, yp * K], fill=c_lin, width=K)
    yp = texto(d, (M, yp + 14), datos.get("notas", ""), f_pq, c_txt, W - 2 * M) + 4
    texto(d, (M, yp), "Fuentes: " + datos.get("fuentes", ""), f_pq, c_sec, W - 2 * M)

    final = lienzo.resize((W, H), Image.LANCZOS).convert("RGB")
    if cfg.get("modo", "muestras") == "muestras":   # pruebas: vista previa local, no se sube
        defecto = RAIZ / "vista-previa" / cfg["rutas_muestras"]["organizacion"] / f"{a.id}.webp"
    else:
        defecto = RAIZ / cfg["perfiles"]["organizacion"]["carpeta_publicadas"] / f"{a.id}.webp"
    salida = Path(a.salida) if a.salida else defecto
    salida.parent.mkdir(parents=True, exist_ok=True)
    final.save(salida, "WEBP", quality=90, method=6) if salida.suffix == ".webp" else final.save(salida)
    print(f"OK {salida}")


if __name__ == "__main__":
    main()
