#!/usr/bin/env python3
"""Versiones web de las imágenes de una civilización (no gasta nada).

Para cada recurso del plan con imagen validada o aprobada, toma la imagen limpia
(sin rótulos: los rótulos los pinta la web) de la rama de revisión y escribe las
variantes WebP de config.json (almacenamiento.variantes), con la marca de
reconstrucción con IA en los metadatos (EXIF ImageDescription y XMP).

- Modo «muestras»: se escriben en vista-previa/web/<civ>/ (no se suben ni se publican).
- Modo «definitivo»: se escriben en img/civ/<civ>/, bajo almacenamiento.base_url.

Además deja civilizaciones/<civ>/web.json con, para cada recurso, sus variantes,
su tamaño en píxeles y su peso, que usa construir_html.py.

Uso: python herramientas/civilizaciones/preparar_web.py sumer [--rama imagenes-revision]
"""
import argparse
import io
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parents[2]
IMG = RAIZ / "herramientas" / "imagenes"


def git_bytes(ref: str, ruta: str) -> bytes | None:
    r = subprocess.run(["git", "-C", str(RAIZ), "show", f"{ref}:{ruta}"], capture_output=True)
    return r.stdout if r.returncode == 0 else None


def xmp(texto: str) -> bytes:
    return ('<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">'
            '<rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/" '
            'xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/">'
            f'<dc:description><rdf:Alt><rdf:li xml:lang="es">{texto}</rdf:li></rdf:Alt></dc:description>'
            '<Iptc4xmpExt:DigitalSourceType>http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia'
            '</Iptc4xmpExt:DigitalSourceType></rdf:Description></rdf:RDF></x:xmpmeta>').encode("utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("civ")
    ap.add_argument("--rama", default="origin/imagenes-revision")
    a = ap.parse_args()
    cfg = json.loads((IMG / "config.json").read_text(encoding="utf-8"))
    alm = cfg["almacenamiento"]
    plan = json.loads((RAIZ / "civilizaciones" / a.civ / "imagenes.json").read_text(encoding="utf-8"))
    definitivo = cfg.get("modo") == "definitivo"
    salida = (RAIZ / "img" / "civ" / a.civ) if definitivo else (RAIZ / "vista-previa" / "web" / a.civ)
    salida.mkdir(parents=True, exist_ok=True)
    web, total = {}, 0
    for r in plan["recursos"]:
        img = r.get("imagen")
        if not img:
            continue
        ruta = img["archivo"]
        limpia = ruta[:-5] + "-sin-rotulos.webp"           # las rejillas: versión sin rótulos
        datos = git_bytes(a.rama, limpia) or git_bytes(a.rama, ruta)
        if r["perfil"] == "equipamiento":                    # 04 C: la base es la imagen del guerrero
            datos = (IMG / "referencias" / "guerreros-validada-guerrero-sumerio.webp").read_bytes()
        if datos is None:
            print(f"Falta la imagen de {r['id']} ({ruta})")
            continue
        im = Image.open(io.BytesIO(datos)).convert("RGB")
        if r.get("capa_codigo", {}).get("tipo") == "inscripcion":
            # La inscripción auténtica va grabada en la imagen; la transcripción la pone la web (traducible).
            import tempfile
            datos_ins = json.loads((RAIZ / r["capa_codigo"]["datos"]).read_text(encoding="utf-8"))
            if any(sup.get("esquinas") for sup in datos_ins.get("superficies", [])):
                with tempfile.TemporaryDirectory() as td:
                    ent, sal = Path(td) / "e.webp", Path(td) / "s.webp"
                    im.save(ent, "WEBP", quality=95)
                    subprocess.run([sys.executable, str(IMG / "escritura.py"), Path(r["capa_codigo"]["datos"]).stem,
                                    "--imagen", str(ent), "--salida", str(sal), "--sin-panel"], check=True, capture_output=True)
                    im = Image.open(sal).convert("RGB")
        exif = Image.Exif()
        exif[0x010E] = alm["metadatos_exif"]                  # ImageDescription (ASCII)
        exif[0x0131] = "HISTORIA · gpt-image-2.6-sunburst"   # Software
        variantes = []
        for v in alm["variantes"]:
            if v.get("almacen") == "externo" and not alm.get("base_url_externo"):
                continue                                     # sin almacenamiento externo todavía
            t = im.copy()
            if t.width > v["ancho"]:
                t = t.resize((v["ancho"], round(t.height * v["ancho"] / t.width)), Image.LANCZOS)
            nombre = f"{r['id']}-{v['nombre']}.webp"
            t.save(salida / nombre, "WEBP", quality=v["calidad"], method=6, exif=exif.tobytes(), xmp=xmp(alm["metadatos"]))
            kb = (salida / nombre).stat().st_size / 1024
            total += kb
            variantes.append({"archivo": f"{a.civ}/{nombre}", "ancho": t.width, "alto": t.height, "kb": round(kb, 1),
                              "almacen": v.get("almacen", "repo")})
        web[r["id"]] = {"variantes": variantes, "ancho": im.width, "alto": im.height}
    (RAIZ / "civilizaciones" / a.civ / "web.json").write_text(
        json.dumps({"_nota": "Variantes web por recurso (preparar_web.py). Las rutas son relativas a almacenamiento.base_url.",
                    "base_url": alm["base_url"], "base_url_externo": alm.get("base_url_externo"), "recursos": web}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    n = len(web)
    print(f"{n} imágenes · {total / 1024:.1f} MB en total · {total / max(n, 1):.0f} KB por imagen (todas sus variantes) → {salida.relative_to(RAIZ)}")


if __name__ == "__main__":
    main()
