# Auditoría funcional

30/12/2026. Compara LexFlow con la lista de funciones pedida: IA procesal, CRM, archivo, plazos, facturación, contabilidad, RGPD, dictado y automatizaciones. La imagen de referencia no llegó: se ha trabajado con la lista escrita.

**Estado:** lo marcado como «nuevo» está programado y probado en la rama `modulos-despacho`. No está publicado y su migración no se ha aplicado en Supabase.

## Resultado

| Función | Antes | Ahora | Falta |
|---|---|---|---|
| Expedientes con IA | Lectura con citas, resumen, Radar, Contraste | Igual | Nada urgente |
| Clasificación procesal | No había | **Nuevo:** procedimiento, número, orden y NIG según los documentos leídos, con salto a la frase. Son reglas, sin IA. Si no consta, lo dice | Más tipos de procedimiento |
| CRM y clientes | Fichas, conflictos de intereses, ficha de llamada, consultas de la web | **Nuevo:** descarga de los datos de un cliente | Alta de usuarios desde la aplicación |
| Archivo | Subida, búsqueda, lectura de PDF con texto | **Nuevo:** tipo propuesto por el nombre, aviso de posible duplicado y filtro por tipo con recuento | Word y versiones de un documento |
| OCR | No | No | Ver «Pendiente» |
| Plazos y avisos | Alertas por color, Agenda, Google Calendar, descarga | **Nuevo:** la descarga lleva una alarma a las 9:00 del día anterior. Cada calendario decide si la respeta | Avisos por correo o móvil |
| Control horario | No | **Nuevo:** horas a mano o con cronómetro, con precio y si se cobran | Informe por persona |
| Facturación | No | **Nuevo:** minuta proforma con todo lo pendiente de un expediente, IVA, IRPF y suplidos; cobrar, anular e imprimir | Factura legal |
| Contabilidad y rentabilidad | No | **Nuevo:** pendiente, por cobrar, cobrado, resultado y euros por hora de cada expediente | Contabilidad completa: no se recomienda |
| Correo | Se abre preparado en Gmail, Outlook, Yahoo o el equipo; redacción con IA | Igual | Recibir correo y enviarlo desde LexFlow |
| Dictado | No | **Nuevo:** al anotar y al redactar, donde el navegador lo permite | Probar con un micrófono real |
| Escritos | Plantillas y correos con IA | Igual, ahora con dictado | Rellenar escritos con IA (IA-3) |
| RGPD, permisos y trazabilidad | Aislamiento entre despachos | **Nuevo:** primer permiso por rol, autor visible en la cronología, privacidad al día | Permisos por expediente, plazos de conservación y registro de accesos |

## Cómo se conectan los módulos

- Las horas y los gastos cuelgan del expediente, que ya tiene el cliente: nada se escribe dos veces.
- La minuta reúne lo pendiente sola. Lo que entra en una no puede entrar en otra; al anularla vuelve a pendiente.
- La rentabilidad se calcula al mostrarla y no se guarda.
- El procedimiento sale de los documentos ya leídos y enlaza con la pantalla de lectura.

## Decisiones

- **Minuta, no factura.** Una factura legal tiene requisitos de numeración, registro y verificación (VeriFactu) que no se han abordado. La pantalla y el papel dicen «Proforma sin valor de factura».
- **Los importes los calcula la base de datos.** La orden de emitir lleva el total que se vio en pantalla. Si alguien ha añadido horas mientras tanto, no se emite.
- **Permisos por rol.** Cada abogado ve y borra solo sus horas y gastos. Las minutas son de socios y administración. Lo decide la base de datos, no la pantalla.
- **Si el módulo falla, el expediente sigue funcionando.** Se carga aparte.

## Pendiente, con el motivo

| Qué | Por qué no se ha hecho |
|---|---|
| Cálculo de plazos procesales | Lo prohíben las reglas del proyecto, por riesgo profesional |
| OCR de escaneados | El texto reconocido puede tener errores, y toda cita se comprueba contra él. Exige otra dependencia y avisar de que la cita es sobre texto reconocido |
| Avisos por correo, SMS o WhatsApp | Necesitan contratar un proveedor y enviar datos fuera. No se simulan |
| Enviar y recibir correo | Exige permisos de Gmail y Microsoft que hay que verificar |
| LexNET y firma | Sin acceso para probarlos |
| Factura legal y contabilidad completa | Mejor exportar a un programa homologado o a la gestoría |

## Comprobado

- 373 pruebas (ya unida con `mejora-interfaz`), tipos, lint y build. Incluyen dos despachos, tres roles y redondeos incómodos: el total de pantalla coincide con el de la base de datos.
- `break-ui` pasado a las pantallas nuevas (30/12/2026): ocho fallos encontrados y corregidos. Los datos quedan en `scripts/peor-caso/`.
- Copia y restauración ensayadas con las tablas nuevas, con huellas idénticas.
- Recorrido en una réplica local a 320 y 1280 px: anotar, emitir, cobrar, rol de abogado, cronómetro y concepto de 270 letras sin espacios.

**Sin comprobar:** dictado con voz real (solo con un reconocimiento imitado), alarma en cada calendario, impresión en papel, móvil real y la base de datos publicada.

## Para publicarlo

1. Hecho: unida con `mejora-interfaz` el 30/12/2026. Falta llevarla a `main`.
2. Hacer una copia y aplicar `supabase/migrations/20261230000000_economia.sql`. Sin ella, la web funciona y esta parte avisa de que falta.
3. Ejecutar `supabase/tests/aislamiento-real.sql`.

La base publicada empezará sin horas: las de ejemplo solo se cargan en una instalación nueva.
