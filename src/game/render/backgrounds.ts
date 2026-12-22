import { VIEW_H, VIEW_W_MAX } from "../config";
import type { ThemeId } from "../types";
import { makeCanvas } from "./sprites";
import { THEMES } from "./themes";

/** Camadas de fundo pré-renderizadas; cada uma se repete na horizontal. */
export interface Layer {
  img: HTMLCanvasElement;
  /** Fração da velocidade da câmera. */
  speed: number;
}

export interface Background {
  sky: HTMLCanvasElement;
  layers: Layer[];
}

const W = 512;
type Ctx = CanvasRenderingContext2D;

/** Gerador pseudoaleatório com semente: o cenário é sempre o mesmo. */
export function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function layer(speed: number, draw: (ctx: Ctx) => void): Layer {
  const [img, ctx] = makeCanvas(W, VIEW_H);
  draw(ctx);
  return { img, speed };
}

/** Desenha a mesma forma duas vezes para que ela atravesse a emenda da camada. */
function wrap(x: number, w: number, draw: (x: number) => void) {
  draw(x);
  if (x + w > W) draw(x - W);
  if (x < 0) draw(x + W);
}

/** Elipse sem suavização, para manter o pixel visível. */
export function blob(ctx: Ctx, cx: number, cy: number, rx: number, ry: number) {
  for (let y = -ry; y <= ry; y++) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.5))));
    ctx.fillRect(Math.round(cx) - half, Math.round(cy) + y, half * 2, 1);
  }
}

function hills(ctx: Ctx, color: string, base: number, amps: [number, number, number][]) {
  ctx.fillStyle = color;
  for (let x = 0; x < W; x++) {
    let h = base;
    for (const [k, a, ph] of amps) h += Math.sin((x / W) * Math.PI * 2 * k + ph) * a;
    h = Math.round(h);
    ctx.fillRect(x, VIEW_H - h, 1, h);
  }
}

/** Chapada: morro de topo plano com paredões e faixas de rocha. */
function mesa(ctx: Ctx, x: number, w: number, h: number, base: number, color: string, shade: string, light: string) {
  wrap(x, w, (ox) => {
    for (let i = 0; i < w; i++) {
      const edge = Math.min(i, w - 1 - i);
      const wall = h * 0.45;
      const rise = edge < 6 ? wall + (edge / 6) * (h - wall) : h;
      const talus = edge < 22 ? (edge / 22) * wall : wall;
      const top = edge < 16 ? Math.round(talus * 0.9 + (edge > 12 ? ((edge - 12) / 4) * (h - wall) : 0)) : Math.round(rise);
      ctx.fillStyle = i > w * 0.62 ? shade : color;
      ctx.fillRect(ox + i, VIEW_H - base - top, 1, top + base);
      if (edge >= 16) {
        ctx.fillStyle = light;
        ctx.fillRect(ox + i, VIEW_H - base - top, 1, 2);
        if (i % 7 < 2) {
          ctx.fillStyle = shade;
          ctx.fillRect(ox + i, VIEW_H - base - top + 5, 1, Math.round(h * 0.35));
        }
      }
    }
  });
}

function sky(theme: ThemeId): HTMLCanvasElement {
  const [img, ctx] = makeCanvas(VIEW_W_MAX, VIEW_H);
  const bands = THEMES[theme].sky;
  const bh = Math.ceil(VIEW_H / bands.length);
  bands.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(0, i * bh, VIEW_W_MAX, bh);
    // Transição pontilhada entre as faixas.
    if (i === 0) return;
    for (let r = 0; r < 3; r++)
      for (let x = (r % 2) * 2; x < VIEW_W_MAX; x += r === 0 ? 2 : 4) ctx.fillRect(x + (r === 0 ? 0 : 1), i * bh - 1 - r * 2, 1, 1);
  });
  return img;
}

function disc(ctx: Ctx, x: number, y: number, r: number, color: string, halo: string) {
  ctx.fillStyle = halo;
  ctx.globalAlpha = 0.35;
  blob(ctx, x, y, r + 7, r + 7);
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  blob(ctx, x, y, r, r);
}

function clouds(ctx: Ctx, color: string, seed: number, n: number, y0: number, range: number) {
  const r = rng(seed);
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const x = r() * W;
    const y = Math.round(y0 + r() * range);
    const w = 30 + r() * 50;
    wrap(x, w + 10, (ox) => {
      ctx.fillRect(Math.round(ox), y, Math.round(w), 3);
      ctx.fillRect(Math.round(ox + w * 0.15), y - 3, Math.round(w * 0.55), 3);
      ctx.fillRect(Math.round(ox + w * 0.3), y + 3, Math.round(w * 0.6), 2);
    });
  }
}

const BUILDERS: Record<ThemeId, (ctx: Ctx) => Layer[]> = {
  cerrado(s) {
    disc(s, 372, 112, 24, "#fff1c4", "#ffe9a0");
    return [
      layer(0.06, (c) => clouds(c, "#e9e6c0", 3, 7, 24, 60)),
      layer(0.16, (c) => {
        mesa(c, 20, 150, 62, 50, "#c98763", "#b57257", "#e2ab78");
        mesa(c, 250, 110, 44, 50, "#c98763", "#b57257", "#e2ab78");
        mesa(c, 400, 90, 72, 50, "#c98763", "#b57257", "#e2ab78");
        hills(c, "#c08a5c", 52, [[2, 4, 0], [5, 2, 1]]);
      }),
      layer(0.34, (c) => {
        hills(c, "#97853f", 50, [[1, 7, 2], [4, 4, 0], [9, 2, 1]]);
        const r = rng(9);
        for (let i = 0; i < 22; i++) {
          const x = r() * W;
          const y = VIEW_H - 46 - r() * 14;
          wrap(x, 24, (ox) => {
            c.fillStyle = "#5e4a2a";
            c.fillRect(Math.round(ox) - 1, Math.round(y), 2, 14);
            c.fillStyle = "#6e6f38";
            blob(c, ox, y - 3, 7 + r() * 3, 4);
            c.fillStyle = "#87883f";
            blob(c, ox - 2, y - 5, 4, 2);
          });
        }
      }),
    ];
  },
  mata(s) {
    s.globalAlpha = 0.13;
    s.fillStyle = "#f3f5c0";
    for (let i = 0; i < 6; i++)
      for (let y = 0; y < VIEW_H; y++) s.fillRect(60 + i * 84 - Math.round(y * 0.4), y, 14 + (i % 3) * 9, 1);
    s.globalAlpha = 1;
    const trunks = (c: Ctx, seed: number, n: number, wMin: number, color: string, light: string) => {
      const r = rng(seed);
      for (let i = 0; i < n; i++) {
        const w = Math.round(wMin + r() * wMin);
        const x = Math.round((i + r() * 0.6) * (W / n));
        wrap(x, w + 16, (ox) => {
          c.fillStyle = color;
          c.fillRect(ox, 0, w, VIEW_H);
          // Sapopemas: raízes largas na base.
          for (let k = 0; k < 40; k++) {
            const e = Math.round((k / 40) ** 2 * 11);
            c.fillRect(ox - e, VIEW_H - 78 + k, w + e * 2, 1);
          }
          c.fillStyle = light;
          c.fillRect(ox + 2, 0, 2, VIEW_H - 60);
        });
      }
    };
    const canopy = (c: Ctx, seed: number, color: string, y: number) => {
      const r = rng(seed);
      c.fillStyle = color;
      c.fillRect(0, 0, W, y);
      for (let i = 0; i < 34; i++) {
        const x = i * (W / 34);
        const rr = 9 + r() * 12;
        wrap(x - rr, rr * 2, (ox) => blob(c, ox + rr, y, rr, Math.round(rr * 0.7)));
      }
    };
    return [
      layer(0.1, (c) => {
        trunks(c, 4, 15, 5, "#5c9a72", "#6dab7d");
        hills(c, "#4f8c62", 58, [[3, 5, 0], [8, 3, 1]]);
      }),
      layer(0.24, (c) => {
        trunks(c, 11, 8, 11, "#35694f", "#42795a");
        canopy(c, 5, "#2f6148", 14);
        hills(c, "#2f6148", 48, [[2, 5, 1], [11, 3, 0]]);
      }),
      layer(0.42, (c) => {
        canopy(c, 8, "#1c4236", 3);
        const r = rng(20);
        c.fillStyle = "#1c4236";
        for (let i = 0; i < 9; i++) {
          const x = Math.round(r() * (W - 10));
          const len = 24 + r() * 60;
          for (let y = 0; y < len; y++) {
            c.fillRect(x + Math.round(Math.sin(y * 0.09) * 2), y, 2, 1);
            if (y % 9 === 4) c.fillRect(x - 3, y, 7, 2);
          }
        }
        hills(c, "#24523f", 40, [[4, 4, 2], [13, 3, 0]]);
      }),
    ];
  },
  gruta() {
    const spikes = (c: Ctx, seed: number, n: number, color: string, light: string, len: number) => {
      const r = rng(seed);
      for (let i = 0; i < n; i++) {
        const x = Math.round(r() * W);
        const h = Math.round(len * (0.4 + r() * 0.6));
        const w = Math.round(8 + r() * 14);
        const down = i % 2 === 0;
        wrap(x - w, w * 2, (ox) => {
          for (let y = 0; y < h; y++) {
            const k = Math.round(w * (1 - y / h) ** 1.4);
            const yy = down ? 12 + y : VIEW_H - 34 - y;
            c.fillStyle = color;
            c.fillRect(ox + w - k, yy, k * 2 + 1, 1);
            c.fillStyle = light;
            c.fillRect(ox + w - k, yy, 2, 1);
          }
        });
      }
      c.fillStyle = color;
      c.fillRect(0, 0, W, 14);
      c.fillRect(0, VIEW_H - 36, W, 36);
    };
    return [
      layer(0.1, (c) => spikes(c, 7, 16, "#1c3a66", "#26497a", 80)),
      layer(0.24, (c) => {
        spikes(c, 13, 14, "#142a52", "#1f3b68", 100);
        const r = rng(31);
        for (let i = 0; i < 12; i++) {
          const x = Math.round(20 + r() * (W - 40));
          const h = Math.round(10 + r() * 20);
          for (let y = 0; y < h; y++) {
            const k = Math.min(4, Math.round((h - y) / 2));
            c.fillStyle = i % 3 ? "#4fc3d8" : "#d88ac0";
            c.fillRect(x - k + Math.round(y * 0.3), VIEW_H - 36 - h + (h - y), k * 2, 1);
            c.fillStyle = "#d8ffff";
            c.fillRect(x - k + Math.round(y * 0.3), VIEW_H - 36 - h + (h - y), 1, 1);
          }
        }
      }),
    ];
  },
  serra(s) {
    const r = rng(2);
    for (let i = 0; i < 110; i++) {
      s.fillStyle = i % 5 ? "#9fb4c4" : "#fff1cf";
      s.fillRect(Math.round(r() * VIEW_W_MAX), Math.round(r() * 110), i % 11 ? 1 : 2, i % 11 ? 1 : 2);
    }
    disc(s, 360, 56, 25, "#f2efd8", "#8fa5b0");
    s.fillStyle = "#d3d3bd";
    blob(s, 352, 50, 5, 4);
    blob(s, 368, 62, 6, 5);
    blob(s, 364, 44, 3, 2);
    return [
      layer(0.08, (c) => {
        mesa(c, 60, 130, 84, 40, "#4d6675", "#435a6a", "#6f8890");
        mesa(c, 300, 160, 66, 40, "#4d6675", "#435a6a", "#6f8890");
        hills(c, "#4d6675", 46, [[2, 5, 0]]);
      }),
      layer(0.2, (c) => {
        mesa(c, 180, 120, 70, 30, "#33495a", "#2b3e4f", "#4a6270");
        mesa(c, 420, 130, 88, 30, "#33495a", "#2b3e4f", "#4a6270");
        hills(c, "#33495a", 38, [[3, 6, 1]]);
      }),
      layer(0.34, (c) => {
        clouds(c, "#8296a0", 6, 10, 158, 28);
        hills(c, "#22313f", 26, [[2, 7, 0], [7, 4, 2]]);
      }),
    ];
  },
  queimada(s) {
    disc(s, 350, 120, 27, "#ffcf5a", "#ff7a2a");
    const trees = (c: Ctx, seed: number, n: number, color: string, h: number) => {
      const r = rng(seed);
      c.fillStyle = color;
      for (let i = 0; i < n; i++) {
        const x = Math.round(16 + r() * (W - 32));
        const hh = Math.round(h * (0.6 + r() * 0.4));
        const y0 = VIEW_H - 40 - hh;
        c.fillRect(x, y0, 4, hh);
        c.fillRect(x + 1, y0 - 8, 2, 8);
        for (let b = 0; b < 3; b++) {
          const by = y0 + 6 + b * 13;
          const d = b % 2 ? 1 : -1;
          for (let k = 0; k < 13; k++) c.fillRect(x + 1 + d * k, by - Math.round(k * 0.7), 2, 2);
        }
      }
    };
    return [
      layer(0.05, (c) => clouds(c, "#54201f", 5, 12, 14, 70)),
      layer(0.14, (c) => {
        mesa(c, 80, 140, 56, 46, "#7a2a1d", "#66221b", "#b2451f");
        mesa(c, 340, 120, 72, 46, "#7a2a1d", "#66221b", "#b2451f");
        hills(c, "#7a2a1d", 50, [[3, 5, 0]]);
      }),
      layer(0.3, (c) => {
        trees(c, 17, 13, "#3c1719", 84);
        hills(c, "#3c1719", 44, [[2, 5, 1], [9, 2, 0]]);
        const r = rng(8);
        for (let i = 0; i < 60; i++) {
          c.fillStyle = i % 3 ? "#e8541c" : "#ffc629";
          c.fillRect(Math.round(r() * W), VIEW_H - Math.round(20 + r() * 20), 2, 1);
        }
      }),
    ];
  },
};

const cache = new Map<ThemeId, Background>();

export function background(theme: ThemeId): Background {
  let b = cache.get(theme);
  if (!b) {
    const s = sky(theme);
    b = { sky: s, layers: BUILDERS[theme](s.getContext("2d")!) };
    cache.set(theme, b);
  }
  return b;
}

export function drawBackground(ctx: Ctx, bg: Background, cameraX: number, viewW: number) {
  ctx.drawImage(bg.sky, Math.round((viewW - VIEW_W_MAX) / 2), 0);
  for (const l of bg.layers) {
    const off = Math.round(cameraX * l.speed) % W;
    for (let x = -((off + W) % W); x < viewW; x += W) ctx.drawImage(l.img, x, 0);
  }
}
