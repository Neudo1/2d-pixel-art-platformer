import { ROWS, TILE } from "../config";
import { Tile, type Body, type EnemyType } from "../types";
import { isSolid, moveX, moveY, tileAt } from "./physics";
import type { World } from "./world";

export interface Enemy extends Body {
  type: EnemyType;
  dir: 1 | -1;
  t: number;
  /** Estado interno do comportamento (0 = repouso). */
  state: number;
  baseX: number;
  baseY: number;
  /** Quadros desde a derrota (0 = vivo). */
  dead: number;
}

interface EnemySpec {
  w: number;
  h: number;
  score: number;
  /** Pode ser derrotado com um pulo na cabeça? */
  stompable: boolean;
  /** Pode ser derrotado pelo uivo? */
  howlable: boolean;
  update: (e: Enemy, world: World) => void;
}

const GRAVITY = 0.3;

function fall(e: Enemy, world: World) {
  e.vy = Math.min(e.vy + GRAVITY, 5);
  moveY(world.level, e, e.vy);
}

/** Há chão logo à frente dos pés? */
function groundAhead(e: Enemy, world: World) {
  const x = e.dir > 0 ? e.x + e.w + 1 : e.x - 1;
  const t = tileAt(world.level, Math.floor(x / TILE), Math.floor((e.y + e.h + 2) / TILE));
  return isSolid(t) || t === Tile.OneWay;
}

function spikeAhead(e: Enemy, world: World) {
  const x = e.dir > 0 ? e.x + e.w + 1 : e.x - 1;
  return tileAt(world.level, Math.floor(x / TILE), Math.floor((e.y + e.h - 2) / TILE)) === Tile.Spike;
}

function patrol(e: Enemy, world: World, speed: number) {
  fall(e, world);
  if (!e.onGround) return;
  const blocked = moveX(world.level, e, e.dir * speed);
  if (blocked || !groundAhead(e, world) || spikeAhead(e, world)) e.dir = -e.dir as 1 | -1;
}

const facePlayer = (e: Enemy, world: World): 1 | -1 =>
  world.player.x + world.player.w / 2 < e.x + e.w / 2 ? -1 : 1;

/** Saúva: patrulha e dá meia-volta em paredes e beiradas. */
function formiga(e: Enemy, world: World) {
  patrol(e, world, 0.5);
}

/** Sapo: espera, encara o jogador e salta na direção dele. */
function sapo(e: Enemy, world: World) {
  fall(e, world);
  if (!e.onGround) {
    if (moveX(world.level, e, e.vx)) e.vx = 0;
    e.t = 0;
    return;
  }
  e.dir = facePlayer(e, world);
  e.vx = 0;
  if (e.t > 70) {
    const landing = e.x + e.w / 2 + e.dir * 40;
    // Só avança se houver chão no ponto de pouso; senão pula no lugar.
    let safe = false;
    for (let r = Math.floor(e.y / TILE); r < ROWS; r++) {
      const t = tileAt(world.level, Math.floor(landing / TILE), r);
      if (t === Tile.Spike || t === Tile.Liquid) break;
      if (isSolid(t)) {
        safe = true;
        break;
      }
    }
    e.vy = -4;
    e.vx = safe ? e.dir * 1.4 : 0;
    e.t = 0;
  }
}

/** Marimbondo: ronda no ar e mergulha quando o jogador passa embaixo. */
function vespa(e: Enemy, world: World) {
  const p = world.player;
  if (e.state === 0) {
    const nx = e.baseX + Math.sin(e.t * 0.02) * 40;
    e.dir = nx > e.x ? 1 : -1;
    e.x = nx;
    e.y = e.baseY + Math.sin(e.t * 0.09) * 5;
    if (e.t > 60 && Math.abs(p.x - e.x) < 56 && p.y > e.y + 10) {
      e.state = 1;
      e.t = 0;
    }
  } else if (e.state === 1) {
    e.dir = facePlayer(e, world);
    e.x += e.t % 4 < 2 ? 1 : -1;
    if (e.t > 28) {
      e.state = 2;
      e.t = 0;
      e.vx = Math.max(-1.6, Math.min(1.6, (p.x - e.x) / 34));
      e.vy = 2.3;
    }
  } else if (e.state === 2) {
    e.x += e.vx;
    e.y += e.vy;
    e.vy -= 0.05;
    if (e.t > 88 || e.y < e.baseY) {
      e.state = 0;
      e.baseX = e.x;
      e.y = e.baseY;
      e.t = 0;
    }
  }
}

/** Ouriço: anda devagar e investe quando vê o jogador na mesma altura. */
function ourico(e: Enemy, world: World) {
  const p = world.player;
  const level = Math.abs(p.y + p.h - (e.y + e.h)) < 20;
  if (e.state === 0) {
    patrol(e, world, 0.35);
    if (e.t > 50 && level && Math.abs(p.x - e.x) < 88) {
      e.state = 1;
      e.t = 0;
      e.dir = facePlayer(e, world);
    }
  } else if (e.state === 1) {
    fall(e, world);
    if (e.t > 26) {
      e.state = 2;
      e.t = 0;
    }
  } else {
    const before = e.dir;
    patrol(e, world, 1.8);
    if (e.t > 60 || before !== e.dir) {
      e.state = 0;
      e.t = -30;
    }
  }
}

/** Cuspideira: planta fixa que atira sementes em arco. */
function planta(e: Enemy, world: World) {
  fall(e, world);
  const p = world.player;
  e.dir = facePlayer(e, world);
  const dist = Math.abs(p.x - e.x);
  if (dist > 180) e.t = Math.min(e.t, 50);
  e.state = e.t > 80 ? 1 : 0;
  if (e.t === 98) {
    const flight = 50;
    world.shoot({
      kind: "semente",
      x: e.x + e.w / 2 - 3 + e.dir * 6,
      y: e.y + 2,
      w: 6,
      h: 6,
      vx: Math.max(-2.2, Math.min(2.2, (p.x - e.x) / flight)),
      vy: -2.6,
      gravity: 0.1,
      life: 200,
    });
    world.sound("spit");
  }
  if (e.t > 112) e.t = 0;
}

/** Morcego: dorme pendurado e desce em ondas sobre quem se aproxima. */
function morcego(e: Enemy, world: World) {
  const p = world.player;
  if (e.state === 0) {
    if (Math.abs(p.x - e.x) < 76) {
      e.state = 1;
      e.t = 0;
      e.dir = facePlayer(e, world);
    }
  } else if (e.state === 1) {
    e.y += 1.6;
    e.x += e.dir * 0.5;
    if (e.t > 34 || e.y > p.y - 6) {
      e.state = 2;
      e.t = 0;
      e.baseY = e.y;
      e.dir = facePlayer(e, world);
    }
  } else {
    e.x += e.dir * 1.15;
    e.baseY += Math.sign(p.y - 6 - e.baseY) * 0.12;
    e.y = e.baseY + Math.sin(e.t * 0.1) * 12;
    if (e.t > 130) {
      e.t = 0;
      e.dir = facePlayer(e, world);
    }
  }
}

/** Brasa: salta da lava em intervalos fixos. Não pode ser derrotada. */
function brasa(e: Enemy) {
  const cycle = (e.t + Math.floor(e.baseX)) % 150;
  const air = 78;
  if (cycle < air) {
    const k = cycle / air;
    e.y = e.baseY + 8 - Math.sin(k * Math.PI) * 104;
    e.state = 1;
    e.dir = k < 0.5 ? 1 : -1;
  } else {
    e.y = e.baseY + 40;
    e.state = 0;
  }
}

export const ENEMY_SPECS: Record<EnemyType, EnemySpec> = {
  formiga: { w: 16, h: 10, score: 100, stompable: true, howlable: true, update: formiga },
  sapo: { w: 14, h: 11, score: 150, stompable: true, howlable: true, update: sapo },
  vespa: { w: 14, h: 11, score: 200, stompable: true, howlable: true, update: vespa },
  ourico: { w: 16, h: 11, score: 200, stompable: false, howlable: true, update: ourico },
  planta: { w: 12, h: 16, score: 150, stompable: true, howlable: true, update: planta },
  morcego: { w: 12, h: 9, score: 200, stompable: true, howlable: true, update: morcego },
  brasa: { w: 10, h: 12, score: 0, stompable: false, howlable: false, update: brasa },
};

export function createEnemy(type: EnemyType, x: number, y: number): Enemy {
  const { w, h } = ENEMY_SPECS[type];
  const hangs = type === "morcego";
  const ex = x + (TILE - w) / 2;
  const ey = hangs ? y : y + TILE - h;
  return {
    type,
    x: ex,
    y: ey,
    w,
    h,
    vx: 0,
    vy: 0,
    onGround: false,
    dir: -1,
    t: 0,
    state: 0,
    baseX: ex,
    baseY: ey,
    dead: 0,
  };
}

export function updateEnemy(e: Enemy, world: World) {
  if (e.dead > 0) {
    e.dead++;
    e.vy += 0.25;
    e.x += e.vx;
    e.y += e.vy;
    return;
  }
  e.t++;
  ENEMY_SPECS[e.type].update(e, world);
}
