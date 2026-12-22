#!/usr/bin/env python3
"""Genera campanas/*.json (el juego «Campaña») a partir de los .txt de esta carpeta. Formato y reglas: LEEME.md.

    python3 herramientas/campanas/construir.py --comprobar   # valida sin escribir; sale con 1 si hay errores
    python3 herramientas/campanas/construir.py               # valida y escribe
"""
import hashlib, json, sys
from pathlib import Path

AQUI, RAIZ = Path(__file__).parent, Path(__file__).resolve().parents[2]
SALIDA = RAIZ / "campanas"
CATEGORIAS = [("teniente", 3, 5), ("capitan", 6, 10), ("coronel", 11, 20), ("general", 21, 10**6)]
# preguntas por intento: ver REPARTO en campana/campana.js
MIN_ETAPA, MIN_COMUN, MIN_CRONO = 5, 6, 8
CAMPOS_ETAPA = ["nombre", "tipo", "fecha", "ano", "bandos", "antes", "historia"]
errores = []


def mal(donde, texto):
    errores.append(f"{donde}: {texto}")


def pregunta(linea, donde, prefijo):
    cuerpo, _, final = linea.partition(" = ")
    partes, cola = [x.strip() for x in cuerpo.split(" | ")], [x.strip() for x in final.split(" | ")]
    if len(cola) != 2 or len(partes) < 6 or partes[0] not in "123":
        return mal(donde, f"línea mal escrita: {linea[:70]}")
    nivel, texto, *opciones = partes
    if len(set(o.lower() for o in opciones)) != len(opciones):
        mal(donde, f"opciones repetidas: {texto}")
    # el identificador sale del texto: corregir una respuesta no lo cambia, reescribir la pregunta sí
    ident = prefijo + ":" + hashlib.sha1(texto.encode()).hexdigest()[:8]
    return {"i": ident, "n": int(nivel), "p": texto, "o": opciones, "x": cola[0], "f": cola[1]}


def leer(archivo, catalogo, batallas):
    c = {"fuentes": {}, "lugares": [], "rotulos": [], "paso": [], "crono": [], "comun": [], "etapas": []}
    zona, actual = "cabecera", None
    for n, linea in enumerate(archivo.read_text(encoding="utf-8").splitlines(), 1):
        linea, donde = linea.strip(), f"{archivo.name}:{n}"
        if not linea or linea.startswith("#"):
            continue
        if linea.startswith("["):
            zona, _, clave = linea[1:].partition("]")
            if zona == "etapa":
                actual = {"id": clave.strip(), "q": []}
                c["etapas"].append(actual)
            continue
        if zona == "crono":
            c["crono"].append([x.strip() for x in linea.split(" | ")])
            if len(c["crono"][-1]) != 2:
                mal(donde, "cada hecho lleva texto y fecha")
        elif zona == "comun" or linea[:3] in ("1 |", "2 |", "3 |"):
            q = pregunta(linea, donde, actual["id"] if zona == "etapa" else "comun")
            if q:
                (actual["q"] if zona == "etapa" else c["comun"]).append(q)
        else:
            k, sep, v = linea.partition(":")
            v = v.strip()
            if not sep:
                mal(donde, "falta «clave: valor»")
            elif zona == "etapa":
                actual[k] = v
            elif k == "fuente":
                a, _, b = v.partition(" | ")
                c["fuentes"][a.strip()] = b.strip()
            elif k == "lugar":
                a, _, b = v.partition(" | ")
                c["lugares"].append([*map(float, a.split()), b.strip()])
            elif k == "zona":
                a, _, b = v.partition(" | ")
                c["zona"] = [*map(float, a.split()), b.strip()]
            elif k == "paso":
                c["paso"].append(v)
            elif k == "rotulo":
                a, nombre, clase = (x.strip() for x in v.split(" | "))
                if clase not in ("mar", "region", "rio"):
                    mal(donde, f"clase de rótulo desconocida: {clase}")
                c["rotulos"].append([*map(float, a.split()), nombre, clase])
            else:
                c[k] = v

    nom = archivo.stem
    for k in ("id", "titulo", "corto", "fechas", "resumen", "desde", "encuadre", "carta", "ruta", "notamapa"):
        if not c.get(k):
            mal(nom, f"falta «{k}»")
    if c.get("id") != nom:
        mal(nom, "el id y el nombre del archivo no coinciden")
    if errores:
        return None

    puntos, anterior = {}, None
    for e in c["etapas"]:
        d = f"{nom}/{e['id']}"
        for k in CAMPOS_ETAPA:
            if not e.get(k):
                mal(d, f"falta «{k}»")
        # el lugar y su precisión salen del mapa de batallas; si no está allí, se escribe a mano
        if "batalla" in e:
            b = batallas.get(e["batalla"])
            if not b or "g" not in b:
                mal(d, f"«{e['batalla']}» no está en batallas.json con lugar")
                continue
            e["g"], e["pr"], e["ficha"] = b["g"], b["p"], e.pop("batalla")
            e["donde"] = e.get("donde") or catalogo[e["ficha"]]["lu"]
            if b.get("l") and b["p"] == "d":
                e["nota"] = b["l"]
        elif "punto" in e:
            la, lo, pr = e.pop("punto").split()
            e["g"], e["pr"] = [float(la), float(lo)], pr
        elif "sinlugar" in e:
            e["g"], e["pr"] = [*map(float, e.pop("sinlugar").split())], "n"
        else:
            mal(d, "falta el lugar: batalla, punto o sinlugar")
            continue
        if e.get("ficha") and e["ficha"] not in catalogo:
            mal(d, f"la ficha «{e['ficha']}» no existe")
        e["ano"] = int(e["ano"])
        if anterior is not None and e["ano"] < anterior:
            mal(d, "las etapas no están en orden cronológico")
        anterior, puntos[e["id"]] = e["ano"], e["g"]
        for v in (1, 2, 3):
            if sum(q["n"] == v for q in e["q"]) < MIN_ETAPA:
                mal(d, f"menos de {MIN_ETAPA} preguntas de nivel {v}")
    for v in (1, 2, 3):
        if sum(q["n"] == v for q in c["comun"]) < MIN_COMUN:
            mal(nom, f"menos de {MIN_COMUN} preguntas comunes de nivel {v}")
    if len(c["crono"]) < MIN_CRONO:
        mal(nom, f"menos de {MIN_CRONO} hechos en la cronología")
    todas = c["comun"] + [q for e in c["etapas"] for q in e["q"]]
    vistas = set()
    for q in todas:
        if q["f"] not in c["fuentes"]:
            mal(nom, f"fuente desconocida «{q['f']}»: {q['p']}")
        if q["p"] in vistas:
            mal(nom, f"pregunta repetida: {q['p']}")
        vistas.add(q["p"])
    ruta = []
    for p in c.pop("paso"):
        if p in puntos:
            ruta.append(puntos[p])
        else:
            a, _, b = p.partition(" | ")
            try:
                ruta.append([*map(float, a.split())] + ([b.strip()] if b else []))
            except ValueError:
                mal(nom, f"paso mal escrito: {p}")
    c["marcha"], c["ruta"] = c["ruta"] == "marcha", ruta or [e["g"] for e in c["etapas"] if "g" in e]
    c["encuadre"] = [*map(float, c["encuadre"].split())]
    caja = [*map(float, c.pop("carta").split(" | ")[0].split())]
    carta = SALIDA / f"carta-{nom}.json"
    if not carta.exists() or json.loads(carta.read_text(encoding="utf-8"))["caja"] != caja:
        mal(nom, "falta la carta o es de otra zona: ejecuta construir_carta.py")
    for k in ("civ", "doc"):
        if c.get(k) and c[k] not in catalogo:
            mal(nom, f"«{c[k]}» no existe en el catálogo")
    c["cat"] = next((k for k, a, b in CATEGORIAS if a <= len(c["etapas"]) <= b), None)
    if not c["cat"]:
        mal(nom, "una campaña necesita al menos 3 batallas")
    c["ver"] = hashlib.sha1(json.dumps(c, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:10]
    return c


def main():
    catalogo = {x["id"]: x for x in json.loads((RAIZ / "catalog.json").read_text(encoding="utf-8"))["items"]}
    batallas = json.loads((RAIZ / "batallas.json").read_text(encoding="utf-8"))["batallas"]
    orden = [x for x in (AQUI / "orden.txt").read_text(encoding="utf-8").split() if x]
    if {p.stem for p in AQUI.glob("*.txt")} - {"orden"} != set(orden):
        mal("orden.txt", "no nombra exactamente las campañas que hay en la carpeta")
    campanas = [leer(AQUI / f"{x}.txt", catalogo, batallas) for x in orden if (AQUI / f"{x}.txt").exists()]
    if errores:
        print("\n".join(errores))
        return 1
    for c in campanas:
        print(f"{c['id']}: {len(c['etapas'])} etapas ({c['cat']}), {len(c['comun']) + sum(len(e['q']) for e in c['etapas'])} preguntas, {len(c['crono'])} hechos fechados")
    if "--comprobar" in sys.argv:
        return 0
    SALIDA.mkdir(exist_ok=True)
    indice = [{k: c[k] for k in ("id", "titulo", "corto", "fechas", "resumen", "cat")} | {"n": len(c["etapas"])} for c in campanas]
    for nombre, datos in [("indice", indice)] + [(c["id"], c) for c in campanas]:
        (SALIDA / f"{nombre}.json").write_text(json.dumps(datos, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
