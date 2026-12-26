/** Despacho ficticio de la demostración. Cambia aquí los textos y las cifras de la portada. */
export const DESPACHO = {
  nombre: 'Montalbán Rueda',
  correo: 'consultas@example.com',
}

export const CIFRAS = [
  { valor: 26, sufijo: '', nombre: 'Años de experiencia' },
  { valor: 8, sufijo: '', nombre: 'Áreas de práctica' },
  { valor: 24, sufijo: ' h', nombre: 'Para la primera respuesta' },
]

export const AREAS = [
  { nombre: 'Contratos y reclamaciones', texto: 'Redactamos el acuerdo y, si la otra parte no cumple, reclamamos lo que se le debe.' },
  { nombre: 'Derecho laboral', texto: 'Despidos, sanciones y negociación, tanto para empresas como para trabajadores.' },
  { nombre: 'Herencias y sucesiones', texto: 'Testamentos claros y repartos que la familia pueda aceptar.' },
  { nombre: 'Familia', texto: 'Separaciones, custodia y convenios, con prioridad para los hijos.' },
  { nombre: 'Inmobiliario', texto: 'Compraventas, arrendamientos y conflictos con la propiedad.' },
  { nombre: 'Sociedades', texto: 'Constitución, pactos de socios y operaciones entre empresas.' },
  { nombre: 'Penal económico', texto: 'Defensa y prevención cuando está en juego la empresa o su reputación.' },
  { nombre: 'Arbitraje', texto: 'Una salida reservada cuando conviene evitar los tribunales.' },
]

/** Cada paso se apoya en un objeto de los tribunales atenienses. */
export const PASOS = [
  {
    nombre: 'Le escuchamos sin prisa',
    texto: 'Nos cuenta qué ocurre. Le decimos si podemos ayudarle y quién llevará su asunto.',
    simbolo: 'La clepsidra',
    origen: 'En Atenas, un reloj de agua daba a las dos partes el mismo tiempo para hablar.',
    imagen: '/fotos/clepsidra.webp',
    alt: 'El agua cae de una vasija de barro a otra, como en los relojes de los tribunales atenienses',
  },
  {
    nombre: 'Un plan por escrito',
    texto: 'Recibe las opciones, los plazos y el coste previsto antes de decidir.',
    simbolo: 'La estela',
    origen: 'Las leyes se grababan en piedra y se exponían para que cualquiera pudiera leerlas.',
    imagen: '/fotos/estela.webp',
    alt: 'Una mano se apoya en una estela de mármol con letras griegas grabadas',
  },
  {
    nombre: 'La decisión es suya',
    texto: 'Sabe en todo momento qué ha pasado y qué falta. Nada importante se hace sin su conformidad.',
    simbolo: 'Los votos de bronce',
    origen: 'Cada jurado votaba con dos discos, uno macizo y otro perforado, sin que nadie viera su elección.',
    imagen: '/fotos/votos.webp',
    alt: 'Una palma abierta sostiene dos discos de bronce con los que votaban los jurados',
  },
]
