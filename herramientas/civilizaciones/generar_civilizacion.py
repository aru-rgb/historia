#!/usr/bin/env python3
"""Una sola orden para todas las imágenes pendientes de una civilización.

Recorre civilizaciones/<civ>/imagenes.json y, para cada recurso hecho con IA cuya
ficha está lista y que aún no tiene imagen validada, llama a generar.py con la
calidad validada de su diseño y con el tope de gasto de la civilización (--civ).
Salta lo validado o reutilizado y lo que es solo código. Se detiene sola al llegar
al tope de la civilización o del ciclo de facturación (lo comprueba generar.py
antes de cada imagen) o si existe el archivo de pausa. Lo generado queda en la rama
de revisión, pendiente de aprobación: no se publica nada.

- --simulacion: no llama a OpenAI; enseña cada prompt y el coste estimado.
- Sin --simulacion solo funciona con la generación masiva activada en config.json
  (hoy desactivada) y escribiendo GENERAR en --confirmar.

Uso: python herramientas/civilizaciones/generar_civilizacion.py sumer --revision RUTA [--simulacion]
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import planificar  # noqa: E402

RAIZ = Path(__file__).resolve().parents[2]
IMG = RAIZ / "herramientas" / "imagenes"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("civ")
    ap.add_argument("--revision", required=True)
    ap.add_argument("--simulacion", action="store_true")
    ap.add_argument("--confirmar", default="")
    ap.add_argument("--no-push", action="store_true")
    a = ap.parse_args()
    cfg = json.loads((IMG / "config.json").read_text(encoding="utf-8"))
    if not a.simulacion:
        if not cfg.get("generacion_masiva_activada"):
            sys.exit("La generación masiva está desactivada en config.json: solo se permite la simulación.")
        if a.confirmar.strip() != "GENERAR":
            sys.exit("Para generar de verdad escribe exactamente GENERAR en el campo de confirmación.")
    gasto = Path(a.revision) / "revision" / "gasto.json"
    _, plan, avisos = planificar.completar(a.civ, planificar.historial_gasto(str(gasto) if gasto.exists() else None))
    for x in avisos:
        print("Aviso:", x)
    pendientes = [r for r in plan["recursos"] if r["tipo"] != "codigo" and r["estado"] == "ficha lista"]
    por_redactar = [r["id"] for r in plan["recursos"] if r["estado"] == "ficha por redactar"]
    if por_redactar:
        print("Sin ficha (no se generan):", ", ".join(por_redactar))
    print(f"{len(pendientes)} imágenes pendientes · estimado {sum(r['coste']['estimado_usd'] for r in pendientes):.2f} USD"
          f" · tope de la civilización {cfg['presupuesto']['por_civilizacion_usd']:.2f} USD")
    hechas = 0
    for r in pendientes:
        if (RAIZ / cfg["archivo_pausa"]).exists():
            print("Pausa pedida: me detengo.")
            break
        cmd = [sys.executable, str(IMG / "generar.py"), "--perfil", r["perfil"], "--ids", r["ficha"], "--civ", a.civ,
               "--max", "1", "--presupuesto", str(cfg["presupuesto"]["por_civilizacion_usd"]), "--calidad", "defecto",
               "--revision", a.revision]
        if a.simulacion:
            cmd.append("--simulacion")
        if a.no_push:
            cmd.append("--no-push")
        print(f"→ {r['id']} · {r['diseno']} · {r['perfil']}/{r['ficha']}")
        res = subprocess.run(cmd, capture_output=True, text=True)
        salida = res.stdout + res.stderr
        for linea in salida.splitlines():
            if any(k in linea for k in ("[simulación]", "OK ", "ERROR", "Me detengo", "Salto")):
                print("  ", linea.strip()[:200])
        if "Me detengo" in salida:
            print("Detenido por presupuesto.")
            break
        if res.returncode:
            print(f"  Fallo en {r['id']}: se apunta y sigo con el siguiente.")
            continue
        hechas += 1
    print(f"Fin: {hechas} de {len(pendientes)} {'simuladas' if a.simulacion else 'generadas'}. Todo queda pendiente de revisión.")


if __name__ == "__main__":
    main()
