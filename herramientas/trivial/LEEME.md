# Trivial histórico

Juego de preguntas sobre un tablero de 64 casillas, de 1 a 6 jugadores en el mismo dispositivo. Página `#juegos/trivial`.

| Archivo | Qué hace |
|---|---|
| `trivial/reglas.js` | Tablero, reglas y `CONFIG` (puntos, reparto de dificultades, mínimo de preguntas). Sin pantalla ni red |
| `trivial/banco.js` | Carga progresiva de preguntas, filtros y elección de la siguiente |
| `trivial/dibujo.js` | Tablero, fichas, insignias y dado, en SVG . Es el tablero plano: el que se ve si no hay 3D |
| `trivial/mesa3d.js` | El tablero en 3D. Se carga al entrar en el juego; solo dibuja, las reglas no dependen de él |
| `trivial/three/three.js` | Las piezas de three.js que usa (`three-piezas.js` dice cómo rehacerlo). Licencia MIT, al lado |
| `trivial/emblemas/`, `siluetas.json` | Emblemas dorados de las enciclopedias a 256 px y su contorno, para darles grosor (`siluetas.py`). El águila y el ancla salen de `relieve.py` |
| `trivial/figuras3d.js` | Las siete figuras de las temáticas y las fichas, modeladas por código. Para verlas de cerca, `mesa.taller()` las pone en fila |
| `trivial/texturas/` | Fotografías de los materiales y de la luz (`texturas.py`) |
| `trivial/portada.webp` | Imagen de la tarjeta de Juegos, hecha con el tablero 3D (`portada.js`). Repetirla si cambia |
| `trivial/trivial.js`, `trivial.css` | Pantallas, guardado, estadísticas y repaso |
| `trivial/banco/` | Preguntas ya preparadas. **No se edita a mano**: lo genera `construir.py` |
| `herramientas/trivial/banco/*.txt` | Las preguntas, para editar |

## Añadir o cambiar preguntas

Una por línea, bajo el encabezado de su época (`[edad-media]`), en el archivo de su categoría. La primera respuesta es la correcta: el juego las baraja.

    000051 | media | batallas | roma,cartago | texto | ¿Pregunta? | Correcta | Mala | Mala | Mala = Explicación. | Fuente | clave; otra/variante

- **Número**: el siguiente libre de la categoría. No se reutiliza ni se cambia, porque es el id (`trivial-mil-000051`).
- **Dificultad**: `facil`, `media`, `dificil` o `experto`.
- **Civilizaciones**: dadas de alta en `civilizaciones.txt`. Puede ir vacío.
- **Tipo**: `texto`, `personaje`, `mapa`, `monumento`, `unidad`, `bandera`, `cronologia`, `arte`, `moneda`, `documento` u `objeto`. Detrás puede ir una imagen: `monumento img/fotos/x.jpg` (con su crédito en `imagenes.txt`) o `mapa mapa:bc500/39` (mapa y territorio de `quienes/`).
- **Fuente**: artículo de Wikipedia en español, `en:Título` en inglés o `doc:<id>` de un documento propio.
- **Claves**: palabras que la fuente tiene que mencionar; no salen en el juego.

Después:

    python3 herramientas/trivial/construir.py --contrastar   # busca las claves y la respuesta en la fuente
    python3 herramientas/trivial/construir.py                # comprueba y genera trivial/banco/
    node herramientas/trivial/comprobar_reglas.js
    node herramientas/trivial/comprobar_trivial.js [carpeta para capturas]   # SOLO=móvil hace solo las pruebas con esa palabra

`--contrastar` comprueba que la fuente menciona los datos clave, no que la pregunta esté bien planteada. Eso lo decide una persona: las ya leídas se apuntan en `revisadas.json` (`{"militar": ["000001"]}`) y salen con `revisada: true`.

## Idiomas

Los menús están en `I18N_T` (`index.html`) y las civilizaciones en `civilizaciones.txt`. Para traducir las preguntas, `herramientas/trivial/traducciones/<en|ca|fr>.json`: `{"trivial-mil-000001": {"pregunta": "…", "respuestas": ["en el mismo orden", …], "explicacion": "…"}}`. Las que falten salen en español.

## Experiencia

`CONFIG.xpReal` está en `false`: los puntos son de la partida y no cambian el nivel. La web calcula todo en el navegador y ahí cualquiera puede cambiarlo. Para encenderlo hace falta una función en el servidor que conozca las respuestas y reparta las preguntas, y que `Cuenta.premioTrivial({id, hist})` la llame; cada partida lleva un `id` para pagarla una sola vez. El trivial con varios jugadores no da experiencia.

## Guardado

`historia-trivial` (preguntas vistas y guardadas, totales) entra en la copia de «Lo tuyo» y en la cuenta. `historia-trivial-partida` y `historia-trivial-cfg` no, porque llevan los nombres de los jugadores; «Borrar todo» borra las tres.

## Tablero 3D y tablero plano

El suelo de la plaza es la propia rueda del juego: el tablero en el centro y dos coronas grabadas alrededor, que giran a su ritmo. Mientras se espera la tirada, la rueda gira sola; al mover, se para con la casilla del jugador delante (`rueda(id)`). Todo está hecho por código, sin modelos descargados. `encuadra()` decide la cámara: «portada», «mesa» (cerca del tablero) y «pregunta» (se aparta y la pregunta pasa a primer plano).

El juego oculta el menú de la web (`body.tr-full`) y, al empezar o continuar, pide la pantalla completa al navegador. Si este no la ofrece (iPhone), el juego ocupa igualmente toda la ventana.

**Luz y materiales.** Hay una sola luz principal, arriba a la izquierda, y todo la respeta: en el 3D (`sol`), en el tablero plano y en los botones (`.tr` en `trivial.css`). Las casillas son piezas sueltas de piedra pulida (`piedra()`, `losa()`); `veta()` hace que cada una salga de un trozo distinto, los medallones tienen bisel de metal y el centro, metal cepillado. La oclusión y las sombras de contacto van pintadas en la mesa y bajo cada ficha, sin dirección, porque la mesa gira; las sombras proyectadas son reales. `PZ[id]` mueve cada casilla por su cuenta: `pon(altura)` y `tono(luz)`.

**Texturas.** Todas son CC0 (dominio público), sin atribución obligatoria: `luz.hdr`, «Large Corridor» de Poly Haven, es lo que reflejan los metales; `cuero*`, «Brown Leather», y `nogal`, «Walnut Veneer», también de Poly Haven; `uso`, el desgaste del metal, parte de «Metal035» de ambientCG con arañazos añadidos; `piedra` está calculada en `texturas.py`. Los huecos de las figuras se oscurecen por vértice (`ocluye()` en `figuras3d.js`). El desenfoque de arriba y abajo y la viñeta son CSS; se quitan (`.ligera`) si el equipo va justo.

**La mesa que ve todo el mundo es la ligera, `mesalite.js`** (decisión de Adrià: «esto debe funcionar para todos»). Son fotos de la mesa 3D hechas por piezas con `node herramientas/trivial/hornear.js` y guardadas en `trivial/fotos/`: tres planos, estatuas en plata y en color, las 72 fichas, el dado y el fuego. Se mueven con CSS y no usa WebGL. El tablero SVG va tumbado encima (`matrix3d`), transparente, para iluminar las casillas y recoger los toques. **Si cambia `mesa3d.js`, hay que volver a hornear.**

La mesa 3D con movimiento (`mesa3d.js`) solo sale al pulsar «Ver en 3D» (se recuerda en `modo`). Si falla, se vuelve a la ligera; y si no llegan las fotos, se juega en el tablero SVG. Las tres tienen las mismas casillas y el juego habla igual con todas. En la 3D, `mesa3d.js` mide los fotogramas, baja la resolución y, si no basta (o no hay tarjeta gráfica), pasa a «foto»: el mismo tablero con toda su calidad pero quieto, que se dibuja como boceto mientras algo se mueve. Mientras carga se ve `portada.webp`. `Trivial.conMovimiento = true` evita empezar en «foto» sin tarjeta gráfica (para vídeos y pruebas). Con «reducir movimiento», el 3D no se anima.

## Los alrededores

En `mesa3d.js`, bloque «el lugar». El cielo y el mar (`cielo.webp`) son un trozo de «The Sky Is On Fire» (Poly Haven, CC0), virado a azul y cobre; la pátina de las columnas (`roca-n.webp`) es «Sandstone Cracks» (Poly Haven, CC0). Las losas se cortan una a una de `piedra.webp`. Las sombras largas de las columnas están pintadas una sola vez al cargar, así que no cuestan nada al jugar. El fuego es un sombreador sobre un punto por pebetero.
