# Horizonte Cero

Shooter 3D por oleadas para el navegador, sobre una plataforma que cae hacia un agujero negro. Hecho con JavaScript y WebGL2 puros: sin motor de juegos, sin librerías y sin archivos de imagen o sonido.

**[▶ Jugar ahora](https://horizonte-cero.netlify.app/)** (computador con teclado y ratón, o celular acostado)

![Menú del juego frente al agujero negro](capturas/menu.jpg)

## Qué tiene

- 15 oleadas y un modo infinito, con una arena que se transforma entre rondas
- 9 tipos de enemigos y 3 jefes de tres fases
- 6 armas con disparo alterno
- 36 mejoras y 7 sinergias para armar cada partida
- Cooperativo en línea de 2 a 4 jugadores, con salas por código
- Lobby con portales: ahí se junta la sala, prueban armas con muñecos y ven los trofeos de cada uno. También se puede entrar solo
- La Fundición, misión de 6 a 8 minutos: enciendes tres válvulas, defiendes el núcleo mientras carga y vences a El Fundidor, un jefe con armadura que solo se ablanda si pisa el piso ardiente
- Premios de La Fundición, solo de apariencia: color metal fundido, estela de brasas y título junto al nombre
- El Asalto, misión corta: abres a bala tres cajas fuertes, llevas cada núcleo al montacargas (el que carga corre más lento y lo persiguen; se puede lanzar a un compañero) y escapas con el botín por un túnel con cuatro puertas antes de que se acabe el tiempo
- El Guardián, jefe de El Asalto: persigue el botín por el túnel, su escudo para las balas de frente y el punto débil está en la espalda. Si sigue en pie, tranca la salida
- Premios de El Asalto, solo de apariencia: color sirena, estela de oro y título Cerebro. Se usa una estela y un título a la vez
- Todos contra todos, de 2 a 4 jugadores: gana el primero que llegue a 10 eliminaciones, o quien vaya ganando a los 5 minutos. Las armas buenas y la vida se recogen en la arena, y cada quien vuelve a los pocos segundos de caer. Tiene su propio logro y el título Campeón
- Reto del día: las mismas oleadas y cartas para todos, con su propia tabla y un texto para retar a los amigos
- Controles táctiles para celular y tableta, con ayuda para apuntar opcional
- 15 logros que desbloquean colores para las armas
- Código de reto: con el mismo código y dificultad salen las mismas oleadas
- Tabla de récords en línea para cada dificultad y cada reto, además de los propios de cada navegador

| Combate | Mejoras |
|---|---|
| ![Combate contra varios enemigos](capturas/pelea.jpg) | ![Cartas para elegir una mejora](capturas/mejoras.jpg) |

![El Coloso, primer jefe](capturas/coloso.jpg)

## Cooperativo

![Un compañero en la arena](capturas/cooperativo.jpg)

Se juega desde el mismo [enlace del juego](https://horizonte-cero.netlify.app/). Las salas usan un servidor gratis que se duerme si nadie juega, así que crear la primera puede tardar cerca de un minuto.

Uno crea la sala con **Con amigos** y pasa el código de 4 letras o el enlace. Todos aparecen en el lobby, y cuando están juntos en el mismo portal empieza la partida. Si alguien se quedó quieto, el anfitrión puede empezar sin esperar. Entre más jugadores, más enemigos y jefes más resistentes. Si alguien cae, revive cuando un compañero se queda tres segundos a su lado; la partida termina si caen todos. Cada quien elige sus propias mejoras.

La partida corre en el computador de quien crea la sala, y `servidor.js` solo pasa los mensajes. Cada jugador calcula su movimiento, sus disparos y el daño que recibe, así que el control responde al instante aunque haya retraso. Por eso mismo es para jugar entre amigos: no tiene protección contra trampas.

## Controles

| Acción | Tecla |
|---|---|
| Moverse | W A S D |
| Apuntar y disparar | Ratón, clic izquierdo |
| Disparo alterno | Clic derecho |
| Saltar (dos veces) | Espacio |
| Impulso | Shift |
| Singularidad | E |
| Sobrecarga | Q |
| Cambiar de arma | 1 a 6, o la rueda |
| Usar (en el lobby) | F |
| Lanzar el núcleo o el botín (en El Asalto) | F |

## Lo técnico

- **Gráficos:** motor propio en WebGL2 con dibujo por instancias, sombras, reflejos en el piso, brillo HDR y FXAA.
- **Agujero negro:** un sombreador calcula cómo se curva la luz a su alrededor; el disco se anima en vivo.
- **Sonido:** música y efectos sintetizados con Web Audio. La música cambia según la intensidad del combate.
- **Enemigos:** buscan camino con un mapa de flujo que se recalcula mientras te mueves.
- **Rendimiento:** la resolución se ajusta sola. Corre a unos 60 cuadros por segundo en gráficos integrados Intel UHD 630.

| Archivo | Contenido |
|---|---|
| `js/render.js` | Motor gráfico y sombreadores |
| `js/audio.js` | Música y efectos |
| `js/world.js` | Arena, choques y rutas |
| `js/combat.js` | Daño, proyectiles y explosiones |
| `js/player.js` | Movimiento, armas y habilidades |
| `js/foes.js`, `js/bosses.js` | Enemigos y jefes |
| `js/data.js` | Armas, enemigos y mejoras |
| `js/net.js` | Cooperativo: salas y sincronización |
| `js/lobby.js` | Lobby, portales, muñecos de práctica y trofeos |
| `js/mision.js` | Misión La Fundición y lo que comparten las misiones |
| `js/asalto.js` | Misión El Asalto y su jefe, El Guardián |
| `js/duelo.js` | Todos contra todos: arena, puntos y reapariciones |
| `js/tactil.js` | Controles para celular y tableta |
| `js/logros.js` | Logros y colores de las armas |
| `js/records.js`, `supabase.sql` | Récords en línea, guardados en Supabase |
| `servidor.js` | Entrega el juego y conecta las salas, sin librerías |
| `js/ui.js`, `js/game.js` | Menús, oleadas y ciclo principal |
| `pruebas/` | Robot que juega solo para buscar errores, y script para juntar todo en un archivo |

## Cómo ejecutarlo

Para jugar solo, descarga el proyecto y abre `index.html`. No hay que instalar nada.

Para el cooperativo hace falta [Node.js](https://nodejs.org) 20 o superior:

```
node servidor.js
```

Abre http://localhost:8080. Con `node servidor.js --red` también pueden entrar otros equipos de la misma red.

Para ponerlo en internet, `render.yaml` ya trae la configuración de Render (New, Blueprint, elegir este repositorio). Si el juego se abre desde otro sitio, la dirección del servidor va en `CASA`, en `js/net.js`.

Pruebas del servidor: `node pruebas/servidor.mjs`

Para generar la versión de un solo archivo en `publicar/`:

```
python pruebas/armar.py
```

## Cómo se hizo

Proyecto de [samuel2552v](https://github.com/samuel2552v), desarrollado con Claude Code: la idea nació como un reto para ver hasta dónde llegaba la IA, y el código lo escribió Claude.

## In English

Wave-based 3D shooter for the browser, written in plain JavaScript and WebGL2 with no engine, libraries or asset files. It features a custom renderer, a ray-traced black hole, synthesized adaptive music, nine enemy types, three bosses, 36 upgrades and online co-op for 2 to 4 players. Built with Claude Code. [Play it here](https://horizonte-cero.netlify.app/).
