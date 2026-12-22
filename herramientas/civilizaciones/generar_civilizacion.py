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
- Sin --simulacion solo funciona si la civilización figura en
  «generacion_civilizaciones_autorizadas» de config.json (autorización expresa del
  usuario para esa civilización; no activa la producción masiva general) o con la
  generación masiva activada, y escribiendo GENERAR en --confirmar.
- Rechazos del filtro de OpenAI: se registran (revision/incidencias.json), se salta esa
  imagen y se sigue; NUNCA se reescribe una ficha automáticamente. Si hay 3 rechazos
  seguidos o 2 errores técnicos seguidos, se detiene todo y se avisa.

Uso: python herramientas/civilizaciones/generar_civilizacion.py sumer --revision RUTA [--simulacion]
"""
import argparse
import json
import os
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
    ap.add_argument("--solo", default="", help="Rehacer solo estos recursos (ids del plan separados por comas), aunque ya tengan imagen o hayan sido rechazados; reemplaza la imagen anterior")
    ap.add_argument("--tope-extra", type=float, default=0.0, help="Gasto máximo autorizado para ESTA ejecución (además del tope de la civilización)")
    a = ap.parse_args()
    cfg = json.loads((IMG / "config.json").read_text(encoding="utf-8"))
    if not a.simulacion:
        autorizadas = cfg.get("generacion_civilizaciones_autorizadas", [])
        if not cfg.get("generacion_masiva_activada") and a.civ not in autorizadas:
            sys.exit(f"«{a.civ}» no está autorizada para generar (config.json, generacion_civilizaciones_autorizadas) "
                     "y la generación masiva está desactivada: solo se permite la simulación.")
        if a.confirmar.strip() != "GENERAR":
            sys.exit("Para generar de verdad escribe exactamente GENERAR en el campo de confirmación.")
    gasto = Path(a.revision) / "revision" / "gasto.json"
    _, plan, avisos = planificar.completar(a.civ, planificar.historial_gasto(str(gasto) if gasto.exists() else None))
    for x in avisos:
        print("Aviso:", x)
    solo = [x.strip() for x in a.solo.split(",") if x.strip()]
    if solo:
        desconocidos = set(solo) - {r["id"] for r in plan["recursos"]}
        if desconocidos:
            sys.exit(f"Recursos que no están en el plan: {', '.join(sorted(desconocidos))}")
        pendientes = [r for r in plan["recursos"] if r["id"] in solo and r["tipo"] != "codigo" and r["estado"] != "validada"]
    else:
        pendientes = [r for r in plan["recursos"] if r["tipo"] != "codigo" and r["estado"] == "ficha lista"]
    gasto_ini = sum(h["usd"] for h in json.loads(gasto.read_text(encoding="utf-8")).get("historial", [])) if gasto.exists() else 0.0
    por_redactar = [r["id"] for r in plan["recursos"] if r["estado"] == "ficha por redactar"]
    if por_redactar:
        print("Sin ficha (no se generan):", ", ".join(por_redactar))
    print(f"{len(pendientes)} imágenes pendientes · estimado {sum(r['coste']['estimado_usd'] for r in pendientes):.2f} USD"
          f" · tope de la civilización {cfg['presupuesto']['por_civilizacion_usd']:.2f} USD")
    hechas, fallos, seg_filtro, seg_tecnico = 0, [], 0, 0
    for r in pendientes:
        if (RAIZ / cfg["archivo_pausa"]).exists():
            print("Pausa pedida: me detengo.")
            break
        cmd = [sys.executable, str(IMG / "generar.py"), "--perfil", r["perfil"], "--ids", r["ficha"], "--civ", a.civ,
               "--max", "1", "--presupuesto", str(cfg["presupuesto"]["por_civilizacion_usd"]), "--calidad", "defecto",
               "--revision", a.revision]
        if a.simulacion:
            cmd.append("--simulacion")
        if solo and r.get("imagen"):
            cmd += ["--reemplazar", "REEMPLAZAR"]
        if a.tope_extra and not a.simulacion and gasto.exists():
            gastado = sum(h["usd"] for h in json.loads(gasto.read_text(encoding="utf-8")).get("historial", [])) - gasto_ini
            if gastado + 0.15 > a.tope_extra:      # 0,15 USD: coste máximo prudente de una imagen
                print(f"Detenido: la siguiente imagen podría superar el gasto autorizado para esta ejecución ({a.tope_extra:.2f} USD).")
                break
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
            filtro = "RECHAZO DEL FILTRO" in salida
            motivo = next((l for l in salida.splitlines() if "RECHAZO DEL FILTRO" in l or "ERROR TÉCNICO" in l or "ERROR" in l), "error sin detalle")
            fallos.append((r["id"], f"{r['perfil']}/{r['ficha']}", "filtro de OpenAI" if filtro else "técnico", motivo.strip()[:300]))
            seg_filtro = seg_filtro + 1 if filtro else 0
            seg_tecnico = 0 if filtro else seg_tecnico + 1
            print(f"  Fallo en {r['id']} ({'filtro de OpenAI' if filtro else 'técnico'}): no se toca la ficha; sigo con la siguiente.")
            if seg_filtro >= 3 or seg_tecnico >= 2:
                print("DETENIDO: patrón de " + ("rechazos del filtro" if seg_filtro >= 3 else "errores técnicos") + " seguidos. Revisar antes de continuar.")
                break
            continue
        seg_filtro = seg_tecnico = 0
        hechas += 1
    print(f"Fin: {hechas} de {len(pendientes)} {'simuladas' if a.simulacion else 'generadas'}. Todo queda pendiente de revisión.")
    for f in fallos:
        print("FALLO:", " · ".join(f))
    resumen = os.environ.get("GITHUB_STEP_SUMMARY")
    if resumen:
        with open(resumen, "a", encoding="utf-8") as fh:
            fh.write(f"\n## Civilización «{a.civ}»\n\n{hechas} de {len(pendientes)} {'simuladas' if a.simulacion else 'generadas'}.\n")
            for f in fallos:
                fh.write(f"- ❌ `{f[0]}` ({f[1]}) · {f[2]} · {f[3]}\n")


if __name__ == "__main__":
    main()
