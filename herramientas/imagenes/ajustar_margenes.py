#!/usr/bin/env python3
"""Abre márgenes laterales en una lámina sobre pergamino SIN regenerarla (no gasta créditos).

Reduce la lámina entera con la misma proporción, la centra sobre pergamino
continuo tomado de la propia imagen (sus franjas vacías) y funde los bordes,
para que los rótulos por código tengan sitio a los lados. Las coordenadas de las
anotaciones se transforman igual: x' = 0,5 + (x - 0,5) · escala; y' = 0,5 + (y - 0,5) · escala.

Uso: python ajustar_margenes.py ENTRADA.webp SALIDA.webp --escala 0.80 [--datos carpeta/id.json]
"""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageFilter, ImageOps


def fondo_pergamino(im: Image.Image) -> Image.Image:
    w, h = im.size
    tira = im.crop((0, 0, w, max(40, h // 14)))            # franja superior vacía
    capas = []
    y = 0
    while y < h:
        t = tira if (y // tira.height) % 2 == 0 else ImageOps.flip(tira)
        capas.append((t, y))
        y += tira.height
    f = Image.new("RGB", (w, h))
    for t, y in capas:
        f.paste(t, (0, y))
    return f.filter(ImageFilter.GaussianBlur(1.2))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("entrada")
    ap.add_argument("salida")
    ap.add_argument("--escala", type=float, default=0.80)
    ap.add_argument("--datos", help="JSON de anotaciones cuyos puntos hay que transformar (se reescribe)")
    a = ap.parse_args()
    im = Image.open(a.entrada).convert("RGB")
    w, h = im.size
    s = a.escala
    pw, ph = round(w * s), round(h * s)
    peq = im.resize((pw, ph), Image.LANCZOS)
    mascara = Image.new("L", (pw, ph), 0)
    borde = max(12, round(min(pw, ph) * 0.03))
    mascara.paste(255, (borde, borde, pw - borde, ph - borde))
    mascara = mascara.filter(ImageFilter.GaussianBlur(borde / 2))
    lienzo = fondo_pergamino(im)
    lienzo.paste(peq, ((w - pw) // 2, (h - ph) // 2), mascara)
    lienzo.save(a.salida, "WEBP", quality=92, method=6)
    if a.datos:
        p = Path(a.datos)
        d = json.loads(p.read_text(encoding="utf-8"))
        for e in d.get("elementos", []):
            if e.get("punto"):
                x, y = e["punto"]
                e["punto"] = [round(0.5 + (x - 0.5) * s, 4), round(0.5 + (y - 0.5) * s, 4)]
        d["_ajuste_margenes"] = f"Lámina reducida al {round(s * 100)} % y centrada sin regenerar (ajustar_margenes.py); puntos transformados."
        p.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"OK {a.salida} · contenido al {round(s * 100)} % · márgenes laterales de {round((1 - s) / 2 * 100)} %")


if __name__ == "__main__":
    main()
