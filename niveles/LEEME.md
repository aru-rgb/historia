# Niveles, rangos y experiencia

Puntos 20 a 25 del plan (prioridad 6). `niveles.js` tiene las reglas, el guardado y las pantallas; se ve en `#lotuyo/nivel`.

**Se guarda en el navegador** y, cuando haya sesión, también en la cuenta (`servidor/LEEME.md`). La calcula el navegador. Quien sepa tocar los datos del navegador puede cambiar su experiencia. Es aceptable mientras no dé acceso a nada; el punto 29 (validarlo en servidor) sigue pendiente.

## Cómo funciona

- Todo movimiento pasa por `aplicar(clave, xp, …)`. La clave dice de dónde sale y nunca suma dos veces.
- El nivel no se guarda: sale de la experiencia, que nunca baja del mínimo del rango.
- **Lectura**: el texto se divide en párrafos. Cada segundo cuentan como leídas, como mucho, 400 palabras por minuto de lo que está a la vista. Se da por leído al 90 %. No cuentan glosario, relacionados ni fuentes.
- **Juegos**: lo respondido se guarda al momento; salir o recargar cuenta lo respondido. Un acierto no vuelve a sumar hasta pasados 7 días. Partida perfecta: 10 aciertos nuevos o más, sin fallos.
- **Campaña**: la experiencia de las preguntas se suma al cerrar cada etapa. El premio, una vez; el de no sufrir retiradas, otra vez aparte.
- **Civilización completa**: solo las que tienen lista en `civilizaciones.json`.

## Al publicar un documento

Añadir su id a su civilización en `civilizaciones.json`. `node herramientas/niveles/comprobar_niveles.js` avisa si falta alguno.
Los documentos de las enciclopedias dan 35: al abrirlos, llamar a `Niveles.lectura(it, body, byId, "especializado")`.

## Insignias

Cien rangos en diez colores (Adrià, 27-12-2026). `escudos/{128,256,512}/<nivel>.webp`: siempre el mismo círculo, con un dibujo propio dentro (los 50 de la colección anterior y 50 nuevos). Regla de Adrià: a medida que se avanza, más detalle y mejor; cada rango lleva todo lo del anterior y algo más, también al cambiar de color (tabla `T` de `circulos.py`; `monotono.py` lo comprueba). Sin capas ni mantos. Se dibujan con `circulos.py` y `exportar.py`, en la carpeta del proyecto, `escudos-rango/version-5-circulos/taller/`.
El 101 (Imperator Supremus, solo de Adrià) no se sube a este repositorio, que es público: está en el almacén privado (`escudos/101.webp`) y lo pone `cuenta/cuenta.js` con `Niveles.fundador()`. Los puntos infinitos son solo lo que se ve; su experiencia real se guarda igual. En la web se llama siempre Imperator Supremus, no «fundador».

## Decidido aquí, sin confirmar por Adrià

400 palabras por minuto y 90 %; 7 días entre aciertos repetidos; Experto cuenta como Difícil; dejar una partida cuenta lo respondido; una etapa de campaña sin fallos no es «partida perfecta».
El último rango pide 1.000.000 (Adrià, 26-12-2026); el reparto de los demás no está confirmado. Al pasar de 50 a 100 rangos, el nivel de nadie baja.

## La subida

En el Resumen y, a pantalla completa, en «Nivel y rangos» de «Lo tuyo»: una línea que va escalando, con un escalón por rango. La hacen `olimpo.js` y `olimpo.css`.

- Adrià pidió algo minimalista, sin montaña (27-12-2026): el monte en 3D iba lento. Si hiciera falta, está en el historial (PR 98 a 100). No volver a añadir fondos ni efectos.
- Al moverse solo se desplaza una capa ya dibujada (`.ol-m`), sin filtros en marcha. El brillo de la línea son trazos superpuestos.
- La línea es fina y gris en lo que falta y del color de cada categoría en lo conseguido; el último tramo llega hasta la experiencia que se tenga.
- La primera vez de cada visita se sube desde abajo hasta el escalón propio, salvo que el dispositivo pida menos movimiento. Los rangos salen de `RANGOS`. El escalón 101 solo existe para Imperator Supremus.
