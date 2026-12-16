#!/usr/bin/env python3
"""Unidades militares · diseño C · Esquema de organización militar.

Dibuja por código, sin OpenAI, un diagrama enciclopédico de la estructura de un
ejército a partir de herramientas/imagenes/organizacion/<id>.json. Cada nivel
muestra sus mandos como siluetas sencillas (cuanto más alto el rango, más
atributos: cresta, capa, penacho, insignias) y sus subunidades como fichas.
Todo el texto sale del JSON, así que es exacto y se puede traducir.

Uso:
  python herramientas/imagenes/diagrama.py legion-romana-alto-imperio [--salida RUTA]
"""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

DIR = Path(__file__).resolve().parent
RAIZ = DIR.parent.parent
K = 3  # se dibuja a ×3 y se reduce, para que todo salga suavizado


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


def texto(d, xy, t, f, color, ancho=None, centrado=False, interlineado=1.22):
    """Escribe (con salto de línea si hace falta) y devuelve la y final (px finales)."""
    x, y = xy
    lineas = partir(d, t, f, ancho * K) if ancho else [t]
    for l in lineas:
        d.text((x * K, y * K), l, font=f, fill=color, anchor="ma" if centrado else "la")
        y += f.size * interlineado / K
    return y


# ---------------------------------------------------------------- siluetas
# La silueta base es la misma para todos; cada rango añade piezas
# (de menos a más: soldado → oficiales → centurión → mandos de la legión).
RANGOS = {
    "soldado":    {"escudo": "grande", "arma": "lanza"},
    "decano":     {"escudo": "grande", "arma": "lanza"},
    "tesserario": {"escudo": "grande", "arma": "lanza", "tablilla": True},
    "optio":      {"escudo": "grande", "arma": "baston_largo", "cresta": "longitudinal"},
    "signifero":  {"escudo": "redondo", "arma": "signum", "piel": True},
    "centurion":  {"escudo": "grande", "arma": "vara", "cresta": "transversal", "grebas": True},
    "aquilifero": {"escudo": "redondo", "arma": "aguila", "piel": True},
    "tribuno":    {"arma": "espada", "cresta": "longitudinal", "capa": True},
    "prefecto":   {"arma": "vara", "cresta": "transversal", "capa": True, "grebas": True},
    "legado":     {"arma": "baston", "cresta": "penacho", "capa": True, "fajin": True, "grebas": True},
}
CLARO = (233, 200, 161, 255)


def silueta(d, cx, base, h, tipo, color):
    """Silueta plana de altura h (px finales) con los pies en (cx, base)."""
    a = RANGOS.get(tipo, RANGOS["soldado"])
    cx, base, h = cx * K, base * K, h * K
    top = base - h
    r = h * 0.075
    hy = top + h * 0.10
    hombro, cintura, falda = top + h * 0.21, top + h * 0.52, top + h * 0.66
    W = lambda f: max(1, round(h * f))
    if a.get("capa"):
        d.polygon([(cx - h * 0.14, hombro), (cx + h * 0.14, hombro),
                   (cx + h * 0.19, top + h * 0.78), (cx - h * 0.19, top + h * 0.78)], fill=color[:3] + (110,))
    d.ellipse([cx - r, hy - r, cx + r, hy + r], fill=color)
    d.polygon([(cx - h * 0.13, hombro), (cx + h * 0.13, hombro),
               (cx + h * 0.10, cintura), (cx - h * 0.10, cintura)], fill=color)
    d.polygon([(cx - h * 0.10, cintura), (cx + h * 0.10, cintura),
               (cx + h * 0.13, falda), (cx - h * 0.13, falda)], fill=color)
    d.rectangle([cx - h * 0.085, falda, cx - h * 0.025, base], fill=color)
    d.rectangle([cx + h * 0.025, falda, cx + h * 0.085, base], fill=color)
    d.rectangle([cx - h * 0.025, hombro - h * 0.03, cx + h * 0.025, hombro + h * 0.01], fill=color)
    if a.get("grebas"):
        for s in (-1, 1):
            d.line([(cx + s * h * 0.055, falda + h * 0.12), (cx + s * h * 0.055, base - h * 0.04)],
                   fill=CLARO, width=W(0.012))
    if a.get("fajin"):
        d.line([(cx - h * 0.11, cintura - h * 0.06), (cx + h * 0.11, cintura - h * 0.06)], fill=CLARO, width=W(0.018))
    cresta = a.get("cresta")
    if cresta:
        d.pieslice([cx - r * 1.15, hy - r * 1.2, cx + r * 1.15, hy + r * 0.9], 180, 360, fill=color)   # calota
    if cresta == "longitudinal":
        d.pieslice([cx - r * 0.9, hy - r * 2.1, cx + r * 0.9, hy - r * 0.5], 180, 360, fill=color)
    elif cresta == "transversal":
        d.rounded_rectangle([cx - r * 1.8, hy - r * 1.75, cx + r * 1.8, hy - r * 1.0], radius=r * 0.35, fill=color)
    elif cresta == "penacho":
        d.line([(cx, hy - r * 1.0), (cx, hy - r * 1.6)], fill=color, width=W(0.02))
        d.ellipse([cx - r * 0.55, hy - r * 3.4, cx + r * 0.55, hy - r * 1.4], fill=color)
    if a.get("piel"):
        d.ellipse([cx - r * 1.15, hy - r * 1.35, cx + r * 1.15, hy + r * 0.5], fill=color)         # cabeza del animal
        d.ellipse([cx - r * 0.95, hy - r * 1.6, cx - r * 0.35, hy - r * 0.9], fill=color)         # orejas
        d.ellipse([cx + r * 0.35, hy - r * 1.6, cx + r * 0.95, hy - r * 0.9], fill=color)
        d.polygon([(cx - h * 0.14, hombro), (cx + h * 0.14, hombro),
                   (cx + h * 0.17, hombro + h * 0.09), (cx - h * 0.17, hombro + h * 0.09)], fill=color)
    esc = a.get("escudo")
    if esc == "grande":
        d.rounded_rectangle([cx - h * 0.30, hombro + h * 0.06, cx - h * 0.12, top + h * 0.72], radius=h * 0.03, fill=color)
    elif esc == "redondo":
        d.ellipse([cx - h * 0.30, hombro + h * 0.10, cx - h * 0.10, hombro + h * 0.30], fill=color)
    xa = cx + h * 0.20
    arma = a.get("arma")
    if arma in ("lanza", "baston_largo"):
        d.line([(xa, top - h * 0.04), (xa, base)], fill=color, width=W(0.03))
        if arma == "lanza":
            d.polygon([(xa - h * 0.03, top + h * 0.02), (xa + h * 0.03, top + h * 0.02), (xa, top - h * 0.09)], fill=color)
        else:
            d.ellipse([xa - h * 0.035, top - h * 0.08, xa + h * 0.035, top - h * 0.01], fill=color)
    elif arma == "vara":
        d.line([(cx + h * 0.12, cintura - h * 0.08), (cx + h * 0.19, falda + h * 0.08)], fill=color, width=W(0.028))
    elif arma == "baston":
        d.line([(cx + h * 0.12, cintura - h * 0.04), (cx + h * 0.22, cintura - h * 0.20)], fill=color, width=W(0.035))
    elif arma == "espada":
        d.line([(cx + h * 0.10, cintura - h * 0.02), (cx + h * 0.15, falda + h * 0.06)], fill=color, width=W(0.03))
    elif arma == "signum":
        d.line([(xa, top - h * 0.22), (xa, base)], fill=color, width=W(0.025))
        for i in range(4):
            yy = top - h * 0.14 + i * h * 0.075
            d.ellipse([xa - h * 0.04, yy, xa + h * 0.04, yy + h * 0.055], fill=color)
        d.line([(xa - h * 0.06, top - h * 0.20), (xa + h * 0.06, top - h * 0.20)], fill=color, width=W(0.02))
    elif arma == "aguila":
        d.line([(xa, top - h * 0.12), (xa, base)], fill=color, width=W(0.025))
        d.polygon([(xa - h * 0.12, top - h * 0.24), (xa, top - h * 0.14), (xa + h * 0.12, top - h * 0.24),
                   (xa + h * 0.05, top - h * 0.12), (xa - h * 0.05, top - h * 0.12)], fill=color)
        d.ellipse([xa - h * 0.025, top - h * 0.20, xa + h * 0.025, top - h * 0.15], fill=color)
    if a.get("tablilla"):
        d.rectangle([cx + h * 0.06, cintura - h * 0.05, cx + h * 0.13, cintura + h * 0.03], fill=color)


def ficha(d, x, y, w, h, nombre, f, color, color_linea):
    """Ficha de subunidad: recuadro fino con una silueta pequeña y su nombre."""
    d.rounded_rectangle([x * K, y * K, (x + w) * K, (y + h) * K], radius=6 * K,
                        outline=color_linea, width=max(1, round(1.4 * K)))
    silueta(d, x + h * 0.45, y + h - 5, h - 12, "soldado", color)
    libre = (w - h * 0.85 - 6) * K
    while d.textlength(nombre, font=f) > libre and f.size > 8 * K:
        f = f.font_variant(size=f.size - K)
        try:
            f.set_variation_by_name("Medium")   # font_variant pierde el peso
        except Exception:
            pass
    d.text(((x + h * 0.85) * K, (y + h / 2) * K), nombre, font=f, fill=color, anchor="lm")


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

    d.text((W / 2 * K, 58 * K), datos["titulo"].upper(), font=fuente(est, 40, "SemiBold"), fill=c_txt, anchor="mm")
    d.text((W / 2 * K, 102 * K), datos["subtitulo"], font=fuente(est, 21), fill=c_sec, anchor="mm")
    d.line([(W / 2 - 60) * K, 128 * K, (W / 2 + 60) * K, 128 * K], fill=c_lin, width=2 * K)

    niveles = datos["niveles"]
    top, pie = 150, 140
    alto_nivel = (H - top - pie) / len(niveles)
    gx0, gx1 = 48, 580
    tx0, tx1 = 618, W - 48
    f_nom, f_num = fuente(est, 30, "SemiBold"), fuente(est, 38, "Bold")
    f_det, f_ext = fuente(est, 19), fuente(est, 16)
    f_rot = fuente(est, 14, "Medium")
    for i, nv in enumerate(niveles):
        y0 = top + i * alto_nivel
        y1 = y0 + alto_nivel
        if i:
            d.line([gx0 * K, y0 * K, tx1 * K, y0 * K], fill=rgb(est["color_linea"], 90), width=K)
        mandos = nv.get("mandos", [])
        sub, sold = nv.get("subunidades"), nv.get("soldados")
        y_cursor = y0 + 26
        # mandos: siluetas con su cargo debajo
        if mandos:
            alto_fig = 100
            paso = (gx1 - gx0) / len(mandos)
            base = y_cursor + alto_fig + 18
            for j, m in enumerate(mandos):
                cx = gx0 + paso * (j + 0.5)
                silueta(d, cx, base, alto_fig, m["figura"], c_txt)
                texto(d, (cx, base + 8), m["nombre"], f_rot, c_sec, paso - 8, centrado=True)
            y_cursor = base + 52
        # composición: fichas de subunidades o soldados sueltos
        if sub:
            n = sub["n"]
            por_fila = 3 if n in (6, 9) else 4 if n in (4, 8) else 5 if n > 5 else n
            filas = -(-n // por_fila)
            hueco, fh = 10, 34
            fw = (gx1 - gx0 - hueco * (por_fila - 1)) / por_fila
            bloque = filas * fh + (filas - 1) * hueco + 24
            fy = y_cursor if mandos else y0 + (alto_nivel - bloque) / 2
            texto(d, (gx0, fy), f"{n} × {sub['nombre'].lower()}", f_ext, c_sec)
            fy += 24
            for k in range(n):
                fr, fc = divmod(k, por_fila)
                ficha(d, gx0 + fc * (fw + hueco), fy + fr * (fh + hueco), fw, fh, sub["nombre"], f_rot, c_txt, c_lin)
        elif sold:
            n = sold["n"]
            alto_fig = 92
            paso = (gx1 - gx0) / n
            base = y0 + (alto_nivel + alto_fig) / 2 - 6
            for j in range(n):
                primero = j == 0 and sold.get("primero")
                cx = gx0 + paso * (j + 0.5)
                silueta(d, cx, base, alto_fig, sold["primero"] if primero else sold["figura"], c_txt)
                if primero:
                    texto(d, (cx, base + 8), sold["primero"].capitalize(), f_rot, c_sec, paso, centrado=True)
        # columna de texto
        y = y0 + 22
        d.text((tx0 * K, y * K), nv["nombre"].upper(), font=f_nom, fill=c_txt, anchor="la")
        y += 44
        color_num = c_txt if nv.get("seguro", True) else c_sec
        d.text((tx0 * K, y * K), nv["efectivos"], font=f_num, fill=color_num, anchor="la")
        ancho_num = d.textlength(nv["efectivos"], font=f_num) / K
        d.text(((tx0 + ancho_num + 10) * K, (y + 14) * K), "hombres", font=f_det, fill=c_sec, anchor="la")
        y += 56
        y = texto(d, (tx0, y), nv["composicion"], f_det, c_txt, tx1 - tx0) + 4
        if nv.get("mando"):
            y = texto(d, (tx0, y), "Mando: " + nv["mando"], f_det, c_sec, tx1 - tx0) + 4
        for e in nv.get("extras", []):
            y = texto(d, (tx0, y), e, f_ext, c_sec, tx1 - tx0) + 3

    yp = H - pie + 18
    d.line([gx0 * K, (yp - 6) * K, tx1 * K, (yp - 6) * K], fill=rgb(est["color_linea"], 140), width=K)
    yp = texto(d, (gx0, yp + 8), datos.get("notas", ""), f_ext, c_txt, tx1 - gx0) + 6
    texto(d, (gx0, yp), "Fuentes: " + datos.get("fuentes", ""), f_ext, c_sec, tx1 - gx0)

    final = lienzo.resize((W, H), Image.LANCZOS).convert("RGB")
    salida = Path(a.salida) if a.salida else RAIZ / cfg["perfiles"]["organizacion"]["carpeta_publicadas"] / f"{a.id}.webp"
    salida.parent.mkdir(parents=True, exist_ok=True)
    final.save(salida, "WEBP", quality=90, method=6) if salida.suffix == ".webp" else final.save(salida)
    print(f"OK {salida}")


if __name__ == "__main__":
    main()
