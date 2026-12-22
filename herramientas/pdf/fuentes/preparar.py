#!/usr/bin/env python3
"""Crea las letras de grosor fijo que usa el PDF. Solo hace falta si se cambia de letra.

Con las letras variables, Chromium guarda cada signo como un dibujo (Type 3): el PDF se ve peor en
pantalla y no lleva el nombre de la letra. Uso, con fonttools instalado:

    python3 herramientas/pdf/fuentes/preparar.py Outfit.ttf Inter.ttf Inter-Italic.ttf

(los originales variables son los de https://github.com/google/fonts, licencia OFL)."""
import sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

SIGNOS = [*range(0x20, 0x250), *range(0x250, 0x370), *range(0x370, 0x400), *range(0x1E00, 0x1F00), *range(0x2000, 0x2190), *range(0x2190, 0x2300), *range(0x25A0, 0x2700), 0xFFFD]
GROSORES = {"Outfit": [400, 500, 600, 700, 800], "Inter": [400, 500, 600, 700], "Inter-Italic": [400, 500, 600, 700]}
for origen, (nombre, pesos) in zip(sys.argv[1:], GROSORES.items()):
    for w in pesos:
        f = TTFont(origen)
        ejes = {a.axisTag: a.defaultValue for a in f["fvar"].axes} | {"wght": w}
        f = instancer.instantiateVariableFont(f, ejes)
        for n in (1, 4, 6, 16):
            f["name"].setName(f"{nombre}-{w}", n, 3, 1, 0x409)
        s = subset.Subsetter(subset.Options(name_IDs=["*"], layout_features=["kern", "liga", "calt", "ccmp", "locl", "mark", "mkmk", "tnum"]))
        s.populate(unicodes=SIGNOS); s.subset(f)
        f.save(Path(__file__).parent / f"{nombre}-{w}.ttf")
