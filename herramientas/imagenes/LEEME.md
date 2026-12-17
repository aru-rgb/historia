# Imágenes de fichas con OpenAI

> **Integración con las civilizaciones:** ver `herramientas/civilizaciones/LEEME.md` (plan visual, HTML generado, rótulos por código, almacenamiento y la orden única por civilización). Los PNG originales se guardan fuera del repositorio, como descargas adjuntas de GitHub.

> **Modo actual: «muestras».** Todo lo que se genera son pruebas para definir la identidad visual de HISTORIA. **No se guarda ninguna imagen como muestra ni se publica nada**: aprobar una prueba guarda solo su **prompt** en la rama `imagenes-revision`, en `prompts-aprobados/<categoría>/<diseño>/<id>.txt`, con su ficha en `prompts-aprobados/indice.json`. Nada se copia a `img/` ni a la rama principal. El generador exige ids concretos (máximo 3 por ejecución) y no admite la generación masiva. `anotar.py` y `diagrama.py` dejan sus resultados en `vista-previa/`, que no se sube.
>
> **Prompts listos para OpenAI:** `python herramientas/imagenes/exportar_prompts.py` escribe en `prompts/<categoría>/<diseño>/<id>.txt` el prompt final de cada ficha preparada, exactamente como se enviaría, con su perfil, tamaño y referencias. No genera nada.
>
> **Modelo y parámetros:** `gpt-image-2.6-sunburst`, `quality: high` y `complexity: high` (la complejidad no tiene coste aparte), comprobados en la guía oficial de OpenAI (diciembre de 2026). `low` o `medium` solo se eligen a mano en el flujo, para pruebas baratas; el modelo admite además `xhigh` y `max`, que no están activados porque OpenAI no publica su consumo de tokens.
>
> **Resolución por formato** (≈ 2,4 megapíxeles; el script comprueba las reglas del modelo: lados múltiplos de 16, proporción entre 1:3 y 3:1, lado máximo 3840 px, entre 655.360 y 8.294.400 píxeles):
> 16:9 → 2048×1152 · 3:2 → 1920×1280 · 2:3 → 1280×1920 · 1:1 → 1536×1536.
>
> **Archivos:** OpenAI entrega PNG sin pérdida; el script corrige el fondo de pergamino, escribe los rótulos y guarda WebP a calidad 90 (método 6), y la miniatura a calidad 80.
>
> **Coste:** tarifas oficiales por millón de tokens (texto 5 USD, imagen de entrada 8 USD, imagen de salida 30 USD). La estimación previa calcula los tokens de salida por megapíxel según la calidad (calibrados con la calculadora de OpenAI: ≈ 1.756 tokens para 1024×1024 en `high`), suma el prompt y unos 1.600 tokens por imagen de referencia, y aplica un margen del 50 %: unos 0,18–0,21 USD por imagen. Después se apunta el coste real con los tokens que devuelve OpenAI.
>
> **Comprobación del manual:** `python herramientas/imagenes/comprobar_manual.py` revisa los 48 diseños contra lo aprobado (formato, fondo, referencia, sin texto, rótulos por código, márgenes, documentación, composiciones, rasgos propios), simula la ficha de ejemplo de cada perfil y confirma que el sistema sigue en modo muestras sin generación masiva. No gasta nada. Conviene ejecutarlo tras cualquier cambio en `config.json`.
>
> **Validación visual, diseño a diseño:** cuando el usuario aprueba una prueba como definitiva:
> 1. Se registra en `validacion.json`, con el prompt exacto (`validados/<categoría>/<id>.prompt.txt`), los parámetros, los tokens y el coste real.
> 2. La imagen se conserva en la rama `imagenes-revision`, en `validadas/<categoría>/`, fuera de la web, para incorporarla después a su civilización sin regenerarla.
> 3. Puede pasar a ser la referencia fija de su perfil.
>
> `comprobar_manual.py` marca esos diseños como validados y da error si cambian su modelo, calidad, complejidad, tamaño o calidad WebP.
> - Validados el 17-12-2026 en la prueba de calidad: 02 Gobernantes (Gudea), 04 Armas A (puñal de oro de Ur), 06 Vehículos A (carro de guerra, `xhigh`), 07 Arquitectura A (Ur III), 08 Paisajes A (marismas), 11 Vida cotidiana C (puerto de Ur), 12 Religión A (Enki, `xhigh`) y 13 Inventos C (torno de alfarero). Después, en `xhigh`: 05 Unidades militares A (ejército sumerio), 09 Escenas A (victoria de Eannatum) y 10 Batallas A (Qadesh). Los perfiles validados en `xhigh` generan en `xhigh` por defecto.
> - **Prueba de los 35 diseños pendientes (17-12-2026)**, con civilizaciones y épocas distintas de Sumeria: el usuario valida 33. Treinta llevan imagen de IA (16 en `high` y 14 rehechas en `xhigh`, que desde ahora generan en `xhigh` por defecto) y tres son solo código: Armas C (rótulos sobre el guerrero validado), Unidades C (legión romana) y Batallas D (fases de Qadesh sobre el terreno validado). En `validacion.json` cada una lleva su civilización de prueba y su archivo de destino. Después se validan también 07 Arquitectura B (Partenón, `xhigh`) y 06 Vehículos C (despiece de Gokstad, `xhigh`): **los 48 diseños del manual quedan validados visualmente**.
> - **03 Población civil**, validado el 17-12-2026 con `sumer` (`xhigh`, 0,1103 USD). Su copia sin rótulos es ahora la segunda referencia fija del perfil, para la rejilla 3×2; la primera sigue siendo el guerrero, para el estilo. Los rótulos quedan fijados a y = 0,478 y 0,968, bajo los pies. **Aviso de rigor:** la vestimenta cubre el torso más que en las fuentes, porque OpenAI rechazó la versión fiel; conviene revisarlo si en el futuro el filtro lo permite.
> - **01 Guerreros**, validado el 17-12-2026 con `guerrero-sumerio`: gpt-image-2.6-sunburst, calidad y complejidad altas, 1280×1920, 0,0667 USD (1.712 tokens de salida). La imagen es ahora la referencia fija del perfil (`referencias/guerreros-validada-guerrero-sumerio.webp`).
>
> Para pasar a la generación definitiva hay que cambiar a mano `"modo": "definitivo"` en `config.json`, **solo con permiso expreso**. Entonces aprobar publica en `img/`, y «promover» publica una imagen de prueba que siga en la rama de revisión, sin regenerarla, siempre con aprobación expresa.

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
- Tope por ejecución (campo `presupuesto_usd`), tope por **ciclo de facturación de OpenAI** (94 USD) y tope por civilización (7 USD), en el bloque `presupuesto` de `config.json`. Se cuentan desde el historial completo de `revision/gasto.json`, pruebas y regeneraciones incluidas (`presupuesto.py` da el informe). La estimación previa usa el consumo real medido (margen del 20 %).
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

## Perfil «guerreros» (guerreros, soldados y cazadores)
Figura única de cuerpo entero, centrada, vertical 2:3 (1280×1920), sobre fondo pergamino #E9C8A1. **Diseño validado visualmente** (17-12-2026): su referencia fija de estilo, composición y color es la imagen aprobada `referencias/guerreros-validada-guerrero-sumerio.webp`. Desde el 17-12-2026 es también la referencia de color, realismo y calidad de los otros 17 perfiles sobre pergamino, que solo copian de ella el estilo y conservan su propia composición.
- Prompt maestro: `perfiles.guerreros.prompt_maestro` en `config.json`.
- Cada personaje se describe en `guerreros/<id>.txt` (cultura, fecha, aspecto, equipo según la arqueología). Para crear otro, añade un archivo nuevo.
- Lanza el flujo con `perfil = guerreros` e `ids = <id>`. Calidad por defecto: `high`.
- Tras generar se mide el color del borde y se corrige suavemente (máximo ±8 % por canal) para acercarlo a #E9C8A1.
- Las aprobadas se publican en `img/guerreros/`, con su índice en `img/guerreros/guerreros.json`.

## Perfil «gobernantes» (reyes, faraones, emperadores…)
Retrato de medio cuerpo, vertical 2:3 (1280×1920), realista y enciclopédico, con el gobernante destacado en primer plano y un **fondo contextual** de su civilización y rango (templos o palacios egipcios, adobe y relieves mesopotámicos, mármol romano, salas del trono medievales, interiores japoneses…), algo desenfocado para no quitarle protagonismo. Nunca fondo beige uniforme. Sin referencia fija ni corrección de color.
- Prompt maestro: `perfiles.gobernantes.prompt_maestro` en `config.json`.
- Cada gobernante se describe en `gobernantes/<id>.txt` (usa el id de `catalog.json`): rostro según retratos y estatuas, peinado, vestimenta, joyas, insignias, gesto y el fondo concreto.
- Lanza el flujo con `perfil = gobernantes` e `ids = <id>`. Calidad por defecto: `high`.
- Las aprobadas se publican en `img/gobernantes/`, con su índice en `img/gobernantes/gobernantes.json`.
- Prueba inicial: `gudea-de-lagash`. Sin generación masiva hasta aprobarla.

## Perfil «poblacion» (población civil)
Lámina comparativa de **seis personajes de cuerpo entero** de una misma civilización, cada uno de una clase social o tipo humano, en una rejilla ordenada de 3 columnas × 2 filas, vertical 2:3 (1280×1920), sobre el mismo pergamino #E9C8A1 de los guerreros y con su misma imagen de referencia de estilo.
- Prompt maestro: `perfiles.poblacion.prompt_maestro` en `config.json`.
- Cada civilización se describe en `poblacion/<id>.txt`: época y lugar, y los seis personajes en orden (fila de arriba de izquierda a derecha, luego la de abajo).
- La última línea, `ETIQUETAS: Rey | Sacerdote | … `, da los seis rótulos en ese mismo orden. **No se envía a la IA**: la imagen se genera sin texto y el script escribe después los rótulos con la tipografía Outfit de la web (`fuentes/`, licencia OFL), así salen siempre bien escritos. Tamaño, color y altura se ajustan en `perfiles.poblacion.etiquetas`.
- En la rama de revisión se guarda también `<id>-sin-rotulos.webp`, para revisar la imagen limpia o rotularla en otro idioma.
- Lanza el flujo con `perfil = poblacion` e `ids = <id>`. Calidad por defecto: `high`.
- Prueba inicial: `sumer` (c. 2500 a. C.). Sin generación masiva hasta aprobarla.

## Armas y equipamiento

### Diseño A · perfil «armas» (armas y objetos individuales)
Un objeto completo, aislado y centrado, sobre el pergamino #E9C8A1 de los guerreros (misma referencia de estilo y misma corrección de color). Hiperrealista, con el objeto **tal como era en uso**: sin corrosión, pátina ni roturas.
- Prompt maestro: `perfiles.armas.prompt_maestro` en `config.json`.
- Cada objeto se describe en `armas/<id>.txt` (cultura, fecha, forma, materiales, acabado, vista). Una línea `FORMATO:` (y otra opcional `TITULO:`, válida en todos los perfiles) elige las proporciones y no se envía a la IA:
  - `vertical` 2:3 (1280×1920): objetos altos (armadura completa, estandarte…)
  - `horizontal` 3:2 (1920×1280): hachas con mango, arcos cortos…
  - `alargado` 16:9 (2048×1152): espadas, lanzas, arcos largos, tendidos en horizontal
  - `cuadrado` 1:1 (1536×1536): cascos, escudos, puñales, piezas sueltas
- Lanza el flujo con `perfil = armas` e `ids = <id>`. Se publican en `img/armas/`.
- Prueba inicial: `casco-sumerio-de-cobre`.

### Diseño C · equipamiento sobre el guerrero (sin gasto)
Reutiliza la imagen ya aprobada del perfil «guerreros» y le añade, **por código**, líneas finas y rótulos que identifican cada arma, prenda y protección. No llama a OpenAI.
- Anotaciones en `equipamiento/<id>.json`: para cada elemento, su nombre, el punto exacto que señala (x, y en proporción 0–1), el lado (`izq`/`der`) y la altura del rótulo. El mismo archivo sirve para grabar los rótulos en la imagen o para pintarlos en la web con HTML/SVG (traducibles).
- Grabar: `python herramientas/imagenes/anotar.py guerrero-sumerio` → `img/equipamiento/guerrero-sumerio.webp`. Mientras el guerrero siga en revisión: `--imagen <ruta de la imagen>`.
- Para que sobre sitio a los lados, el guerrero debe quedar centrado (como ya pide el perfil «guerreros»).
- Prueba inicial: `guerrero-sumerio` (9 elementos).

## Unidades militares
Tres diseños independientes. Regla común: **no se inventan** unidades, jerarquías, formaciones ni cifras; si no hay pruebas suficientes para una civilización o una etapa, ese diseño no se hace. Cada archivo describe una civilización **y una etapa concreta** (p. ej. `ejercito-sumerio`, `legion-romana-alto-imperio`, `legion-romana-republica`).

### Diseño A · perfil «unidades» (comparación de unidades)
De 2 a 6 soldados de cuerpo entero en una sola fila, a la misma escala y con la misma perspectiva, sobre el pergamino #E9C8A1 de los guerreros (misma referencia de estilo). El formato horizontal se adapta al número de soldados (2–3: 3:2; 4–6: 16:9).
- Cada ejército se describe en `unidades/<id>.txt`, soldado por soldado de izquierda a derecha.
- La línea `ETIQUETAS: … | …` fija cuántos soldados hay y su rótulo, que el script escribe debajo de cada uno (como en «poblacion»). No se envía a la IA.
- Ejemplo preparado (sin generar): `ejercito-sumerio`, con los cuatro tipos que muestran el Estandarte de Ur y la Estela de los Buitres.

### Diseño B · perfil «formacion» (unidad en formación)
Escena realista y cinematográfica 16:9 de una sola unidad en su formación, vista desde un punto elevado para que se entiendan filas, profundidad y mandos, con fondo histórico de su civilización, época y geografía. Sin textos ni marcos. Sin referencia fija.
- Cada unidad se describe en `formacion/<id>.txt`: la formación solo hasta donde la documentan las fuentes, y el escenario.
- Ejemplo preparado (sin generar): `falange-de-lagash` (Estela de los Buitres).

### Diseño C · esquema de organización (sin OpenAI)
Diagrama enciclopédico de la estructura del ejército sobre pergamino, dibujado **por completo por código** (`diagrama.py`): niveles de mayor a menor, efectivos, mando, composición, notas y fuentes, con figuras de soldados en miniatura. Así textos y cifras son exactos y traducibles.
- Datos en `organizacion/<id>.json`. Una cifra dudosa lleva `"seguro": false` (se pinta en color secundario) y se escribe con «c.» o «unos»; Outfit no tiene el signo «≈».
- Figuras: el pictograma clásico de persona (cabeza redonda, brazos y piernas separados por una ranura fina), dibujado por código, en bloques ordenados de filas × columnas (`grafico` en el JSON; `escala` = hombres por figura cuando no caben todos).
- En cada nivel se resalta el primer grupo (recuadro y color pleno; el resto, atenuado) y una flecha por el margen izquierdo lleva al nivel siguiente, que lo amplía. `rotulos_grupos` numera los grupos (p. ej. cohortes I–X).
- Dibujar: `python herramientas/imagenes/diagrama.py legion-romana-alto-imperio` → `img/organizacion/legion-romana-alto-imperio.webp`.
- Ejemplo: `legion-romana-alto-imperio` (no se hace el de Sumer: no hay datos fiables de su organización).

## Vehículos históricos
Carros de guerra y de transporte, embarcaciones, máquinas de asedio y demás vehículos documentados. Tres diseños independientes; el mismo `<id>` en las tres carpetas.

### Diseño A · perfil «vehiculos» (vehículo individual)
Vehículo completo, vacío, aislado y centrado, en vista de tres cuartos, sobre el pergamino #E9C8A1 de los guerreros, en su estado original de uso. La línea `FORMATO:` elige: `horizontal` 3:2 (carros), `alargado` 16:9 (barcos, arietes) o `cuadrado` 1:1 (torres de asedio, catapultas).
- Fichas en `vehiculos/<id>.txt`. Ejemplo (sin generar): `carro-de-guerra-sumerio`.

### Diseño B · perfil «vehiculos_uso» (vehículo en funcionamiento)
Escena realista y cinematográfica 16:9 del vehículo haciendo aquello para lo que servía, con tripulación, pasajeros y animales de tiro, y fondo histórico y geográfico. Sin referencia fija.
- Fichas en `vehiculos_uso/<id>.txt`. Ejemplo (sin generar): `carro-de-guerra-sumerio` (los cuatro équidos, no caballos).

### Diseño C · perfil «despiece» + anotar.py (despiece técnico)
1. La IA dibuja el despiece en perspectiva (o la sección) **sin ningún texto, flecha ni línea**, con el vehículo en el centro y los laterales vacíos. La ficha `despiece/<id>.txt` enumera **solo** las piezas documentadas; lo que no se conoce se prohíbe expresamente.
2. Con la imagen aprobada, se marcan en `despiece/<id>.json` el punto de cada pieza (los que tienen `punto: null` no se dibujan) y, si hay una fuente fiable, las `medidas` (cotas con `de`, `a` y `texto`).
3. `python herramientas/imagenes/anotar.py <id> --datos despiece` graba líneas, nombres y cotas → `img/despiece-rotulado/<id>.webp`. El mismo JSON sirve para pintar las anotaciones en la web, traducibles.
- Ejemplo (sin generar): `carro-de-guerra-sumerio`, 11 piezas (ruedas de tres tablones con travesaños y clavos de cobre, pantalla frontal, carcaj, lanza de tiro, yugo, pasarriendas…). Sin medidas: no hay cifras fiables publicadas que pueda citar sin verlas.

## Arquitectura
Ciudades, poblados, viviendas, templos, palacios, monumentos, fortalezas y demás construcciones. Cinco diseños independientes, basados en excavaciones, planos y fuentes fiables; lo hipotético se dice como tal en las fichas.

### Coherencia entre imágenes del mismo lugar (válido en todos los perfiles)
- `BASE: nombre[, otro]` en una ficha incluye en el prompt la descripción común `bases/<nombre>.txt` (ciudad, época, materiales, medidas, partes hipotéticas). Todas las vistas de un mismo edificio o ciudad en la misma época usan la misma base, así no se contradicen.
- `COHERENCIA: img/…/<id>.webp` añade como referencia una imagen **ya aprobada** del mismo lugar, para que la nueva mantenga su arquitectura, proporciones y colores. Si la imagen no existe, el script se detiene.
- Bases preparadas: `ur-iii` (Ur, c. 2100–2000 a. C.), `zigurat-de-ur`, `ur-paleobabilonica` (barrio residencial AH, c. 1900–1750 a. C.).

### Diseño A · perfil «arq_ciudad» (vista panorámica)
Vista aérea 16:9 que deja leer la trama urbana: murallas, calles, plazas, barrio sagrado, casas, puertos y entorno, con vegetación y población a escala. Ejemplo: `ur-iii`.

### Diseño B · perfil «arq_edificio» (edificio individual)
Edificio completo, entero y sin ruina, en vista de tres cuartos sobre el pergamino #E9C8A1 de los guerreros. `FORMATO: horizontal | cuadrado | vertical`. Ejemplo: `zigurat-de-ur` (la tercera terraza y el santuario, sobrios, como hipótesis).

### Diseño C · perfil «arq_seccion» + anotar.py (sección arquitectónica)
1. La IA dibuja la sección **sin texto ni líneas**, con el edificio en el centro y los laterales vacíos; la ficha enumera solo los espacios y estructuras documentados.
2. En `arq_seccion/<id>.json` se marcan los puntos de cada zona; `"hipotetico": true` la dibuja con línea discontinua y color secundario, y añade la leyenda «Línea discontinua: reconstrucción hipotética». Las `medidas` (cotas), solo con fuente.
3. `python herramientas/imagenes/anotar.py <id> --datos arq_seccion` → `img/arq-seccion-rotulada/<id>.webp`; el mismo JSON sirve para la web.
- Ejemplo: `zigurat-de-ur` (núcleo de adobe, revestimiento de ladrillo cocido con betún, drenajes, escaleras…; tercera terraza y santuario marcados como hipotéticos).

### Diseño D · perfil «arq_interior» (vista interior)
16:9 a la altura de los ojos, con mobiliario, materiales y luz **solo de fuentes de la época** (patios, puertas, lámparas de aceite, hogares); habitantes solo si explican el uso del espacio. Ejemplo: `casa-de-ur-paleobabilonica`.

### Diseño E · perfil «arq_calle» (a pie de calle)
16:9 con la cámara a 1,70 m: calle, fachadas, tiendas y vida cotidiana, como si se paseara por allí. Ejemplo: `calle-de-ur-paleobabilonica` (misma base que el interior, para que casen).

## Paisajes y territorios
Valles fluviales, llanuras, montañas, bosques, estepas, desiertos, archipiélagos y costas de cada civilización. Tres diseños bien diferenciados, todos 16:9 y sin referencia fija. **La IA nunca hace mapas, fronteras ni cartografía**: los tres prompts lo prohíben; los mapas se harán aparte con datos cartográficos y código.
- Una descripción común por territorio y época en `bases/` (relieve, aguas, clima, vegetación, fauna, colores y lo que no debe aparecer), compartida por los tres diseños con `BASE:`. Preparada: `baja-mesopotamia-dinastico-arcaico` (Sumer, c. 2500 a. C.; la costa antigua del Golfo, incierta, no se dibuja con precisión).

### Diseño A · perfil «pais_natural» (paisaje natural)
El terreno es el protagonista: relieve, aguas, vegetación, clima; sin personas ni construcciones protagonistas. Ejemplo: `baja-mesopotamia` (las marismas al amanecer).

### Diseño B · perfil «pais_aereo» (territorio desde el aire)
Vista aérea oblicua muy alta, realista y enciclopédica, para entender cómo el relieve, los ríos, las zonas fértiles y las rutas condicionaban a la civilización; asentamientos y campos solo a su escala y si ayudan. No es un mapa. Ejemplo: `baja-mesopotamia` (el Éufrates, sus diques, los canales, las marismas y la estepa, con Ur diminuta).

### Diseño C · perfil «pais_habitado» (paisaje habitado)
El paisaje sigue siendo protagonista, con caminos, campos, rebaños, poblados, barcas y trabajos a escala real y con la tecnología de la época. Ejemplo: `baja-mesopotamia` (siega de la cebada junto a un canal; sin cigoñales, que aparecen después).

## Escenas históricas
Cuatro diseños 16:9, sin referencia fija, para acontecimientos, política, grandes transformaciones y crisis.
- **Documentación obligatoria:** cada ficha lleva `DOCUMENTACION: documentado | mixto | hipotetico`. Se añade al prompt la instrucción correspondiente (seguir la fuente al pie de la letra; detalles sobrios y genéricos; o reconstrucción contenida) y queda registrada con la imagen y en el prompt exportado. Dentro de la ficha se separa lo **documentado** de lo **reconstruido**.
- **Composiciones variadas:** cada perfil tiene un repertorio (`composiciones` en `config.json`: centrada, desplazada, diagonal, primer plano, elevada…). `COMPOSICION:` la fija; si falta, el script reparte una distinta según la escena, siempre la misma para la misma escena.
- Las escenas pueden usar `BASE:` para coincidir con las vistas de arquitectura y paisaje del mismo lugar y época.

### Diseño A · perfil «esc_acontecimiento»
Un hecho concreto: que se entienda qué pasa, quién, dónde y cuándo. Ejemplo: `victoria-de-eannatum` (Estela de los Buitres).

### Diseño B · perfil «esc_politica»
Reuniones, tratados, juramentos, embajadas: interacción y jerarquía visibles, composición solemne. Ejemplo: `juramento-de-umma` (el juramento en la nueva frontera, con las palomas que cita la estela).

### Diseño C · perfil «esc_transformacion»
Migraciones, fundaciones, colonizaciones, expansión: movimiento y amplitud, sin épica fantástica. Ejemplo: `fundacion-de-habuba-kabira` (colonia de Uruk en el Éufrates sirio; sus motivos, debatidos, no se interpretan).

### Diseño D · perfil «esc_crisis»
Crisis, abandono, destrucción o colapso, con sobriedad: sin sensacionalismo, sin gore, sin cielos apocalípticos. Ejemplo: `caida-de-ur` (la mañana después del saqueo elamita de 2004 a. C.).

## Batallas
Cinco diseños. Los narrativos (A, B, E) van a OpenAI; los didácticos (C, D) los dibuja el código sobre un terreno generado sin texto. Todos comparten la descripción común de la batalla (`BASE:`), para que ejércitos, equipo, terreno y secuencia coincidan.
- `DOCUMENTACION:` obligatoria en A, B y E, como en las escenas, y repertorio de composiciones propio de cada diseño.
- Los prompts prohíben banderas, uniformes y formaciones sin pruebas, y la violencia gráfica.
- Descripción común preparada: `batalla-de-qadesh` (1274 a. C.). Es el ejemplo de los cinco diseños porque sus fases están narradas en detalle (fuentes egipcias); para Sumer no hay maniobras documentadas con las que hacer mapas.

### Diseño A · perfil «bat_panoramica»
La batalla entera: ambos ejércitos, el terreno y las líneas de combate. Ejemplo: `qadesh` (el ataque de los carros hititas contra la división de Ra).

### Diseño B · perfil «bat_primera_linea»
Combate cercano, con todo el detalle de armas, carros y gestos, intenso pero sin violencia gratuita. Ejemplo: `qadesh` (la lucha en el campamento egipcio).

### Diseño C · mapa estratégico (perfil «bat_terreno» + mapa.py)
1. La IA genera solo el **terreno** visto desde arriba, en estilo atlas, sin tropas, flechas ni nombres (`bat_terreno/<id>.txt`).
2. `batallas/<id>.json` guarda bandos, unidades (infantería, carros, campamento, rey), posiciones, flechas numeradas, nombres de lugares, pasos, notas y fuentes. Mientras no haya terreno aprobado, se dibuja un esquema provisional con los datos de `esquema`.
3. `python herramientas/imagenes/mapa.py <id>` dibuja el mapa con leyenda, norte, pasos numerados y la indicación de si es documentado o aproximado.

### Diseño D · desarrollo por fases (mapa.py --fases)
Las fases del mismo JSON (despliegue, inicio, maniobra, punto decisivo, desenlace) en una lámina de mapas pequeños sobre el mismo terreno, cada uno con su título y su explicación: coherentes entre sí por construcción. `python herramientas/imagenes/mapa.py <id> --fases`.

### Diseño E · perfil «bat_comandantes»
El mando: el líder observando, dirigiendo o reaccionando, con oficiales, mensajeros y guardia. Ejemplo: `qadesh` (Muwatalli II en la orilla este con su infantería; escena hipotética).

## Vida cotidiana
Seis diseños basados en evidencia histórica, arqueológica o etnográfica razonable. `DOCUMENTACION:` es obligatoria en todos (documentado, mixto o hipotético), y las fichas separan lo documentado de lo reconstruido. Las escenas (A, B, C, E, F) son 16:9, sin referencia fija, con un repertorio de composiciones naturales (sin poses ni teatro) y prohibición de anacronismos como monedas, hierro o especies que no existían.

- **A · «vida_familiar»** (vida familiar y doméstica). Ejemplo: `casa-de-ur-manana` (el tannur, el molino, el huso y el niño que va a la «casa de las tablillas»).
- **B · «vida_oficios»** (oficios y profesiones), para entender cómo se trabajaba. Ejemplo: `taller-textil-ur-iii` (telares horizontales de suelo y raciones anotadas por escribas).
- **C · «vida_comercio»** (comercio y mercados), con el medio de pago de la época. Ejemplo: `puerto-de-ur-cobre-de-dilmun` (el cobre de Ea-nasir, la plata pesada con pesas en forma de pato; sin monedas).
- **D · «vida_alimentacion»** (alimentación y gastronomía): alimentos y utensilios sobre el pergamino de los guerreros, **sin texto**; los nombres los añade `anotar.py <id> --datos vida_alimentacion` desde `vida_alimentacion/<id>.json` (mismo archivo para la web). Ejemplo: `cocina-paleobabilonica` (cerveza con cañas, pan de cebada, dátiles, el guiso de las tablillas de Yale…).
- **E · «vida_ocio»** (ocio y entretenimiento). Ejemplo: `banquete-de-ur` (la lira con cabeza de toro y el Juego Real de Ur).
- **F · «vida_agricultura»** (agricultura y subsistencia). Ejemplo: `lecheria-de-tell-al-ubaid` (el friso del ordeño, documentado).

## Religión y mitología
Siete diseños. Regla de fondo: **religión documentada y mito narrativo no se mezclan**, y la iconografía es siempre la de la propia cultura (sin reinterpretaciones modernas ni préstamos de otras culturas, sin atributos inventados). En las escenas, los dioses aparecen solo como estatuas de culto, símbolos o imágenes, nunca como seres vivos; solo los mitos los muestran, y como los representaba esa cultura.

- **A · «rel_dioses»** (divinidad individual): cuerpo entero, 2:3, pergamino de los guerreros. Ejemplo: `enki` (corona de cuernos, corrientes con peces que brotan de sus hombros, como en el sello de Adda).
- **B · «rel_panteon»** (panteón): de 2 a 6 divinidades en fila, a la misma escala, sobre pergamino; cada una con sus atributos. Los nombres y ámbitos van en `ETIQUETAS: Nombre · ámbito | …` y los escribe el código en dos líneas (nombre en mayúsculas, ámbito debajo); la IA no escribe nada. Ejemplo: `panteon-acadio` (Enki, Utu, Inanna, Nanna, como en los sellos acadios).
- **C · «rel_rituales»** (rituales y ceremonias), 16:9, `DOCUMENTACION:` obligatoria. Ejemplo: `libacion-de-ur-nammu` (la estela de Ur-Nammu).
- **D · «rel_sacerdotes»** (sacerdotes y figuras religiosas), 2:3 sobre pergamino, `DOCUMENTACION:` obligatoria. Ejemplo: `enheduanna` (el disco de Enheduanna).
- **E · «rel_mitos»** (relatos mitológicos), 16:9. Solo admite `DOCUMENTACION: mito`, que añade al prompt que es un relato, no historia, y que sigue el texto antiguo y su iconografía. Ejemplo: `gilgamesh-y-humbaba` (con el rostro de Humbaba de las máscaras paleobabilónicas).
- **F · «rel_objetos»** (símbolos y objetos religiosos) sobre pergamino, **sin texto**; nombres con `anotar.py <id> --datos rel_objetos` desde `rel_objetos/<id>.json` (sirve para la web). Ejemplo: `objetos-religiosos-sumerios` (orante de Tell Asmar, figura de fundación de Ur-Nammu, vaso de Gudea, sello acadio, símbolo de Inanna).
- **G · «rel_funerarias»** (prácticas funerarias), 16:9, sobrio y respetuoso, `DOCUMENTACION:` obligatoria; sin terror ni cuerpos en detalle. Ejemplo: `entierro-de-puabi` (la tumba PG 800 del Cementerio Real de Ur; la muerte del séquito, debatida, no se muestra).

## Inventos y tecnología
Siete diseños. Rigor técnico ante todo: ningún mecanismo, pieza o capacidad sin pruebas, ni inventos atribuidos a quien no toca. `DOCUMENTACION:` obligatoria en todos menos en A.

- **A · «inv_individual»** (invento aislado sobre pergamino; `FORMATO:` vertical, horizontal, alargado o cuadrado). Ejemplo: `balanza-y-pesas-de-pato` (la balanza para pesar plata y las pesas en forma de pato).
- **B · «inv_uso»** (invento en funcionamiento, 16:9). Ejemplo: `torno-de-alfarero`.
- **C · «inv_despiece»** (despiece o sección sin texto) + `anotar.py <id> --datos inv_despiece`: nombres, medidas y ahora también **flechas de movimiento** (`movimientos` en el JSON, con texto opcional) para explicar el funcionamiento. Ejemplo: `torno-de-alfarero` (solo la piedra de apoyo está hallada; el resto, marcado como hipotético).
- **D · «inv_evolucion»** (2–6 versiones en fila, misma escala y orientación). `ETIQUETAS: Versión · fecha | …` en dos líneas por código. El orden es **cronológico, no genealógico**: la imagen no dibuja flechas entre versiones y la ficha dice si la relación está demostrada. Ejemplo: `hoces-de-mesopotamia` (sílex, arcilla cocida, cobre, hierro).
- **E · «inv_fabricacion»** (2–6 fases en fila). `ETIQUETAS: 1 · fase | …` por código. Solo procedimientos con pruebas; lo etnográfico se dice. Ejemplo: `ladrillo-de-barro`.
- **F · «inv_ciencia»** (ciencia y conocimiento, 16:9), sin conocimientos ni instrumentos de otra época; la escritura de los documentos sale pequeña e ilegible. Ejemplo: `matematicas-en-la-escuela-de-ur` (sistema sexagesimal, tablillas de práctica).
- **G · «inv_escritura»** (escritura): **la IA nunca escribe**. Dibuja los soportes con la superficie en blanco y `escritura.py <id>` graba encima el texto auténtico (Unicode, tipografía Noto Sans Cuneiform, licencia OFL, en `fuentes/`) con la perspectiva de la superficie y efecto de signo impreso, y añade transliteración, traducción y la edición de referencia. Mientras `"verificado": false` (texto sin cotejar signo a signo con la edición), la imagen lleva el aviso «Texto pendiente de verificar… no publicar». Los glifos son los de Unicode, no la paleografía exacta del original. Ejemplo: `ladrillo-de-ur-namma` (dedicatoria de Ur-Namma a Nanna).

---

## Estado del manual
Con «Inventos y tecnología» queda definida la versión inicial del manual de identidad visual (13 categorías). Ningún perfil ha generado todavía imágenes definitivas: el sistema sigue en modo «muestras», sin producción masiva, y los prompts de cada ejemplo están en `prompts/` (`exportar_prompts.py`).
