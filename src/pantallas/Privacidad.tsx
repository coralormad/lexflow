import { useLayoutEffect } from 'react'
import { Link } from 'react-router'
import { DESPACHO } from '../datos/despacho'
import { RECEPCION_ACTIVA } from '../datos/servidor'

/** Debe describir lo que la aplicación hace de verdad: revísalo si cambia qué se guarda, dónde o quién lo ve. */
const APARTADOS = [
  {
    titulo: 'Qué se guarda',
    parrafos: ['Solo lo que usted confirma al final del asistente: el nombre, el correo, el tipo de asunto, sus respuestas, su relato, los documentos que ha marcado y la cita que pide, si la pide. Si cierra antes de enviar, no se guarda nada en el despacho.', 'Si el despacho acepta la consulta, su nombre, su correo y el resumen pasan también a una ficha de cliente y a un expediente.'],
  },
  {
    titulo: 'Para qué y quién lo ve',
    parrafos: [
      'Para enseñar cómo recibe un despacho una consulta. La ve quien entra con la cuenta de demostración, incluidas las personas que evalúan el proyecto.',
      `LexFlow no envía correos por su cuenta, no se usa para publicidad y ${RECEPCION_ACTIVA ? 'ninguna IA lee su consulta si usted no lo pide' : 'ninguna IA lee su consulta'}.`,
    ],
  },
  ...(RECEPCION_ACTIVA ? [{
    titulo: 'Su relato y la IA',
    parrafos: [
      'Solo si marca la casilla «Quiero que la IA lea mi relato», se envían a Anthropic, la empresa que ofrece la IA Claude, su relato, el tema elegido y las respuestas que ha dado hasta ese momento. No se envían su nombre ni su correo, que se piden después, salvo que los escriba en el relato.',
      'Claude propone el tema, preguntas, documentos y señales de urgencia, y usted decide. No da consejo jurídico. Si no marca la casilla, el asistente funciona igual con su guion. LexFlow guarda cuántas veces se usa y su coste, no lo que escribe. Sus contestaciones a esas preguntas y las frases marcadas como urgentes se guardan con la consulta, si la envía.',
    ],
  }] : []),
  {
    titulo: 'Dónde está',
    parrafos: ['La consulta se guarda en Supabase, en servidores de Irlanda. La web se publica con Vercel. Como cualquier proveedor de alojamiento, los dos pueden registrar datos técnicos de la visita, como la dirección IP.'],
  },
  {
    titulo: 'Lectura de documentos con IA',
    parrafos: ['Si está activada y quien usa el despacho pulsa «Leer con IA» en un documento de un expediente, el texto de ese documento y el nombre del cliente se envían a Anthropic, la empresa que ofrece la IA Claude. Claude propone datos para la ficha y una persona decide si los aprueba.', 'Si el despacho acepta su consulta, ese nombre puede ser el suyo. Su relato y sus respuestas no se envían.'],
  },
  {
    titulo: 'Resumen del expediente con IA',
    parrafos: ['Si está activado y quien usa el despacho pulsa «Poner al día con IA», se envían a Anthropic el nombre del cliente y el contenido de ese expediente: ficha, texto de los documentos leídos, cronología con las notas internas, tareas y documentos pedidos. No se envían el NIF, el teléfono ni el correo de su ficha, aunque pueden aparecer dentro de un documento o de una nota. El relato y las respuestas de su consulta no se envían.', 'El resumen se guarda en el expediente y lo ve el equipo del despacho. La IA solo propone: una persona decide qué se añade.'],
  },
  {
    titulo: 'Correos escritos con IA',
    parrafos: ['Si está activado y quien usa el despacho pulsa «Escribir con IA», se envían a Anthropic la indicación que escriba, el texto que ya tenga el correo, que puede incluir el nombre del cliente, y los datos del expediente: título, fase, ficha, documentos pedidos y novedades. No se envían su NIF, su teléfono, su correo, las notas internas, ni el relato y las respuestas de su consulta.', 'La IA solo propone el texto. Una persona lo revisa y lo envía desde su propio correo.'],
  },
  {
    titulo: 'Horas y minutas',
    parrafos: ['El despacho puede anotar horas y gastos en un expediente y reunirlos en una minuta, que guarda una copia del nombre y el NIF del cliente. Cada abogado ve lo que ha anotado; las minutas solo las ven los socios y administración. No se envían a nadie ni a ninguna IA.'],
  },
  {
    titulo: 'Dictado por voz',
    parrafos: ['Si quien usa el despacho pulsa «Dictar», el navegador convierte su voz en texto. Algunos navegadores, como Chrome, envían para ello el audio a su proveedor. LexFlow recibe solo el texto y no guarda el audio.'],
  },
  {
    titulo: 'Google Calendar',
    parrafos: ['Si está activado y quien usa el despacho decide conectar su cuenta, se envían a Google las tareas pendientes: título, fecha, referencia del expediente y responsable. Un título escrito a mano puede mencionar a alguien.', 'Si pide cita y el despacho la confirma con su cuenta conectada, Google recibe también su nombre, su correo y la hora, y le envía una invitación. Su relato y sus respuestas no se envían.', 'LexFlow solo accede a los calendarios que crea. El permiso se guarda cifrado hasta que el despacho se desconecta.'],
  },
  {
    titulo: 'Cuánto tiempo',
    parrafos: ['Las consultas no se borran solas: las elimina a mano quien gestiona la demostración. Si ha enviado un dato real por error, pida que lo borren a la persona que le facilitó este enlace.'],
  },
  {
    titulo: 'En su navegador',
    parrafos: ['No hay cookies de publicidad ni de medición. Se recuerda si ya ha visto el aviso del asistente, hasta que cierra la pestaña. Quien entra con la cuenta del despacho también guarda su sesión, hasta que pulsa Salir, el último precio por hora y el cronómetro de cada expediente. Si conecta Google Calendar, la biblioteca de Google que abre su ventana puede usar sus propias cookies.'],
  },
]

export function Privacidad() {
  useLayoutEffect(() => {
    const anterior = document.title
    document.title = `Privacidad, ${DESPACHO.nombre}`
    window.scrollTo(0, 0)
    return () => { document.title = anterior }
  }, [])

  return (
    <div className="marco min-h-dvh bg-papel py-3">
      <main className="mx-auto w-full max-w-[680px] px-2 py-12 lg:py-20">
        <Link to="/" className="enlace py-1">Volver a la web</Link>
        <h1 className="mt-8 text-[clamp(38px,4vw,54px)] leading-[1.1] tracking-[-0.02em]">Privacidad</h1>
        <p className="mt-6 rounded-bloque bg-crema p-6 text-[17px] leading-relaxed text-marino">
          {DESPACHO.nombre} no existe. Esta web es una demostración: use un nombre y un correo inventados y no cuente un caso real.
        </p>
        {APARTADOS.map((a) => (
          <section key={a.titulo} className="mt-10">
            <h2 className="text-[26px] leading-tight">{a.titulo}</h2>
            {a.parrafos.map((p) => <p key={p} className="mt-3 text-[17px] leading-relaxed">{p}</p>)}
          </section>
        ))}
        <p className="mt-12 border-t border-marino/30 pt-5 text-gris">Esta página explica la demostración. No sirve como política de privacidad de un despacho real.</p>
      </main>
    </div>
  )
}
