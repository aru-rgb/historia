# Correcciones gráficas de Sumeria

## 22-12-2026 · Revisión de las 52 imágenes definitivas (punto 14 del plan general)

Causa común: los fallos estaban en la capa de textos y líneas que la web dibuja encima, no en las imágenes. Ninguna imagen se ha regenerado ni retocado. Los originales siguen en `definitivas/sumer/` (rama `imagenes-revision`) y en la publicación `originales-sumer`. Coste: 0 USD.

Sin fallos (40): 01–13, 15, 16, 18–21, 23, 24, 27–31, 33–36, 38–40, 42–44, 47, 48, 50 y 52.

| Lámina | Qué fallaba | Corrección |
|---|---|---|
| sumer-14, guerrero | «Puñal de cobre» sobre la capa, una línea cruzaba la cara, líneas perdidas sobre la capa oscura, «Descalzo» sobre una piedra | Rótulos al fondo libre, líneas con halo, puntos recolocados |
| sumer-17, soldados | Nombres descentrados bajo cada figura | Centrados en cada figura |
| sumer-22, carro | Líneas que cruzaban otras piezas | Rótulos recolocados |
| sumer-25, escritura | Pasos descentrados y texto diminuto | Centrados y con letra mayor |
| sumer-26, sociedad | Texto diminuto en el documento | Letra mayor según el ancho |
| sumer-32, alimentos | Líneas que cruzaban otros alimentos | Rótulos recolocados |
| sumer-37, dioses | Nombres descentrados | Centrados en cada figura |
| sumer-41, religión | Textos cortados arriba y abajo | Texto dentro de los márgenes |
| sumer-45, zigurat | Rótulos hipotéticos con poco contraste | Color más oscuro y líneas separadas |
| sumer-46, ladrillos | Pasos descentrados | Centrados en cada escena |
| sumer-49, torno | Poco contraste y línea junto a otro punto | Color más oscuro y línea recolocada |
| sumer-51, hoces | Texto diminuto en el documento | Letra mayor según el ancho |

Mapas y esquemas dibujados por código (9), también corregidos:

| Figura | Qué fallaba |
|---|---|
| Las ciudades de Sumer | Nombres amontonados y tapados por flechas |
| La expansión de Uruk | «Arslantepe», «Éufrates» y «Mediterráneo» tapados o cortados; «Uruk» cruzado por una ruta |
| Las ciudades-estado rivales | Notas encima de Lagash y Adab |
| El Imperio acadio | Frontera sobre «Acad»; «ubicación desconocida» pasa a la leyenda como «lugar no localizado» |
| Gutis, Lagash y Uruk | Flechas sobre «Umma» y «Montes Zagros» |
| III dinastía de Ur | «Elam» tapado por la leyenda; frontera sobre «Puzrish-Dagan» |
| Línea del tiempo | Textos cruzados por líneas y cortados |
| Cadena de mando | Letra pequeña y nota cortada |
| Guerra de Lagash y Umma | Leyenda cortada y flechas sobre nombres |

No se ha cambiado ningún dato histórico: ni fronteras, ni posiciones de ciudades, ni fechas. Solo se han movido textos y extremos de flechas.

## 22-12-2026 · Posición de Lagash

Lagash (al-Hiba) estaba a unos 46,03° E en cinco figuras, al oeste de Girsu. Su sitio es 31,411° N, 46,407° E, a unos 25 km al sureste de Girsu (Wikipedia, «Lagash»; coincide con `catalog.json`). Las demás ciudades de esos mapas se comprobaron con sus coordenadas y estaban bien.

| Figura | Cambio |
|---|---|
| Las ciudades de Sumer, Las ciudades-estado rivales, III dinastía de Ur | Punto y nombre de Lagash |
| Gutis, Lagash y Uruk | Punto y nombre; el contorno orientativo del estado de Lagash llega ahora hasta la ciudad |
| Guerra de Lagash y Umma | Punto en las cuatro fases, encuadre más amplio y extremos de la línea a Uruk y de la flecha de Lugalzagesi. También Nigin en los datos (31,377° N, 46,496° E), que no se dibuja |

Ninguna imagen se ha regenerado. Coste: 0 USD.

## 22-12-2026 · Dos datos sobre Lagash y Umma

Cambiados en `ficha.json` y en `docs/sumer.html`.

| Apartado | Decía | Dice ahora | Fuente |
|---|---|---|---|
| 4.2 | *Amargi* aparece por primera vez en las reformas de Urukagina | Ya la había usado Enmetena décadas antes | Inscripciones de Enmetena (RIME 1.09.05) |
| 6.7 | De Umma solo se conoce la versión de Lugalzagesi | Se añade el vaso del Museo Británico con la frontera descrita desde Umma | Museo Británico, 1989,0516.1 |

## 22-12-2026 · La muerte de Ur-Nammu

Cambiado en `ficha.json` y en `docs/sumer.html`.

| Apartado | Decía | Dice ahora | Fuente |
|---|---|---|---|
| 4.5 | Un poema posterior cuenta que murió en una batalla | El poema llora su muerte y su entierro; la muerte en combate es una interpretación de un texto dañado | *La muerte de Ur-Namma*, ETCSL 2.4.1.1 |
