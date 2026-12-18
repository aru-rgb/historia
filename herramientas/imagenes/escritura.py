#!/usr/bin/env python3
"""Inventos · diseño G · Escritura y sistemas de conocimiento.

La IA (perfil «inv_escritura») dibuja los soportes con la superficie de escritura
EN BLANCO. Este script graba encima signos AUTÉNTICOS, tomados de una edición
fiable y escritos en Unicode, con la perspectiva de cada superficie y un efecto de
signo impreso en la arcilla o grabado en la piedra; después añade la transliteración
y la traducción. La IA nunca escribe ni inventa signos.

Datos: herramientas/imagenes/inv_escritura/<id>.json
  · superficies: esquinas (sup. izq., sup. der., inf. der., inf. izq.; en proporción
    0–1 de la imagen) y líneas de texto en Unicode.
  · transcripcion: para cada línea, transliteración y traducción.
  · verificado: false mientras el texto no se haya cotejado con la edición citada;
    entonces la imagen lleva el aviso «Texto pendiente de verificar».
  · elementos (opcional): rótulos con anotar.py (soporte, cálamo, sello…).

Uso:
  python herramientas/imagenes/escritura.py ladrillo-de-ur-namma --imagen RUTA [--salida RUTA]
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

import anotar

DIR = Path(__file__).resolve().parent
RAIZ = DIR.parent.parent
FUENTES = {"cuneiforme": DIR / "fuentes" / "NotoSansCuneiform-Regular.ttf",
           "latina": DIR / "fuentes" / "Cinzel-Medium.woff"}       # capitales romanas (OFL)


def coeficientes(destino, origen):
    """Coeficientes de Image.transform(PERSPECTIVE) que llevan el cuadrilátero
    destino (en la imagen) al rectángulo origen (texto plano)."""
    filas = []
    for (x, y), (u, v) in zip(destino, origen):
        filas.append([x, y, 1, 0, 0, 0, -u * x, -u * y])
        filas.append([0, 0, 0, x, y, 1, -v * x, -v * y])
    A = np.array(filas, dtype=float)
    b = np.array([c for par in origen for c in par], dtype=float)
    return np.linalg.solve(A, b).tolist()


def texto_plano(sup, ancho, alto, escala=3):
    """Máscara con las líneas de signos centradas en un rectángulo ancho × alto."""
    W, H = ancho * escala, alto * escala
    mascara = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(mascara)
    lineas = sup["lineas"]
    margen = sup.get("margen", 0.08)
    alto_linea = H * (1 - 2 * margen) / len(lineas)
    tam = alto_linea * sup.get("tamano", 0.78)
    f = ImageFont.truetype(str(FUENTES[sup.get("fuente", "cuneiforme")]), max(8, round(tam)))
    for i, l in enumerate(lineas):                  # que ninguna línea se salga de ancho
        while d.textlength(l, font=f) > W * (1 - 2 * margen) and f.size > 8:
            f = f.font_variant(size=f.size - 2)
    for i, l in enumerate(lineas):
        y = H * margen + alto_linea * (i + 0.5)
        x = W * margen if sup.get("alineacion", "izquierda") == "izquierda" else W / 2
        d.text((x, y), l, font=f, fill=255, anchor="lm" if sup.get("alineacion", "izquierda") == "izquierda" else "mm")
        if sup.get("renglones", True) and i:        # líneas de renglón, como en muchas tablillas
            d.line([(W * margen * 0.6, H * margen + alto_linea * i), (W * (1 - margen * 0.6), H * margen + alto_linea * i)],
                   fill=150, width=max(1, escala))
    return mascara.resize((ancho, alto), Image.LANCZOS)


def grabar(im, sup):
    """Pone la máscara en perspectiva sobre la superficie y la «hunde» en el material."""
    w, h = im.size
    if not sup.get("esquinas"):
        return im                      # esquinas sin marcar todavía: se marcan sobre la imagen generada
    esq = [(x * w, y * h) for x, y in sup["esquinas"]]
    ancho = int(max(np.hypot(esq[1][0] - esq[0][0], esq[1][1] - esq[0][1]), np.hypot(esq[2][0] - esq[3][0], esq[2][1] - esq[3][1])))
    alto = int(max(np.hypot(esq[3][0] - esq[0][0], esq[3][1] - esq[0][1]), np.hypot(esq[2][0] - esq[1][0], esq[2][1] - esq[1][1])))
    plano = texto_plano(sup, ancho, alto)
    origen = [(0, 0), (ancho, 0), (ancho, alto), (0, alto)]
    mascara = plano.transform((w, h), Image.PERSPECTIVE, coeficientes(esq, origen), Image.BICUBIC)
    prof = sup.get("profundidad", 0.55)
    desplaz = max(1, round(w / 900))
    sombra = ImageChops.offset(mascara, -desplaz, -desplaz)          # borde superior izquierdo, en sombra
    luz = ImageChops.subtract(ImageChops.offset(mascara, desplaz, desplaz), mascara)   # borde inferior derecho, iluminado
    base = np.asarray(im.convert("RGB")).astype(np.float32)
    m = np.asarray(mascara.filter(ImageFilter.GaussianBlur(0.4))).astype(np.float32)[..., None] / 255
    s = np.asarray(sombra).astype(np.float32)[..., None] / 255
    l = np.asarray(luz.filter(ImageFilter.GaussianBlur(0.6))).astype(np.float32)[..., None] / 255
    base = base * (1 - prof * 0.55 * m) * (1 - prof * 0.35 * s)
    base = base + (255 - base) * (prof * 0.35 * l)
    return Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))


def panel(im, datos, estilo):
    """Transliteración y traducción, en la columna libre de la derecha."""
    d = ImageDraw.Draw(im)
    w, h = im.size
    x0, x1 = estilo.get("panel_x", [0.80, 0.975])
    f_t = ImageFont.truetype(str(DIR / "fuentes" / "Outfit.ttf"), round(w * 0.0115))
    try:
        f_t.set_variation_by_name("SemiBold")
    except Exception:
        pass
    f = ImageFont.truetype(str(DIR / "fuentes" / "Outfit.ttf"), round(w * 0.0105))
    f_i = f.font_variant()
    try:
        f.set_variation_by_name("Regular")
        f_i.set_variation_by_name("Medium")
    except Exception:
        pass
    color, sec = anotar.hexrgb("#3E2C1E"), anotar.hexrgb("#6B5038")
    y = h * estilo.get("panel_y", 0.10)
    def escribir(t, fnt, col):
        nonlocal y
        for l in anotar.partir(t, fnt, (x1 - x0) * w, d):
            d.text((x0 * w, y), l, font=fnt, fill=col, anchor="la")
            y += fnt.size * 1.3
    escribir(datos.get("titulo_panel", "TRANSLITERACIÓN Y TRADUCCIÓN"), f_t, sec)
    y += h * 0.01
    for i, t in enumerate(datos["transcripcion"], 1):
        escribir(f"{i}. {t['translit']}", f_i, color)
        escribir(t["traduccion"], f, sec)
        y += h * 0.006
    if datos.get("traduccion_completa"):
        y += h * 0.01
        escribir(datos["traduccion_completa"], f, color)
    y += h * 0.012
    escribir("Edición: " + datos.get("edicion", ""), f, sec)
    return im


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("id")
    ap.add_argument("--imagen", help="Imagen del soporte en blanco (por defecto la del JSON)")
    ap.add_argument("--salida")
    ap.add_argument("--sin-panel", action="store_true",
                    help="Solo los signos grabados: la transcripción y la traducción las pone la web, traducibles")
    a = ap.parse_args()
    cfg = json.loads((DIR / "config.json").read_text(encoding="utf-8"))
    datos = json.loads((DIR / "inv_escritura" / f"{a.id}.json").read_text(encoding="utf-8"))
    origen = Path(a.imagen) if a.imagen else RAIZ / datos["imagen"]
    im = Image.open(origen).convert("RGB")
    for sup in datos["superficies"]:
        im = grabar(im, sup)
    estilo = datos.get("estilo", {})
    if datos.get("transcripcion") and not a.sin_panel:
        im = panel(im, datos, estilo)
    if datos.get("elementos") and not a.sin_panel:
        im = anotar.anotar(im, datos)
    if not datos.get("verificado"):
        d = ImageDraw.Draw(im)
        f = ImageFont.truetype(str(DIR / "fuentes" / "Outfit.ttf"), round(im.width * 0.011))
        d.text((im.width * 0.02, im.height * 0.975), "Texto pendiente de verificar con la edición citada: no publicar",
               font=f, fill=(154, 59, 44), anchor="lm")
        print("AVISO: texto sin verificar (\"verificado\": false). No se debe publicar así.")
    if a.salida:
        salida = Path(a.salida)
    elif cfg.get("modo", "muestras") == "muestras":
        salida = RAIZ / "vista-previa" / cfg["rutas_muestras"]["inv_escritura"] / f"{a.id}.webp"
    else:
        salida = RAIZ / "img" / "inv-escritura-rotulada" / f"{a.id}.webp"
    salida.parent.mkdir(parents=True, exist_ok=True)
    im.save(salida, "WEBP", quality=90, method=6) if salida.suffix == ".webp" else im.save(salida)
    print(f"OK {salida}")


if __name__ == "__main__":
    main()
