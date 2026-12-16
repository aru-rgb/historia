#!/usr/bin/env python3
"""Unidades militares · diseño C · Esquema de organización militar.

Dibuja por código, sin OpenAI, un diagrama enciclopédico de la estructura de un
ejército a partir de herramientas/imagenes/organizacion/<id>.json: niveles de
mayor a menor, efectivos, mandos, composición y figuras de soldados en miniatura.
Todo el texto sale del JSON, así que es exacto y se puede traducir.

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


def texto(d, xy, t, f, color, ancho=None, interlineado=1.25):
    """Escribe (con salto de línea si hace falta) y devuelve la y final."""
    x, y = xy
    lineas = partir(d, t, f, ancho * K) if ancho else [t]
    alto = f.size * interlineado
    for l in lineas:
        d.text((x * K, y * K), l, font=f, fill=color, anchor="la")
        y += alto / K
    return y


class Miniatura:
    """Figura de soldado: recorte de una imagen aprobada o, si no hay, silueta neutra."""

    def __init__(self, ruta, color):
        self.color = color
        self.img = None
        if ruta and (RAIZ / ruta).exists():
            im = Image.open(RAIZ / ruta).convert("RGB")
            # recorta la figura: píxeles que se separan del pergamino de fondo
            fondo = im.getpixel((5, 5))
            mascara = im.point(lambda v: 0).convert("L")
            px, pm = im.load(), mascara.load()
            for yy in range(im.height):
                for xx in range(im.width):
                    r, g, b = px[xx, yy]
                    if abs(r - fondo[0]) + abs(g - fondo[1]) + abs(b - fondo[2]) > 60:
                        pm[xx, yy] = 255
            caja = mascara.getbbox()
            if caja:
                self.img = im.crop(caja)

    def dibujar(self, lienzo, d, x, y, alto):
        """x, y: esquina superior izquierda, en px finales; alto en px finales."""
        if self.img is not None:
            h = max(2, round(alto * K))
            w = max(1, round(self.img.width * h / self.img.height))
            mini = self.img.resize((w, h), Image.LANCZOS)
            lienzo.paste(mini, (round(x * K), round(y * K)))
            return w / K
        a = alto * K
        cx, cy = x * K + a * 0.22, y * K
        r = a * 0.11
        d.ellipse([cx - r, cy, cx + r, cy + 2 * r], fill=self.color)                     # cabeza
        d.polygon([(cx - a * 0.16, cy + 2.3 * r), (cx + a * 0.16, cy + 2.3 * r),
                   (cx + a * 0.12, cy + a * 0.62), (cx - a * 0.12, cy + a * 0.62)], fill=self.color)  # cuerpo
        d.rectangle([cx - a * 0.10, cy + a * 0.62, cx - a * 0.03, cy + a], fill=self.color)      # piernas
        d.rectangle([cx + a * 0.03, cy + a * 0.62, cx + a * 0.10, cy + a], fill=self.color)
        d.rounded_rectangle([cx - a * 0.30, cy + a * 0.28, cx - a * 0.12, cy + a * 0.72],
                            radius=a * 0.03, fill=self.color)                              # escudo
        d.line([(cx + a * 0.20, cy - a * 0.05), (cx + a * 0.20, cy + a)], fill=self.color,
               width=max(1, round(a * 0.035)))                                             # lanza
        return a * 0.5 / K


def dibujar_grafico(lienzo, d, mini, g, caja):
    """Reparte los grupos en una rejilla y, dentro de cada grupo, las figuras."""
    x0, y0, x1, y1 = caja
    n, por, cg = g["grupos"], g["por_grupo"], g["columnas_grupos"]
    fg = math.ceil(n / cg)
    hueco = 14
    gw = (x1 - x0 - hueco * (cg - 1)) / cg
    gh = (y1 - y0 - hueco * (fg - 1)) / fg
    # figuras por fila dentro de un grupo, para que encajen con proporción 0,5 ancho/alto
    mejor = None
    for cols in range(1, por + 1):
        filas = math.ceil(por / cols)
        alto = min(gh / filas, (gw / cols) / 0.55, g.get("alto_max", 64))
        exacto = por % cols == 0          # se prefieren filas completas
        clave = (exacto, alto)
        if mejor is None or clave > mejor[0]:
            mejor = (clave, alto, cols, filas)
    _, alto, cols, filas = mejor
    ancho_fig = alto * 0.55
    for k in range(n):
        fila_g, col_g = divmod(k, cg)
        gx = x0 + col_g * (gw + hueco)
        gy = y0 + fila_g * (gh + hueco)
        ocup_w, ocup_h = cols * ancho_fig, filas * alto
        ox, oy = gx + (gw - ocup_w) / 2, gy + (gh - ocup_h) / 2
        for j in range(por):
            f_, c_ = divmod(j, cols)
            mini.dibujar(lienzo, d, ox + c_ * ancho_fig, oy + f_ * alto, alto * 0.92)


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
    d = ImageDraw.Draw(lienzo)
    c_txt, c_sec, c_lin = rgb(est["color_texto"]), rgb(est["color_secundario"]), rgb(est["color_linea"])
    mini = Miniatura(datos.get("figura"), rgb(est["color_texto"], 230))

    # título
    d.text((W / 2 * K, 58 * K), datos["titulo"].upper(), font=fuente(est, 40, "SemiBold"), fill=c_txt, anchor="mm")
    d.text((W / 2 * K, 102 * K), datos["subtitulo"], font=fuente(est, 21), fill=c_sec, anchor="mm")
    d.line([(W / 2 - 60) * K, 128 * K, (W / 2 + 60) * K, 128 * K], fill=c_lin, width=2 * K)

    niveles = datos["niveles"]
    top, pie = 160, 150
    alto_nivel = (H - top - pie) / len(niveles)
    gx0, gx1 = 48, 560            # columna de figuras
    tx0, tx1 = 600, W - 48        # columna de texto
    f_nom, f_num = fuente(est, 30, "SemiBold"), fuente(est, 38, "Bold")
    f_det, f_ext = fuente(est, 19), fuente(est, 16)
    centros = []
    for i, nv in enumerate(niveles):
        y0 = top + i * alto_nivel
        caja = (gx0, y0 + 16, gx1, y0 + alto_nivel - 40)
        dibujar_grafico(lienzo, d, mini, nv["grafico"], caja)
        centros.append((y0 + 16, y0 + alto_nivel - 40))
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
            y = texto(d, (tx0, y), e, f_ext, c_sec, tx1 - tx0) + 2
        esc = nv["grafico"].get("escala", 1)
        if esc != 1:
            texto(d, (gx0, y0 + alto_nivel - 34), f"Cada figura = {esc} hombres", f_ext, c_sec)
        # separador fino entre niveles
        if i:
            d.line([gx0 * K, y0 * K, tx1 * K, y0 * K], fill=rgb(est["color_linea"], 90), width=K)

    # conexiones: de cada nivel al siguiente, con el número de subunidades
    xm = (gx0 + gx1) / 2
    for i in range(len(niveles) - 1):
        ya, yb = centros[i][1] + 2, centros[i + 1][0] - 2
        d.line([xm * K, ya * K, xm * K, yb * K], fill=c_lin, width=2 * K)
        d.polygon([((xm - 6) * K, (yb - 9) * K), ((xm + 6) * K, (yb - 9) * K), (xm * K, yb * K)], fill=c_lin)

    # notas y fuentes
    yp = H - pie + 20
    d.line([gx0 * K, (yp - 8) * K, tx1 * K, (yp - 8) * K], fill=rgb(est["color_linea"], 140), width=K)
    yp = texto(d, (gx0, yp + 6), datos.get("notas", ""), f_ext, c_txt, tx1 - gx0) + 6
    texto(d, (gx0, yp), "Fuentes: " + datos.get("fuentes", ""), f_ext, c_sec, tx1 - gx0)

    final = lienzo.resize((W, H), Image.LANCZOS).convert("RGB")
    salida = Path(a.salida) if a.salida else RAIZ / cfg["perfiles"]["organizacion"]["carpeta_publicadas"] / f"{a.id}.webp"
    salida.parent.mkdir(parents=True, exist_ok=True)
    final.save(salida, "WEBP", quality=90, method=6) if salida.suffix == ".webp" else final.save(salida)
    print(f"OK {salida}")


if __name__ == "__main__":
    main()
