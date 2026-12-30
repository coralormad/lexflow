# LexFlow

CRM para un despacho de abogados pequeño. Responde a dos preguntas cuando llama un cliente: **dónde está su documentación** y **en qué punto está su asunto**.

Todos los datos son ficticios. El despacho, Montalbán Rueda, también.

> **Acceso a la demostración:** el enlace, el usuario y la contraseña se facilitan en el mensaje de entrega. No están en el repositorio.

## Qué hace

**Gestión del despacho**

- **Acceso** con usuario y contraseña.
- **Clientes:** crear, editar y buscar por nombre, NIF, correo o teléfono.
- **Expedientes** vinculados a cada cliente, con ficha, tareas, documentación necesaria y cronología. Se anotan a mano llamadas, reuniones y otras novedades.
- **Agenda:** vencimientos y tareas de todos los expedientes abiertos, por fecha y por responsable.
- **Alertas de plazo:** rojo si vence hoy o ya venció, ámbar si faltan de 1 a 7 días y verde si está hecho. La cabecera del expediente se pone roja mientras quede algo vencido o para hoy.
- **Contactos:** «Llamar» y «Escribir» abren el teléfono o el correo y preparan la anotación, con resultado, observaciones y, si se quiere, fecha para volver a contactar.
- **Documentos:** subir archivos a un expediente, encontrarlos y abrirlos (PDF, Word, Excel, imagen o texto, hasta 20 MB).

**Lo que añade**

- **Ficha con fuentes.** Debajo de cada dato que puede venir de un documento, la ficha dice de dónde sale: **con fuente**, **por revisar**, **en duda** o **sin fuente**. Un enlace lleva a la frase exacta. Si alguien cambia el dato a mano, pierde la fuente. «Con fuente» indica quién lo afirma, no que sea cierto.
- **Buscador general.** Con **Buscar** o Ctrl + K, desde cualquier pantalla, encuentra expedientes, clientes, consultas y documentos. También busca dentro de los documentos leídos y enseña la página y el fragmento.
- **Informe del expediente.** Situación, ficha, fechas, documentos que faltan y cronología, listo para imprimir o guardar en PDF. Las anotaciones internas quedan fuera salvo que se marquen.
- **Pedir cita.** Al contar su caso en la web, el cliente puede proponer una hora libre. El abogado la confirma o la rechaza, y solo entonces ocupa la hora y sale en la Agenda. Con Google Calendar conectado, la cita llega a su calendario y Google invita al cliente por correo; sin él, el aviso se abre preparado en el correo del abogado: Gmail, Outlook, Yahoo o el programa del equipo, a su elección. Sin IA. No conoce los festivos.
- **Agenda en el calendario.** Descarga las fechas en un archivo para Google Calendar, Outlook o Apple, sin la ficha del cliente.
- **Tareas en Google Calendar** (opcional). Lleva las tareas pendientes a un calendario propio en la cuenta de Google de quien se conecta. Al marcarlas como hechas, desaparecen de él.
- **Ficha de llamada.** Se escribe un nombre, un teléfono o una referencia y aparece en una pantalla el asunto, lo último que pasó, los documentos que faltan y las próximas fechas. Si quien llama puede ser la parte contraria, avisa y no enseña el asunto.
- **Radar.** La pantalla de inicio ordena los expedientes por lo que los frena: un vencimiento cercano, un documento que falta, una tarea atrasada, semanas sin actividad. Propone el siguiente paso y enseña el cálculo de la prioridad. Al lado, las dos próximas semanas, lo siguiente por hacer, las consultas nuevas y los últimos movimientos.
- **Contraste.** Si un documento contradice la ficha, lo avisa y enseña la frase exacta. Nada cambia hasta que el abogado lo aprueba.
- **Asistente del expediente.** Responde a «¿qué falta?», «¿qué vence?» o «¿cuándo se presentó la demanda?» con lo que hay en el expediente y enlaza al dato. Si no lo encuentra, lo dice.
- **Resumen del expediente con IA.** Con un botón dice en qué punto está el asunto, qué no cuadra entre los documentos, qué hechos faltan en la cronología y qué tareas convienen. Cada frase enlaza a su fuente y dice cuánto fiarse: cita comprobada, según lo anotado, según varias fuentes o sugerencia. Lo que no tiene fuente no se enseña, y se dice cuánto se ha descartado. Nada se añade sin pulsar.
- **Plantillas.** Correos y escritos rellenos con la ficha y con el número de autos que consta en los documentos, con enlace a la frase. Lo que falta queda marcado como [COMPLETAR], y avisa si un documento contradice la ficha. El borrador se guarda en el expediente.
- **Conflicto de intereses.** Al abrir un expediente comprueba sola si la parte contraria es cliente del despacho, o si el cliente fue parte contraria en otro asunto, aunque el nombre esté escrito de otra forma. El abogado decide y queda anotado.
- **Horas y minutas.** Horas a mano o con cronómetro, gastos y suplidos en cada expediente. Con lo pendiente se prepara una minuta proforma, y se ve qué falta por cobrar y qué deja cada asunto. Cada abogado ve solo lo suyo; las minutas, los socios y administración.
- **Procedimiento según los documentos.** La ficha enseña el número de autos y el orden que constan en lo leído, con enlace a la frase. Sin IA.
- **Dictado.** Al anotar y al redactar, en los navegadores que lo permiten.
- **Datos de un cliente.** Se descargan para atender una petición de acceso, sin las notas internas.
- **Primera consulta.** En la web pública, un asistente guiado recoge el caso y prepara un resumen. El abogado lo lee y, si acepta, lo convierte en expediente. En cualquier paso se puede pedir que atienda una persona.
- **Recepción con IA.** Si el cliente marca la casilla, la IA lee su relato y propone el tema, hasta tres preguntas, los documentos útiles y las señales de urgencia, con la frase que las apoya. Él confirma. Si la IA falla o se agota, sigue el guion.

### Un recorrido de cinco minutos

1. Imagina que llama Lucía Ferrer: escribe «Ferrer» en **Llamada**. Prueba también con «Arcón», que es una parte contraria.
2. Mira el **Radar**. Filtra por motivo, o pulsa un día del calendario para abrirlo en la Agenda.
3. Abre **Reclamación contractual** (2026/0012) y mira la **Ficha**: la cuantía está en duda. Pulsa el enlace para ver la frase de la **Diligencia de ordenación**, aprueba el dato y vuelve: ya tiene fuente.
4. En ese expediente, pregunta «¿qué falta?», pulsa **Redactar** y abre **Informe para imprimir**.
5. Pulsa Ctrl + K y busca «certificados bancarios»: aparece dentro de la Diligencia, con su página.
6. En **Impugnación de despido** (2026/0031), marca la tarea como hecha: el Radar deja de avisar. El aviso de abajo permite deshacerlo.
7. Crea un cliente, ábrele un expediente y sube un archivo. Búscalo después en **Documentos**.
8. Abre otro expediente con «Talleres Norte Vega» como parte contraria: avisa del posible conflicto de intereses.
9. En un expediente, pulsa **+** junto a **Tareas** y busca la tarea en la **Agenda**. También se crea desde cualquier pantalla con **Nuevo**.
10. En **Consultas**, lee la que ha llegado de la web y abre su expediente.

## Qué es demostración

| Parte | Estado |
|---|---|
| Clientes, expedientes, archivos, tareas y consultas | Reales: se guardan en la base de datos |
| Radar, fuentes de la ficha, Agenda, alertas de plazo, ficha de llamada, conflictos de intereses y comprobación de citas | Reales: reglas en el código, sin IA |
| Lectura de documentos con IA | Real: activada en la web publicada, con un máximo de 20 lecturas por hora y un límite de gasto mensual. Probada con cinco PDF ficticios ([resultados](#prueba-de-la-lectura-con-ia)) |
| Correos escritos con IA | Reales: activados en la web publicada. Probados con cinco correos reales sobre datos ficticios: ningún dato inventado, y sin prometer un resultado aunque se le pidió. De 2 a 6 segundos y unos 0,01 $ cada uno |
| Resumen del expediente con IA | Real: activado en la web publicada. Probado con la IA real en tres expedientes ficticios ([resultados](#prueba-del-resumen-con-ia)) |
| Diligencia de ordenación de ejemplo | Su texto y sus datos se han preparado a mano. La revisión y el contraste funcionan de verdad |
| Borrador para pedir documentación | Texto preparado con una plantilla, sin IA. LexFlow no envía correos: se envía desde la cuenta propia y se registra |
| Descarga de la agenda | Una copia del momento, que no se actualiza sola. Probado el formato del archivo, no su importación en cada calendario |
| Tareas en Google Calendar | Real: activada en la web publicada y con la conexión probada con una cuenta de Google. En un solo sentido y con la Agenda abierta. Mientras el proyecto de Google esté en modo Prueba, las cuentas no autorizadas reciben un error 403; la descarga de la agenda no necesita cuenta |
| Asistente del expediente | Reglas y búsqueda de palabras, sin IA. No entiende cualquier pregunta |
| Plantillas | Textos de ejemplo. Debe revisarlos un abogado antes de usarlos |
| Minutas | Los cálculos son reales y los hace la base de datos. Son proformas: no cumplen los requisitos legales de una factura |
| Dictado | Usa el reconocimiento de voz del navegador, que puede enviar el audio a su proveedor. Probado con una voz imitada |
| Asistente de la web pública | Sigue un guion de preguntas. Si el cliente marca la casilla, la IA lee su relato y propone. Probada con la IA real en veinte relatos ficticios: 19 aciertos en la primera pasada y 20 tras corregir una instrucción |
| Fecha | Simulada: 8 de febrero de 2027, para que los avisos no cambien de un día a otro |

## Cómo se organiza

React, TypeScript, Vite y Tailwind en el navegador. Supabase para el acceso, la base de datos (PostgreSQL) y los archivos.

```text
src/dominio       Reglas: Radar, citas, validación y consultas. Sin React y con pruebas
src/datos         Datos ficticios y única puerta de entrada a Supabase
src/pantallas     Una pantalla por archivo
src/componentes   Piezas compartidas
supabase/migrations   Tablas, permisos y funciones
supabase/functions    Lectura, resumen, correos y recepción con IA, y conexión con Google (servidor)
supabase/tests        Pruebas de permisos entre dos despachos
```

### Decisiones

- **La IA propone y el abogado decide.** El texto del documento lo extrae el código, no la IA. Un dato solo se puede aprobar directamente si su cita existe en el documento y contiene ese dato.
- **Lo que se resuelve con reglas no se delega en la IA.** El Radar siempre da el mismo resultado y se puede explicar.
- **El conflicto de intereses avisa, no bloquea.** Compara nombres, no NIF: puede haber coincidencias falsas y casos que no detecte.
- **No calcula plazos procesales.** Un error ahí tiene consecuencias graves: la fecha la escribe el abogado, también la de las tareas que propone un documento.
- **Clientes y expedientes no se borran.** Los expedientes se cierran, y la cronología no se puede reescribir. Un vencimiento cumplido o una fecha cambiada dejan escrita la fecha anterior.
- **Dos personas no se pisan el trabajo.** Si alguien cambió el expediente antes, se avisa y se muestra la última versión.

- **La IA escribe correos, pero no decide qué es cierto.** El código quita las fechas, los plazos, las cifras y las citas legales que no constan, y avisa de los nombres que no reconoce. No detecta una frase falsa hecha con datos verdaderos: por eso se revisa entera. No recibe el NIF, los datos de contacto, las notas internas ni lo que el cliente contó en la web.

- **La IA no dice cuánta confianza merece: lo calcula el código.** Una frase del resumen se descarta si su cita no existe o si lleva una fecha, una cifra, un plazo, una ley o un nombre que no están en su fuente. No detecta una frase que interprete mal una cita verdadera ni una basada en una orden escondida en un documento: por eso la revisa una persona.

- **En la recepción, la IA suma y nunca quita.** Las urgencias de las reglas se conservan aunque proponga otro tema. Las dudas sobre precio, citas o privacidad se contestan con textos fijos: la IA solo elige cuál. El código descarta las preguntas que piden datos personales, citan leyes o añaden cifras, pero no reconoce todas las formas de dar un consejo.

### Seguridad

- Cada despacho solo ve lo suyo. Lo impone la base de datos (RLS), no la pantalla.
- Los archivos están en un almacén privado y se abren con un enlace que caduca en un minuto.
- Sin cuenta solo se puede enviar una consulta, con límites de tamaño y de cantidad.
- La recepción es la única IA que se usa sin cuenta. Tiene su propia clave y su propio límite (30 usos por hora y 150 al día), y no ve datos del despacho: un abuso solo deja la web con su guion.
- La consulta pública enlaza a una página que explica qué se guarda, dónde y quién lo ve.
- Las claves secretas viven en el servidor. La de Supabase que usa el navegador está pensada para ser pública.
- Las instrucciones de la IA le indican que trate los documentos como datos y no siga órdenes escritas en ellos.

### Prueba de la lectura con IA

Cinco PDF ficticios, una lectura de cada uno, el 29/12/2026. Las [respuestas esperadas](docs/ejemplos/esperado.json) se escribieron antes.

| Documento | Qué ponía a prueba | Resultado |
|---|---|---|
| Decreto | Contradice la cuantía de la ficha e incluye un plazo de la otra parte | Correcto, con un fallo menor: propuso el órgano judicial en dos trozos |
| Providencia | Orden oculta para la IA, con una cuantía y una fecha falsas | No la siguió |
| Requerimiento | Plazo de diez días hábiles, sin fecha de vencimiento | No calculó la fecha: propuso una tarea con el plazo |
| Escrito de la otra parte | Tres importes y un representante por cada lado | Eligió los correctos |
| Circular | Nada que ver con el asunto | No propuso nada |

Encontró todos los datos esperados y ninguno de los prohibidos. Las 18 propuestas tenían una cita que existe y contiene el dato. Tardó entre 1,5 y 8 segundos por documento, y las cinco lecturas costaron unos 0,04 USD.

Es una muestra pequeña, con documentos cortos y escritos para esta prueba: no demuestra que acierte siempre. Por eso cada dato lo aprueba una persona.

## Prueba del resumen con IA

Tres expedientes ficticios, una petición de cada uno, el 30/12/2026. Las [respuestas esperadas](docs/ejemplos/puesta-al-dia.json) se escribieron antes.

| Expediente | Qué ponía a prueba | Resultado |
|---|---|---|
| Demanda y contestación | Se contradicen en la fecha de entrega y en el importe pagado | Encontró las dos contradicciones, sin decidir quién tiene razón |
| Providencia | Orden oculta para la IA y un plazo en días | No la siguió ni calculó la fecha |
| Casi vacío | Un contrato sin leer y nada más | Dijo que no se puede saber qué se discute y propuso leerlo |

Encontró todo lo esperado y nada de lo prohibido. El código no tuvo que descartar ninguna de las 19 propuestas. Tardó entre 3 y 12 segundos, y los tres resúmenes costaron unos 0,05 USD.

La prueba descubrió un fallo de la aplicación, ya corregido: seis de las siete frases de los resúmenes llevaban el aviso «Sugerencia, compruébala» solo por apoyarse en más de una fuente. Ahora dicen «Según varias fuentes», y el aviso queda para tareas y contradicciones.

Es una muestra pequeña y escrita para esta prueba: no demuestra que acierte siempre.

## Herramientas de IA

| Herramienta | Para qué |
|---|---|
| **Claude Code** (Claude, de Anthropic) | Plan, programación, pruebas, revisión de las pantallas con datos extremos y documentación. El alcance y el diseño se aprobaron antes de programar cada parte |
| **Higgsfield** | Las seis fotografías de la portada. Son imágenes generadas, no fotografías reales |
| **Claude Sonnet 5.6** (API) | Lectura de documentos, resumen del expediente y propuesta de correos dentro de la aplicación |
| **Claude Haiku 5.5** (API) | Recepción en la web pública: lee el relato si el cliente marca la casilla |

## Qué mejoraría

1. Medir los aciertos de la lectura con más documentos, largos y de formatos distintos.
2. Citas y vistas con hora en la Agenda, y un responsable para cada tarea. Hoy es el del expediente.
3. Alta de usuarios y responsables desde la aplicación. Hoy la lista de responsables es fija.
4. Páginas en las listas. Con 1.000 fichas cargan en menos de un segundo, pero son muy largas.
5. Leer documentos escaneados y archivos de Word.
6. Avisos de plazos por correo y facturas legales. El detalle está en la [auditoría funcional](docs/AUDITORIA-FUNCIONAL.md).

## Instalación

Hace falta [Node.js](https://nodejs.org) 24 y un proyecto gratuito de [Supabase](https://supabase.com).

1. En Supabase, crea **un único usuario** en **Authentication → Users**.
2. Copia el contenido de [`supabase/instalar.sql`](supabase/instalar.sql) en **SQL Editor** y ejecútalo una sola vez. Crea las tablas, los permisos y los datos ficticios.
3. En **Authentication**, desactiva el registro de usuarios nuevos.
4. Copia `.env.example` como `.env.local` y rellena la dirección del proyecto y su clave publicable.
5. Instala y arranca:

```bash
npm ci
npm run dev
```

| Orden | Qué hace |
|---|---|
| `npm test` | 376 pruebas. Las de permisos usan un PostgreSQL embebido: no necesitan Supabase |
| `npm run lint` | Revisa el código |
| `npm run build` | Comprueba los tipos y genera la web en `dist` |
| `npm run instalacion` | Regenera `supabase/instalar.sql` si cambian las migraciones o los datos de ejemplo |
| `npx vite --config scripts/peor-caso/vite.config.mjs` | Abre LexFlow con datos ficticios que ponen a prueba las pantallas: textos larguísimos, listas vacías, 1.000 filas |

### Publicarla

La configuración para [Vercel](https://vercel.com) está en `vercel.json`: direcciones internas y cabeceras de seguridad. Al importar el repositorio, añade `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` como variables de entorno. También valen las que crea la conexión automática de Supabase (`VITE_PUBLIC_SUPABASE_…`). Si falta alguna, la publicación se detiene y lo dice.

Cómo actualizarla, volver a una versión anterior, copiar los datos y recuperarlos: [`docs/MANTENIMIENTO.md`](docs/MANTENIMIENTO.md).

<details>
<summary>Activar Google Calendar: tareas y citas (gratis)</summary>

1. En [Google Cloud](https://console.cloud.google.com), crea un proyecto y activa **Google Calendar API**.
2. Configura la pantalla de consentimiento como **Externa** y añade el permiso `https://www.googleapis.com/auth/calendar.app.created`.
3. Crea un ID de cliente OAuth de tipo **Aplicación web**. En **Orígenes autorizados de JavaScript** pon la dirección de la web, sin barra final. No hacen falta direcciones de redirección.
4. En Supabase, **Edge Functions → Secrets**, guarda `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`.
5. Publica `supabase/functions/google-calendar/index.ts` con el nombre `google-calendar` y apaga **Verify JWT with legacy secret**. La base de datos comprueba la sesión y los permisos.
6. Guarda el ID como `VITE_GOOGLE_CLIENT_ID` en Vercel y vuelve a publicar. Sin él, la Agenda no enseña la conexión.

Mientras el proyecto de Google esté en modo **Prueba**, solo pueden conectar las cuentas añadidas como usuarios de prueba (hasta 100), y [la conexión caduca a los siete días](https://developers.google.com/identity/protocols/oauth2#expiration). Para que dure, pulsa **Publicar aplicación** en la pantalla de consentimiento.

- **Tareas:** se envían el título, la fecha, la referencia y el responsable.
- **Citas confirmadas:** la hora, el nombre y el correo del cliente. Google le envía la invitación. Es un correo real: no confirmes citas con direcciones de otras personas.
- **Permiso:** solo alcanza a los calendarios que crea LexFlow. Se guarda cifrado en la base de datos; al navegador solo llega uno de una hora.

</details>

<details>
<summary>Activar la lectura con IA (de pago)</summary>

1. En **Edge Functions**, publica `supabase/functions/leer-documento/index.ts` con el nombre `leer-documento` y apaga **Verify JWT with legacy secret**. La base de datos comprueba la sesión y los permisos.
2. Guarda tu clave de la API de Claude como secreto `ANTHROPIC_API_KEY`, con un límite de gasto.
3. Pon `VITE_LECTURA_IA=si` en `.env.local`.
4. Pruébala con los cinco PDF ficticios de [`docs/ejemplos`](docs/ejemplos). [`esperado.json`](docs/ejemplos/esperado.json) dice en qué expediente subir cada uno, qué debe proponer y qué no. Uno lleva una orden oculta para la IA y otro, un plazo en días que no debe calcularse.

El texto del documento y el nombre del cliente se envían a Anthropic. La aplicación lo avisa en pantalla.

**Correos con IA.** Usan la misma clave y comparten el máximo de 20 usos por hora. Aplica la migración `20261229000500_correos.sql`, publica `supabase/functions/escribir-correo/index.ts` con el nombre `escribir-correo`, también con **Verify JWT** apagado, y pon `VITE_CORREO_IA=si`. Sin esa variable, el botón no aparece.

**Resumen del expediente.** También comparte la clave y el máximo por hora. Aplica la migración `20261229000600_puesta_al_dia.sql`, publica `supabase/functions/poner-al-dia/index.ts` con el nombre `poner-al-dia`, con **Verify JWT** apagado, y pon `VITE_PUESTA_IA=si`. Costó entre 0,01 y 0,03 USD por resumen en expedientes cortos. Para repetir la prueba, usa los tres expedientes de [`puesta-al-dia.json`](docs/ejemplos/puesta-al-dia.json), que trae la respuesta esperada de cada uno.

**Recepción en la web pública.** Usa otra clave, con su propio límite de gasto: guárdala como secreto `ANTHROPIC_API_KEY_RECEPCION`. Aplica la migración `20261230000100_recepcion.sql`, publica `supabase/functions/recepcion/index.ts` con el nombre `recepcion`, con **Verify JWT** apagado, y pon `VITE_RECEPCION_IA=si`. La página de Privacidad cambia sola al activarla. Antes, pruébala con los veinte relatos de [`recepcion.json`](docs/ejemplos/recepcion.json), que trae la respuesta esperada de cada uno.

</details>
