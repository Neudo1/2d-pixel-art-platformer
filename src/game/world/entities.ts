import type { ItemType, PlatformSpec } from "../types";

/** Objetos simples do mundo que não têm comportamento próprio complexo. */

export interface Platform extends PlatformSpec {
  baseX: number;
  baseY: number;
  dx: number;
  dy: number;
  /** Quadros desde que uma tábua rachada foi pisada (0 = intacta). */
  timer: number;
  fallen: boolean;
}

export interface Item {
  type: ItemType;
  x: number;
  y: number;
  w: number;
  h: number;
  vy: number;
  /** Índice da flor na fase (0 a 2) ou -1. */
  flower: number;
  /** Quadros até poder ser coletado, depois de sair de um bloco. */
  rising: number;
  taken: boolean;
}

export interface Projectile {
  kind: "semente" | "fogo";
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
}

export interface Wave {
  x: number;
  y: number;
  w: number;
  h: number;
  dir: 1 | -1;
  life: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  life: number;
  max: number;
  size: number;
  color: string;
}

export interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
}

export function createPlatform(spec: PlatformSpec): Platform {
  return { ...spec, baseX: spec.x, baseY: spec.y, dx: 0, dy: 0, timer: 0, fallen: false };
}

const CRUMBLE_DELAY = 32;
const CRUMBLE_RESPAWN = 200;

export function updatePlatform(p: Platform, time: number) {
  const px = p.x;
  const py = p.y;
  if (p.kind === "mover") {
    const k = (1 - Math.cos((time / p.period) * Math.PI * 2)) / 2;
    p.x = p.baseX + p.ax * k;
    p.y = p.baseY + p.ay * k;
  } else if (p.timer > 0) {
    p.timer++;
    if (p.timer > CRUMBLE_DELAY) {
      p.fallen = true;
      p.y += Math.min((p.timer - CRUMBLE_DELAY) * 0.25, 5);
    }
    if (p.timer > CRUMBLE_RESPAWN) {
      p.timer = 0;
      p.fallen = false;
      p.y = p.baseY;
    }
  }
  p.dx = p.x - px;
  p.dy = p.y - py;
}
