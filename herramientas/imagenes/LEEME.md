# Imágenes de fichas con OpenAI

Todo se maneja desde la pestaña **Actions** del repositorio. La clave vive solo en el secreto `OPENAI_API_KEY`; no aparece en el código ni en los registros (el script además tapa cualquier texto que se parezca a una clave).

## Flujos

| Flujo | Qué hace | Gasta |
|---|---|---|
| **Imágenes · generar (para revisar)** | Crea imágenes y las guarda en la rama `imagenes-revision`, nunca en la web | Sí (salvo en simulación) |
| **Imágenes · revisar y publicar** | Publica en `img/fichas/` las que apruebes, o marca como rechazadas | No |

## Selección
- `ids`: fichas concretas de `catalog.json` (p. ej. `sumer,ur,gilgamesh`).
- o filtros combinables: `civilizacion` (incluye sus fichas relacionadas), `epoca` (0–16 o nombre), `categoria` (`civ`, `ciu`, `per`, `acc`, `din`, `rel`).
- Indicaciones históricas propias de una ficha: `indicaciones/<id>.txt`.

## Estilo y referencias
El estilo común está en `config.json` (`estilo`, `prohibido`, `plantillas_categoria`). Para usar imágenes existentes como referencia de estilo, rellena `referencias` con rutas del repo (p. ej. `img/portada/p02.webp`); entonces se usa `/v1/images/edits`.

## Gasto
- Tope por ejecución (campo `presupuesto_usd`) y tope mensual (`presupuesto_mensual_usd` en `config.json`, 20 USD).
- El coste real se calcula con los tokens que devuelve OpenAI y se apunta en `revision/gasto.json` de la rama de revisión.
- Antes de cada imagen se comprueba que la siguiente no supere ningún tope.

## Iniciar, detener y reanudar
- **Iniciar:** Run workflow.
- **Detener:** crea el archivo `herramientas/imagenes/PAUSA` en `main` (se para antes de la siguiente imagen) o pulsa *Cancel workflow*. Lo hecho se guarda tras cada imagen.
- **Reanudar:** borra `PAUSA` y vuelve a lanzar con los mismos filtros; las fichas ya generadas se saltan.

## Duplicados y reemplazos
Una ficha con imagen pendiente, aprobada o publicada se salta. Para sustituirla hay que nombrarla en `ids` y escribir `REEMPLAZAR`.

## Generación masiva
Desactivada: `generacion_masiva_activada: false` en `config.json` limita cada ejecución a 1 imagen. Al activarla, el máximo es `max_imagenes_por_ejecucion`.
