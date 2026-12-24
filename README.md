# Horizonte Cero

Shooter 3D por oleadas para el navegador, sobre una plataforma que cae hacia un agujero negro. Hecho con JavaScript y WebGL2 puros: sin motor de juegos, sin librerías y sin archivos de imagen o sonido.

**[▶ Jugar ahora](https://horizonte-cero.netlify.app/)** (computador con teclado y ratón, en Chrome o Edge)

![Menú del juego frente al agujero negro](capturas/menu.jpg)

## Qué tiene

- 15 oleadas y un modo infinito, con una arena que se transforma entre rondas
- 9 tipos de enemigos y 3 jefes de tres fases
- 6 armas con disparo alterno
- 36 mejoras y 7 sinergias para armar cada partida
- Código de reto: con el mismo código y dificultad salen las mismas oleadas
- Tabla de récords guardada en el navegador

| Combate | Mejoras |
|---|---|
| ![Combate contra varios enemigos](capturas/pelea.jpg) | ![Cartas para elegir una mejora](capturas/mejoras.jpg) |

![El Coloso, primer jefe](capturas/coloso.jpg)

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
| `js/ui.js`, `js/game.js` | Menús, oleadas y ciclo principal |
| `pruebas/` | Robot que juega solo para buscar errores, y script para juntar todo en un archivo |

## Cómo ejecutarlo

Descarga el proyecto y abre `index.html`. No hay que instalar nada.

Para generar la versión de un solo archivo en `publicar/`:

```
python pruebas/armar.py
```

## Cómo se hizo

Proyecto de [samuel2552v](https://github.com/samuel2552v), desarrollado con Claude Code: la idea nació como un reto para ver hasta dónde llegaba la IA, y el código lo escribió Claude.

## In English

Wave-based 3D shooter for the browser, written in plain JavaScript and WebGL2 with no engine, libraries or asset files. It features a custom renderer, a ray-traced black hole, synthesized adaptive music, nine enemy types, three bosses and 36 upgrades. Built with Claude Code. [Play it here](https://horizonte-cero.netlify.app/).
