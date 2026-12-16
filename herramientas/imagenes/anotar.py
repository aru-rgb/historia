#!/usr/bin/env python3
"""Diseño C · Equipamiento sobre el guerrero.

Dibuja líneas finas y rótulos sobre una imagen de guerrero ya generada, a partir
de herramientas/imagenes/equipamiento/<id>.json. No llama a OpenAI ni gasta nada.

El JSON guarda las posiciones en proporciones (0–1) de la imagen, así que el mismo
archivo sirve para grabar los rótulos en la imagen (este script) o para pintarlos
encima en la web con HTML/SVG y traducirlos.

Uso:
  python herramientas/imagenes/anotar.py guerrero-sumerio [--imagen RUTA] [--salida RUTA]
"""
import argparse
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

DIR = Path(__file__).resolve().parent
RAIZ = DIR.parent.parent

ESTILO = {
    "fuente": "herramientas/imagenes/fuentes/Outfit.ttf",
    "peso": "Medium",
    "tamano": 0.0185,          # fracción del ancho de la imagen
    "interlineado": 1.18,
    "color_texto": "#3E2C1E",
    "color_linea": "#3E2C1E",
    "grosor_linea": 0.0016,    # fracción del ancho
    "radio_punto": 0.0042,
    "color_punto": "#F4E6CC",
    "columna_izq": [0.03, 0.19],   # x inicial y final de los rótulos de la izquierda
    "columna_der": [0.80, 0.97],
    "separacion": 0.008,       # hueco entre rótulo y comienzo de la línea
}


def hexrgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def partir(texto, fuente, ancho, d):
    lineas, actual = [], ""
    for palabra in texto.split():
        prueba = (actual + " " + palabra).strip()
        if d.textlength(prueba, font=fuente) <= ancho or not actual:
            actual = prueba
        else:
            lineas.append(actual)
            actual = palabra
    if actual:
        lineas.append(actual)
    return lineas


def anotar(im, datos, estilo=ESTILO, escala=3):
    """Dibuja a escala ×3 y reduce, para que líneas y puntos salgan suavizados."""
    w, h = im.size
    W, H = w * escala, h * escala
    capa = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(capa)
    fuente = ImageFont.truetype(str(RAIZ / estilo["fuente"]), round(W * estilo["tamano"]))
    try:
        fuente.set_variation_by_name(estilo["peso"])
    except Exception:
        pass
    alto_linea = W * estilo["tamano"] * estilo["interlineado"]
    grosor = max(1, round(W * estilo["grosor_linea"]))
    radio = W * estilo["radio_punto"]
    sep = W * estilo["separacion"]
    for el in datos["elementos"]:
        izq = el["lado"] == "izq"
        x0, x1 = estilo["columna_izq"] if izq else estilo["columna_der"]
        ancho = (x1 - x0) * W
        lineas = partir(el["nombre"], fuente, ancho, d)
        # líneas equilibradas: se estrecha la caja mientras no aparezca una línea más
        while len(lineas) > 1 and ancho > W * 0.04:
            prueba = partir(el["nombre"], fuente, ancho - W * 0.004, d)
            if len(prueba) > len(lineas):
                break
            ancho, lineas = ancho - W * 0.004, prueba
        yc = el["y"] * H                       # centro vertical del bloque de texto
        y_ini = yc - alto_linea * (len(lineas) - 1) / 2
        anchos = [d.textlength(l, font=fuente) for l in lineas]
        for i, l in enumerate(lineas):
            x = x1 * W - anchos[i] if izq else x0 * W
            d.text((x, y_ini + i * alto_linea), l, font=fuente, fill=hexrgb(estilo["color_texto"]), anchor="lm")
        # la línea sale del lado del texto que mira al guerrero, a la altura de su centro
        ax = (x1 * W + sep) if izq else (x0 * W - sep)
        px, py = el["punto"][0] * W, el["punto"][1] * H
        d.line([(ax, yc), (px, py)], fill=hexrgb(estilo["color_linea"]) + (235,), width=grosor)
        d.ellipse([px - radio, py - radio, px + radio, py + radio],
                  fill=hexrgb(estilo["color_punto"]) + (255,), outline=hexrgb(estilo["color_linea"]) + (255,),
                  width=grosor)
    capa = capa.resize((w, h), Image.LANCZOS)
    base = im.convert("RGBA")
    base.alpha_composite(capa)
    return base.convert("RGB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("id")
    ap.add_argument("--imagen", help="Imagen del guerrero (por defecto la que indica el JSON)")
    ap.add_argument("--salida", help="Archivo de salida (por defecto img/equipamiento/<id>.webp)")
    a = ap.parse_args()
    datos = json.loads((DIR / "equipamiento" / f"{a.id}.json").read_text(encoding="utf-8"))
    origen = Path(a.imagen) if a.imagen else RAIZ / datos["imagen"]
    if not origen.exists():
        sys.exit(f"No encuentro la imagen {origen}. Si aún está en revisión, pásala con --imagen.")
    salida = Path(a.salida) if a.salida else RAIZ / "img" / "equipamiento" / f"{a.id}.webp"
    salida.parent.mkdir(parents=True, exist_ok=True)
    im = anotar(Image.open(origen), datos)
    if salida.suffix.lower() == ".webp":
        im.save(salida, "WEBP", quality=88, method=6)
    else:
        im.save(salida)
    print(f"OK {salida} · {len(datos['elementos'])} elementos")


if __name__ == "__main__":
    main()
