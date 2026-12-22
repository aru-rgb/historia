"""Pone fecha (y lugar, si se conoce) a las fichas que no tienen fecha en catalog.json.

Uso, desde la raíz del repositorio:  python3 herramientas/epocas/fechar.py

Lee fechas.txt (una línea por ficha: «id | fechas | @alias» o «id | fechas | Lugar | lat, lon»,
o «id | fechas |» sin lugar). Los alias están en lugares.txt y lugares_fechar.txt.
Solo toca las fichas que todavía NO tienen fecha («y»): no cambia de época ninguna ficha ni pisa
fechas puestas por otras herramientas (por ejemplo, herramientas/batallas/construir.py).
Se puede repetir sobre cualquier catalog.json. Las fechas salen del conocimiento histórico
general y no están contrastadas una a una con fuentes; las que no se conocían con seguridad
se han dejado sin fecha (ver pendientes.txt)."""
import json, math, os, re, sys
AQUI = os.path.dirname(os.path.abspath(__file__))
CAT = os.path.join(AQUI, '..', '..', 'catalog.json')
MES = {m: i for i, m in enumerate('ene feb mar abr may jun jul ago sep oct nov dic'.split())}
DIAS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]


def lineas(nombre):
    with open(os.path.join(AQUI, nombre), encoding='utf-8') as f:
        for n, l in enumerate(f, 1):
            if l.strip() and not l.startswith('#'):
                yield n, [p.strip() for p in l.rstrip('\n').split('|')]


def fecha(s, fin):
    if s == 'hoy':
        return 2026, 2026.97
    m = re.fullmatch(r'(?:c\. )?(?:(?:(\d{1,2}) )?([a-z]{3})\. )?(\d{1,4})', s)
    if not m:
        raise ValueError(f'fecha no válida: {s!r}')
    a = int(m[3])
    if m[2]:
        mes = MES[m[2]]
        if m[1]:
            d = DIAS[mes] + int(m[1]) - (0 if fin else 1)
        else:  # solo mes: del día 1 al último día del mes
            d = (DIAS[mes + 1] if mes < 11 else 365) if fin else DIAS[mes]
        return a, round(a + d / 365, 3)
    return a, a + (1 if fin else 0)


def main():
    with open(CAT, encoding='utf-8') as f:
        cat = json.load(f)
    I = cat['items']
    por_id = {x['id']: x for x in I}
    lug = {}
    for nombre in ('lugares.txt', 'lugares_fechar.txt'):
        for _, p in lineas(nombre):
            a, b = p[2].split(',')
            lug[p[0]] = (p[1], [float(a), float(b)])
    usados = {}
    for x in I:
        if x.get('g'):
            k = (round(x['g'][0], 2), round(x['g'][1], 2))
            usados[k] = usados.get(k, -1) + 1
    hechas = saltadas = 0
    errores = []
    vistos = set()
    for n, p in lineas('fechas.txt'):
        id_ = p[0]
        if id_ in vistos:
            errores.append(f'línea {n}: ficha repetida {id_}')
            continue
        vistos.add(id_)
        x = por_id.get(id_)
        if x is None:
            errores.append(f'línea {n}: no existe la ficha {id_}')
            continue
        if x.get('y'):
            saltadas += 1
            continue
        try:
            f_ = p[1]
            ini, _, fin = f_.partition(' – ')
            (a, da), (b, db) = fecha(ini, False), fecha(fin or ini, True)
            if b < a:
                raise ValueError('el final es anterior al inicio')
            g = None
            if len(p) > 2 and p[2]:
                if p[2].startswith('@'):
                    lu, g = lug[p[2][1:]]
                else:
                    a1, b1 = p[3].split(',')
                    lu, g = p[2], [float(a1), float(b1)]
        except (ValueError, KeyError, IndexError) as e:
            errores.append(f'línea {n} ({id_}): {e}')
            continue
        x['f'], x['y'] = f_, [a, b]
        if x['c'] == 'acc' and (re.search(r'[a-z]{3}\. \d{4}', f_)):
            x['yd'] = [da, db]
        if g:
            x['lu'] = lu
            k = (round(g[0], 2), round(g[1], 2))
            m = usados[k] = usados.get(k, -1) + 1
            r, t = 0.05 * math.sqrt(m), m * 2.39996
            x['g'] = [round(g[0] + r * math.sin(t), 3), round(g[1] + r * math.cos(t) / math.cos(math.radians(g[0])), 3)]
        hechas += 1
    if errores:
        print('\n'.join(errores))
        sys.exit(1)
    with open(CAT, 'w', encoding='utf-8') as f:
        json.dump(cat, f, ensure_ascii=False, separators=(',', ':'))
    E = cat['epochs']
    print(f'Fechadas {hechas} fichas; {saltadas} ya tenían fecha y no se han tocado.')
    for i, e in enumerate(E):
        sin = sum(1 for x in I if x['e'] == i and not x.get('y'))
        if sin:
            print(f"  {e['n']}: {sin} fichas siguen sin fecha")


if __name__ == '__main__':
    main()
