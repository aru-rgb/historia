#!/usr/bin/env python3
"""Corrige los nombres que los mapas mundiales ponen en fechas que no les tocan.

Lee correcciones.json (territorio, años, nombre de entonces o null, motivo y fuente) y escribe:
- quienes/index.json, campos «nom» y «alias»: los usan el juego «¿Quién es?» y el mapa de Política;
- geopolitica.json, «mundo.mas»: años en que un territorio sale en el mapa, aunque el juego no lo pregunte.

Los mapas (quienes/<año>.json) no se tocan. Se puede ejecutar las veces que haga falta.
Uso: python3 herramientas/quienes/corregir_nombres.py
"""
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]


def leer(ruta):
    return json.loads((RAIZ / ruta).read_text(encoding='utf-8'))


def main():
    datos = leer('herramientas/quienes/correcciones.json')
    indice = leer('quienes/index.json')
    geo = leer('geopolitica.json')
    por_nombre = {e['n']: e for e in indice['e']}
    presentes = {}
    for mapa, anio in indice['snaps']:
        for f in leer(f'quienes/{mapa}.json')['f']:
            if 'e' in f:
                presentes.setdefault(f['e'], []).append(anio)

    nombres = {}
    for c in datos['nombres']:
        if c['n'] not in por_nombre:
            raise SystemExit(f"«{c['n']}» no está en quienes/index.json")
        if not c.get('fu') or not c.get('por'):
            raise SystemExit(f"«{c['n']}»: falta el motivo o la fuente")
        e = por_nombre[c['n']]['i']
        sobran = [y for y in c['y'] if int(y) not in presentes.get(e, [])]
        if sobran:
            raise SystemExit(f"«{c['n']}» no sale en los mapas de {', '.join(sobran)}")
        if str(e) in nombres:
            raise SystemExit(f"«{c['n']}» está dos veces")
        nombres[str(e)] = c['y']

    indice['nom'] = nombres
    indice['alias'] = datos['alias']
    anio_de = dict(indice['snaps'])
    mas = {}
    for e in indice['e']:
        otros = sorted(set(presentes.get(e['i'], [])) - {anio_de[s] for s in e['s']})
        if otros:
            mas[str(e['i'])] = otros
    geo['mundo'] = {'mas': mas}
    (RAIZ / 'quienes/index.json').write_text(json.dumps(indice, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (RAIZ / 'geopolitica.json').write_text(json.dumps(geo, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(f"{len(nombres)} territorios corregidos en {sum(map(len, nombres.values()))} casos")


if __name__ == '__main__':
    main()
