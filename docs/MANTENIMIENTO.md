# Mantenimiento

Guía para actualizar, copiar y recuperar LexFlow. La web está en Vercel y los datos en Supabase, los dos en su plan gratuito. Trabaja solo con datos ficticios.

## Cada semana

1. Entra en la web y abre el Radar, un expediente y un archivo.
2. Abre el proyecto en Supabase. El plan gratuito **pausa los proyectos con poca actividad durante 7 días** y avisa antes por correo.
3. Si está en pausa, pulsa **Resume project** en Supabase. Conserva los datos y se puede reanudar durante un año. Mientras tanto, la web se ve, pero no se puede entrar ni enviar consultas.

Unas pocas visitas al día suelen bastar para evitar la pausa, aunque Supabase no lo garantiza. Solo un plan de pago la elimina.

## Actualizar la web

```bash
npm ci
npm test
npm run lint
npm run build
```

Si todo pasa, sube el cambio a `main`: Vercel publica solo. Comprueba en **Deployments** que termina en **Ready** y abre la web.

Las variables de entorno se cambian en Vercel, en **Settings → Environment Variables**, y no se aplican hasta la siguiente publicación. `.env.local` solo afecta a tu ordenador.

### Si cambia la base de datos

1. Haz antes una copia.
2. Añade un archivo nuevo en `supabase/migrations`. No edites los que ya se han ejecutado.
3. Ejecuta `npm run instalacion` y `npm test`.
4. Ejecuta **solo el archivo nuevo** en **SQL Editor**. `instalar.sql` es para proyectos vacíos.
5. Ejecuta [`supabase/tests/aislamiento-real.sql`](../supabase/tests/aislamiento-real.sql). Debe terminar con el mensaje `AISLAMIENTO CORRECTO`. Aparece como error a propósito, porque así deshace los datos de la prueba.
6. Publica después la web. Si el cambio quita o renombra algo, la versión anterior de la web puede dejar de funcionar.

## Volver a la versión anterior de la web

En Vercel, abre **Deployments** y usa **Instant Rollback**. El plan gratuito solo permite volver a la versión **inmediatamente anterior**.

Después de volver atrás, las subidas a `main` dejan de publicarse solas. Cuando el arreglo esté listo, publícalo con **Promote** para recuperar el funcionamiento normal.

Para volver más atrás, deshaz el cambio con Git y súbelo:

```bash
git revert <commit>
git push
```

Nada de esto cambia los datos: la base de datos se recupera con una copia.

## Copiar los datos

El plan gratuito de Supabase no ofrece copias descargables de un proyecto activo. Haz una antes de cada cambio y antes de entregar.

1. Ejecuta [`supabase/copia.sql`](../supabase/copia.sql) en **SQL Editor**. Solo lee.
2. Exporta el resultado como JSON y guárdalo en `copias/<fecha>.json`. Git ignora esa carpeta.
3. Comprueba que se puede restaurar:

```bash
node scripts/restaurar-copia.ts copias/<fecha>.json
```

El programa restaura la copia en una base de datos temporal, en tu ordenador, y la compara tabla a tabla. Si coincide, crea `copias/<fecha>-restaurar.sql`.

**No se copian** las contraseñas, la conexión con Google, el registro de usos de la recepción con IA (solo el gasto) ni los archivos subidos. Tras restaurar hay que volver a conectar Google, y las invitaciones ya enviadas se retiran a mano en su calendario. Descarga los archivos desde **Storage → documentos** y conserva sus carpetas: la aplicación los busca por esa ruta. Guarda las copias en un lugar privado.

## Recuperar los datos

### En el mismo proyecto

Sirve para deshacer un error o devolver la demostración a un estado anterior.

> Este paso borra todos los datos actuales. Haz antes una copia de lo que hay.

1. Comprueba que en **Authentication → Users** hay un único usuario.
2. En **SQL Editor**, ejecuta `truncate public.despachos cascade;`. Vacía todas las tablas de LexFlow, pero no el usuario ni los archivos.
3. Ejecuta `copias/<fecha>-restaurar.sql`. Si la base no está vacía, se detiene sin cambiar nada.
4. Entra en la web y comprueba clientes, expedientes y archivos.

### En un proyecto nuevo

1. Crea un proyecto de Supabase en la Unión Europea y un único usuario. Desactiva el registro de usuarios nuevos.
2. Ejecuta los archivos de `supabase/migrations`, en orden. No uses `instalar.sql`, porque añade los datos de ejemplo.
3. Ejecuta `copias/<fecha>-restaurar.sql`.
4. Sube los archivos a **Storage → documentos**, en las mismas carpetas.
5. Cambia en Vercel la dirección y la clave publicable, y vuelve a publicar.
6. Ejecuta `supabase/tests/aislamiento-real.sql`.

Los dos caminos se han ensayado en un PostgreSQL local, no en un proyecto real de Supabase.

## Si algo falla

| Qué ocurre | Dónde mirar |
|---|---|
| La publicación falla | Vercel, **Deployments**, registro de la publicación. Si faltan variables, el mensaje dice cuáles |
| La web abre, pero no deja entrar | Supabase: proyecto en pausa, o usuario en **Authentication** |
| Un archivo no se abre | **Storage → documentos**. Los enlaces caducan en un minuto: ábrelo otra vez desde el expediente |
| «Hemos recibido muchas consultas» | Hay un límite de 30 consultas por hora. Espera |
| Una clave secreta se ha visto fuera del servidor | Cámbiala en Supabase, en **Settings → API Keys**. La publicable puede ser pública |

## Antes de usar datos reales

Hoy no está preparado para eso. Faltan, como mínimo:

- La fecha real: ahora está fijada en el 8 de febrero de 2027.
- Verificación en dos pasos, protección contra contraseñas filtradas y gestión de usuarios.
- Un plan de pago en Supabase, con copias automáticas y sin pausas, y revisar las condiciones de uso comercial de Vercel.
- Copias automáticas de los archivos y una restauración probada en un proyecto real.
- Revisión legal: política de privacidad, contratos con los proveedores, plazos de conservación y cómo atender una petición de borrado.
