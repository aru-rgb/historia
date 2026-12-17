#!/usr/bin/env python3
"""Exporta los prompts finales, exactamente como se enviarían a OpenAI, de todas
las fichas preparadas, ordenados por categoría y diseño. No llama a OpenAI ni
genera ninguna imagen.

Salida: herramientas/imagenes/prompts/<categoría>/<diseño>/<id>.txt, con una
cabecera (perfil, modelo, calidad, tamaño, referencias) y el prompt completo.

Uso:
  python herramientas/imagenes/exportar_prompts.py            # todos los perfiles
  python herramientas/imagenes/exportar_prompts.py --perfil arq_calle
"""
import argparse
import json
import shutil

import generar as g

SALIDA = g.DIR / "prompts"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--perfil", default="")
    a = ap.parse_args()
    base = json.loads((g.DIR / "config.json").read_text(encoding="utf-8"))
    perfiles = [a.perfil] if a.perfil else [p for p, c in base["perfiles"].items() if c.get("fuente") == "carpeta"]
    if not a.perfil and SALIDA.exists():
        shutil.rmtree(SALIDA)                          # se regenera entero: sin prompts huérfanos
    total = 0
    for perfil in perfiles:
        cfg = json.loads(json.dumps(base))
        cfg.update(cfg["perfiles"][perfil])
        ruta = base.get("rutas_muestras", {}).get(perfil, perfil)
        for it in g.sujetos_carpeta(cfg):
            cfg_it = dict(cfg)
            if it.get("formato") and cfg.get("formatos"):
                cfg_it.update(cfg["formatos"][it["formato"]])
            if cfg.get("rejilla", {}).get("columnas") == "auto":
                n = len(it["etiquetas"])
                cfg_it["rejilla"] = {"columnas": n, "filas": 1}
                cfg_it.update(cfg["tamanos_por_numero"][str(n)])
                cfg_it["_n"] = n
            refs = list(cfg.get("referencias_fijas", [])) + it.get("coherencia", [])
            prompt = g.construir_prompt(cfg_it, it, bool(cfg.get("referencias_fijas")))
            cabecera = [
                f"# {it['t']}",
                f"# perfil: {perfil} · modelo: {base['modelo']} · calidad: {cfg.get('calidad_por_defecto', base.get('calidad_por_defecto', 'high'))}"
                f" · complejidad: {base.get('complejidad', '—')} · tamaño: {cfg_it['tamano_api']}",
                f"# referencias: {', '.join(refs) if refs else 'ninguna'}",
            ]
            if it.get("documentacion"):
                cabecera.append(f"# documentación: {it['documentacion']}")
            if cfg.get("composiciones"):
                cabecera.append(f"# composición: {g.composicion_de(cfg, it)}")
            if it.get("etiquetas"):
                cabecera.append(f"# rótulos que añade el código (no van en el prompt): {' | '.join(it['etiquetas'])}")
            destino = SALIDA / ruta / f"{it['id']}.txt"
            destino.parent.mkdir(parents=True, exist_ok=True)
            destino.write_text("\n".join(cabecera) + "\n\n" + prompt + "\n", encoding="utf-8")
            total += 1
            print(f"{perfil:14} {it['id']:32} → prompts/{ruta}/{it['id']}.txt")
    print(f"{total} prompts exportados.")


if __name__ == "__main__":
    main()
