import { ROWS, TILE, VIEW_H } from "../config";
import { Tile, type LevelData, type ThemeId } from "../types";
import { tileAt } from "../world/physics";
import { blob, rng } from "./backgrounds";
import { makeCanvas } from "./sprites";
import { THEMES, type Theme } from "./themes";

type Ctx = CanvasRenderingContext2D;
const INK = "#1d1014";

function px(ctx: Ctx, color: string, x: number, y: number, w = 1, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function drawSoil(ctx: Ctx, th: Theme, theme: ThemeId, x: number, y: number, depth: number, r: () => number) {
  px(ctx, th.soil, x, y, TILE, TILE);
  if (theme === "gruta" || theme === "serra") {
    // Rocha em blocos irregulares.
    px(ctx, th.soilDark, x, y + 7, TILE, 1);
    px(ctx, th.soilDark, x, y + 15, TILE, 1);
    px(ctx, th.soilDark, x + 3 + Math.floor(r() * 9), y, 1, 7);
    px(ctx, th.soilDark, x + 3 + Math.floor(r() * 9), y + 8, 1, 7);
    px(ctx, th.soilLight, x + 1, y + 1, 3 + Math.floor(r() * 4), 1);
    px(ctx, th.soilLight, x + 1, y + 9, 3 + Math.floor(r() * 4), 1);
  } else {
    for (let i = 0; i < 4; i++) {
      px(ctx, th.soilDark, x + Math.floor(r() * 14), y + Math.floor(r() * 15), 2, 1);
      px(ctx, th.soilLight, x + Math.floor(r() * 15), y + Math.floor(r() * 15), 1, 1);
    }
    if (r() < 0.22) {
      const sx = x + 3 + Math.floor(r() * 7);
      const sy = y + 5 + Math.floor(r() * 6);
      px(ctx, th.soilDark, sx, sy, 5, 4);
      px(ctx, th.soilLight, sx + 1, sy, 3, 2);
    }
  }
  // Quanto mais fundo, mais escuro, em trama pontilhada.
  if (depth >= 1) {
    ctx.fillStyle = th.soilDark;
    for (let j = 0; j < TILE; j++)
      for (let i = (j % 2) * 2; i < TILE; i += depth >= 2 ? 2 : 4) ctx.fillRect(x + i, y + j, 1, 1);
  }
}

function drawTop(ctx: Ctx, th: Theme, x: number, y: number, r: () => number) {
  px(ctx, th.top, x, y, TILE, 4);
  px(ctx, th.topLight, x, y, TILE, 1);
  for (let i = 0; i < TILE; i += 2) {
    const d = Math.floor(r() * 4);
    px(ctx, th.top, x + i, y + 4, 2, d);
    px(ctx, th.topDark, x + i, y + 4 + d, 2, 1);
    if (r() < 0.3) px(ctx, th.topLight, x + i, y - 2, 1, 2);
    else if (r() < 0.3) px(ctx, th.top, x + i, y - 1, 1, 1);
  }
}

function drawPlank(ctx: Ctx, th: Theme, x: number, y: number, left: boolean, right: boolean) {
  px(ctx, INK, x, y, TILE, 8);
  px(ctx, th.plank, x, y + 1, TILE, 5);
  px(ctx, th.topLight, x, y + 1, TILE, 1);
  px(ctx, th.plankDark, x, y + 5, TILE, 2);
  px(ctx, th.plankDark, x + 7, y + 2, 1, 4);
  px(ctx, th.plankDark, x + 11, y + 3, 3, 1);
  if (left) px(ctx, INK, x, y, 1, 8);
  if (right) px(ctx, INK, x + 15, y, 1, 8);
}

function drawSpike(ctx: Ctx, x: number, y: number) {
  for (const ox of [0, 8]) {
    for (let j = 0; j < 12; j++) {
      const half = Math.floor((j + 1) / 3);
      px(ctx, INK, x + ox + 3 - half, y + 4 + j, half * 2 + 2, 1);
      if (j > 1) {
        px(ctx, "#d3cbb8", x + ox + 4 - half, y + 4 + j, half, 1);
        px(ctx, "#8d8478", x + ox + 4, y + 4 + j, half, 1);
      }
    }
  }
}

// --- Enfeites de cenário (sem colisão) ----------------------------------------

function ipe(ctx: Ctx, x: number, y: number, r: () => number) {
  const h = 34 + Math.floor(r() * 14);
  for (let j = 0; j < h; j++) {
    const bend = Math.round(Math.sin(j * 0.11) * 3);
    const w = j > h - 5 ? 7 : 4;
    px(ctx, INK, x + bend - 1, y - h + j, w + 2, 1);
    px(ctx, "#6e4226", x + bend, y - h + j, w, 1);
    px(ctx, "#94603a", x + bend, y - h + j, 1, 1);
  }
  const puffs = Array.from({ length: 7 }, () => [
    x + 2 + (r() - 0.5) * 38,
    y - h - 4 + (r() - 0.5) * 18,
    9 + r() * 6,
    6 + Math.floor(r() * 3),
  ]);
  ctx.fillStyle = INK;
  for (const [a, b, c, d] of puffs) blob(ctx, a, b, c + 1, d + 1);
  ctx.fillStyle = "#d18a14";
  for (const [a, b, c, d] of puffs) blob(ctx, a, b, c, d);
  ctx.fillStyle = "#f7b51f";
  for (const [a, b, c, d] of puffs) blob(ctx, a - 1, b - 2, c - 2, d - 2);
  ctx.fillStyle = "#ffe15a";
  for (const [a, b, c] of puffs)
    for (let i = 0; i < 6; i++) ctx.fillRect(Math.round(a + (r() - 0.6) * c), Math.round(b - 2 - r() * 4), 2, 1);
  for (let i = 0; i < 8; i++) px(ctx, "#ffd84d", x - 16 + Math.floor(r() * 36), y - 1, 2, 1);
}

function cupinzeiro(ctx: Ctx, x: number, y: number, r: () => number) {
  const h = 14 + Math.floor(r() * 10);
  for (let j = 0; j < h; j++) {
    const half = Math.round(2 + (j / h) * 6 + Math.sin(j) * 0.7);
    px(ctx, INK, x - half - 1, y - h + j, half * 2 + 2, 1);
    px(ctx, "#8f3d27", x - half, y - h + j, half * 2, 1);
    px(ctx, "#b5583a", x - half, y - h + j, half, 1);
  }
  for (let i = 0; i < 5; i++) px(ctx, "#6b2a1f", x - 4 + Math.floor(r() * 8), y - 3 - Math.floor(r() * (h - 6)), 2, 1);
}

function tuft(ctx: Ctx, x: number, y: number, r: () => number, a: string, b: string) {
  for (let i = 0; i < 6; i++) {
    const h = 4 + Math.floor(r() * 8);
    const lean = Math.round((i - 2.5) * 0.9);
    for (let j = 0; j < h; j++) px(ctx, i % 2 ? a : b, x + i * 2 - 5 + Math.round((lean * j) / h), y - j - 1);
  }
}

function fern(ctx: Ctx, x: number, y: number, r: () => number) {
  for (const d of [-1, 1, -0.4, 0.5]) {
    const len = 14 + r() * 8;
    for (let i = 0; i < len; i++) {
      const fx = x + Math.round(d * i);
      const fy = y - Math.round(Math.sin((i / len) * 2.2) * 13);
      px(ctx, "#2b5a30", fx, fy, 2, 2);
      if (i % 3 === 0) {
        px(ctx, "#5fa93f", fx, fy - 2, 1, 2);
        px(ctx, "#3d7d36", fx, fy + 2, 1, 2);
      }
    }
  }
}

function crystal(ctx: Ctx, x: number, y: number, r: () => number) {
  const color = r() < 0.6 ? ["#2f8fb0", "#6fdcec"] : ["#9a4f90", "#e79ad0"];
  for (const [dx, h, w] of [[-5, 9, 2], [0, 16 + Math.floor(r() * 8), 3], [6, 8, 2]] as const) {
    for (let j = 0; j < h; j++) {
      const half = Math.min(w, Math.ceil((j + 1) / 2));
      px(ctx, INK, x + dx - half - 1, y - h + j, half * 2 + 2, 1);
      px(ctx, color[0], x + dx - half, y - h + j, half * 2, 1);
      px(ctx, color[1], x + dx - half, y - h + j, half, 1);
    }
  }
}

function rock(ctx: Ctx, x: number, y: number, r: () => number) {
  const w = 7 + Math.floor(r() * 7);
  const h = 5 + Math.floor(r() * 5);
  ctx.fillStyle = INK;
  blob(ctx, x, y - 1, w + 1, h + 1);
  ctx.fillStyle = "#65646c";
  blob(ctx, x, y - 1, w, h);
  ctx.fillStyle = "#8f9090";
  blob(ctx, x - 2, y - 3, w - 4, Math.max(1, h - 4));
}

function stump(ctx: Ctx, x: number, y: number, r: () => number) {
  const h = 14 + Math.floor(r() * 26);
  px(ctx, INK, x - 3, y - h, 7, h);
  px(ctx, "#3a2826", x - 2, y - h + 1, 3, h - 1);
  for (let k = 0; k < 8; k++) px(ctx, INK, x + 3 + k, y - h + 8 - k, 2, 3);
  for (let i = 0; i < 5; i++) px(ctx, i % 2 ? "#e8541c" : "#ffc629", x - 1 + Math.floor(r() * 3), y - Math.floor(r() * h * 0.6) - 1, 1, 2);
}

function decorate(ctx: Ctx, theme: ThemeId, x: number, y: number, r: () => number) {
  const k = r();
  switch (theme) {
    case "cerrado":
      if (k < 0.12) ipe(ctx, x, y, r);
      else if (k < 0.22) cupinzeiro(ctx, x, y, r);
      else if (k < 0.55) tuft(ctx, x, y, r, "#c9932f", "#f0cf6a");
      break;
    case "mata":
      if (k < 0.32) fern(ctx, x, y, r);
      else if (k < 0.55) tuft(ctx, x, y, r, "#35722f", "#7cc04a");
      break;
    case "gruta":
      if (k < 0.28) crystal(ctx, x, y, r);
      break;
    case "serra":
      if (k < 0.2) rock(ctx, x, y, r);
      else if (k < 0.55) tuft(ctx, x, y, r, "#506b5a", "#a8bd92");
      break;
    case "queimada":
      if (k < 0.24) stump(ctx, x, y, r);
      else if (k < 0.36) rock(ctx, x, y, r);
      break;
  }
}

/** Desenha todo o cenário fixo da fase em uma única imagem. */
export function bakeLevel(level: LevelData): HTMLCanvasElement {
  const [img, ctx] = makeCanvas(level.cols * TILE, VIEW_H);
  const th = THEMES[level.theme];
  const r = rng(level.cols * 7 + level.name.length);
  const at = (x: number, y: number) => tileAt(level, x, y);
  const ground = (x: number, y: number) => x < 0 || x >= level.cols || y >= ROWS || at(x, y) === Tile.Ground;

  for (let x = 1; x < level.cols - 1; x++)
    for (let y = 3; y < ROWS; y++)
      if (at(x, y) === Tile.Ground && at(x, y - 1) === Tile.Empty && at(x - 1, y) === Tile.Ground && at(x + 1, y) === Tile.Ground)
        decorate(ctx, level.theme, x * TILE + 8, y * TILE, r);

  for (let x = 0; x < level.cols; x++) {
    for (let y = 0; y < ROWS; y++) {
      const t = at(x, y);
      const X = x * TILE;
      const Y = y * TILE;
      if (t === Tile.Ground) {
        let depth = 0;
        while (depth < 3 && ground(x, y - depth - 1) && y - depth - 1 >= 0) depth++;
        drawSoil(ctx, th, level.theme, X, Y, depth - 1, r);
        if (!ground(x - 1, y)) px(ctx, INK, X, Y, 1, TILE);
        if (!ground(x + 1, y)) px(ctx, INK, X + 15, Y, 1, TILE);
        if (!ground(x, y + 1)) {
          px(ctx, th.soilDark, X, Y + 13, TILE, 2);
          px(ctx, INK, X, Y + 15, TILE, 1);
          // Estalactites no teto das cavernas.
          if (level.theme === "gruta" && y < 3 && r() < 0.5) {
            const h = 4 + Math.floor(r() * 9);
            for (let j = 0; j < h; j++) {
              const half = Math.ceil((h - j) / 3);
              px(ctx, INK, X + 7 - half, Y + 15 + j, half * 2 + 2, 1);
              px(ctx, th.soil, X + 8 - half, Y + 15 + j, half * 2, 1);
            }
          }
        }
        if (y > 0 && !ground(x, y - 1)) drawTop(ctx, th, X, Y, r);
      } else if (t === Tile.OneWay) {
        drawPlank(ctx, th, X, Y, at(x - 1, y) !== Tile.OneWay, at(x + 1, y) !== Tile.OneWay);
      } else if (t === Tile.Spike) {
        drawSpike(ctx, X, Y);
      }
    }
  }
  return img;
}

/** Blocos que mudam durante a fase: caixas e blocos de item. */
export function drawDynamicTile(ctx: Ctx, t: number, x: number, y: number, time: number) {
  px(ctx, INK, x, y, 16, 16);
  if (t === Tile.Crate) {
    px(ctx, "#b57840", x + 1, y + 1, 14, 14);
    px(ctx, "#d99a58", x + 1, y + 1, 14, 2);
    px(ctx, "#7a4a28", x + 1, y + 13, 14, 2);
    px(ctx, "#7a4a28", x + 3, y + 3, 10, 10);
    px(ctx, "#a0673a", x + 4, y + 4, 8, 8);
    for (let i = 0; i < 8; i++) px(ctx, "#d99a58", x + 4 + i, y + 11 - i, 2, 1);
    return;
  }
  if (t === Tile.BlockUsed) {
    px(ctx, "#7b6858", x + 1, y + 1, 14, 14);
    px(ctx, "#94806c", x + 1, y + 1, 14, 1);
    px(ctx, "#5a4a42", x + 1, y + 13, 14, 2);
    return;
  }
  // Bloco de pedra com o sol entalhado.
  const glow = Math.floor(time / 12) % 6;
  px(ctx, "#e39a2c", x + 1, y + 1, 14, 14);
  px(ctx, "#ffd668", x + 1, y + 1, 14, 2);
  px(ctx, "#a8611c", x + 1, y + 13, 14, 2);
  px(ctx, "#a8611c", x + 14, y + 3, 1, 10);
  const c = glow === 0 ? "#ffffff" : "#fff1cf";
  px(ctx, c, x + 6, y + 6, 4, 4);
  px(ctx, c, x + 7, y + 3, 2, 2);
  px(ctx, c, x + 7, y + 11, 2, 2);
  px(ctx, c, x + 3, y + 7, 2, 2);
  px(ctx, c, x + 11, y + 7, 2, 2);
}

/** Plataformas móveis e tábuas rachadas. */
export function drawPlatform(ctx: Ctx, theme: ThemeId, x: number, y: number, w: number, crumble: boolean) {
  const th = THEMES[theme];
  px(ctx, INK, x, y, w, 9);
  px(ctx, crumble ? "#c9a06a" : th.plank, x + 1, y + 1, w - 2, 6);
  px(ctx, crumble ? "#ecd09a" : th.topLight, x + 1, y + 1, w - 2, 1);
  px(ctx, crumble ? "#7a5836" : th.plankDark, x + 1, y + 6, w - 2, 2);
  if (crumble) {
    for (let i = 6; i < w - 4; i += 9) {
      px(ctx, INK, x + i, y + 1, 1, 3);
      px(ctx, INK, x + i + 1, y + 4, 1, 4);
    }
  } else {
    // Rebites amarelos distinguem as plataformas que se movem.
    px(ctx, "#ffc629", x + 3, y + 3, 2, 2);
    px(ctx, "#ffc629", x + w - 5, y + 3, 2, 2);
  }
}
