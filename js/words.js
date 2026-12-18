// Banco de palabras y frases. Cada categoría tiene un nombre, un ícono y su lista.
// Las tildes se muestran en pantalla, pero al adivinar "A" también se descubre "Á".
export const CATEGORIES = [
  {
    id: 'animales', name: 'Animales', icon: '🐾',
    list: [
      'Elefante', 'Jirafa', 'Hipopótamo', 'Cocodrilo', 'Mariposa', 'Murciélago', 'Pingüino', 'Tiburón', 'Delfín',
      'Camaleón', 'Rinoceronte', 'Canguro', 'Ornitorrinco', 'Armadillo', 'Colibrí', 'Tucán', 'Guacamaya', 'Perezoso',
      'Puercoespín', 'Lagartija', 'Escarabajo', 'Hormiga', 'Caballo de mar', 'Oso hormiguero', 'Pulpo', 'Medusa',
      'Búho', 'Flamenco', 'Ardilla', 'Tortuga marina', 'Mapache', 'Jaguar', 'León marino', 'Ballena azul',
    ],
  },
  {
    id: 'paises', name: 'Países y ciudades', icon: '🌎',
    list: [
      'Costa Rica', 'Argentina', 'Venezuela', 'Guatemala', 'Nicaragua', 'Colombia', 'Ecuador', 'Uruguay', 'Paraguay',
      'Honduras', 'El Salvador', 'Panamá', 'México', 'España', 'Portugal', 'Japón', 'Australia', 'Nueva Zelanda',
      'Madagascar', 'Marruecos', 'Egipto', 'Tailandia', 'Noruega', 'Buenos Aires', 'Ciudad de México', 'Barcelona',
      'Nueva York', 'Río de Janeiro', 'Tokio', 'Londres', 'París', 'Estambul', 'Machu Picchu', 'Cartagena de Indias',
    ],
  },
  {
    id: 'comida', name: 'Comida', icon: '🍕',
    list: [
      'Gallo pinto', 'Arroz con pollo', 'Empanadas', 'Tamales', 'Ceviche', 'Guacamole', 'Tacos al pastor', 'Paella',
      'Chocolate caliente', 'Pan con queso', 'Hamburguesa', 'Espagueti', 'Lasaña', 'Pizza hawaiana', 'Tres leches',
      'Arepas', 'Pupusas', 'Churros', 'Helado de vainilla', 'Sopa de mondongo', 'Plátano maduro', 'Patacones',
      'Café con leche', 'Ensalada de frutas', 'Queso fundido', 'Pastel de zanahoria', 'Agua de pipa', 'Chifrijo',
      'Galletas de avena', 'Mantequilla de maní', 'Sushi', 'Palomitas de maíz',
    ],
  },
  {
    id: 'objetos', name: 'Objetos de la casa', icon: '🏠',
    list: [
      'Refrigeradora', 'Licuadora', 'Microondas', 'Lavadora', 'Almohada', 'Sacacorchos', 'Escoba', 'Cortina',
      'Ventilador', 'Televisor', 'Control remoto', 'Cepillo de dientes', 'Tostadora', 'Sartén', 'Cuchara',
      'Paraguas', 'Despertador', 'Alfombra', 'Lámpara', 'Sillón reclinable', 'Plancha', 'Tijeras', 'Destornillador',
      'Cafetera', 'Espejo', 'Mesa de noche', 'Basurero', 'Florero', 'Calcetines', 'Llavero',
    ],
  },
  {
    id: 'profesiones', name: 'Profesiones', icon: '👩‍🚒',
    list: [
      'Bombero', 'Astronauta', 'Veterinaria', 'Carpintero', 'Arquitecta', 'Panadero', 'Fotógrafo', 'Periodista',
      'Electricista', 'Enfermera', 'Odontólogo', 'Programadora', 'Piloto de avión', 'Cocinero', 'Jardinero',
      'Abogada', 'Maestro de escuela', 'Futbolista', 'Mecánico', 'Policía', 'Bailarina', 'Científico', 'Cartero',
      'Peluquera', 'Salvavidas',
    ],
  },
  {
    id: 'deportes', name: 'Deportes y juegos', icon: '⚽',
    list: [
      'Fútbol', 'Baloncesto', 'Voleibol de playa', 'Natación', 'Ciclismo', 'Atletismo', 'Ajedrez', 'Béisbol',
      'Tenis de mesa', 'Surf', 'Boxeo', 'Patinaje sobre hielo', 'Esquí', 'Gimnasia', 'Escalada', 'Karate',
      'Juego de damas', 'Rayuela', 'Escondido', 'Rompecabezas', 'Lotería', 'Dominó', 'Golf', 'Maratón',
      'Penal', 'Fuera de juego', 'Medalla de oro', 'Copa del mundo',
    ],
  },
  {
    id: 'frases', name: 'Refranes y frases', icon: '💬',
    list: [
      'Más vale tarde que nunca',
      'A caballo regalado no se le mira el diente',
      'Camarón que se duerme se lo lleva la corriente',
      'No hay mal que por bien no venga',
      'Perro que ladra no muerde',
      'Al mal tiempo buena cara',
      'En boca cerrada no entran moscas',
      'Dime con quién andas y te diré quién eres',
      'Más vale pájaro en mano que cien volando',
      'El que madruga Dios lo ayuda',
      'Ojos que no ven corazón que no siente',
      'Del dicho al hecho hay mucho trecho',
      'Cría cuervos y te sacarán los ojos',
      'Agua que no has de beber déjala correr',
      'No por mucho madrugar amanece más temprano',
      'Hablando del rey de Roma',
      'Cada loco con su tema',
      'Pura vida',
      'Echar agua al mar',
      'Estar en las nubes',
      'Tomar el pelo',
      'Costar un ojo de la cara',
      'Ser pan comido',
      'Meter la pata',
      'Buscarle tres pies al gato',
      'Quien ríe de último ríe mejor',
    ],
  },
  {
    id: 'naturaleza', name: 'Naturaleza', icon: '🌋',
    list: [
      'Volcán Arenal', 'Catarata', 'Arcoíris', 'Relámpago', 'Huracán', 'Terremoto', 'Bosque nuboso', 'Manglar',
      'Cordillera', 'Desierto', 'Glaciar', 'Estrella fugaz', 'Luna llena', 'Eclipse solar', 'Amanecer',
      'Girasol', 'Orquídea', 'Palmera', 'Cascada', 'Río Amazonas', 'Selva tropical', 'Aurora boreal', 'Arrecife de coral',
      'Lluvia de meteoros', 'Vía Láctea',
    ],
  },
];

// Normaliza una letra para comparar: quita tildes y diéresis, pero respeta la Ñ.
export function norm(ch) {
  const up = ch.toUpperCase();
  if (up === 'Ñ') return 'Ñ';
  return up.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
export const ALPHABET = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('');
export const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);
export function isLetter(ch) { return ALPHABET.includes(norm(ch)); }
// Compara dos frases ignorando tildes, mayúsculas, signos y espacios de más.
export function sameText(a, b) {
  const clean = (s) => [...String(s)].map(norm).filter((c) => ALPHABET.includes(c) || c === ' ').join('').replace(/\s+/g, ' ').trim();
  return clean(a) === clean(b);
}
