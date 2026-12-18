# Guía de redacción: Civilización sumeria

24 apartados · 36 subapartados · 52 figuras (52 definitivas) · 60 bloques de texto por redactar.

Generada por `herramientas/civilizaciones/guia_redaccion.py`. No la edites a mano: cambia `ficha.json` o `imagenes.json` y vuelve a generarla.

## Cómo se redacta

- El texto de cada apartado y subapartado va en su campo `texto` de `ficha.json`, en HTML sencillo: `<p>`, `<ul>`, `<ol>`, `<blockquote>`, `<table>`, `<em>`, `<strong>`. Sin `<script>` ni estilos.
- Las figuras ya están asignadas. Para fijar dónde va una, escribe su marca `<?fig id?>` entre dos párrafos, justo después del párrafo que la comenta. Las que no lleven marca se reparten solas entre los párrafos.
- Un retrato o una lámina vertical flota al lado del texto cuando el bloque tiene texto suficiente (unos 700 caracteres por figura); si no, va centrada. Las escenas apaisadas ocupan todo el ancho.
- Cita las figuras en el texto como «(fig. N)». La numeración la pone `construir_html.py` siguiendo el índice; esta guía usa la misma.
- El texto no puede contradecir una imagen ni su aviso de rigor. Si una imagen muestra algo hipotético, el texto lo explica como hipótesis.
- Los rótulos de las imágenes los pinta la web en SVG y se traducen en `imagenes.json` (`rotulos_i18n`) o en los JSON de anotaciones; no se repiten en el texto.
- Fuentes generales del archivo:
  - Crawford, H., Sumer and the Sumerians (2.ª ed., Cambridge UP, 2004).
  - Postgate, J. N., Early Mesopotamia: Society and Economy at the Dawn of History (Routledge, 1992).
  - Kramer, S. N., The Sumerians: Their History, Culture, and Character (University of Chicago Press, 1963).
  - Van De Mieroop, M., A History of the Ancient Near East, ca. 3000–323 BC (3.ª ed., Wiley-Blackwell, 2016).
  - Frayne, D., Royal Inscriptions of Mesopotamia, Early Periods (RIME 1–3, University of Toronto Press).
  - Electronic Text Corpus of Sumerian Literature (ETCSL, Universidad de Oxford) y Open Richly Annotated Cuneiform Corpus (ORACC).

## Qué está documentado

- escritura: sí
- textos_descifrados: sí
- ejercito: sí
- vehiculos: sí
- armas_conservadas: sí
- organizacion_militar: no
- batallas_con_desarrollo_conocido: ninguna
- batallas_documentadas: Lagash contra Umma (c. 2450 a. C., Estela de los Buitres)
- arquitectura_excavada: sí
- vida_cotidiana_documentada: sí
- religion_documentada: sí
- mitos: sí
- tecnologia: sí

## 1. Ficha rápida

- Texto: por redactar · extensión orientativa: datos en lista (sin párrafos largos)

## 2. En pocas palabras

- Texto: por redactar · extensión orientativa: 150-250 palabras

## 3. Territorio y geografía

- Texto: por redactar · extensión orientativa: 350-550 palabras

### Dos ríos caprichosos (`dos-rios-caprichosos`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 1** `sumer-01` · Marismas de la Baja Mesopotamia · marca `<?fig sumer-01?>`
  - Muestra: Las marismas y los campos de la Baja Mesopotamia, entre el Tigris y el Éufrates.
  - Fuentes de la imagen: Adams, R. McC., Heartland of Cities (1981); estudios geoarqueológicos de la Baja Mesopotamia.

### Un país pequeño (`un-pais-pequeno`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 2** `sumer-02` · El territorio de Sumer desde el aire · marca `<?fig sumer-02?>`
  - Muestra: Vista aérea de la llanura aluvial: ciudades, canales, campos y marismas hasta el golfo.
  - Fuentes de la imagen: Adams, Heartland of Cities (1981); prospecciones de Ur, Uruk y Eridu.

### Hacer un campo (`hacer-un-campo`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 3** `sumer-03` · Campos y marismas de Sumer · marca `<?fig sumer-03?>`
  - Muestra: La siega de la cebada junto a un canal de riego, con pastores, aldeas y barcas de juncos.
  - Fuentes de la imagen: «Instrucciones del agricultor» (ETCSL 5.6.3); Postgate, Early Mesopotamia (1992).

## 4. Cómo lo sabemos

- Texto: por redactar · extensión orientativa: 350-550 palabras

### Leer el barro (`leer-el-barro`)

- Texto: por redactar · extensión orientativa: 350-550 palabras

### Los problemas de la arqueología en Irak (`los-problemas-de-la-arqueologia-en-irak`)

- Texto: por redactar · extensión orientativa: 350-550 palabras

## 5. Orígenes del pueblo

- Texto: por redactar · extensión orientativa: 350-550 palabras

### Antes de las ciudades (`antes-de-las-ciudades`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 4** `sumer-04` · Una aldea de la época de El Obeid (Eridu, c. 5000 a. C.) · marca `<?fig sumer-04?>`
  - Muestra: Una aldea de la época de El Obeid junto a las marismas de Eridu, mil años antes de las primeras ciudades.
  - Fuentes de la imagen: Excavaciones de Eridu (Safar, Mustafa y Lloyd, 1981) y Tell el-Oueili.

## 6. Historia por etapas

- Texto: por redactar · extensión orientativa: 350-550 palabras

### 1. Uruk y la revolución urbana (c. 4000 – 3100 a. C.) (`1-uruk-y-la-revolucion-urbana-c-4000-3100-a-c`)

- Texto: por redactar · extensión orientativa: 650-950 palabras
- **Figura 5** `sumer-05` · El Templo Blanco de Uruk · marca `<?fig sumer-05?>`
  - Muestra: El Templo Blanco sobre la gran terraza de Uruk, uno de los primeros edificios monumentales.
  - Fuentes de la imagen: Excavaciones alemanas de Uruk (Heinrich; Eichmann, Uruk. Architektur I, 2007).
- **Figura 6** `sumer-06` · La fundación de Habuba Kabira, colonia de Uruk · marca `<?fig sumer-06?>`
  - Muestra: Colonos de Uruk fundan Habuba Kabira junto al Éufrates sirio: la expansión de Uruk.
  - Fuentes de la imagen: Excavaciones de Habuba Kabira (Strommenger); Algaze, The Uruk World System (1993).

### 2. Yemdet Nasr (c. 3100 – 2900 a. C.) (`2-yemdet-nasr-c-3100-2900-a-c`)

- Texto: por redactar · extensión orientativa: 350-550 palabras

### 3. Dinástico Arcaico (c. 2900 – 2334 a. C.) (`3-dinastico-arcaico-c-2900-2334-a-c`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 7** `sumer-07` · Victoria de Eannatum de Lagash sobre Umma · marca `<?fig sumer-07?>`
  - Muestra: Eannatum de Lagash vence a Umma en la guerra por el Gu-edena (Estela de los Buitres).
  - Fuentes de la imagen: Estela de los Buitres (Louvre); inscripciones de Eannatum (RIME 1).

### 4. Bajo Acad (2334 – c. 2154 a. C.) (`4-bajo-acad-2334-c-2154-a-c`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 8** `sumer-08` · Sargón de Acad lleva cautivo a Lugalzagesi a Nippur · marca `<?fig sumer-08?>`
  - Muestra: Sargón de Acad lleva cautivo a Lugalzagesi de Uruk ante la puerta de Enlil en Nippur.
  - Fuentes de la imagen: Inscripciones de Sargón de Acad, copias de Nippur (RIME 2).

### 5. El renacimiento sumerio y la III dinastía de Ur (2112 – 2004 a. C.) (`5-el-renacimiento-sumerio-y-la-iii-dinastia-de-ur-2112-2004-a-c`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 9** `sumer-09` · Ur-Nammu construye el zigurat de Ur · marca `<?fig sumer-09?>`
  - Muestra: Ur-Nammu dirige la construcción del gran zigurat de Ur.
  - Fuentes de la imagen: Estela atribuida a Ur-Nammu (Penn Museum); figuras de fundación; Woolley, Ur Excavations V (1939).
  - Coherente con: sumer-12

## 7. Gobernantes principales

- Texto: por redactar · extensión orientativa: 350-550 palabras

### ¿Quién mandaba en una ciudad sumeria? (`quien-mandaba-en-una-ciudad-sumeria`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 10** `sumer-10` · El «rey-sacerdote» de Uruk · marca `<?fig sumer-10?>`
  - Muestra: El gobernante de Uruk hacia el 3300 a. C., llamado hoy «rey-sacerdote»: no conocemos su nombre.
  - Fuentes de la imagen: Estatuilla del «rey-sacerdote» (Louvre); Estela de la caza del león y Vaso de Warka (Museo de Irak).

### Algunas figuras de cerca (`algunas-figuras-de-cerca`)

- Texto: por redactar · extensión orientativa: 650-950 palabras
- **Figura 11** `sumer-11` · Gudea, gobernante de Lagash · marca `<?fig sumer-11?>`
  - Muestra: Gudea, gobernante de Lagash, según sus estatuas de diorita.
  - Fuentes de la imagen: Estatuas de Gudea (Louvre); cilindros de Gudea.
- **Figura 12** `sumer-12` · Ur-Nammu, rey de Ur · marca `<?fig sumer-12?>`
  - Muestra: Ur-Nammu, fundador de la III dinastía de Ur.
  - Fuentes de la imagen: Estela atribuida a Ur-Nammu (Penn Museum); sellos e inscripciones de la III dinastía de Ur.

## 8. Ejército y guerras

- Texto: por redactar · extensión orientativa: 350-550 palabras

### Cómo se combatía (`como-se-combatia`)

- Texto: por redactar · extensión orientativa: 1850-2550 palabras
- **Figura 13** `sumer-13` · Lancero sumerio · marca `<?fig sumer-13?>`
  - Muestra: Un lancero sumerio del Dinástico Arcaico, según el Estandarte de Ur y la Estela de los Buitres.
  - Fuentes de la imagen: Estandarte de Ur (British Museum); Estela de los Buitres (Louvre); Cementerio Real de Ur.
- **Figura 14** `sumer-14` · El equipo del lancero sumerio · marca `<?fig sumer-14?>`
  - Muestra: El equipo del lancero, pieza a pieza.
  - Fuentes de la imagen: Estandarte de Ur (British Museum); Estela de los Buitres (Louvre); Cementerio Real de Ur.
- **Figura 15** `sumer-15` · Puñal de oro de Ur y su vaina · marca `<?fig sumer-15?>`
  - Muestra: El puñal de oro y lapislázuli del Cementerio Real de Ur.
  - Fuentes de la imagen: Puñal de oro de la tumba PG 580, Cementerio Real de Ur (Museo de Irak).
- **Figura 16** `sumer-16` · Casco sumerio de cobre · marca `<?fig sumer-16?>`
  - Muestra: Casco de cobre de los soldados del Cementerio Real de Ur.
  - Fuentes de la imagen: Cascos de cobre del Cementerio Real de Ur (Woolley, Ur Excavations II, 1934).
- **Figura 17** `sumer-17` · Ejército sumerio (Dinástico Arcaico III) · marca `<?fig sumer-17?>`
  - Muestra: Los tipos de soldado del ejército sumerio, a la misma escala.
  - Fuentes de la imagen: Estandarte de Ur (British Museum); Estela de los Buitres (Louvre).
- **Figura 18** `sumer-18` · Falange de Lagash · marca `<?fig sumer-18?>`
  - Muestra: La falange de Lagash en formación cerrada.
  - Fuentes de la imagen: Estela de los Buitres (Louvre).
  - Coherente con: sumer-07
- **Figura 19** `sumer-19` · Lagash contra Umma: el choque de las falanges · marca `<?fig sumer-19?>`
  - Muestra: El choque de las falanges de Lagash y Umma.
  - Fuentes de la imagen: Estela de los Buitres (Louvre); inscripciones de Eannatum (RIME 1).
  - Coherente con: sumer-07
- **Figura 20** `sumer-20` · Carro de guerra sumerio · marca `<?fig sumer-20?>`
  - Muestra: El carro de guerra sumerio de cuatro ruedas macizas.
  - Fuentes de la imagen: Estandarte de Ur; ruedas macizas de Kish y Susa; Littauer y Crouwel, Wheeled Vehicles (1979).
- **Figura 21** `sumer-21` · Carro de guerra sumerio en combate · marca `<?fig sumer-21?>`
  - Muestra: El carro en combate, tirado por cuatro onagros híbridos.
  - Fuentes de la imagen: Estandarte de Ur, cara de la guerra (British Museum).
- **Figura 22** `sumer-22` · Despiece del carro de guerra sumerio · marca `<?fig sumer-22?>`
  - Muestra: Las piezas del carro, separadas.
  - Fuentes de la imagen: Estandarte de Ur; ruedas macizas de Kish y Susa; Littauer y Crouwel, Wheeled Vehicles (1979).

### Murallas y asedios (`murallas-y-asedios`)

- Texto: por redactar · extensión orientativa: 350-550 palabras

## 9. Relaciones con otros pueblos

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 23** `sumer-23` · El juramento de Umma ante Eannatum · marca `<?fig sumer-23?>`
  - Muestra: El gobernante de Umma jura ante los dioses respetar la frontera con Lagash.
  - Fuentes de la imagen: Estela de los Buitres (Louvre): juramento de Umma.
  - Coherente con: sumer-07

### La ruta del golfo (`la-ruta-del-golfo`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 24** `sumer-24` · El cobre de Dilmun llega al puerto de Ur · marca `<?fig sumer-24?>`
  - Muestra: El cobre llegado de Dilmun se descarga en el puerto de Ur.
  - Fuentes de la imagen: Textos de comercio de Ur con Dilmun (Oppenheim, 1954); excavaciones de Bahréin.

### Los semitas de Acad y los amorreos (`los-semitas-de-acad-y-los-amorreos`)

- Texto: por redactar · extensión orientativa: 350-550 palabras

## 10. Gobierno, administración y leyes

- Texto: por redactar · extensión orientativa: 350-550 palabras

### Los escribas, columna vertebral del Estado (`los-escribas-columna-vertebral-del-estado`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 25** `sumer-25` · Cómo se hacía una tablilla de arcilla · marca `<?fig sumer-25?>`
  - Muestra: Cómo se hacía y se escribía una tablilla de arcilla.
  - Fuentes de la imagen: Tablillas conservadas; textos escolares de la edubba; Robson, Mathematics in Ancient Iraq (2008).

### Las primeras leyes (`las-primeras-leyes`)

- Texto: por redactar · extensión orientativa: 350-550 palabras

## 11. Sociedad

- Texto: por redactar · extensión orientativa: 350-550 palabras

### Libres, dependientes y esclavos (`libres-dependientes-y-esclavos`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 26** `sumer-26` · Las clases sociales de Sumer · marca `<?fig sumer-26?>`
  - Muestra: Seis personas de distintas clases sociales de Sumer.
  - Fuentes de la imagen: Estandarte de Ur (British Museum); estatuas votivas de Tell Asmar y Mari.
  - Aviso de rigor (el texto debe ser coherente con él): La vestimenta cubre el torso más que en las fuentes: en el arte sumerio muchos hombres aparecen con el torso descubierto y la dama noble con el hombro derecho descubierto.

### La familia (`la-familia`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 27** `sumer-27` · Una mañana en una casa de Ur · marca `<?fig sumer-27?>`
  - Muestra: Una mañana en una casa de Ur.
  - Fuentes de la imagen: Casas paleobabilónicas de Ur (Woolley y Mallowan, Ur Excavations VII, 1976).
  - Aviso de rigor (el texto debe ser coherente con él): Basada en casas y textos escolares de época paleobabilónica (c. 1900–1750 a. C.), poco después del fin de Sumer.

## 12. Vida cotidiana

- Texto: por redactar · extensión orientativa: 650-950 palabras
- **Figura 28** `sumer-32` · Alimentos y utensilios de Mesopotamia (periodo paleobabilónico) · marca `<?fig sumer-32?>`
  - Muestra: Alimentos, bebidas y utensilios de Mesopotamia.
  - Fuentes de la imagen: Tablillas culinarias de Yale (c. 1750 a. C.); Bottéro, The Oldest Cuisine in the World (2004).
  - Aviso de rigor (el texto debe ser coherente con él): Las recetas conservadas (tablillas de Yale) son paleobabilónicas, c. 1750 a. C., posteriores a Sumer.
- **Figura 29** `sumer-33` · Un banquete en Ur · marca `<?fig sumer-33?>`
  - Muestra: Un banquete con música de lira, como en el Estandarte de Ur.
  - Fuentes de la imagen: Estandarte de Ur, cara de la paz (British Museum); liras y Juego Real de Ur.

### Un día en la escuela (`un-dia-en-la-escuela`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 30** `sumer-28` · Matemáticas en una escuela de escribas de Ur · marca `<?fig sumer-28?>`
  - Muestra: Alumnos copiando tablas de multiplicar en la escuela de escribas (edubba) de Ur.
  - Fuentes de la imagen: Tablillas matemáticas paleobabilónicas (YBC 7289, Plimpton 322); Robson (2008).
  - Aviso de rigor (el texto debe ser coherente con él): Basada en las escuelas y tablillas de época paleobabilónica (c. 1900–1750 a. C.), herederas de la escuela sumeria.

### La ciudad (`la-ciudad`)

- Texto: por redactar · extensión orientativa: 800-1150 palabras
- **Figura 31** `sumer-29` · Ur en tiempos de la III dinastía · marca `<?fig sumer-29?>`
  - Muestra: La ciudad de Ur en la época de la III dinastía, con el zigurat y el puerto.
  - Fuentes de la imagen: Woolley, Ur Excavations; plano de la ciudad en la III dinastía de Ur.
- **Figura 32** `sumer-30` · Una calle de Ur (periodo paleobabilónico) · marca `<?fig sumer-30?>`
  - Muestra: Una calle del barrio residencial de Ur.
  - Fuentes de la imagen: Woolley y Mallowan, Ur Excavations VII (1976), barrio AH.
  - Aviso de rigor (el texto debe ser coherente con él): Basada en el barrio excavado por Woolley, de época paleobabilónica (c. 1900–1750 a. C.), poco después del fin de Sumer.
- **Figura 33** `sumer-31` · Patio de una casa de Ur (periodo paleobabilónico) · marca `<?fig sumer-31?>`
  - Muestra: El patio de una casa de Ur.
  - Fuentes de la imagen: Woolley y Mallowan, Ur Excavations VII (1976), barrio AH.
  - Aviso de rigor (el texto debe ser coherente con él): Basada en casas excavadas de época paleobabilónica (c. 1900–1750 a. C.), herederas de la tradición sumeria.

### Proverbios sumerios (`proverbios-sumerios`)

- Texto: por redactar · extensión orientativa: 350-550 palabras

## 13. Economía

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 34** `sumer-34` · Ordeño y elaboración de lácteos en Sumer · marca `<?fig sumer-34?>`
  - Muestra: Ordeño y elaboración de productos lácteos, como en el friso de Tell al-Ubaid.
  - Fuentes de la imagen: Friso de la lechería de Tell al-Ubaid (Museo de Irak y British Museum).
  - Aviso de rigor (el texto debe ser coherente con él): Ropa de trabajo completa: en el friso de Tell al-Ubaid los trabajadores llevan solo falda.

### Préstamos e intereses (`prestamos-e-intereses`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 35** `sumer-35` · Balanza de platillos y pesas de piedra en forma de pato · marca `<?fig sumer-35?>`
  - Muestra: Balanza y pesas en forma de pato: así se pesaba la plata.
  - Fuentes de la imagen: Pesas en forma de pato de Ur y Larsa; balanzas conservadas; Powell, «Masse und Gewichte» (RlA).

### La lana, el gran negocio (`la-lana-el-gran-negocio`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 36** `sumer-36` · Un taller textil de la III dinastía de Ur · marca `<?fig sumer-36?>`
  - Muestra: Tejedoras en un taller de lana de la III dinastía de Ur.
  - Fuentes de la imagen: Archivos textiles de la III dinastía de Ur (Guabba, Ur); Waetzoldt (1972).

## 14. Religión y mitología

- Texto: por redactar · extensión orientativa: 650-950 palabras
- **Figura 37** `sumer-37` · Dioses de Mesopotamia en la época acadia · marca `<?fig sumer-37?>`
  - Muestra: Cuatro grandes dioses de Mesopotamia y sus atributos.
  - Fuentes de la imagen: Sellos cilíndricos acadios (British Museum; Oriental Institute de Chicago).
- **Figura 38** `sumer-38` · Enki (Ea), dios de las aguas dulces y la sabiduría · marca `<?fig sumer-38?>`
  - Muestra: Enki, dios de las aguas dulces y la sabiduría.
  - Fuentes de la imagen: Sello de Adda (British Museum); himnos a Enki (ETCSL).

### Cómo era un templo sumerio (`como-era-un-templo-sumerio`)

- Texto: por redactar · extensión orientativa: 800-1150 palabras
- **Figura 39** `sumer-39` · Libación de Ur-Nammu ante Nanna · marca `<?fig sumer-39?>`
  - Muestra: Ur-Nammu ofrece una libación ante el dios luna Nanna.
  - Fuentes de la imagen: Estela atribuida a Ur-Nammu (Penn Museum).
  - Coherente con: sumer-12
- **Figura 40** `sumer-40` · Enheduanna, gran sacerdotisa de Nanna en Ur · marca `<?fig sumer-40?>`
  - Muestra: Enheduanna, gran sacerdotisa de Nanna en Ur y autora de himnos.
  - Fuentes de la imagen: Disco de Enheduanna (Penn Museum); himnos de Enheduanna (ETCSL).
- **Figura 41** `sumer-41` · Objetos religiosos de Sumer · marca `<?fig sumer-41?>`
  - Muestra: Objetos religiosos de Sumer: estatuas de orantes, figuras de fundación, sellos y símbolos.
  - Fuentes de la imagen: Estatuas de Tell Asmar; figuras de fundación de Ur-Nammu; vaso de Gudea (Louvre); sellos acadios.

### El mundo de los muertos (`el-mundo-de-los-muertos`)

- Texto: por redactar · extensión orientativa: 350-550 palabras

### El Descenso de Inanna (`el-descenso-de-inanna`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 42** `sumer-42` · Inanna (Ishtar), diosa del amor y de la guerra · marca `<?fig sumer-42?>`
  - Muestra: Inanna, diosa del amor y de la guerra.
  - Fuentes de la imagen: Sello de Ishtar (Oriental Institute de Chicago).

## 15. Lengua y escritura

- Texto: por redactar · extensión orientativa: 350-550 palabras

### De la ficha a la tablilla (`de-la-ficha-a-la-tablilla`)

- Texto: por redactar · extensión orientativa: 350-550 palabras

### Cómo funcionaba el cuneiforme (`como-funcionaba-el-cuneiforme`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 43** `sumer-43` · Ladrillo inscrito de Ur-Namma · marca `<?fig sumer-43?>`
  - Muestra: Ladrillo con la inscripción de Ur-Nammu para el templo de Nanna.
  - Fuentes de la imagen: Frayne, RIME 3/2.1.1.4; ladrillos BM 90009 (British Museum) y del Penn Museum.
  - Aviso de rigor (el texto debe ser coherente con él): Los signos se reproducen con la tipografía cuneiforme estándar de Unicode: el texto es el auténtico, pero la forma de cada signo no copia exactamente la del ladrillo.

## 16. Arte y arquitectura

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 44** `sumer-46` · Cómo se hacía un ladrillo en Mesopotamia · marca `<?fig sumer-46?>`
  - Muestra: Cómo se hacía un ladrillo en Mesopotamia.
  - Fuentes de la imagen: Ladrillos y hornos excavados; Moorey, Ancient Mesopotamian Materials and Industries (1994).

### El zigurat de Ur por dentro (`el-zigurat-de-ur-por-dentro`)

- Texto: por redactar · extensión orientativa: 650-950 palabras
- **Figura 45** `sumer-44` · Zigurat de Ur · marca `<?fig sumer-44?>`
  - Muestra: El zigurat de Ur reconstruido.
  - Fuentes de la imagen: Woolley, Ur Excavations V: The Ziggurat and its Surroundings (1939).
- **Figura 46** `sumer-45` · Sección del zigurat de Ur · marca `<?fig sumer-45?>`
  - Muestra: Sección del zigurat: núcleo de adobe y revestimiento de ladrillo cocido.
  - Fuentes de la imagen: Woolley, Ur Excavations V: The Ziggurat and its Surroundings (1939).

### El Cementerio Real de Ur (`el-cementerio-real-de-ur`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 47** `sumer-47` · El entierro de la reina Puabi en Ur · marca `<?fig sumer-47?>`
  - Muestra: El entierro de la reina Puabi en el Cementerio Real de Ur.
  - Fuentes de la imagen: Tumba PG 800 de Puabi, Cementerio Real de Ur (Woolley, Ur Excavations II, 1934).

## 17. Literatura, ciencia y técnica

- Texto: por redactar · extensión orientativa: 800-1150 palabras
- **Figura 48** `sumer-49` · Despiece del torno de alfarero mesopotámico · marca `<?fig sumer-49?>`
  - Muestra: El torno de alfarero mesopotámico, pieza a pieza.
  - Fuentes de la imagen: Tornos y cerámica excavados; Moorey (1994).
- **Figura 49** `sumer-50` · El torno de alfarero en Mesopotamia · marca `<?fig sumer-50?>`
  - Muestra: Un alfarero trabajando con el torno.
  - Fuentes de la imagen: Tornos y cerámica excavados; Moorey (1994).
- **Figura 50** `sumer-51` · De la hoz de sílex a la de hierro en Mesopotamia · marca `<?fig sumer-51?>`
  - Muestra: De la hoz de sílex a la de hierro.
  - Fuentes de la imagen: Hoces de Jarmo y Ali Kosh, hoces de arcilla de El Obeid y hoces de metal conservadas.

### Gilgamesh en sumerio (`gilgamesh-en-sumerio`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 51** `sumer-48` · Gilgamesh y Enkidu contra Humbaba · marca `<?fig sumer-48?>`
  - Muestra: Gilgamesh y Enkidu contra Humbaba en el Bosque de los Cedros.
  - Fuentes de la imagen: «Gilgamesh y Huwawa», versión sumeria (ETCSL 1.8.1.5).

### Las matemáticas del escriba (`las-matematicas-del-escriba`)

- Texto: por redactar · extensión orientativa: 350-550 palabras

## 18. Decadencia y fin

- Texto: por redactar · extensión orientativa: 350-550 palabras

### ¿Desaparecieron los sumerios? (`desaparecieron-los-sumerios`)

- Texto: por redactar · extensión orientativa: 500-750 palabras
- **Figura 52** `sumer-52` · Ur después de su caída (2004 a. C.) · marca `<?fig sumer-52?>`
  - Muestra: La caída de Ur ante los elamitas (2004 a. C.).
  - Fuentes de la imagen: «Lamentación por Ur» (ETCSL 2.2.2); cartas reales de Ibbi-Sin.

## 19. Legado hasta hoy

- Texto: por redactar · extensión orientativa: 350-550 palabras

## 20. Mitos y errores frecuentes

- Texto: por redactar · extensión orientativa: 350-550 palabras

## 21. Dónde verlo hoy

- Texto: por redactar · extensión orientativa: 350-550 palabras

## 22. Cronología

- Texto: por redactar · extensión orientativa: 350-550 palabras

## 23. Glosario

- Texto: por redactar · extensión orientativa: 350-550 palabras

## 24. Relacionados y fuentes

- Texto: por redactar · extensión orientativa: 350-550 palabras

