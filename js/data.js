'use strict';
/* Armas, enemigos, mejoras y sinergias */
const COL = { amb: [1, .55, .15], cy: [.25, .75, 1], red: [1, .12, .1], mag: [1, .12, .5], grn: [.2, 1, .45], vio: [.6, .25, 1], wht: [1, .95, .88], ice: [.5, .85, 1], yel: [1, .85, .25] };

const WEAPONS = [
  { id: 'aguja', n: 'AGUJA', alt: 'Disparo cargado', dmg: 26, cd: .16, spread: .003, max: Infinity, kick: .5, col: COL.cy },
  { id: 'enjambre', n: 'ENJAMBRE', alt: 'Granada (20)', dmg: 12, cd: .075, spread: .017, auto: 1, max: 260, start: 180, kick: .26, col: COL.yel },
  { id: 'rompeolas', n: 'ROMPEOLAS', alt: 'Doble cañón (2)', dmg: 11, pel: 11, cd: .72, spread: .068, auto: 1, max: 44, start: 24, kick: 1.7, col: COL.amb },
  { id: 'meteoro', n: 'METEORO', alt: 'Salva guiada (3)', dmg: 115, cd: .78, auto: 1, max: 26, start: 12, kick: 1.5, col: COL.red },
  { id: 'arco', n: 'ARCO', alt: 'Esfera tesla (30)', dmg: 13, cd: .075, auto: 1, max: 260, start: 160, kick: .1, col: COL.ice },
  { id: 'lanza', n: 'LANZA', alt: 'Mira telescópica', dmg: 290, cd: 1.05, auto: 1, max: 20, start: 10, kick: 2.3, col: COL.vio }
];

/* cost = presupuesto que gasta la oleada; w = oleada desde la que aparece */
const FOES = {
  rastrero: { n: 'Rastrero', hp: 46, r: .75, h: 1.1, spd: 7.6, sc: 100, cost: 1, w: 1, wt: 10, dmg: 12, c: [.34, .1, .08] },
  dron: { n: 'Dron', hp: 42, r: .7, h: 1, spd: 7, sc: 120, cost: 1.3, w: 1, wt: 7, fly: 5, dmg: 10, c: [.16, .18, .24] },
  centinela: { n: 'Centinela', hp: 95, r: .7, h: 2.3, spd: 4.6, sc: 200, cost: 2.4, w: 2, wt: 7, dmg: 9, c: [.22, .2, .24] },
  bola: { n: 'Detonador', hp: 32, r: .7, h: 1.3, spd: 9.4, sc: 130, cost: 1.4, w: 3, wt: 5, dmg: 30, c: [.3, .16, .05] },
  mortero: { n: 'Mortero', hp: 130, r: 1, h: 1.7, spd: 2.2, sc: 260, cost: 3, w: 4, wt: 3.5, dmg: 22, c: [.18, .2, .15] },
  bruto: { n: 'Bruto', hp: 360, r: 1.25, h: 3, spd: 3.9, sc: 500, cost: 6, w: 6, wt: 3.5, dmg: 32, c: [.26, .1, .14] },
  vigia: { n: 'Vigía', hp: 70, r: .7, h: 1.4, spd: 5, sc: 280, cost: 3, w: 7, wt: 3.5, fly: 9, dmg: 28, c: [.22, .1, .3] },
  divisor: { n: 'Divisor', hp: 120, r: 1.05, h: 2, spd: 5.4, sc: 220, cost: 3, w: 8, wt: 4, fly: 2.4, dmg: 14, c: [.05, .24, .2] },
  tejedora: { n: 'Tejedora', hp: 120, r: .85, h: 1.8, spd: 4.4, sc: 380, cost: 4, w: 9, wt: 2.4, fly: 6.5, dmg: 0, c: [.26, .24, .1] },
  esquirla: { n: 'Esquirla', hp: 26, r: .5, h: .9, spd: 9, sc: 40, cost: 9, w: 99, wt: 0, fly: 1.8, dmg: 8, c: [.05, .3, .25] },
  coloso: { n: 'EL COLOSO', sub: 'Salta sus ondas. Su núcleo es el punto débil.', boss: 1, hp: 8500, r: 2.6, h: 7.4, spd: 2.6, sc: 6000, dmg: 20, c: [.2, .17, .17] },
  serpiente: { n: 'LA DEVORADORA', sub: 'La cabeza recibe todo el daño. El cuerpo, la mitad.', boss: 1, hp: 21000, r: 1.6, h: 3, spd: 14, sc: 12000, fly: 8, dmg: 20, c: [.07, .19, .2] },
  eclipse: { n: 'EL ECLIPSE', sub: 'Rompe sus escudos orbitales y aléjate cuando te atraiga.', boss: 1, hp: 36000, r: 2.6, h: 5, spd: 4, sc: 25000, fly: 9, dmg: 20, c: [.12, .06, .12] },
  fundidor: { n: 'EL FUNDIDOR', sub: 'Haz que pise el piso rojo para ablandar su armadura', boss: 1, hp: 9000, r: 2, h: 6, spd: 4, sc: 8000, dmg: 26, c: [.15, .13, .13] }
};

const RAR = [{ n: 'COMÚN', c: '#b9c3cf', w: 60 }, { n: 'RARA', c: '#4cc2ff', w: 29 }, { n: 'ÉPICA', c: '#c77dff', w: 9 }, { n: 'LEGENDARIA', c: '#ffb13d', w: 2.4 }];
const UPS = [
  ['dmg', 0, 6, 'Núcleo caliente', '+15 % de daño con todo', '✦'], ['rate', 0, 5, 'Gatillo fácil', '+12 % de cadencia de disparo', '»'], ['hp', 0, 5, 'Blindaje', '+25 de vida máxima y te cura 40', '✚'],
  ['spd', 0, 4, 'Piernas de liebre', '+9 % de velocidad', '➤'], ['crit', 0, 5, 'Ojo clínico', '+10 % de probabilidad de crítico', '◎'], ['ammo', 0, 3, 'Bolsillos hondos', '+35 % de munición máxima y recarga todo', '▥'],
  ['mag', 0, 2, 'Imán', 'Atraes objetos desde más lejos y curan 40 % más', '∪'], ['head', 0, 3, 'Puntería fina', '+35 % de daño en puntos débiles', '⌖'],
  ['burn', 1, 3, 'Balas incendiarias', '20 % de probabilidad de quemar al enemigo', '♨'], ['shock', 1, 3, 'Cable pelado', '14 % de probabilidad de soltar un rayo que salta entre enemigos', 'ϟ'], ['chill', 1, 3, 'Punto de hielo', '18 % de probabilidad de congelar y frenar', '❄'],
  ['pierce', 1, 2, 'Punta de diamante', 'Tus balas atraviesan 1 enemigo más', '⇶'], ['rico', 1, 3, 'Carambola', '30 % de probabilidad de que la bala rebote a otro enemigo', '↯'], ['steal', 1, 3, 'Sanguijuela', 'Cada muerte te cura 2 de vida', '♥'],
  ['dash', 1, 2, 'Tercer aire', '+1 carga de impulso', '⇥'], ['jump', 1, 2, 'Salto de más', '+1 salto en el aire', '⇑'], ['dashd', 1, 3, 'Embestida', 'Tu impulso golpea por 90 de daño', '◣'],
  ['splash', 1, 3, 'Onda expansiva', 'Explosiones +25 % más grandes y fuertes', '✸'], ['sing', 1, 3, 'Horizonte cercano', 'La singularidad se recarga 25 % más rápido y atrae más', '◉'], ['thorn', 1, 2, 'Erizo', 'Al recibir daño sueltas una onda de 90', '✺'],
  ['air', 1, 2, 'Halcón', '+30 % de daño mientras estás en el aire', '⌃'], ['low', 1, 2, 'Acorralado', '+50 % de daño con menos de 40 % de vida', '!'],
  ['boom', 2, 3, 'Reacción en cadena', '30 % de probabilidad de que los enemigos exploten al morir', '✹'], ['blades', 2, 3, 'Cuchillas orbitales', '2 cuchillas giran a tu alrededor', '⚔'], ['drone', 2, 3, 'Dron aliado', 'Un dron dispara por ti', '⌂'], ['regen', 2, 3, 'Nanobots', 'Recuperas 1,5 de vida por segundo', '∞'],
  ['dbl', 2, 3, 'Disparo doble', '20 % de probabilidad de disparar dos veces', '‖'], ['ult', 2, 2, 'Sobrevoltaje', 'La sobrecarga se llena 40 % más rápido y dura 2 s más', '⚡'], ['crith', 2, 2, 'Golpe de gracia', 'Los críticos pegan 75 % más', '☠'], ['exec', 2, 2, 'Verdugo', 'Enemigos con menos de 12 % de vida mueren al instante', '✂'],
  ['rev', 3, 1, 'Segunda oportunidad', 'Al morir revives una vez con toda la vida', '✞'], ['glass', 3, 1, 'Cañón de cristal', 'El doble de daño, la mitad de vida', '◇'], ['time', 3, 1, 'Reflejos', 'Al recibir daño el tiempo se frena 2 s (cada 12 s)', '⧗'], ['storm', 3, 1, 'Ojo de la tormenta', 'Cada 4 s caen rayos sobre 5 enemigos', '☈'], ['fab', 3, 1, 'Fábrica portátil', 'Recuperas munición de todas las armas sin parar', '⚙'], ['nova', 3, 1, 'Supernova', 'La singularidad explota con el triple de daño', '✪']
].map(u => ({ id: u[0], r: u[1], max: u[2], n: u[3], d: u[4], i: u[5] }));
const UP = Object.fromEntries(UPS.map(u => [u.id, u]));
const SYN = [
  ['burn', 'chill', 'Choque térmico', 'Quemar a un congelado lo hace explotar'], ['shock', 'crit', 'Pararrayos', 'Los críticos siempre sueltan un rayo'], ['dashd', 'boom', 'Cometa', 'Tu impulso termina en una explosión'],
  ['blades', 'steal', 'Vampiro orbital', 'Las cuchillas te curan al cortar'], ['drone', 'rate', 'Enjambre aliado', 'Los drones disparan el doble de rápido'], ['air', 'jump', 'Meteorito', 'Al caer desde alto creas una onda de choque'], ['rico', 'pierce', 'Billar', 'Las balas rebotan siempre y dos veces']
].map(s => ({ id: s[0] + s[1], a: s[0], b: s[1], n: s[2], d: s[3] }));

const SECTORS = [
  { n: 'DISCO DE ACRECIÓN', sun: [1.9, 1.15, .62], ambU: [.12, .15, .24], ambD: [.07, .05, .06], acc: [1, .55, .15], acc2: [.25, .75, 1], fog: [.022, .018, .03], disk: [1, .62, .28], neb: [.16, .22, .4] },
  { n: 'ZONA CONGELADA', sun: [.8, 1.35, 1.75], ambU: [.09, .17, .2], ambD: [.05, .06, .08], acc: [.18, .8, 1], acc2: [1, .35, .3], fog: [.01, .025, .035], disk: [.35, .75, 1], neb: [.1, .34, .34] },
  { n: 'HORIZONTE DE SUCESOS', sun: [2, .72, .72], ambU: [.17, .1, .2], ambD: [.09, .03, .05], acc: [1, .16, .22], acc2: [.85, .6, 1], fog: [.035, .01, .02], disk: [1, .3, .24], neb: [.36, .12, .3] }
];
const LAYOUT = w => w % 5 === 0 ? 'altar' : [['orbita', 'orbita', 'trinchera', 'trinchera'], ['corona', 'corona', 'fauces', 'fauces'], ['trinchera', 'orbita', 'corona', 'fauces']][Math.floor((w - 1) / 5) % 3][(w - 1) % 5];
const DIFF = [{ n: 'NORMAL', hp: 1, dmg: .8, sc: 1, bud: 1 }, { n: 'DIFÍCIL', hp: 1.2, dmg: 1.15, sc: 1.5, bud: 1.25 }, { n: 'PESADILLA', hp: 1.45, dmg: 1.6, sc: 2.2, bud: 1.55 }];
const RANKS = [{ n: 'D', at: 0, m: 1 }, { n: 'C', at: 4, m: 1.5 }, { n: 'B', at: 9, m: 2 }, { n: 'A', at: 16, m: 3 }, { n: 'S', at: 26, m: 4 }, { n: 'SS', at: 40, m: 6 }, { n: 'SSS', at: 60, m: 8 }];
