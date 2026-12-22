#!/usr/bin/env python3
"""Construye batallas.json (datos del mapa de batallas) y corrige en catalog.json fechas y coordenadas.

Uso, desde la raíz del repositorio:
    python3 herramientas/batallas/construir.py            escribe batallas.json y catalog.json
    python3 herramientas/batallas/construir.py --comprobar   solo valida; sale con 1 si hay errores

Se puede ejecutar las veces que haga falta. Ver LEEME.md.
"""
import collections
import glob
import json
import math
import os
import re
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(AQUI))
# Un título que empieza así es, en principio, un hecho de armas.
TITULO = re.compile(
    r"^(gran |primera |segunda |tercera |cuarta |quinta )?(batallas?|asedios?|sitios? de|combates?|escaramuza|"
    r"saqueo|toma de|captura de|asalto|desembarco|bombardeo|ofensiva|operación|ataque|caída de|emboscada|"
    r"desastre|cerco|carga|incursión|levantamiento del sitio|defensa de)\b", re.I)
PRECISION = {"exacta": "e", "aproximada": "a", "discutida": "d", "ninguna": "n"}
DIA = re.compile(r"^\d{1,2} [a-z]{3}\w*\.? (?:de )?(\d{1,4})( a\. C\.)?$")
KM_ACUERDO = 10  # dos fuentes a menos de esta distancia se consideran de acuerdo


def lineas(nombre):
    with open(os.path.join(AQUI, nombre), encoding="utf-8") as f:
        for n, linea in enumerate(f, 1):
            linea = linea.rstrip("\n")
            if linea and not linea.startswith("#"):
                yield n, linea


def km(a, b):
    p = math.pi / 180
    h = (math.sin((b[0] - a[0]) * p / 2) ** 2
         + math.cos(a[0] * p) * math.cos(b[0] * p) * math.sin((b[1] - a[1]) * p / 2) ** 2)
    return 12742 * math.asin(min(1, math.sqrt(h)))


def lista(texto):
    return [v.strip() for v in texto.split(" + ") if v.strip()]


def leer(errores):
    fichas = {}
    for ruta in sorted(glob.glob(os.path.join(AQUI, "fichas-*.txt"))):
        nombre = os.path.basename(ruta)
        for n, linea in lineas(nombre):
            c = linea.split("|")
            if len(c) not in (8, 11) or c[6] not in ("", "0", "1", "2"):
                errores.append(f"{nombre}:{n}: línea mal formada")
                continue
            if c[0] in fichas:
                errores.append(f"{nombre}:{n}: ficha repetida {c[0]}")
            fichas[c[0]] = c
    datos = {
        "fichas": fichas,
        "no": {l.strip() for _, l in lineas("no-son-batallas.txt")},
        "repetidas": dict(l.strip().split("=") for _, l in lineas("repetidas.txt")),
        "guerras": dict(l.split("=", 1) for _, l in lineas("guerras.txt")),
        "coordenadas": {}, "fuentes": {}, "lugares": {}, "articulos": {}, "referencias": {},
    }
    for _, l in lineas("coordenadas.txt"):
        i, la, lo = l.split("|")
        datos["coordenadas"][i] = [float(la), float(lo)]
    for _, l in lineas("fuentes.txt"):
        i, fuente, ref, nombre, la, lo, guerra = l.split("|")
        datos["fuentes"][i] = dict(f=fuente, ref=ref, g=[float(la), float(lo)], w=guerra)
    for n, l in lineas("lugares-revisados.txt"):
        c = l.split("|")
        if len(c) != 6 or c[3] not in PRECISION:
            errores.append(f"lugares-revisados.txt:{n}: línea mal formada")
            continue
        datos["lugares"][c[0]] = c
    for n, l in lineas("articulos.txt"):
        c = l.split("|")
        if len(c) != 5 or c[1] not in ("es", "en") or not c[2]:
            errores.append(f"articulos.txt:{n}: línea mal formada")
            continue
        datos["articulos"][c[0]] = c
    for n, l in lineas("referencias.txt"):
        i, _, obras = l.partition("|")
        if not obras.strip():
            errores.append(f"referencias.txt:{n}: línea mal formada")
            continue
        datos["referencias"][i] = [o.strip() for o in obras.split(" ; ")]
    datos["de_wikipedia"] = {l.split("|")[0] for _, l in lineas("fichas-5-wikipedia.txt")}
    for i, c in fichas.items():
        if c[7].startswith("="):
            datos["repetidas"][i] = c[7][1:]
    return datos


def situar(item, datos):
    """Coordenadas, precisión y explicación de una batalla."""
    i = item["id"]
    original = datos["coordenadas"].get(i)
    fuente = datos["fuentes"].get(i)
    revisado = datos["lugares"].get(i)
    g = original or (fuente and fuente["g"]) or item.get("g")
    nota = ""
    if not g:
        precision = "n"
    elif not fuente:
        precision, nota = "a", "Sin una segunda fuente que confirme el punto."
    elif not original:
        precision = "e"
    else:
        d = km(original, fuente["g"])
        precision = "e" if d <= KM_ACUERDO else "a"
        if d > KM_ACUERDO:
            nota = f"Las fuentes sitúan la batalla en puntos separados por unos {round(d)} km."
    if revisado:
        _, la, lo, p, lugar, motivo = revisado
        if la:
            g = [float(la), float(lo)]
        precision, nota = PRECISION[p], motivo
        if lugar:
            item["lu"] = lugar
    if precision == "n":
        g = None
    return g, precision, nota


def construir():
    errores = []
    datos = leer(errores)
    with open(os.path.join(RAIZ, "catalog.json"), encoding="utf-8") as f:
        catalogo = json.load(f)
    items = {x["id"]: x for x in catalogo["items"]}
    fichas, repetidas = datos["fichas"], datos["repetidas"]
    # «9 ago. 378» se había leído como el año 9: el año es el último número.
    for x in catalogo["items"]:
        m = DIA.match(x.get("f") or "")
        if m and x.get("y") and abs(x["y"][0]) <= 31:
            x["y"] = [int(m[1]) * (-1 if m[2] else 1)] * 2
    ids = [x["id"] for x in catalogo["items"]
           if x["id"] not in datos["no"]
           and (x["id"] in fichas or (x["c"] == "acc" and TITULO.search(x["t"])))]
    for origen in ("fichas", "repetidas", "coordenadas", "fuentes", "lugares", "articulos", "referencias"):
        errores += [f"{origen}: no existe la ficha {i}" for i in datos[origen] if i not in items]
    errores += [f"no-son-batallas: no existe la ficha {i}" for i in datos["no"] if i not in items]
    errores += [f"repetidas: {a} apunta a {b}, que no vale" for a, b in repetidas.items()
                if b not in items or b in repetidas or b in datos["no"]]
    sin_traducir = {f["w"] for i, f in datos["fuentes"].items()
                    if i not in fichas and i not in repetidas and f["w"] and f["w"] not in datos["guerras"]}
    errores += [f"guerras.txt: falta traducir «{w}»" for w in sorted(sin_traducir)]
    if errores:
        return catalogo, None, errores

    guerras, civs = [], []
    n_guerra, n_civ = {}, {}

    def indice(valor, valores, mapa):
        if valor not in mapa:
            mapa[valor] = len(valores)
            valores.append(valor)
        return mapa[valor]

    tambien = collections.defaultdict(list)
    for a, b in repetidas.items():
        tambien[b].append(a)
    salida = {}
    for i in ids:
        x, c, fuente = items[i], fichas.get(i), datos["fuentes"].get(i)
        g, precision, nota = situar(x, datos)
        if c and len(c) == 11:
            x["y"] = [int(c[8]), int(c[8])]
            x["f"] = c[8]
            if c[9]:
                x["lu"] = c[9]
        if g:
            x["g"] = [round(g[0], 3), round(g[1], 3)]
        elif precision == "n":
            x.pop("g", None)
        if i in repetidas:
            continue
        b = {"p": precision}
        if g:
            b["g"] = x["g"]
        articulo = datos["articulos"].get(i)
        guerra = (c and c[1] or fuente and datos["guerras"].get(fuente["w"], "") or articulo and articulo[3])
        if guerra:
            b["w"] = indice(guerra, guerras, n_guerra)
        if c:
            b["b"] = [[[indice(v, civs, n_civ) for v in lista(c[k])], lista(c[k + 1])] for k in (2, 4)]
            if c[6]:
                b["r"] = int(c[6])
            if c[7]:
                b["n"] = c[7]
        if articulo:
            # s: artículo de Wikipedia; a: los bandos salen de él (si no, la ficha es propia y está cotejada)
            b["s"] = articulo[1:3]
            if i in datos["de_wikipedia"]:
                b["a"] = 1
            if articulo[4]:
                b["t"] = articulo[4]
        if i in datos["referencias"]:
            b["q"] = datos["referencias"][i]
        if nota:
            b["l"] = nota
        if fuente:
            b["f"] = [fuente["f"], fuente["ref"]]
        if tambien[i]:
            b["o"] = sorted(tambien[i])
        salida[i] = b
    # Las repetidas llevan a su ficha principal: comparten punto y fecha en el mapa general.
    for a, b in repetidas.items():
        if salida.get(b, {}).get("g"):
            items[a]["g"] = salida[b]["g"]
    for i, b in salida.items():
        if b["p"] != "n" and not (-90 <= b["g"][0] <= 90 and -180 <= b["g"][1] <= 180):
            errores.append(f"{i}: coordenadas imposibles")
        if "y" not in items[i]:
            errores.append(f"{i}: sin fecha")
    return catalogo, {"guerras": guerras, "civs": civs, "batallas": salida}, errores


def guardar(nombre, datos):
    with open(os.path.join(RAIZ, nombre), "w", encoding="utf-8") as f:
        json.dump(datos, f, ensure_ascii=False, separators=(",", ":"))


def main():
    catalogo, mapa, errores = construir()
    for e in errores:
        print("ERROR", e)
    if errores:
        return 1
    b = mapa["batallas"]
    cuenta = collections.Counter(v["p"] for v in b.values())
    print(f"{len(b)} batallas: {cuenta['e']} exactas, {cuenta['a']} aproximadas, {cuenta['d']} discutidas, "
          f"{cuenta['n']} sin marcador")
    print(f"con artículo de Wikipedia {sum('s' in v for v in b.values())}")
    print(f"con bandos {sum('b' in v for v in b.values())}, con guerra {sum('w' in v for v in b.values())}, "
          f"con segunda fuente {sum('f' in v for v in b.values())}; {len(mapa['guerras'])} guerras, "
          f"{len(mapa['civs'])} bandos")
    if "--comprobar" not in sys.argv:
        guardar("batallas.json", mapa)
        guardar("catalog.json", catalogo)
    return 0


if __name__ == "__main__":
    sys.exit(main())
