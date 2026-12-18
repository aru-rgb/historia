#!/usr/bin/env python3
"""Genera civilizaciones/<civ>/redaccion.md: la guía para redactar los apartados con las imágenes ya integradas.

Por apartado y subapartado: estado del texto, figuras que le tocan (número, id, marca <?fig id?>, aviso de rigor,
fuentes) y qué no puede contradecir el texto. Se regenera cada vez; no se edita a mano.
"""
import argparse, json, re
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
EXTENSION = {"ficha-rapida": "datos en lista (sin párrafos largos)", "en-pocas-palabras": "150-250 palabras"}


def tx(v):
    return v.get("es") if isinstance(v, dict) else v


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("civ"); a = ap.parse_args()
    d = RAIZ / "civilizaciones" / a.civ
    ficha = json.loads((d / "ficha.json").read_text(encoding="utf-8"))
    plan = json.loads((d / "imagenes.json").read_text(encoding="utf-8"))
    rs = sorted(plan["recursos"], key=lambda r: r.get("orden", 0))
    num = {}
    for a_ in ficha["apartados"]:   # mismo orden de numeración que construir_html.py
        for sid in [None] + [s["id"] for s in a_["subapartados"]]:
            for r in rs:
                if r["apartado"] == a_["id"] and (r.get("subapartado") or None) == sid:
                    num[r["id"]] = len(num) + 1
    def bloque(a_id, s_id, texto):
        figs = [r for r in rs if r["apartado"] == a_id and (r.get("subapartado") or None) == s_id]
        l = []
        hecho = bool(tx(texto))
        marcas = set(re.findall(r"<\?fig\s+([\w-]+)\s*\?>", tx(texto) or ""))
        l.append(f"- Texto: {'redactado' if hecho else 'por redactar'}"
                 + (f" · extensión orientativa: {EXTENSION.get(s_id or a_id)}" if (s_id or a_id) in EXTENSION else
                    f" · extensión orientativa: {350 + 150 * len(figs)}-{550 + 200 * len(figs)} palabras"))
        for r in figs:
            dfn = r.get("definitiva", {})
            l.append(f"- **Figura {num[r['id']]}** `{r['id']}` · {tx(r['titulo'])} · marca `<?fig {r['id']}?>`"
                     + (" (colocada)" if r["id"] in marcas else ""))
            l.append(f"  - Muestra: {tx(r.get('descripcion', ''))}")
            if r.get("fuentes"):
                l.append(f"  - Fuentes de la imagen: {tx(r['fuentes'])}")
            if r.get("aviso_rigor"):
                l.append(f"  - Aviso de rigor (el texto debe ser coherente con él): {tx(r['aviso_rigor'])}")
            if r.get("coherencia_con"):
                l.append(f"  - Coherente con: {r['coherencia_con'] if isinstance(r['coherencia_con'], str) else ', '.join(r['coherencia_con'])}")
            if dfn.get("estado") != "definitiva":
                l.append(f"  - ATENCIÓN: imagen en estado «{r['estado']}», no definitiva")
        return l
    out = [f"# Guía de redacción: {tx(ficha['nombre_largo'])}", "",
           "Generada por `herramientas/civilizaciones/guia_redaccion.py`. No la edites a mano: cambia `ficha.json` o `imagenes.json` y vuelve a generarla.", "",
           "## Cómo se redacta", "",
           "- El texto de cada apartado y subapartado va en su campo `texto` de `ficha.json`, en HTML sencillo: `<p>`, `<ul>`, `<ol>`, `<blockquote>`, `<table>`, `<em>`, `<strong>`. Sin `<script>` ni estilos.",
           "- Las figuras ya están asignadas. Para fijar dónde va una, escribe su marca `<?fig id?>` entre dos párrafos, justo después del párrafo que la comenta. Las que no lleven marca se reparten solas entre los párrafos.",
           "- Un retrato o una lámina vertical flota al lado del texto cuando el bloque tiene texto suficiente (unos 700 caracteres por figura); si no, va centrada. Las escenas apaisadas ocupan todo el ancho.",
           "- Cita las figuras en el texto como «(fig. N)». La numeración la pone `construir_html.py` siguiendo el índice; esta guía usa la misma.",
           "- El texto no puede contradecir una imagen ni su aviso de rigor. Si una imagen muestra algo hipotético, el texto lo explica como hipótesis.",
           "- Los rótulos de las imágenes los pinta la web en SVG y se traducen en `imagenes.json` (`rotulos_i18n`) o en los JSON de anotaciones; no se repiten en el texto.",
           "- Fuentes generales del archivo:", *[f"  - {f}" for f in ficha["fuentes"]], "",
           "## Qué está documentado", "",
           *[f"- {k}: {'sí' if v is True else 'no' if v is False else (', '.join(v) if v else 'ninguna')}" for k, v in ficha["documentacion"].items() if not k.startswith("_")], ""]
    pend = 0
    for i, a_ in enumerate(ficha["apartados"], 1):
        out += [f"## {i}. {tx(a_['titulo'])}", ""]
        out += bloque(a_["id"], None, a_.get("texto")); pend += not tx(a_.get("texto"))
        for s in a_["subapartados"]:
            out += ["", f"### {tx(s['titulo'])} (`{s['id']}`)", ""]
            out += bloque(a_["id"], s["id"], s.get("texto")); pend += not tx(s.get("texto"))
        out.append("")
    defin = sum(1 for r in rs if r.get("definitiva", {}).get("estado") == "definitiva")
    out.insert(2, f"{len(ficha['apartados'])} apartados · {sum(len(x['subapartados']) for x in ficha['apartados'])} subapartados · "
                  f"{len(rs)} figuras ({defin} definitivas) · {pend} bloques de texto por redactar.\n")
    (d / "redaccion.md").write_text("\n".join(out) + "\n", encoding="utf-8")
    print(f"OK civilizaciones/{a.civ}/redaccion.md · {pend} bloques por redactar")


if __name__ == "__main__":
    main()
