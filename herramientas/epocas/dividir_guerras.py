"""Divide la época «Guerras mundiales» del catálogo en Primera y Segunda Guerra Mundial.

Uso, desde la raíz del repositorio:  python3 herramientas/epocas/dividir_guerras.py

Lee guerras.json (datos de las dos épocas) y fichas.txt (época, fechas y lugar de cada ficha) y
escribe catalog.json. Se puede repetir: la primera vez divide y desplaza las épocas siguientes;
después solo vuelve a aplicar los datos."""
import json, math, os, re, sys
AQUI = os.path.dirname(os.path.abspath(__file__))
CAT = os.path.join(AQUI, '..', '..', 'catalog.json')
MES = {m: i for i, m in enumerate('ene feb mar abr may jun jul ago sep oct nov dic'.split())}
DIAS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]


def lineas(nombre):
    with open(os.path.join(AQUI, nombre), encoding='utf-8') as f:
        for l in f:
            if l.strip() and not l.startswith('#'):
                yield [p.strip() for p in l.rstrip('\n').split('|')]


def coord(s):
    a, b = s.split(',')
    return [float(a), float(b)]


def fecha(s, fin):
    """«21 feb. 1916» → (1916, 1916.14). Un año suelto abarca el año entero; «hoy» es el fin de la línea."""
    if s == 'hoy':
        return 2026, 2026
    m = re.fullmatch(r'(?:c\. )?(?:(\d{1,2}) ([a-z]{3})\. )?(\d{4})', s)
    if not m:
        raise ValueError(f'fecha no válida: {s}')
    a = int(m[3])
    if m[1]:
        return a, round(a + (DIAS[MES[m[2]]] + int(m[1]) - (0 if fin else 1)) / 365, 3)
    return a, a + (1 if fin else 0)


def main():
    with open(CAT, encoding='utf-8') as f:
        cat = json.load(f)
    with open(os.path.join(AQUI, 'guerras.json'), encoding='utf-8') as f:
        G = json.load(f)
    E, I = cat['epochs'], cat['items']
    P1, P2 = G['epocas']

    i = next((k for k, e in enumerate(E) if e['n'] in ('Guerras mundiales', P1['n'])), None)
    if i is None:
        sys.exit('No encuentro la época que hay que dividir.')
    if E[i]['n'] == 'Guerras mundiales':
        E[i:i + 1] = [P1, P2]
        for x in I:
            if x['e'] > i:
                x['e'] += 1
        for g in cat['ages']:
            g['ep'] = [k for v in g['ep'] for k in ([v, v + 1] if v == i else [v + (v > i)])]
    else:
        E[i], E[i + 1] = P1, P2
    # Las épocas vecinas terminan y empiezan el mismo día que las guerras
    E[i - 1]['y1'], E[i + 2]['y0'] = P1['y0'], P2['y1']

    lug = {k: (n, coord(c)) for k, n, c in lineas('lugares.txt')}
    por_id = {x['id']: x for x in I}
    usados, vistos = {}, set()
    for p in lineas('fichas.txt'):
        id_, cod, f = p[:3]
        x = por_id[id_]
        if id_ in vistos:
            sys.exit(f'Ficha repetida: {id_}')
        vistos.add(id_)
        x['e'], x['p'] = i + (cod[0] == '2'), 'g' if cod[1] == 'g' else 'e'
        ini, _, fin = f.partition(' – ')
        (a, da), (b, db) = fecha(ini, False), fecha(fin or ini, True)
        x['f'], x['y'] = f, [a, b]
        # Fechas con decimales, solo para dibujar hechos dentro del mismo año en la línea del tiempo
        if x['c'] == 'acc':
            x['yd'] = [da, db]
        x.pop('g', None), x.pop('lu', None)
        if p[3]:
            lu, g = lug[p[3][1:]] if p[3][0] == '@' else (p[3], coord(p[4]))
            x['lu'] = lu
            # Varias fichas en el mismo sitio: se separan en espiral para poder pulsarlas
            n = usados[tuple(g)] = usados.get(tuple(g), -1) + 1
            r, t = 0.05 * math.sqrt(n), n * 2.39996
            x['g'] = [round(g[0] + r * math.sin(t), 3), round(g[1] + r * math.cos(t) / math.cos(math.radians(g[0])), 3)]

    faltan = [x['id'] for x in I if x['e'] in (i, i + 1) and x['id'] not in vistos]
    if faltan:
        sys.exit(f'Fichas sin repartir: {faltan}')
    for e in (P1, P2):
        ref = [c[2] for c in e['cron']] + [s[1] for b in e['est'] for s in b[2] if s[1]] + e['per']
        malos = [r for r in ref if r not in por_id]
        if malos:
            sys.exit(f"{e['n']}: enlaces a fichas que no existen: {malos}")

    # Cada época, en orden cronológico; el resto del catálogo no se mueve
    for k in (i, i + 1):
        pos = [j for j, x in enumerate(I) if x['e'] == k]
        for j, x in zip(pos, sorted((I[j] for j in pos), key=lambda x: (x.get('yd') or x['y'], x['id']))):
            I[j] = x
    with open(CAT, 'w', encoding='utf-8') as f:
        json.dump(cat, f, ensure_ascii=False, separators=(',', ':'))
    for k in (i, i + 1):
        L = [x for x in I if x['e'] == k]
        print(f"{E[k]['n']}: {len(L)} fichas, {sum(x['p'] == 'g' for x in L)} de la guerra")


if __name__ == '__main__':
    main()
