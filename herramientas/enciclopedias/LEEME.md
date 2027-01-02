# Enciclopedias especializadas

Todas usan la misma página (función `enciclopedia` de index.html) y cada una sale entera de su archivo. Su nombre, sus textos y su emblema están en `ENCD` (index.html).

| Página y archivo | Categorías | Prefijo de los ids |
|---|---|---|
| `militar` | 14 | `mil-` |
| `politica` | 12 | `pol-` |
| `arquitectura` | 12 | `arq-` |
| `economia` | 12 | `eco-` |
| `religion` | 11 | `rel-` |
| `ciencia` | 11 | `cie-` |
| `sociedad` | 12 | `soc-` |

Las cinco últimas aún no tienen documentos: mientras `docs` esté vacío, no salen el buscador ni los filtros.

- `grupos`: los cuadros de la primera página (enciclopedia, grupo, tema, documento), con sus categorías en orden. La dirección de cada grupo sale de su título (`#militar/quien-combatia`), así que cambiarlo cambia el enlace. Cada categoría va en un solo grupo. `c` es el color del grupo: lo llevan sus cuadros, sus cabeceras y sus portadas; `im`, el emblema de su cuadro.
- `cats`: las categorías. `im` es el emblema dorado de su cuadro y de sus portadas (img/emblemas/, 440 px, fondo transparente). `f` son los datos de la ficha rápida y `p` los apartados propios, cada uno con su guía de redacción.
- `comun`: los apartados que llevan todos los documentos, al principio y al final.
- `docs`: la parte pública de cada documento (nombre, portada y descripción).

## Escribir un documento

```
python3 herramientas/enciclopedias/enciclopedia.py militar nuevo batallas "Guerra de Lagash y Umma" /ruta/fuera/del/repositorio/mil-lagash-umma.html
```

Para otra enciclopedia, cambia `militar` por su nombre y usa su prefijo.

Crea un borrador con los apartados de la categoría y su guía en comentarios. Un apartado sin fuentes se borra: no se rellena.

El texto completo **no se sube a este repositorio**. Es público, y el plan reserva estos documentos a usuarios registrados (punto 18). Hasta que haya servidor, los borradores se guardan en la carpeta compartida del proyecto.

## Mostrar su ficha en la web

Añade a `docs`:

```json
{"id": "mil-lagash-umma", "k": "batallas", "t": "Guerra de Lagash y Umma", "x": "Descripción breve.",
 "civ": ["sumer"], "y": [-2550, -2350], "f": "c. 2550 – 2350 a. C.", "ref": ["guerra-entre-lagash-y-umma"]}
```

- `civ` y `ref` son ids de `catalog.json`. No repitas aquí datos que ya estén allí.
- La época sale de `y`. La zona sale de las civilizaciones; usa `z` (lista de letras) solo si es otra.
- Las fichas no llevan imagen: son como las portadas, con el color de la enciclopedia (decisión de Adrià, 2026-12-26).

Después, `python3 herramientas/enciclopedias/enciclopedia.py militar comprobar`.

La ficha sale como «En preparación», en su enciclopedia, su grupo y su categoría. `#militar/<id>` abre la categoría con el documento señalado. El enlace al texto se conectará con el sistema de permisos.

Si añades textos nuevos a la interfaz, ponlos también en `I18N_T` (index.html) en inglés, catalán y francés.

## Países en el tiempo

`#mapa/paises` (antes `#politica/atlas`, que redirige) sale de `geopolitica.json`. Hay dos vistas:

- **Casos** (`casos`), una civilización por etapas. Sumeria es el primero. `pasos` son las etapas, seguidas y sin huecos, con su encuadre `v` ([oeste, este, norte, sur]). `ciu` son las ciudades localizadas. `el` son los elementos.
- **Mundo entero**: usa los 50 mapas de `quienes/`. Todas sus fronteras son aproximadas. Los nombres que la fuente pone en fechas que no les tocan se corrigen en `herramientas/quienes/correcciones.json`, con su motivo y su fuente (`null` lo deja sin nombre; un texto pone el de entonces). Después, `python3 herramientas/quienes/corregir_nombres.py` lo pasa al juego y a este mapa. Repítelo si se rehacen esos mapas. Las fechas y el «quién era» de cada país están en `herramientas/paises/paises.txt`; después de editarlo, `python3 herramientas/paises/construir.py` genera `paises.json`.

Cada elemento lleva `k` (capas en las que sale), `y` (años), `x` (una o dos frases), `fu` (fuente), `r` (fichas del catálogo) y `p`, la precisión del trazado:

| `p` | Cuándo |
|---|---|
| `doc` | El lugar o el límite se conoce |
| `aprox` | Se sabe dónde estaba, no el límite exacto |
| `disc` | Los especialistas no coinciden |
| `desc` | No se sabe dónde estaba: va sin `g` y solo sale en la lista |

`g` es la geometría, siempre en [longitud, latitud]: `a` área, `l` línea, `ls` varias líneas, `p` punto, `ps` varios puntos. `f: 1` pone punta de flecha; `n` da nombre a los puntos de `ps` y `q` añade rótulos sueltos.

No dibujes un área si solo se conocen ciudades: marca las ciudades. Una capa sin datos en una etapa se queda vacía y la página lo dice.

`python3 herramientas/enciclopedias/enciclopedia.py politica comprobar` revisa también el mapa.
