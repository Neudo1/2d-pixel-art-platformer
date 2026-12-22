import { ROWS, TILE } from "../config";
import { Tile, type Body } from "../types";

export interface Grid {
  cols: number;
  grid: Uint8Array;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function tileAt(g: Grid, tx: number, ty: number): number {
  if (tx < 0 || tx >= g.cols) return Tile.Ground;
  if (ty < 0 || ty >= ROWS) return Tile.Empty;
  return g.grid[ty * g.cols + tx];
}

export function isSolid(t: number): boolean {
  return t === Tile.Ground || (t >= Tile.BlockCoin && t <= Tile.Crate);
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

const cell = (v: number) => Math.floor(v / TILE);
const EPS = 0.001;

/** Move no eixo X e para em paredes. Retorna true se bateu. */
export function moveX(g: Grid, b: Body, dx: number): boolean {
  if (dx === 0) return false;
  b.x += dx;
  const tx = dx > 0 ? cell(b.x + b.w - EPS) : cell(b.x);
  const y1 = cell(b.y + b.h - EPS);
  for (let ty = cell(b.y); ty <= y1; ty++) {
    if (isSolid(tileAt(g, tx, ty))) {
      b.x = dx > 0 ? tx * TILE - b.w : (tx + 1) * TILE;
      return true;
    }
  }
  return false;
}

/**
 * Move no eixo Y. Atualiza `onGround` e devolve a coluna/linha do bloco
 * atingido por baixo (cabeçada), se houver.
 */
export function moveY(g: Grid, b: Body, dy: number): { tx: number; ty: number } | null {
  const prevBottom = b.y + b.h;
  b.y += dy;
  b.onGround = false;
  const x0 = cell(b.x);
  const x1 = cell(b.x + b.w - EPS);

  if (dy < 0) {
    const ty = cell(b.y);
    let best = -1;
    let bestOverlap = 0;
    for (let tx = x0; tx <= x1; tx++) {
      if (!isSolid(tileAt(g, tx, ty))) continue;
      const overlap = Math.min(b.x + b.w, (tx + 1) * TILE) - Math.max(b.x, tx * TILE);
      if (overlap > bestOverlap) {
        bestOverlap = overlap;
        best = tx;
      }
    }
    if (best < 0) return null;
    // Correção de quina: um raspão de até 4 px desvia em vez de interromper o pulo.
    if (bestOverlap <= 4) {
      const side = best * TILE + TILE / 2 > b.x + b.w / 2 ? -1 : 1;
      const freeX = side < 0 ? best * TILE - b.w : (best + 1) * TILE;
      const probe = side < 0 ? cell(freeX) : cell(freeX + b.w - EPS);
      if (!isSolid(tileAt(g, probe, ty)) && !isSolid(tileAt(g, probe, ty + 1))) {
        b.x = freeX;
        return null;
      }
    }
    b.y = (ty + 1) * TILE;
    b.vy = 0;
    return { tx: best, ty };
  }

  const ty = cell(b.y + b.h - EPS);
  for (let tx = x0; tx <= x1; tx++) {
    const t = tileAt(g, tx, ty);
    if (isSolid(t) || (t === Tile.OneWay && prevBottom <= ty * TILE + 0.01)) {
      b.y = ty * TILE - b.h;
      b.vy = 0;
      b.onGround = true;
      break;
    }
  }
  return null;
}
