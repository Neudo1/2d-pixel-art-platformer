/** Constantes de ajuste do jogo. Altere aqui para mudar a "sensação" dos controles. */

export const TILE = 16;
export const ROWS = 14;
export const VIEW_H = TILE * ROWS;
export const VIEW_W_MIN = 256;
export const VIEW_W_MAX = 520;
export const STEP = 1 / 60;

export const PLAYER = {
  w: 14,
  h: 20,
  walk: 1.5,
  run: 2.6,
  accel: 0.12,
  airAccel: 0.1,
  friction: 0.17,
  jump: 5,
  gravityUp: 0.2,
  gravityCut: 0.55,
  gravityDown: 0.36,
  maxFall: 5,
  coyote: 7,
  buffer: 7,
  hearts: 3,
  invulnerable: 90,
  starTime: 480,
  howlCooldown: 38,
} as const;

export const RULES = {
  lives: 3,
  maxLives: 9,
  coinsPerLife: 50,
} as const;

export const SCORE = {
  coin: 10,
  flower: 500,
  item: 200,
  crate: 20,
  boss: 5000,
  /** Pontos por segundo abaixo do tempo de referência da fase. */
  second: 10,
  heart: 100,
} as const;
