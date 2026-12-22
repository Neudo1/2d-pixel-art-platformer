import { ROWS, TILE, VIEW_H } from "../config";
import { LevelBuilder } from "../levels/builder";
import { Tile, type EnemyType, type LevelData, type ThemeId } from "../types";
import type { Boss } from "../world/boss";
import type { Enemy } from "../world/enemies";
import { isSolid } from "../world/physics";
import type { Player } from "../world/player";
import type { World } from "../world/world";
import { background, blob, drawBackground } from "./backgrounds";
import { sprite, type Sprite, type SpriteName } from "./sprites";
import { THEMES } from "./themes";
import { bakeLevel, drawDynamicTile, drawPlatform } from "./tiles";

const INK = "#1d1014";

/** Dígitos 3x5 para a pontuação que sobe na tela. */
const FONT: Record<string, number[]> = {
  "0": [7, 5, 5, 5, 7],
  "1": [2, 6, 2, 2, 7],
  "2": [7, 1, 7, 4, 7],
  "3": [7, 1, 7, 1, 7],
  "4": [5, 5, 7, 1, 1],
  "5": [7, 4, 7, 1, 7],
  "6": [7, 4, 7, 5, 7],
  "7": [7, 1, 1, 2, 2],
  "8": [7, 5, 7, 5, 7],
  "9": [7, 5, 7, 1, 7],
  "+": [0, 2, 7, 2, 0],
};

const RUN_FRAMES: SpriteName[] = ["loboCorre0", "loboCorre1", "loboCorre2", "loboCorre3"];

const ENEMY_FRAMES: Record<EnemyType, (e: Enemy) => SpriteName> = {
  formiga: (e) => (e.t % 16 < 8 ? "formiga0" : "formiga1"),
  sapo: (e) => (e.onGround ? "sapo0" : "sapo1"),
  vespa: (e) => (e.t % 6 < 3 ? "vespa0" : "vespa1"),
  ourico: (e) => (e.t % (e.state === 2 ? 6 : 16) < (e.state === 2 ? 3 : 8) ? "ourico0" : "ourico1"),
  planta: (e) => (e.state === 1 ? "planta1" : "planta0"),
  morcego: (e) => (e.state === 0 ? "morcegoDorme" : e.t % 12 < 6 ? "morcego0" : "morcego1"),
  brasa: () => "brasa",
};

export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly canvas: HTMLCanvasElement;
  private readonly calm: boolean;
  private baked: { id: string; img: HTMLCanvasElement } | null = null;
  private menuLevel: LevelData | null = null;
  viewW = 400;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false })!;
    this.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.resize(this.viewW);
  }

  resize(viewW: number) {
    this.viewW = viewW;
    this.canvas.width = viewW;
    this.canvas.height = VIEW_H;
    this.ctx.imageSmoothingEnabled = false;
  }

  private levelImage(level: LevelData) {
    if (this.baked?.id !== level.id) this.baked = { id: level.id, img: bakeLevel(level) };
    return this.baked.img;
  }

  // --- Menu ------------------------------------------------------------------

  drawMenu(t: number) {
    this.menuLevel ??= new LevelBuilder({ id: "menu", name: "menu", subtitle: "", theme: "cerrado", par: 0 }).ground(64).build();
    const img = this.levelImage(this.menuLevel);
    const cam = this.calm ? 40 : t * 1.3;
    drawBackground(this.ctx, background("cerrado"), cam, this.viewW);
    for (let x = -(Math.floor(cam) % img.width); x < this.viewW; x += img.width) this.ctx.drawImage(img, x, 0);
    const s = sprite(this.calm ? "loboParado" : RUN_FRAMES[Math.floor(t / 6) % 4]);
    const px = Math.round(this.viewW * (this.viewW < 300 ? 0.45 : 0.68));
    const hop = this.calm || t % 260 > 48 ? 0 : Math.sin(((t % 260) / 48) * Math.PI) * 38;
    const frame = hop > 2 ? sprite(t % 260 < 24 ? "loboPula" : "loboCai") : s;
    this.ctx.drawImage(frame.img, px, Math.round(11 * TILE - frame.h + 1 - hop));
    this.ambient("cerrado", cam, t);
  }

  // --- Fase --------------------------------------------------------------------

  draw(w: World) {
    const { ctx } = this;
    const theme = w.level.theme;
    const shake = w.shakeTime > 0 && !this.calm ? Math.round(Math.sin(w.shakeTime * 2.4) * Math.min(3, w.shakeTime * 0.4)) : 0;
    const cam = Math.round(w.cameraX) + shake;

    drawBackground(ctx, background(theme), w.cameraX, this.viewW);
    ctx.save();
    ctx.translate(-cam, 0);

    this.drawLandmarks(w);
    // A brasa surge de trás da borda da lava.
    for (const e of w.enemies) if (e.type === "brasa") this.drawEnemy(e);
    const img = this.levelImage(w.level);
    const sx = Math.max(0, cam);
    const sw = Math.min(img.width - sx, this.viewW + 4);
    ctx.drawImage(img, sx, 0, sw, VIEW_H, sx, 0, sw, VIEW_H);
    this.drawTiles(w, cam);

    const visible = (x: number, width = 32) => x > cam - width - 16 && x < cam + this.viewW + 16;

    for (const p of w.platforms) {
      if (!visible(p.x, p.w)) continue;
      const jitter = p.timer > 0 && !p.fallen ? (p.timer % 4 < 2 ? 1 : -1) : 0;
      drawPlatform(ctx, theme, Math.round(p.x) + jitter, Math.round(p.y), p.w, p.kind === "crumble");
    }
    for (const s of w.springs) {
      if (!visible(s.x)) continue;
      const sp = sprite(s.t > 8 ? "molaBaixa" : "molaSolta");
      ctx.drawImage(sp.img, s.x, s.y + 13 - sp.h);
    }
    for (const i of w.items) if (visible(i.x)) this.drawItem(i.type, i.x, i.y, w.time, i.rising > 0);
    for (const e of w.enemies) if (e.type !== "brasa" && visible(e.x)) this.drawEnemy(e);
    if (w.boss) this.drawBoss(w.boss, w.time);
    for (const s of w.projectiles) this.blit(sprite(s.kind), s.x + s.w / 2, s.y + s.h / 2 + 4, s.vx > 0);
    this.drawPlayer(w.player, w);
    this.drawWaves(w);
    this.drawLiquid(w, cam);

    for (const p of w.particles) {
      ctx.fillStyle = p.color;
      const size = p.life < p.max * 0.35 ? 1 : p.size;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), size, size);
    }
    for (const p of w.popups) this.number(p.text, Math.round(p.x), Math.round(p.y));
    ctx.restore();

    this.ambient(theme, w.cameraX, w.time);
  }

  /** Desenha o sprite com a base em (cx, bottom). */
  private blit(s: Sprite, cx: number, bottom: number, right: boolean) {
    this.ctx.drawImage(right ? s.img : s.flip, Math.round(cx - s.w / 2), Math.round(bottom - s.h + 1));
  }

  private drawPlayer(p: Player, w: World) {
    if (w.status === "playing" && p.inv > 24 && p.star === 0 && Math.floor(p.inv / 4) % 2) return;
    let name: SpriteName;
    if (!p.onGround) name = p.vy < 0.5 ? "loboPula" : "loboCai";
    else if (Math.abs(p.vx) > 0.15) name = RUN_FRAMES[Math.floor(p.anim / 9) % 4];
    else name = w.time % 70 < 35 ? "loboParado" : "loboRespira";
    const s = sprite(name);
    const cx = p.x + p.w / 2 + p.dir * 2;
    const starBlink = p.star > 90 || (p.star > 0 && Math.floor(p.star / 8) % 2);
    if (starBlink) {
      // Aura do guaraná.
      this.ctx.globalAlpha = 0.45;
      const colors = ["#ffc629", "#ef4a3c", "#fff1cf"];
      this.ctx.fillStyle = colors[Math.floor(w.time / 5) % 3];
      blob(this.ctx, cx, p.y + 9, 19, 16);
      this.ctx.globalAlpha = 1;
    }
    this.blit(s, cx, p.y + p.h, p.dir > 0);
  }

  private drawEnemy(e: Enemy) {
    const { ctx } = this;
    const s = sprite(ENEMY_FRAMES[e.type](e));
    const cx = e.x + e.w / 2;
    const bottom = e.y + e.h;
    if (e.dead > 0 || (e.type === "brasa" && e.dir < 0)) {
      ctx.save();
      ctx.translate(Math.round(cx), Math.round(bottom - s.h / 2));
      ctx.scale(e.dir, -1);
      ctx.drawImage(e.dead > 0 && e.dead < 5 ? s.white : s.img, -Math.floor(s.w / 2), -Math.floor(s.h / 2));
      ctx.restore();
      return;
    }
    const alert = (e.type === "ourico" || e.type === "vespa") && e.state === 1;
    this.blit(s, cx + (alert ? (e.t % 4 < 2 ? 1 : -1) : 0), bottom, e.dir > 0);
    if (alert) {
      // Aviso de ataque.
      const y = Math.round(e.y) - 14;
      ctx.fillStyle = INK;
      ctx.fillRect(Math.round(cx) - 2, y - 1, 4, 11);
      ctx.fillStyle = "#ffc629";
      ctx.fillRect(Math.round(cx) - 1, y, 2, 6);
      ctx.fillRect(Math.round(cx) - 1, y + 7, 2, 2);
    }
  }

  private drawBoss(b: Boss, time: number) {
    const { ctx } = this;
    if (!b.active && b.phase === "voo") return;
    if (b.finished) return;
    const flash = b.inv > 0 && Math.floor(b.inv / 4) % 2 === 0;
    const segs = b.segments();
    const visibleSegs = b.defeated ? segs.slice(0, Math.max(0, segs.length - Math.floor(b.t / 10))) : segs;
    for (let i = visibleSegs.length - 1; i >= 0; i--) {
      const s = visibleSegs[i];
      const wob = Math.sin(time * 0.15 + i) * 1.5;
      const r = Math.round(s.r);
      ctx.fillStyle = INK;
      blob(ctx, s.x, s.y + wob, r + 1, r + 1);
      ctx.fillStyle = flash ? "#fff1cf" : i % 2 ? "#d9541e" : "#f07b2e";
      blob(ctx, s.x, s.y + wob, r, r);
      ctx.fillStyle = flash ? "#ffffff" : "#ffc629";
      blob(ctx, s.x, s.y + wob + r * 0.4, Math.max(1, r - 3), Math.max(1, Math.round(r * 0.4)));
      // Chamas no dorso.
      const f = 3 + ((Math.floor(time / 5) + i) % 3);
      ctx.fillStyle = "#ffc629";
      ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y + wob) - r - f, 2, f);
    }
    const s = sprite("boitata");
    const img = b.dir > 0 ? s.img : s.flip;
    const x = Math.round(b.x + b.w / 2 - s.w / 2);
    const y = Math.round(b.y + b.h / 2 - s.h / 2);
    if (flash) ctx.drawImage(s.white, x, y);
    else ctx.drawImage(img, x, y);
    if (b.phase === "cansado") {
      ctx.fillStyle = "#fff1cf";
      for (let i = 0; i < 3; i++) {
        const a = time * 0.09 + (i * Math.PI * 2) / 3;
        ctx.fillRect(Math.round(b.x + 11 + Math.cos(a) * 13), Math.round(b.y - 7 + Math.sin(a) * 3), 2, 2);
      }
    }
  }

  private drawItem(type: World["items"][number]["type"], x: number, y: number, time: number, still: boolean) {
    const bob = still ? 0 : Math.round(Math.sin(time * 0.06 + x) * 1.5);
    if (type === "moeda") {
      const f = Math.floor(time / 8 + x / 16) % 4;
      const s = sprite(f === 0 ? "moeda0" : f === 2 ? "moeda2" : "moeda1");
      this.blit(s, x + 6, y + 11, f < 3);
      return;
    }
    this.blit(sprite(type), x + 6, y + 13 + bob, true);
  }

  private drawTiles(w: World, cam: number) {
    const { cols, grid } = w.level;
    const x0 = Math.max(0, Math.floor(cam / TILE));
    const x1 = Math.min(cols - 1, Math.ceil((cam + this.viewW) / TILE));
    for (let ty = 0; ty < ROWS; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const t = grid[ty * cols + tx];
        if (t === Tile.Ground || !isSolid(t)) continue;
        const bump = w.bumps.get(ty * cols + tx) ?? 0;
        drawDynamicTile(this.ctx, t, tx * TILE, ty * TILE - Math.round(Math.sin((bump / 10) * Math.PI) * 5), w.time);
      }
    }
  }

  private drawLiquid(w: World, cam: number) {
    const { ctx } = this;
    const { cols, grid } = w.level;
    const th = THEMES[w.level.theme];
    const row = 12;
    const x0 = Math.max(0, Math.floor(cam / TILE));
    const x1 = Math.min(cols - 1, Math.ceil((cam + this.viewW) / TILE));
    for (let tx = x0; tx <= x1; tx++) {
      if (grid[row * cols + tx] !== Tile.Liquid) continue;
      const x = tx * TILE;
      const y = row * TILE;
      ctx.fillStyle = th.liquid;
      ctx.fillRect(x, y + 4, TILE, VIEW_H - y - 4);
      ctx.fillStyle = th.liquidDark;
      ctx.fillRect(x, y + 20, TILE, 12);
      for (let i = 0; i < TILE; i += 2) {
        const h = Math.round(Math.sin((x + i) * 0.13 + w.time * 0.05) * 1.6 + 2);
        ctx.fillStyle = th.liquid;
        ctx.fillRect(x + i, y + 4 - h, 2, h + 1);
        ctx.fillStyle = th.liquidLight;
        ctx.fillRect(x + i, y + 4 - h, 2, 1);
      }
      ctx.fillStyle = th.liquidLight;
      const drift = Math.floor(w.time / 14 + tx * 5) % 12;
      ctx.fillRect(x + drift, y + 12 + ((tx * 7) % 5), 4, 1);
    }
  }

  private drawWaves(w: World) {
    const { ctx } = this;
    for (const v of w.waves) {
      const cx = v.x + v.w / 2;
      const cy = v.y + v.h / 2;
      ctx.fillStyle = v.life % 4 < 2 ? "#fff1cf" : "#8fe0ea";
      for (let arc = 0; arc < 3; arc++) {
        const r = 11 - arc * 3;
        for (let a = -1; a <= 1; a += 0.14) {
          ctx.fillRect(Math.round(cx + v.dir * (Math.cos(a) * r - 6 - arc * 3)), Math.round(cy + Math.sin(a) * r), 2, 2);
        }
      }
    }
  }

  /** Postes de retorno e portal de saída. */
  private drawLandmarks(w: World) {
    const { ctx } = this;
    const rect = (c: string, x: number, y: number, ww: number, h: number) => {
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(x), Math.round(y), ww, h);
    };
    w.level.checkpoints.forEach((c, i) => {
      const on = i <= w.checkpoint;
      rect(INK, c.x + 5, c.y - 36, 5, 36);
      rect("#94603a", c.x + 6, c.y - 35, 3, 35);
      rect(INK, c.x + 3, c.y - 3, 9, 3);
      const wave = Math.sin(w.time * 0.12);
      for (let k = 0; k < 16; k++) {
        const y = c.y - 34 + Math.round(Math.sin(k * 0.4 - w.time * 0.12) * (on ? 1.4 : 0.4) + wave * 0.2);
        const cut = k > 12 ? k - 12 : 0;
        rect(INK, c.x + 10 + k, y - 1 + cut, 1, 13 - cut * 2);
        rect(on ? "#ffc629" : "#b9aa92", c.x + 10 + k, y + cut, 1, 11 - cut * 2);
        if (on && k > 3 && k < 10) rect("#d9541e", c.x + 10 + k, y + 4, 1, 3);
      }
    });

    const g = w.level.goal;
    const open = !w.boss || w.boss.finished;
    const x = g.x;
    const y = g.y;
    rect(INK, x - 1, y - 46, 36, 46);
    rect("#8c7f70", x, y - 45, 34, 45);
    rect("#b3a591", x, y - 45, 34, 3);
    rect("#b3a591", x, y - 45, 2, 45);
    rect("#655a52", x + 31, y - 42, 3, 42);
    for (let k = 1; k < 5; k++) {
      rect("#655a52", x, y - 45 + k * 9, 6, 1);
      rect("#655a52", x + 28, y - 41 + k * 9, 6, 1);
    }
    rect(INK, x + 6, y - 35, 22, 35);
    rect(INK, x + 9, y - 38, 16, 3);
    if (open) {
      rect("#f07b2e", x + 7, y - 34, 20, 34);
      rect("#ffc629", x + 10, y - 30, 14, 30);
      rect("#fff07a", x + 13, y - 25, 8, 25);
      for (let k = 0; k < 5; k++) {
        const t = (w.time * 0.4 + k * 9) % 38;
        rect("#ffffff", x + 9 + ((k * 7) % 16), y - t, 1, 2);
      }
    }
    rect(open ? "#ffc629" : "#655a52", x + 14, y - 43, 6, 4);
  }

  /** Pétalas, folhas, brilho, vento ou fagulhas: posição calculada pelo tempo. */
  private ambient(theme: ThemeId, cam: number, t: number) {
    if (this.calm) return;
    const { ctx, viewW } = this;
    const a = THEMES[theme].ambient;
    ctx.fillStyle = a.color;
    const span = viewW + 20;
    for (let i = 0; i < a.count; i++) {
      const sway = Math.sin(t * 0.02 + i * 1.7) * 8;
      const x = (((i * 97 + t * a.vx - cam * 0.7 + sway) % span) + span) % span;
      const y = (((i * 53 + t * a.vy) % VIEW_H) + VIEW_H) % VIEW_H;
      ctx.globalAlpha = i % 3 ? 0.9 : 0.5;
      ctx.fillRect(Math.round(x), Math.round(y), theme === "serra" ? 9 : i % 2 ? 2 : 1, i % 4 && theme !== "serra" ? 2 : 1);
    }
    ctx.globalAlpha = 1;
  }

  private number(text: string, x: number, y: number) {
    const { ctx } = this;
    const x0 = x - text.length * 2;
    for (const pass of [0, 1]) {
      ctx.fillStyle = pass ? "#fff1cf" : INK;
      [...text].forEach((ch, i) => {
        FONT[ch]?.forEach((bits, r) => {
          for (let b = 0; b < 3; b++) {
            if (!(bits & (4 >> b))) continue;
            const gx = x0 + i * 4 + b;
            if (pass) ctx.fillRect(gx, y + r, 1, 1);
            else ctx.fillRect(gx - 1, y + r - 1, 3, 3);
          }
        });
      });
    }
  }
}
