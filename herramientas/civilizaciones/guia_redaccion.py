#!/usr/bin/env python3
"""Genera civilizaciones/<civ>/redaccion.md: estado de la redacción, apartado por apartado, con sus figuras.

Usa la numeración real de construir_html.py. Se regenera cada vez; no se edita a mano.
"""
import argparse, json, re
from pathlib import Path

import construir_html

RAIZ = Path(__file__).resolve().parents[2]


def tx(v):
    return v.get("es") if isinstance(v, dict) else v


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("civ"); a = ap.parse_args()
    d = RAIZ / "civilizaciones" / a.civ
    ficha = json.loads((d / "ficha.json").read_text(encoding="utf-8"))
    plan = json.loads((d / "imagenes.json").read_text(encoding="utf-8"))
    idx = json.loads((Path(__file__).parent / "indice_comun.json").read_text(encoding="utf-8"))
    num = construir_html.numeracion(a.civ)
    otros = {f["id"]: tx(f["titulo"]) for f in ficha.get("fotos", []) + ficha.get("esquemas", [])}
    out = [f"# Guía de redacción: {tx(ficha['nombre_largo'])}", "",
           "Generada por `herramientas/civilizaciones/guia_redaccion.py`; no se edita a mano. Normas: `herramientas/civilizaciones/normas_redaccion.md`.", ""]
    hechos = palabras = 0
    for p in idx["partes"]:
        out += [f"## {p['num']}. {p['titulo']}", ""]
        for x in [x for x in ficha["apartados"] if x["parte"] == p["id"]]:
            t = tx(x.get("texto")) or ""
            n = len(re.sub(r"<[^>]+>", " ", t).split())
            hechos += bool(t); palabras += n
            h3 = re.findall(r"<h3[^>]*>(.*?)</h3>", t)
            puestas = re.findall(r"<\?fig\s+([\w-]+)\s*\?>", t)
            figs = [r for r in plan["recursos"] if r["apartado"] == x["id"]]
            out.append(f"### {x['num']} {tx(x['titulo'])}")
            out.append(f"- Texto: {'redactado, ' + str(n) + ' palabras' if t else 'por redactar'}"
                       + (f" · secciones: {', '.join(h3)}" if h3 else ""))
            for r in figs:
                out.append(f"- Figura {num.get(r['id'], '?')} · `{r['id']}` · {tx(r['titulo'])} · "
                           + ("colocada con marca" if r["id"] in puestas else f"sin marca (se reparte sola; marca `<?fig {r['id']}?>`)")
                           + (f" · rigor: {tx(r['aviso_rigor'])}" if r.get("aviso_rigor") else ""))
            for fid in puestas:
                if fid in otros:
                    out.append(f"- Figura {num.get(fid, '?')} · `{fid}` · {otros[fid]} (foto real o esquema por código)")
            out.append("")
    out.insert(2, f"{len(ficha['apartados'])} apartados · {hechos} redactados ({palabras} palabras) · "
                  f"{len(num)} figuras en el documento.\n")
    (d / "redaccion.md").write_text("\n".join(out) + "\n", encoding="utf-8")
    print(f"OK civilizaciones/{a.civ}/redaccion.md · {hechos} apartados redactados, {palabras} palabras")


if __name__ == "__main__":
    main()
