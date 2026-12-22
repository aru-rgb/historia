# Logros y objetivos semanales

Puntos 27 y 28 del plan (prioridad 7). `logros.js` tiene las reglas, el guardado, las insignias y las pantallas: `#lotuyo/objetivos`, `#lotuyo/logros` y el resumen de `#lotuyo`.

**Se guarda en el navegador** (`historia-logros`) y, cuando haya sesión, también en la cuenta (`servidor/LEEME.md`). Validarlo en servidor (punto 29) sigue pendiente.

## Cómo se entera de lo que pasa

`niveles/niveles.js` lanza el evento `historia:hecho` con cada movimiento de experiencia y cada campaña ganada. `anotar()` lo suma a la semana, `premiar()` da la recompensa y `revisarLogros()` mira si hay alguno nuevo.

## Logros

- Uno nuevo: una línea en `LOGROS`, su dibujo en `DIBUJO` (centrado en 0,0, entre -30 y 30) y sus textos en `I18N_T` de `index.html`. No cambiar nunca un `id` ya publicado.
- `hay` dice cuánto contenido existe. Si no llega a la meta, sale en «Más adelante» y no se exige. Pasa arriba solo al publicarse más.
- No dan experiencia: lo tiene que decidir Adrià.
- Mesopotámico: al publicar otra civilización de `MESOPOTAMIA`, entra sola cuando tiene lista en `niveles/civilizaciones.json`. Quien ya lo tenga lo conserva.

## Objetivos

- Lunes a las 00:00 de Europe/Madrid, también con el cambio de hora.
- Cuatro de tipos distintos, uno por dificultad: 10, 25, 50 y 75 XP, y 40 más por los cuatro. Mientras quede algo por leer, uno es de lectura. Se evita repetir el tipo que tuvo cada dificultad la semana anterior.
- Las cantidades están en `opciones()`. Solo ofrece lo que hay publicado y falta por hacer.
- La recompensa es única: `semana:<lunes>:<1 a 4 o todo>`. Como la clave es por dificultad, nunca se pasa de 200 XP por semana.
- Al abrir las enciclopedias, añadir en `opciones()` un objetivo de documentos especializados. Hoy no hay ninguno publicado.

## Decidido aquí, sin confirmar por Adrià

Cinco logros añadidos a los seis del plan: Primeras páginas, Estudioso, Prueba de fuego, Sin un fallo y Semana redonda. La clase de cada uno (Bronce, Plata, Oro o Legendario), los dibujos y las cantidades de cada objetivo.

## Prueba

`node herramientas/logros/comprobar_logros.js [carpeta para capturas]`
