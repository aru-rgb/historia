# Cuentas, permisos y contenido reservado

Puntos 17, 18, 19 y 29 del plan. El servicio es Supabase, en su plan gratis. **Mientras `google` y `correo` estén en `false` en `CONFIG` (`cuenta/cuenta.js`), la web funciona sin cuentas** y no enseña ningún botón de registro.

La web sigue en GitHub Pages. Supabase guarda las cuentas, el progreso de cada usuario y los archivos reservados.

## Qué hay

- `servidor/migraciones/0001_cuentas.sql`: tablas, permisos y funciones.
- `servidor/migraciones/0002_edad_y_aceptaciones.sql`: edad mínima declarada e historial de términos aceptados. Aplicada el 26-12-2026.
- `servidor/migraciones/0003_limpieza.sql`: borra cada noche los registros sin terminar de más de 30 días. Aplicada el 26-12-2026. El aviso y borrado de cuentas sin uso a los 24 meses está decidido y pendiente: necesita un servicio de correo.
- `servidor/pruebas/probar.sh`: prueba los permisos en un PostgreSQL de usar y tirar, haciéndose pasar por visitantes y usuarios. Hay que pasarla tras cualquier cambio.
- `servidor/pruebas/completa.js`: abre la web en un navegador contra el programa de sesiones de Supabase (`supabase/auth`) y un PostgreSQL de verdad. Cómo prepararlo, en su cabecera. La API y el almacén los imita la propia prueba: lo esencial se repite en el proyecto real.
- `cuenta/cuenta.js`: conexión, sesión y sincronización. `cuenta/acceso.js`: ventana de registro y entrada; se carga al abrirla. `cuenta/vendor/`: biblioteca oficial de Supabase, sin modificar.

## Cómo se protege

- Los archivos reservados van al almacén privado `reservado`. Solo los abre quien pasa `es_registrado()`: correo confirmado, términos vigentes aceptados y cuenta sin bloquear. Además, tienen que estar `publicado` en `documentos`.
- Nunca se suben a este repositorio, que es público, tampoco en ramas. La clave secreta (`service_role`) tampoco puede estar aquí ni en la web: solo la pública (`publishable`).
- Cada usuario ve y cambia solo lo suyo. Los perfiles son privados.
- **Lo que no protege**: la experiencia, los logros y las partidas los calcula el navegador y la cuenta solo los guarda. Quien sepa puede falsear los suyos. No deben dar acceso a nada hasta que los valide el servidor (punto 29).

## Cómo se guarda el progreso

Todo lo de `LoTuyo.Datos.copia()` va junto en `progreso.datos`, con un número de versión. `guardar_progreso` rechaza con `otra-version` lo que venga de una copia antigua; entonces la web junta las dos y vuelve a probar.

- Lecturas, experiencia y logros se suman sin duplicar. Favoritos y colecciones se comparan con lo último guardado, para que borrar en un dispositivo borre en los demás.
- El orden lo manda el servidor. Si cada dispositivo pusiera el suyo, se reescribirían sin parar.
- Al entrar por primera vez, lo que había en el navegador pasa a la cuenta. Al salir se borra del navegador, después de comprobar que está guardado.
- **Un dato nuevo** solo se guarda en la cuenta si entra en `Datos.copia()` y `Datos.sumar()`.

## Hecho en Supabase (22-12-2026)

Proyecto `historia` (`faspdxxjnvfksvxngpqg`), en París, plan gratis. Migración aplicada, 76 PDF en `reservado` y sus filas en `documentos`. Allí mismo se probó, con un usuario de prueba ya borrado: registro sin términos, guardado, dos dispositivos, descarga desde el botón, caducidad del enlace, enlace directo de un visitante y borrado de la cuenta.

- **PDF nuevos o cambiados**: hay que subirlos también aquí (`funciones/subir-reservado.ts`). Los 21 militares y políticos están subidos con sus imágenes, sin publicar (`publicado = false`): solo los lee quien está en la tabla `fundadores`. Sus textos piden las imágenes privadas como `reservado/img/…`.
- **Una migración nueva** va en `migraciones/` y se aplica igual en el proyecto.

## Para abrirlo

1. En Supabase, «Authentication» → «URL Configuration»: `https://aru-rgb.github.io/historia/` como «Site URL» y como única dirección de vuelta.
2. Google como forma de entrar: cliente de Google Cloud con vuelta a `https://faspdxxjnvfksvxngpqg.supabase.co/auth/v1/callback`. El secreto se escribe solo en Supabase.
3. Apagar el registro con correo en Supabase. Para abrirlo hacen falta un dominio, un servicio de envío y un captcha: el correo de Supabase solo escribe al equipo del proyecto. Entonces, contraseñas de 10 caracteres.
4. Migraciones `0002`, `0003` y `0004` (el rango de Imperator Supremus y lo que solo él puede leer): aplicadas el 26-12-2026. La fila de `fundadores` se pone a mano en Supabase.
5. `cuenta/aviso-legal.html`, `cuenta/terminos.html`, `cuenta/privacidad.html` y `cuenta/cookies.html`, aprobados por Adrià el 26-12-2026. Al cambiarlos hay que subir la versión en `privado.ajustes`, `cuenta.js` y `acceso.js`.
6. Poner `google: true` en `CONFIG` y probar una entrada real con Google.
