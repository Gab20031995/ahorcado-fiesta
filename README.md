# 🪢 Ahorcado Fiesta

https://gab20031995.github.io/ahorcado-fiesta/

Ahorcado por turnos para jugar en grupo: la **pantalla grande** (TV, proyector o laptop) muestra el tablero y cada jugador usa **su teléfono como control**. Hasta **4 jugadores**. Todo corre en el navegador, sin instalar nada.

## Cómo jugar

1. Abre la página del juego en la computadora conectada al proyector o TV.
2. Cada jugador escanea el **código QR** con su teléfono (o entra a la dirección que aparece y escribe el código de sala de 4 letras).
3. Escribe tu nombre y toca **Unirme**. El jugador 1 es el líder: elige la categoría, el número de rondas y el tiempo por turno, y toca **¡Empezar!** (también se puede desde la pantalla).

### Reglas
- El juego elige al azar una **palabra o frase** de la categoría.
- En tu turno eliges una letra en tu teléfono:
  - **Si la letra está**, se descubre en el tablero, sumas puntos y **sigues en turno**.
  - **Si no está**, se dibuja una parte del ahorcado y **pasa el turno al siguiente jugador**.
- Si se acaba el tiempo del turno, pasa al siguiente jugador (sin error).
- En tu turno también puedes tocar **💡 Resolver la frase** y escribirla completa. Si fallas, cuenta como error y pierdes el turno.
- Al llegar a **7 errores** el muñeco queda ahorcado y nadie gana la ronda.
- Las tildes no importan: al elegir **A** también se descubre **Á**. La **Ñ** es una letra aparte.

### Puntos
| Jugada | Puntos |
|---|---|
| Consonante correcta | 10 por cada vez que aparece |
| Vocal correcta | 5 por cada vez que aparece |
| Completar la palabra con la última letra | +30 |
| Resolver la frase | 30 + 10 por cada letra que faltaba |

Gana quien tenga más puntos al terminar todas las rondas.

### Categorías
Animales · Países y ciudades · Comida · Objetos de la casa · Profesiones · Deportes y juegos · Refranes y frases · Naturaleza · o 🎲 Todas mezcladas. Puedes agregar más en `js/words.js`.

### Sin teléfono
En la sala, abre "¿Sin teléfono? Jugar en esta pantalla" y agrega jugadores locales. En su turno escriben la letra con el teclado (o la tocan en pantalla) y con **Enter** pueden resolver.

## Cómo funciona

- Sitio 100 % estático (HTML + JavaScript), ideal para **GitHub Pages**.
- Teléfono ↔ pantalla por **WebRTC** usando [PeerJS](https://peerjs.com/) y su servidor público gratuito de señalización.
- Funciona mejor con todos en la misma red Wi-Fi, aunque también sirve por datos móviles.

## Desarrollo local

```bash
python3 -m http.server 8080
# abre http://localhost:8080
```

Para probar sin internet puedes correr tu propio PeerServer (`npx peerjs --port 9000`) y abrir `http://localhost:8080/?afpeer=localhost:9000`.

Librerías incluidas en `lib/` (licencia MIT): PeerJS 1.5.5, qrcode-generator.
