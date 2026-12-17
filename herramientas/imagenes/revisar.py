#!/usr/bin/env python3
"""Revisa las imágenes de la rama de revisión según el modo de config.json.

Modo «muestras» (el actual, mientras se define la identidad visual):
  · Aprobar NO publica y NO guarda ninguna imagen. Guarda solo el prompt aprobado
    en prompts-aprobados/<categoría>/<diseño>/<id>.txt de la rama de revisión y lo
    apunta en prompts-aprobados/indice.json, para usarlo después con OpenAI.
  · Nada se copia a img/ ni a la rama principal.

Modo «definitivo» (solo cuando se autorice expresamente, cambiando config.json):
  · Aprobar publica en img/ de la rama principal, como antes.
  · Promover publica una imagen de prueba que siga en la rama de revisión sin
    volver a generarla (ahorra créditos). Exige escribir PUBLICAR y aprobación expresa.

Rechazar solo marca la imagen como rechazada. Nunca sobrescribe una imagen ya
publicada salvo que se escriba REEMPLAZAR.
"""
import argparse
import datetime as dt
import json
import shutil
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]


def lista(s):
    return [x.strip() for x in (s or "").split(",") if x.strip()]


def leer(p, defecto):
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else defecto


def escribir(p, datos):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(datos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def publicar(rev_raiz, origen_rel, cfg, perfil, iid, pub, ahora, reemplazar, mini_rel=None):
    if iid in pub and reemplazar != "REEMPLAZAR":
        sys.exit(f"{iid} ya está publicada. Escribe REEMPLAZAR para sustituirla.")
    destino_dir = RAIZ / cfg["carpeta_publicadas"]
    destino_dir.mkdir(parents=True, exist_ok=True)
    archivos = {}
    for clave, rel in (("img", origen_rel), ("mini", mini_rel)):
        if rel:
            destino = destino_dir / Path(rel).name
            shutil.copyfile(rev_raiz / rel, destino)
            archivos[clave] = str(destino.relative_to(RAIZ))
    pub[iid] = {**archivos, "fecha": ahora}
    print(f"Publicada: {iid} → {archivos['img']}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--perfil", default="fichas")
    ap.add_argument("--aprobar", default="")
    ap.add_argument("--rechazar", default="")
    ap.add_argument("--promover", default="", help="Modo definitivo: publicar muestras ya aprobadas")
    ap.add_argument("--confirmar", default="")
    ap.add_argument("--reemplazar", default="")
    ap.add_argument("--nota", default="", help="Comentario de la revisión (se guarda con la muestra)")
    ap.add_argument("--revision", required=True)
    a = ap.parse_args()

    cfg = json.loads((RAIZ / "herramientas/imagenes/config.json").read_text(encoding="utf-8"))
    modo = cfg.get("modo", "muestras")
    ruta_muestra = cfg.get("rutas_muestras", {}).get(a.perfil, a.perfil)
    cfg.update(cfg["perfiles"][a.perfil])
    rev_raiz = Path(a.revision)
    rev = rev_raiz / "revision"
    manif_p = rev / f"{a.perfil}.json"
    manif = leer(manif_p, {})
    indice_p = rev_raiz / "prompts-aprobados" / "indice.json"
    indice = leer(indice_p, {})
    pub_p = RAIZ / cfg["carpeta_publicadas"] / f"{a.perfil}.json"
    pub = leer(pub_p, {})

    aprobar, rechazar, promover = lista(a.aprobar), lista(a.rechazar), lista(a.promover)
    errores = [i for i in aprobar + rechazar if i not in manif]
    if errores:
        sys.exit("No están en la rama de revisión: " + ", ".join(errores))
    if promover and modo != "definitivo":
        sys.exit("Promover publica en la web: solo se permite con config.json en modo «definitivo».")
    if modo == "definitivo" and (aprobar or promover) and a.confirmar.strip() != "PUBLICAR":
        sys.exit("Para publicar escribe exactamente PUBLICAR en el campo de confirmación.")

    ahora = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None).replace(microsecond=0).isoformat() + "Z"
    for iid in rechazar:
        manif[iid].update(estado="rechazada", fecha_revision=ahora)
        print("Rechazada:", iid)

    for iid in aprobar:
        m = manif[iid]
        if modo == "muestras":
            destino = Path("prompts-aprobados") / ruta_muestra / f"{iid}.txt"
            (rev_raiz / destino).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(rev / "prompts" / a.perfil / f"{iid}.txt", rev_raiz / destino)
            indice[f"{a.perfil}/{iid}"] = {
                "perfil": a.perfil, "id": iid, "titulo": m.get("titulo", iid), "categoria": ruta_muestra,
                "prompt": str(destino), "prompt_sha": m.get("prompt_sha"), "modelo": m.get("modelo"),
                "calidad": m.get("calidad"), "referencias": m.get("referencias", []),
                "estado": "prompt aprobado", "fecha": ahora, "nota": a.nota}
            m.update(estado="prompt aprobado", fecha_revision=ahora)
            print(f"Prompt aprobado y guardado (sin imagen, sin publicar): {iid} → {destino}")
        else:
            publicar(rev, m["archivo"], cfg, a.perfil, iid, pub, ahora, a.reemplazar.strip(), m["mini"])
            m.update(estado="aprobada", fecha_revision=ahora)

    for iid in promover:
        if iid not in manif or not (rev / manif[iid]["archivo"]).exists():
            sys.exit(f"{iid}: no queda su imagen de prueba en la rama de revisión; hay que generarla.")
        publicar(rev, manif[iid]["archivo"], cfg, a.perfil, iid, pub, ahora, a.reemplazar.strip(), manif[iid]["mini"])
        manif[iid].update(estado="aprobada", fecha_revision=ahora)

    escribir(manif_p, manif)
    if modo == "muestras" and aprobar:
        escribir(indice_p, dict(sorted(indice.items())))
    if modo == "definitivo" and (aprobar or promover):
        escribir(pub_p, dict(sorted(pub.items())))


if __name__ == "__main__":
    main()
