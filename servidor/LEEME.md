# Cuentas, permisos y contenido reservado

Preparado el 22-12-2026 (prioridad 5 del plan: puntos 17, 18, 19 y 29). **Nada de esto está en marcha**: Adrià tiene que elegir el servicio y abrir la cuenta a su nombre. La web publicada no carga nada de esta carpeta.

Está hecho para Supabase (opción recomendada). La web sigue en GitHub Pages; el servicio guarda las cuentas, los datos de cada usuario y los textos y PDF reservados. Si se elige otro servicio con PostgreSQL, cambian solo `auth` y `storage`. Con Firebase habría que rehacer la base de datos.

## Qué hay

- `migraciones/0001_cuentas.sql`: tablas, permisos y funciones.
- `pruebas/probar.sh`: las prueba en un PostgreSQL de usar y tirar, haciéndose pasar por visitantes y usuarios. Hay que pasarla tras cualquier cambio. `entorno.sql` imita a Supabase: falta repetir lo esencial en el servicio real.
- `ventana/`: ventana de registro, entrada y recuperación. `node servidor/pruebas/ventana.js` la prueba con un servicio de mentira.

## Cómo se protege

- Los textos y los PDF reservados van al almacén privado `reservado`. Solo los abre quien pasa `es_registrado()`: correo confirmado, términos vigentes aceptados y cuenta sin bloquear. Además, el documento tiene que estar `publicado` en `documentos`.
- Nunca se suben a este repositorio, que es público, tampoco en ramas. La clave de servicio (`service_role`) tampoco puede estar aquí ni en la web.
- Cada usuario ve y cambia solo lo suyo. Los perfiles son privados.
- Las lecturas las dice el navegador: sirven para seguir leyendo, no para dar experiencia.

## Dónde va lo que hoy está en el navegador

`Datos` (`lotuyo/lotuyo.js`) y `Marcas` (`lector/lector.js`) son los únicos que leen y escriben. Al entrar por primera vez desde un navegador se llama a `sumar_copia(LoTuyo.Datos.copia())`, que no duplica.

| Navegador | Tabla |
|---|---|
| `historia-favoritos` | `favoritos` |
| `historia-colecciones` | `colecciones`, `coleccion_docs` |
| `historia-lectura`, `historia-historial` | `lecturas` |
| `historia-quienes` | No se traslada: los puntos no se pueden comprobar |
| `historia-campanas` | No se traslada: una partida jugada sin servidor no se puede comprobar. Las campañas con recompensa se jugarán en el servidor, que elegirá las preguntas y guardará cada respuesta |
| `historia-logros` | Como la experiencia: los logros y objetivos los tendrá que comprobar el servidor |
| `historia-xp`, `historia-xp-lectura` | Por decidir. Lo ganado sin servidor no se puede comprobar: lo prudente es empezar de cero |

## Al elegir el servicio

1. Adrià crea la cuenta y un proyecto en la Unión Europea, y activa Google como forma de entrar.
2. Aplicar la migración. Exigir correo confirmado y contraseñas de 10 caracteres, activar el captcha y dejar solo la dirección de la web como destino permitido.
3. Correo de salida propio: el de Supabase solo escribe al equipo del proyecto, 2 mensajes por hora. Hace falta un dominio.
4. Escribir el servicio que espera `Acceso.iniciar`, llevar `ventana/` a la web y conectar `pdfAviso`, los documentos de las enciclopedias, los favoritos y «Lo tuyo».
5. Escribir los términos y la política de privacidad (`#terminos`, `#privacidad`). Necesitan un responsable y un correo de contacto, y que Adrià los apruebe.
6. Repetir las pruebas de permisos en el proyecto real, con un enlace directo a un archivo reservado.

## Fuera de aquí

La experiencia, los niveles y el rango del fundador (prioridad 6) irán en una migración aparte: un registro de movimientos que solo escriban funciones del servidor, con una clave única por recompensa. No añadir nivel ni rango a `perfiles`. Las reglas ya están escritas y probadas en el navegador: `niveles/LEEME.md`.
