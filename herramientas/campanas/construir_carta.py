#!/usr/bin/env python3
"""Genera campanas/carta-<id>.json: costas, lagos y ríos con los que se dibuja el mapa en beige de cada campaña.

    pip install shapely
    python3 herramientas/campanas/construir_carta.py CARPETA [id ...]

CARPETA debe tener ne_10m_land, ne_10m_minor_islands, ne_10m_lakes y ne_10m_rivers_lake_centerlines (.geojson) de Natural Earth
(dominio público): https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
La zona y el detalle salen de la línea «carta:» de cada campaña: lon1 lon2 lat1 lat2 | grados de simplificación | rango máximo de río.
Solo hace falta repetirlo al añadir una campaña o cambiar esa línea.
"""
import json, sys
from pathlib import Path
from shapely import make_valid
from shapely.geometry import box, shape
from shapely.ops import unary_union

AQUI, RAIZ = Path(__file__).parent, Path(__file__).resolve().parents[2]
MARGEN = 0.6  # el recorte queda fuera de la vista: su borde recto no debe verse como costa


def planos(coords):
    return [round(v, 3) for x, y in coords for v in (x, y)]


def poligonos(g):
    for p in getattr(g, "geoms", [g]):
        if p.geom_type == "Polygon" and not p.is_empty:
            yield p


def lineas(g):
    for p in getattr(g, "geoms", [g]):
        if p.geom_type == "LineString" and not p.is_empty:
            yield p


def main(carpeta, *ids):
    capa = lambda n: json.loads((Path(carpeta) / f"{n}.geojson").read_text(encoding="utf-8"))["features"]
    tierra = [make_valid(shape(f["geometry"])) for n in ("ne_10m_land", "ne_10m_minor_islands") for f in capa(n)]
    lagos, rios = capa("ne_10m_lakes"), capa("ne_10m_rivers_lake_centerlines")
    for ident in ids or (AQUI / "orden.txt").read_text(encoding="utf-8").split():
        linea = next(x for x in (AQUI / f"{ident}.txt").read_text(encoding="utf-8").splitlines() if x.startswith("carta:"))
        zona, tol, rango = [x.strip() for x in linea[6:].split(" | ")]
        a, b, s, n = caja = [*map(float, zona.split())]
        tol, corte = float(tol), box(a - MARGEN, s - MARGEN, b + MARGEN, n + MARGEN)
        tt = unary_union([t.intersection(corte) for t in tierra if t.intersects(corte)]).simplify(tol)
        agua = unary_union([make_valid(shape(f["geometry"])).intersection(corte) for f in lagos if "Reservoir" not in (f["properties"].get("featurecla") or "") and shape(f["geometry"]).intersects(corte)]).simplify(tol)
        minima = (tol * 3) ** 2
        anillos = lambda g: [planos(r.coords) for p in poligonos(g) if p.area > minima for r in (p.exterior, *p.interiors)]
        cauces = []
        for f in rios:
            p = f["properties"]
            if not f["geometry"] or p["scalerank"] > int(rango) or "Lake" in p["featurecla"] or "Canal" in p["featurecla"]:
                continue
            for l in lineas(shape(f["geometry"]).intersection(corte).simplify(tol)):
                cauces.append([p["scalerank"], planos(l.coords)])
        salida = RAIZ / "campanas" / f"carta-{ident}.json"
        salida.write_text(json.dumps({"caja": caja, "tierra": anillos(tt), "lagos": anillos(agua), "rios": cauces}, separators=(",", ":")) + "\n", encoding="utf-8")
        print(ident, len(cauces), "ríos,", salida.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main(*sys.argv[1:])
