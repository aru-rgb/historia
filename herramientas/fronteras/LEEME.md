# Fronteras año por año («Países en el tiempo», `#mapa/paises/<año>`)

Genera `tiempo/`, lo que descarga la web. La pinta `paisesMundo()` en `index.html`.

## Fuentes
- **Cliopatria** (Seshat Global History Databank), https://github.com/Seshat-Global-History-Databank/cliopatria, licencia **CC BY 4.0**:
  hay que citarla, enlazar la licencia e indicar que se ha modificado (lo hace el panel del mapa). Fronteras de 1.551 países entre 3400 a. C. y 2024.
- Natural Earth 10m (dominio público): tierra, islas menores, ríos y lagos. Terrain Tiles (AWS): alturas, para sacar las líneas de cumbres.

## Qué se cambia respecto a la fuente
1. La costa: se corrige la franja de unos 0,24° junto al mar y la web recorta con la costa exacta de Natural Earth.
   Los huecos pequeños de costa y los islotes que la fuente no dibuja van con el país que los rodea.
2. Las fronteras de tierra se alisan. Si pasan a menos de 0,08° (unos 9 km) de un río o de una divisoria de aguas de montaña que lleva
   la misma dirección, se pegan a ella; entre 0,08° y 0,18° (unos 20 km), solo en parte. Más lejos no se tocan.
3. No se inventa ningún año: el mapa solo cambia en los 508 años en que la fuente registra un cambio.

## Cómo se hace
En `/tmp/fronteras/`: `c.geojson` (Cliopatria descomprimida), `ne_10m_{land,minor_islands,rivers_lake_centerlines,lakes}.json` y `dem/` (zoom 5, terrarium).
Necesita numpy, scipy, numba, Pillow y shapely.

    python3 relieve.py                 # rejilla de tierra, ríos y divisorias (20 s)
    python3 construir.py prueba 1600   # un año suelto, para mirar
    python3 construir.py               # los 508 mapas (unos 10 min con 4 procesos)
    python3 empaqueta.py               # escribe tiempo/ (20 s)

- `nombres.txt`: nombre en español de cada país; los que no están usan `wikidata.json` (etiquetas de Wikidata, CC0). Para corregir
  un nombre, añadirlo ahí y repetir solo `empaqueta.py`.
- `fichas.txt`: qué ficha de `paises.json` («quién era») le toca a los que no se llaman igual.

## Formato de `tiempo/`
- `indice.json`: `y` años en que empieza cada mapa; `t` primer mapa de cada trozo; `e` países `[español, nombre en la fuente, [desde, hasta, km²…], ficha]`;
  `c` color de cada uno; `costa` celdas que existen.
- `<n>.json`: `a` fronteras (texto tipo polilínea de Google, en 1/250 de grado), cada una una sola vez; `d` por mapa, los países que cambian:
  sus anillos como lista de fronteras (`~k` = la frontera k al revés) o 0 si desaparece.
- `costa/`: `lejos.json` para la vista general y celdas de 30° para acercarse (1/500 de grado, origen 180° O y polo norte).
