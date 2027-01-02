#!/usr/bin/env python3
"""Pasa paises.txt a paises.json (raíz de la web). Avisa de los nombres que no salen en ningún mapa y de los que no tienen ficha."""
import json, pathlib
AQUI = pathlib.Path(__file__).parent
RAIZ = AQUI.parent.parent
q = json.loads((RAIZ / "quienes/index.json").read_text())
nombres = {e["n"]: e["t"] for e in q["e"]}
for m in q["nom"].values():
    for n in m.values():
        if n:
            nombres.setdefault(n, 0)
fichas = {}
for i, l in enumerate((AQUI / "paises.txt").read_text().splitlines(), 1):
    if not l.strip() or l.startswith("#"):
        continue
    clave, fechas, texto = l.split("|")
    n, _, desde = clave.partition("@")
    if n not in nombres:
        raise SystemExit(f"línea {i}: «{n}» no sale en ningún mapa")
    f = fichas.setdefault(n, [])
    desde = int(desde) if desde else -9999
    if f and f[-1][0] >= desde:
        raise SystemExit(f"línea {i}: «{clave}» repetido o desordenado")
    f.append([desde, fechas, texto])
(RAIZ / "paises.json").write_text(json.dumps(fichas, ensure_ascii=False, separators=(",", ":")) + "\n")
falta = [n for n, t in nombres.items() if n not in fichas]
print(f"{len(fichas)} nombres con ficha; {len(falta)} sin ella. De los conocidos faltan:", [n for n in falta if 0 < nombres[n] < 3])
