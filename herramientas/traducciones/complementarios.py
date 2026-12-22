#!/usr/bin/env python3
"""Traduce los documentos complementarios (herramientas/complementarios/textos) con el motor de general.py.

Todos comparten memoria/complementarios.<idioma>.json y aprovechan la del documento general, así que una frase
repetida se traduce una sola vez. El título y el resumen de cada ficha se traducen igual y van a i18n/catalog-<idioma>.json.

  python3 herramientas/traducciones/complementarios.py pendientes ID…     segmentos sin traducir, numerados
  python3 herramientas/traducciones/complementarios.py anotar F           líneas «número|inglés ¦ francés ¦ catalán» de la última lista
  python3 herramientas/traducciones/complementarios.py construir ID…      escribe docs/<idioma>/<id>.html, fichas y docs/traducidos.json"""
import json, re, sys, tempfile
from pathlib import Path
import general as g

ORDEN = ("en", "fr", "ca")
LISTA = Path(tempfile.gettempdir()) / "traducir-complementarios.json"


def memorias(idioma):
    f, propia = g.memoria("complementarios", idioma)
    return f, propia, {**g.memoria("sumer", idioma)[1], **propia}


def fichas():
    return {x["id"]: x for x in json.loads((g.RAIZ / "catalog.json").read_text("utf-8"))["items"]}


def catalogo(idioma):
    f = g.RAIZ / "i18n" / f"catalog-{idioma}.json"
    return f, json.loads(f.read_text("utf-8"))


def faltan(i, idioma, mem, ficha):
    """Segmentos que faltan: los del documento, más el resumen y el título si el catálogo no lo tiene ya."""
    _, falta = g.montar(i, idioma, mem)
    _, cat = catalogo(idioma)
    extra = [ficha["x"]] + ([ficha["t"]] if i not in cat["t"] else [])
    return [t for t in extra if t not in mem] + falta


def marcas(s):
    return sorted(re.findall(r"\]\((\d+)\)", s)), s.count("**")


def main():
    orden, *resto = sys.argv[1:]
    fs = fichas()
    if orden == "pendientes":
        lista = []
        for i in resto:
            for idioma in ORDEN:
                for t in faltan(i, idioma, memorias(idioma)[2], fs[i]):
                    if t not in lista:
                        lista.append(t)
        LISTA.write_text(json.dumps(lista, ensure_ascii=False), "utf-8")
        for n, t in enumerate(lista):
            print(f"{n}|{t}")
    elif orden == "anotar":
        lista = json.loads(LISTA.read_text("utf-8"))
        mems = [memorias(i)[:2] for i in ORDEN]
        vistos = set()
        for l in Path(resto[0]).read_text("utf-8").splitlines():
            if not l.strip():
                continue
            n, _, v = l.partition("|")
            o, partes = lista[int(n)], [x.strip() for x in v.split("¦")]
            if partes == ["="]:
                partes = ["="] * 3
            if len(partes) != 3 or not all(partes) or any(x != "=" and marcas(x) != marcas(o) for x in partes):
                print("revisar", n, o[:120], "→", v[:200])
                continue
            vistos.add(int(n))
            for (_, mem), x in zip(mems, partes):
                mem[o] = o if x == "=" else x
        for f, mem in mems:
            f.write_text(json.dumps(mem, ensure_ascii=False, indent=0), "utf-8")
        print(len(vistos), "guardados; sin traducir:", [n for n in range(len(lista)) if n not in vistos])
    elif orden == "construir":
        hechos = json.loads((g.RAIZ / "docs" / "traducidos.json").read_text("utf-8"))
        for idioma in ORDEN:
            mem = memorias(idioma)[2]
            f, cat = catalogo(idioma)
            crudo = f.read_text("utf-8")
            for i in resto:
                falta = faltan(i, idioma, mem, fs[i])
                if falta:
                    print(f"{i} ({idioma}): faltan {len(falta)}, no se escribe")
                    continue
                (g.RAIZ / "docs" / idioma / f"{i}.html").write_text(g.montar(i, idioma, mem)[0], "utf-8")
                cat["x"][i] = mem[fs[i]["x"]]
                cat["t"].setdefault(i, mem.get(fs[i]["t"], fs[i]["t"]))
                if i not in hechos[idioma]:
                    hechos[idioma].append(i)
            compacto = "\n" not in crudo.strip()
            f.write_text(json.dumps(cat, ensure_ascii=False, separators=(",", ":") if compacto and '": ' not in crudo[:200] else None)
                         + ("\n" if crudo.endswith("\n") else ""), "utf-8")
        (g.RAIZ / "docs" / "traducidos.json").write_text(json.dumps(hechos) + "\n", "utf-8")


if __name__ == "__main__":
    main()
