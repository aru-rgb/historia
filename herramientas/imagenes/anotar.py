#!/usr/bin/env python3
"""Diseño C · Equipamiento sobre el guerrero.

Dibuja líneas finas, rótulos y cotas sobre una imagen ya generada, a partir de un
JSON de anotaciones. No llama a OpenAI ni gasta nada. Sirve para:
  · armas, diseño C (equipamiento sobre el guerrero): equipamiento/<id>.json
  · vehículos, diseño C (despiece técnico):           despiece/<id>.json  (--datos despiece)

El JSON guarda las posiciones en proporciones (0–1) de la imagen, así que el mismo
archivo sirve para grabar los rótulos en la imagen (este script) o para pintarlos
encima en la web con HTML/SVG y traducirlos.

Uso:
  python herramientas/imagenes/anotar.py guerrero-sumerio [--imagen RUTA] [--salida RUTA]
  python herramientas/imagenes/anotar.py carro-de-guerra-sumerio --datos despiece --imagen RUTA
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
    "color_hipotetico": "#7A6048",
    "color_movimiento": "#9A3B2C",
    "leyenda_hipotetico": "Línea discontinua: reconstrucción hipotética",
}


def discontinua(d, a, b, color, grosor, trazo, hueco):
    import math
    (x0, y0), (x1, y1) = a, b
    L = math.hypot(x1 - x0, y1 - y0)
    if not L:
        return
    ux, uy = (x1 - x0) / L, (y1 - y0) / L
    t = 0.0
    while t < L:
        t2 = min(L, t + trazo)
        d.line([(x0 + ux * t, y0 + uy * t), (x0 + ux * t2, y0 + uy * t2)], fill=color, width=grosor)
        t = t2 + hueco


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


def anotar(im, datos, estilo=None, escala=3):
    """Dibuja a escala ×3 y reduce, para que líneas y puntos salgan suavizados.
    El JSON puede ajustar el estilo con una clave «estilo» (p. ej. columnas, tamaño)."""
    estilo = {**ESTILO, **datos.get("estilo", {}), **(estilo or {})}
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
        if not el.get("punto"):
            continue                           # pieza aún sin posición marcada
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
            color_t = estilo["color_hipotetico"] if el.get("hipotetico") else estilo["color_texto"]
            d.text((x, y_ini + i * alto_linea), l, font=fuente, fill=hexrgb(color_t), anchor="lm")
        # la línea sale del lado del texto que mira al guerrero, a la altura de su centro
        ax = (x1 * W + sep) if izq else (x0 * W - sep)
        px, py = el["punto"][0] * W, el["punto"][1] * H
        if el.get("hipotetico"):
            discontinua(d, (ax, yc), (px, py), hexrgb(estilo["color_hipotetico"]) + (235,), grosor,
                        W * 0.006, W * 0.004)
        else:
            d.line([(ax, yc), (px, py)], fill=hexrgb(estilo["color_linea"]) + (235,), width=grosor)
        d.ellipse([px - radio, py - radio, px + radio, py + radio],
                  fill=hexrgb(estilo["color_punto"]) + (255,), outline=hexrgb(estilo["color_linea"]) + (255,),
                  width=grosor)
    # cotas: línea con topes en los extremos y la medida en el centro
    for m in datos.get("medidas", []):
        (ax_, ay_), (bx_, by_) = m["de"], m["a"]
        ax_, ay_, bx_, by_ = ax_ * W, ay_ * H, bx_ * W, by_ * H
        col = hexrgb(estilo["color_linea"]) + (235,)
        d.line([(ax_, ay_), (bx_, by_)], fill=col, width=grosor)
        import math
        ang = math.atan2(by_ - ay_, bx_ - ax_) + math.pi / 2
        t = W * 0.006
        for px_, py_ in ((ax_, ay_), (bx_, by_)):
            d.line([(px_ - t * math.cos(ang), py_ - t * math.sin(ang)),
                    (px_ + t * math.cos(ang), py_ + t * math.sin(ang))], fill=col, width=grosor)
        mx, my = (ax_ + bx_) / 2, (ay_ + by_) / 2
        caja = d.textbbox((mx, my), m["texto"], font=fuente, anchor="mm")
        d.rectangle([caja[0] - 6, caja[1] - 4, caja[2] + 6, caja[3] + 4], fill=hexrgb(estilo.get("color_fondo_cota", "#E9C8A1")) + (255,))
        d.text((mx, my), m["texto"], font=fuente, fill=hexrgb(estilo["color_texto"]), anchor="mm")
    # flechas de movimiento (cómo funciona): curva suave con punta y texto opcional
    import math
    for mv in datos.get("movimientos", []):
        pts = [(x * W, y * H) for x, y in mv["puntos"]]
        if len(pts) == 2:
            (x0_, y0_), (x1_, y1_) = pts
            pts = [(x0_ + (x1_ - x0_) * t / 12, y0_ + (y1_ - y0_) * t / 12) for t in range(13)]
        elif len(pts) > 2:                      # Catmull-Rom
            q = [pts[0]] + pts + [pts[-1]]
            curva = []
            for i in range(1, len(q) - 2):
                p0, p1, p2, p3 = q[i - 1], q[i], q[i + 1], q[i + 2]
                for s_ in range(12):
                    t = s_ / 12
                    curva.append(tuple(0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t
                                             + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t ** 3) for k in (0, 1)))
            pts = curva + [pts[-1]]
        col = hexrgb(estilo["color_movimiento"]) + (230,)
        g2 = max(1, round(grosor * 2.2))
        d.line(pts[:-3], fill=col, width=g2, joint="curve")
        (ax_, ay_), (bx_, by_) = pts[-4], pts[-1]
        ang = math.atan2(by_ - ay_, bx_ - ax_)
        L_, A_ = g2 * 4, g2 * 2.4
        d.polygon([(bx_, by_), (ax_ + math.cos(ang + math.pi / 2) * A_, ay_ + math.sin(ang + math.pi / 2) * A_),
                   (ax_ + math.cos(ang - math.pi / 2) * A_, ay_ + math.sin(ang - math.pi / 2) * A_)], fill=col)
        if mv.get("texto"):
            tx, ty = mv.get("texto_en", mv["puntos"][len(mv["puntos"]) // 2])
            d.text((tx * W, ty * H), mv["texto"], font=fuente, fill=hexrgb(estilo["color_movimiento"]), anchor="mm")
    if any(e.get("hipotetico") and e.get("punto") for e in datos["elementos"]):
        yl = H * 0.975
        discontinua(d, (W * 0.025, yl), (W * 0.055, yl), hexrgb(estilo["color_hipotetico"]) + (235,), grosor,
                    W * 0.006, W * 0.004)
        d.text((W * 0.062, yl), estilo["leyenda_hipotetico"], font=fuente, fill=hexrgb(estilo["color_hipotetico"]),
               anchor="lm")
    capa = capa.resize((w, h), Image.LANCZOS)
    base = im.convert("RGBA")
    base.alpha_composite(capa)
    return base.convert("RGB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("id")
    ap.add_argument("--datos", default="equipamiento",
                    help="Carpeta del JSON: equipamiento, despiece, arq_seccion, vida_alimentacion, rel_objetos o inv_despiece")
    ap.add_argument("--imagen", help="Imagen del guerrero (por defecto la que indica el JSON)")
    ap.add_argument("--salida", help="Archivo de salida (por defecto img/equipamiento/<id>.webp)")
    a = ap.parse_args()
    datos = json.loads((DIR / a.datos / f"{a.id}.json").read_text(encoding="utf-8"))
    origen = Path(a.imagen) if a.imagen else RAIZ / datos["imagen"]
    if not origen.exists():
        sys.exit(f"No encuentro la imagen {origen}. Si aún está en revisión, pásala con --imagen.")
    cfg = json.loads((DIR / "config.json").read_text(encoding="utf-8"))
    if cfg.get("modo", "muestras") == "muestras":
        # pruebas de identidad visual: vista previa local, nunca se sube ni va a img/
        perfil = {"despiece": "despiece", "arq_seccion": "arq_seccion",
                  "vida_alimentacion": "vida_alimentacion", "rel_objetos": "rel_objetos",
                  "inv_despiece": "inv_despiece"}.get(a.datos, "equipamiento")
        sufijo = "" if perfil == "equipamiento" else "-rotulado"
        base = RAIZ / "vista-previa" / cfg["rutas_muestras"][perfil]
        salida = Path(a.salida) if a.salida else base / f"{a.id}{sufijo}.webp"
    else:
        carpeta_salida = {"equipamiento": "equipamiento", "despiece": "despiece-rotulado",
                          "arq_seccion": "arq-seccion-rotulada",
                          "vida_alimentacion": "vida-alimentacion-rotulada",
                          "rel_objetos": "rel-objetos-rotulada",
                          "inv_despiece": "inv-despiece-rotulado"}.get(a.datos, a.datos)
        salida = Path(a.salida) if a.salida else RAIZ / "img" / carpeta_salida / f"{a.id}.webp"
    salida.parent.mkdir(parents=True, exist_ok=True)
    im = anotar(Image.open(origen), datos)
    if salida.suffix.lower() == ".webp":
        im.save(salida, "WEBP", quality=88, method=6)
    else:
        im.save(salida)
    sin = [e["id"] for e in datos["elementos"] if not e.get("punto")]
    print(f"OK {salida} · {len(datos['elementos']) - len(sin)} elementos"
          + (f" · sin posición todavía: {', '.join(sin)}" if sin else ""))


if __name__ == "__main__":
    main()
