# Trivial histórico

Juego de preguntas sobre un tablero de 64 casillas, de 1 a 6 jugadores en el mismo dispositivo. Página `#juegos/trivial`.

| Archivo | Qué hace |
|---|---|
| `trivial/reglas.js` | Tablero, reglas y `CONFIG` (puntos, reparto de dificultades, mínimo de preguntas). Sin pantalla ni red |
| `trivial/banco.js` | Carga progresiva de preguntas, filtros y elección de la siguiente |
| `trivial/dibujo.js` | Iconos, tablero, fichas, insignias y dado, en SVG plano |
| `trivial/mesa.js` | La mesa: inclina el tablero SVG con CSS y mueve la cámara. Solo dibuja, las reglas no dependen de ella |
| `trivial/portada.webp` | Imagen de la tarjeta de Juegos, hecha con el propio tablero (`portada.js`). Repetirla si cambia |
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

## El estilo y la cámara

Estilo vigente (Adrià, 2-1-2027: «cambiar el estilo por completo, sin tanto detalle, interactivo con la cámara, ni columnas ni fondo»): fondo liso claro, casillas de color plano con un icono blanco, tarjetas blancas y la pregunta del color de su categoría. Sin degradados, texturas, estatuas ni adornos. Los colores son variables al principio del bloque «Estilo limpio» de `trivial.css`.

Sustituye a la mesa realista. Todo aquello (modelo 3D, fotos horneadas, emblemas y sus herramientas) se quitó del repositorio; está en el historial, hasta el commit `4c5c6a9`.

- **Sin WebGL ni imágenes.** `mesa.js` inclina el SVG con `perspective()` y `rotateX/rotateZ`; una copia más oscura, un poco por debajo, hace el grosor. Las fichas y las marcas van de pie, colocadas con la misma cuenta (`ve()`). Solo hay un bucle, y se para cuando nada se mueve.
- **Encuadres** (`camara()`): «portada», «mesa» (el tablero entero en lo que el panel deja libre) y «pregunta». `sigue()` se acerca a la ficha y va con ella hasta el siguiente encuadre.
- **Con la mano:** arrastrar gira e inclina; la rueda o dos dedos acercan; dos dedos o Mayúsculas y arrastrar, desplazan; los botones acercan, alejan y centran. En el móvil, arrastrar en vertical sigue bajando la página. Mientras la ficha se mueve manda la cámara del juego.
- Con «menos movimiento» en el sistema, nada se anima. Si `mesa.js` no carga, se juega en el tablero visto desde arriba; `modo: "plano"` en la configuración lo fuerza, para las pruebas.

El juego ocupa toda la ventana y oculta el menú de la web (`body.tr-full`). No pide la pantalla completa al navegador (Adrià la quitó el 2-1-2027); a cambio lleva siempre a la vista sus botones de volver (`volver()`, `.tr-vo`).
