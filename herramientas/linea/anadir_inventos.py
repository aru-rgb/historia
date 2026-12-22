"""Añade a catalog.json los inventos de inventos.txt (punto 10 del plan, 2026-12-22).

Cada invento entra como acontecimiento (c="acc") con tm="inv" (tema «Inventos y técnica» de la
línea del tiempo) y su fuente en «fu». La época sale de la fecha. Repetible: si la ficha ya
existe, la deja como está.

    python3 herramientas/linea/anadir_inventos.py
"""
import json, os, re, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, '..', 'epocas'))
import fechar  # noqa: E402  (fecha() y lineas() con el mismo formato de fechas)

CAT = os.path.join(AQUI, '..', '..', 'catalog.json')
ROM = {'I': 1, 'V': 5, 'X': 10}


def siglo(s):
    m = re.fullmatch(r's\. ([IVX]+)', s)
    if not m:
        return None
    n = 0
    for i, ch in enumerate(m[1]):
        v = ROM[ch]
        n += -v if i + 1 < len(m[1]) and ROM[m[1][i + 1]] > v else v
    return (n - 1) * 100, n * 100


def epoca(E, a):
    for i, ep in enumerate(E):
        if ep['y0'] <= a < ep['y1']:
            return i
    if 1918 < a < 1940:  # entreguerras: hasta oct. 1929 con la Primera Guerra Mundial, luego con la Segunda
        return 14 if a < 1929.8 else 15
    raise ValueError(f'ninguna época contiene el año {a}')


def main():
    with open(CAT, encoding='utf-8') as f:
        cat = json.load(f)
    I, E = cat['items'], cat['epochs']
    ids = {x['id'] for x in I}
    lug = {}
    for nombre in ('lugares.txt', 'lugares_fechar.txt'):
        for _, p in _lineas(nombre):
            a, b = p[2].split(',')
            lug[p[0]] = (p[1], [float(a), float(b)])
    nuevas, errores = 0, []
    with open(os.path.join(AQUI, 'inventos.txt'), encoding='utf-8') as f:
        filas = [(n, [p.strip() for p in l.rstrip('\n').split('|')]) for n, l in enumerate(f, 1)
                 if l.strip() and not l.startswith('#')]
    for n, p in filas:
        id_, t, f_, z, desc, fu, lugar = p[0], p[1], p[2], p[3], p[-2], p[-1], p[4:-2]
        if id_ in ids:
            continue
        try:
            sg = siglo(f_)
            if sg:
                (a, b), yd = sg, None
            else:
                ini, _, fin = f_.partition(' – ')
                (a, da), (b, db) = fechar.fecha(ini, False), fechar.fecha(fin or ini, True)
                b = b if fin else a
                yd = [da, db] if re.search(r'[a-z]{3}\. \d{4}', f_) else None
            x = {'id': id_, 't': t, 'e': epoca(E, yd[0] if yd else a),
                 'c': 'acc', 's': 0, 'z': z, 'f': f_, 'y': [a, b], 'x': desc, 'tm': 'inv', 'fu': fu}
            if yd:
                x['yd'] = yd
            if lugar and lugar[0]:
                if lugar[0].startswith('@'):
                    x['lu'], x['g'] = lug[lugar[0][1:]]
                else:
                    la, lo = lugar[1].split(',')
                    x['lu'], x['g'] = lugar[0], [float(la), float(lo)]
        except (ValueError, KeyError, IndexError) as e:
            errores.append(f'línea {n} ({id_}): {e!r}')
            continue
        I.append(x)
        ids.add(id_)
        nuevas += 1
    if errores:
        print('\n'.join(errores))
        sys.exit(1)
    with open(CAT, 'w', encoding='utf-8') as f:
        json.dump(cat, f, ensure_ascii=False, separators=(',', ':'))
    print(f'Añadidos {nuevas} inventos ({len(filas) - nuevas} ya estaban).')


def _lineas(nombre):
    with open(os.path.join(AQUI, '..', 'epocas', nombre), encoding='utf-8') as f:
        for l in f:
            if l.strip() and not l.startswith('#'):
                yield None, [q.strip() for q in l.rstrip('\n').split('|')]


if __name__ == '__main__':
    main()
