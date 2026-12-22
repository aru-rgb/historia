#!/usr/bin/env python3
"""Aprueba (publica) o rechaza imágenes de la rama de revisión.

Aprobar copia la imagen y su miniatura a img/fichas/ de la rama principal y
las apunta en img/fichas/fichas.json (id -> archivos). Rechazar solo marca la
imagen como rechazada en la rama de revisión. Nunca sobrescribe una imagen ya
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


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--perfil", default="fichas")
    ap.add_argument("--aprobar", default="")
    ap.add_argument("--rechazar", default="")
    ap.add_argument("--confirmar", default="")
    ap.add_argument("--reemplazar", default="")
    ap.add_argument("--revision", required=True)
    a = ap.parse_args()

    cfg = json.loads((RAIZ / "herramientas/imagenes/config.json").read_text(encoding="utf-8"))
    cfg.update(cfg["perfiles"][a.perfil])
    rev = Path(a.revision) / "revision"
    manif_p = rev / f"{a.perfil}.json"
    manif = json.loads(manif_p.read_text(encoding="utf-8")) if manif_p.exists() else {}
    pub_dir = RAIZ / cfg["carpeta_publicadas"]
    pub_p = pub_dir / f"{a.perfil}.json"
    pub = json.loads(pub_p.read_text(encoding="utf-8")) if pub_p.exists() else {}

    aprobar, rechazar = lista(a.aprobar), lista(a.rechazar)
    if aprobar and a.confirmar.strip() != "PUBLICAR":
        sys.exit("Para publicar escribe exactamente PUBLICAR en el campo de confirmación.")
    errores = [i for i in aprobar + rechazar if i not in manif]
    if errores:
        sys.exit("No están en la rama de revisión: " + ", ".join(errores))

    ahora = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None).replace(microsecond=0).isoformat() + "Z"
    for iid in rechazar:
        manif[iid].update(estado="rechazada", fecha_revision=ahora)
        print("Rechazada:", iid)
    for iid in aprobar:
        if iid in pub and a.reemplazar.strip() != "REEMPLAZAR":
            sys.exit(f"{iid} ya está publicada. Escribe REEMPLAZAR para sustituirla.")
        pub_dir.mkdir(parents=True, exist_ok=True)
        for clave in ("archivo", "mini"):
            shutil.copyfile(rev / manif[iid][clave], RAIZ / manif[iid][clave])
        pub[iid] = {"img": manif[iid]["archivo"], "mini": manif[iid]["mini"], "fecha": ahora}
        manif[iid].update(estado="aprobada", fecha_revision=ahora)
        print("Publicada:", iid)

    manif_p.write_text(json.dumps(manif, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    if aprobar:
        pub_p.write_text(json.dumps(dict(sorted(pub.items())), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
