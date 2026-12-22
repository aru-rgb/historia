# Enciclopedia Militar

La página `#militar` sale entera de `militar.json`:

- `cats`: las 15 categorías. `f` son los datos de la ficha rápida y `p` los apartados propios, cada uno con su guía de redacción.
- `comun`: los apartados que llevan todos los documentos, al principio y al final.
- `docs`: la parte pública de cada documento (nombre, portada y descripción).

## Escribir un documento

```
python3 herramientas/militar/militar.py nuevo batallas "Guerra de Lagash y Umma" /ruta/fuera/del/repositorio/mil-lagash-umma.html
```

Crea un borrador con los apartados de la categoría y su guía en comentarios. Un apartado sin fuentes se borra: no se rellena.

El texto completo **no se sube a este repositorio**. Es público, y el plan reserva estos documentos a usuarios registrados (punto 18). Hasta que haya servidor, los borradores se guardan en la carpeta compartida del proyecto.

## Mostrar su ficha en la web

Añade a `docs`:

```json
{"id": "mil-lagash-umma", "k": "batallas", "t": "Guerra de Lagash y Umma", "x": "Descripción breve.",
 "civ": ["sumer"], "y": [-2550, -2350], "f": "c. 2550 – 2350 a. C.", "ref": ["guerra-entre-lagash-y-umma"], "im": "img/..."}
```

- `civ` y `ref` son ids de `catalog.json`. No repitas aquí datos que ya estén allí.
- La época sale de `y`. La zona sale de las civilizaciones; usa `z` (lista de letras) solo si es otra.
- `im` es opcional: sin ella se usa la imagen de la categoría.

Después, `python3 herramientas/militar/militar.py comprobar`.

La ficha sale como «En preparación». El enlace al texto se conectará con el sistema de permisos.

Si añades textos nuevos a la interfaz, ponlos también en `I18N_T` (index.html) en inglés, catalán y francés.
