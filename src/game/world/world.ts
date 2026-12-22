import { PLAYER, RULES, SCORE, TILE } from "../config";
import { Tile, type Controls, type ItemType, type LevelData, type RunStats, type SoundName } from "../types";
import { Boss } from "./boss";
import { createEnemy, ENEMY_SPECS, updateEnemy, type Enemy } from "./enemies";
import {
  createPlatform,
  updatePlatform,
  type Item,
  type Particle,
  type Platform,
  type Popup,
  type Projectile,
  type Wave,
} from "./entities";
import { isSolid, overlaps, tileAt, type Rect } from "./physics";
import { createPlayer, updatePlayer, type Player } from "./player";

export type WorldStatus = "playing" | "dying" | "clearing" | "cleared" | "gameover";

const ACTIVE_RANGE = 430;
const MAX_PARTICLES = 160;

/**
 * Estado e regras de uma fase em andamento. Não conhece canvas, DOM nem áudio:
 * comunica sons por `onSound`, o que permite testar a simulação isoladamente.
 */
export class World {
  readonly level: LevelData;
  readonly stats: RunStats;
  readonly width: number;
  player: Player;
  enemies: Enemy[] = [];
  platforms: Platform[] = [];
  items: Item[] = [];
  projectiles: Projectile[] = [];
  waves: Wave[] = [];
  particles: Particle[] = [];
  popups: Popup[] = [];
  boss: Boss | null = null;
  status: WorldStatus = "playing";
  statusTime = 0;
  time = 0;
  flowers = [false, false, false];
  checkpoint = -1;
  /** Blocos que acabaram de levar cabeçada: célula -> quadros restantes. */
  bumps = new Map<number, number>();
  springs: { x: number; y: number; t: number }[];
  hint = -1;
  hintTime = 0;
  cameraX = 0;
  shakeTime = 0;
  onSound: (name: SoundName) => void = () => {};
  private combo = 0;

  constructor(level: LevelData, stats: RunStats) {
    // A grade é copiada porque caixas e blocos mudam durante a fase.
    this.level = { ...level, grid: level.grid.slice() };
    this.stats = stats;
    this.width = level.cols * TILE;
    this.player = createPlayer(level.start.x, level.start.y);
    let flower = 0;
    this.items = level.items.map((i) => this.makeItem(i.type, i.x, i.y, i.type === "flor" ? flower++ : -1));
    this.springs = level.springs.map((s) => ({ ...s, t: 0 }));
    this.spawnActors();
  }

  // --- API usada pelas entidades -------------------------------------------

  sound(name: SoundName) {
    this.onSound(name);
  }

  shake(frames: number) {
    this.shakeTime = Math.max(this.shakeTime, frames);
  }

  shoot(p: Projectile) {
    this.projectiles.push(p);
  }

  shootWave(p: Player) {
    this.waves.push({
      x: p.dir > 0 ? p.x + p.w : p.x - 10,
      y: p.y - 3,
      w: 10,
      h: 22,
      dir: p.dir,
      life: 22,
    });
    this.sound("howl");
  }

  bouncePlayer(strength = 4.2) {
    this.player.vy = -strength;
    this.player.cuttable = false;
    this.player.cut = false;
    this.player.riding = null;
    this.player.coyote = 0;
  }

  hurtPlayer(pushDir: number) {
    const p = this.player;
    if (p.inv > 0 || p.star > 0 || this.status !== "playing") return;
    this.stats.hearts--;
    if (this.stats.hearts <= 0) {
      this.killPlayer();
      return;
    }
    p.inv = PLAYER.invulnerable;
    p.hurt = 18;
    p.vx = pushDir * 1.8;
    this.bouncePlayer(2.6);
    this.sound("hurt");
    this.shake(6);
  }

  killPlayer() {
    if (this.status !== "playing") return;
    this.stats.hearts = 0;
    this.status = "dying";
    this.statusTime = 0;
    this.player.vx = 0;
    this.player.vy = -4.6;
    this.sound("die");
    this.shake(10);
  }

  hitBlock(tx: number, ty: number) {
    const t = tileAt(this.level, tx, ty);
    const cell = ty * this.level.cols + tx;
    const x = tx * TILE;
    const y = ty * TILE;
    if (t === Tile.Crate) {
      this.breakCrate(tx, ty);
      return;
    }
    if (t < Tile.BlockCoin || t > Tile.BlockUsed) return;
    this.bumps.set(cell, 10);
    if (t === Tile.BlockUsed) {
      this.sound("block");
      return;
    }
    this.level.grid[cell] = Tile.BlockUsed;
    if (t === Tile.BlockCoin) {
      this.collectCoin(x + 8, y - 6);
      this.burst(x + 8, y - 4, "#ffc629", 6);
    } else {
      const type: ItemType = t === Tile.BlockFruit ? "fruta" : t === Tile.BlockStar ? "guarana" : "vida";
      const item = this.makeItem(type, x + 2, y + 2, -1);
      item.rising = 18;
      this.items.push(item);
      this.sound("block");
    }
    // Inimigos em cima do bloco também são atingidos.
    for (const e of this.enemies) {
      if (!e.dead && e.type !== "brasa" && overlaps(e, { x, y: y - 6, w: TILE, h: 6 })) this.defeat(e);
    }
  }

  dust(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      this.particle(x + (Math.random() - 0.5) * 10, y - 1, (Math.random() - 0.5) * 1.2, -Math.random() * 0.6, 0, 18, 2, "#fff1cf");
    }
  }

  burst(x: number, y: number, color: string, n: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 0.6 + Math.random() * 1.8;
      this.particle(x, y, Math.cos(a) * s, Math.sin(a) * s - 0.6, 0.09, 24 + Math.random() * 14, 2, color);
    }
  }

  bossDefeated(x: number, y: number) {
    this.projectiles = [];
    this.addScore(SCORE.boss, x + 10, y);
    this.sound("bossDie");
  }

  // --- Laço principal --------------------------------------------------------

  update(c: Controls, viewW: number) {
    if (this.shakeTime > 0) this.shakeTime--;
    this.updateEffects();

    if (this.status === "dying") {
      this.statusTime++;
      if (this.statusTime > 14) {
        this.player.vy += 0.25;
        this.player.y += this.player.vy;
      }
      if (this.statusTime > 90) this.loseLife(viewW);
      return;
    }
    if (this.status === "clearing") {
      this.statusTime++;
      if (this.statusTime > 60) this.status = "cleared";
      return;
    }
    if (this.status !== "playing") return;

    this.time++;
    for (const p of this.platforms) updatePlatform(p, this.time);
    updatePlayer(this.player, c, this);
    if (this.player.onGround) this.combo = 0;
    this.updateBoss();
    this.updateEnemies();
    this.updateShots();
    this.updateItems();
    this.updateTriggers();
    this.updateCamera(viewW);
  }

  snapCamera(viewW: number) {
    const p = this.player;
    this.cameraX = Math.max(0, Math.min(this.width - viewW, p.x + p.w / 2 - viewW * 0.42));
  }

  // --- Internos --------------------------------------------------------------

  private makeItem(type: ItemType, x: number, y: number, flower: number): Item {
    return { type, x, y, w: 12, h: 12, vy: 0, flower, rising: 0, taken: false };
  }

  /** (Re)cria tudo que volta ao estado inicial quando o jogador perde uma vida. */
  private spawnActors() {
    this.enemies = this.level.enemies.map((e) => createEnemy(e.type, e.x, e.y));
    this.platforms = this.level.platforms.map(createPlatform);
    this.projectiles = [];
    this.waves = [];
    this.boss = this.level.boss ? new Boss(this.level.boss) : null;
  }

  private loseLife(viewW: number) {
    this.stats.lives--;
    if (this.stats.lives <= 0) {
      this.status = "gameover";
      return;
    }
    this.stats.hearts = PLAYER.hearts;
    const cp = this.level.checkpoints[this.checkpoint];
    const spawn = cp ? { x: cp.x, y: cp.y - PLAYER.h } : this.level.start;
    this.player = createPlayer(spawn.x, spawn.y);
    this.player.inv = 60;
    this.spawnActors();
    this.status = "playing";
    this.statusTime = 0;
    this.snapCamera(viewW);
  }

  private addScore(points: number, x: number, y: number) {
    this.stats.score += points;
    this.popups.push({ x, y, text: String(points), life: 45 });
  }

  private gainLife(x: number, y: number) {
    this.stats.lives = Math.min(RULES.maxLives, this.stats.lives + 1);
    this.popups.push({ x, y: y - 8, text: "+1", life: 70 });
    this.sound("life");
  }

  private collectCoin(x: number, y: number) {
    this.stats.coins++;
    this.stats.score += SCORE.coin;
    this.sound("coin");
    if (this.stats.coins % RULES.coinsPerLife === 0) this.gainLife(x, y);
  }

  private defeat(e: Enemy) {
    e.dead = 1;
    e.vy = -2.5;
    e.vx = this.player.dir * 0.8;
    this.combo++;
    const points = ENEMY_SPECS[e.type].score * Math.min(this.combo, 8);
    this.addScore(points, e.x + e.w / 2, e.y);
    this.burst(e.x + e.w / 2, e.y + e.h / 2, "#fff1cf", 6);
    this.sound("stomp");
  }

  private breakCrate(tx: number, ty: number) {
    this.level.grid[ty * this.level.cols + tx] = Tile.Empty;
    this.stats.score += SCORE.crate;
    this.burst(tx * TILE + 8, ty * TILE + 8, "#b57840", 9);
    this.sound("crate");
  }

  private updateBoss() {
    const boss = this.boss;
    const arena = this.level.boss;
    if (!boss || !arena) return;
    const p = this.player;
    if (!boss.active && p.x > arena.x0 + 24) {
      boss.active = true;
      this.shake(20);
      this.sound("bossHit");
    }
    boss.update(this);
    // Enquanto a luta dura, ninguém sai da arena.
    if (boss.active && !boss.finished) {
      p.x = Math.max(arena.x0, Math.min(arena.x1 - p.w, p.x));
    }
  }

  private updateEnemies() {
    const p = this.player;
    for (const e of this.enemies) {
      if (Math.abs(e.x - p.x) > ACTIVE_RANGE) continue;
      updateEnemy(e, this);
      if (e.dead || this.status !== "playing") continue;
      const spec = ENEMY_SPECS[e.type];
      if (spec.howlable) {
        const wave = this.waves.find((w) => overlaps(w, e));
        if (wave) {
          this.defeat(e);
          continue;
        }
      }
      if (!overlaps(p, e)) continue;
      if (p.star > 0 && spec.howlable) this.defeat(e);
      else if (spec.stompable && p.vy > 0 && p.y + p.h - p.vy <= e.y + 6) {
        this.defeat(e);
        this.bouncePlayer();
      } else this.hurtPlayer(p.x + p.w / 2 < e.x + e.w / 2 ? -1 : 1);
    }
    this.enemies = this.enemies.filter((e) => e.dead < 90 && e.y < 20 * TILE);
  }

  private updateShots() {
    for (const w of this.waves) {
      w.life--;
      w.x += w.dir * 4;
      const tx = Math.floor((w.dir > 0 ? w.x + w.w : w.x) / TILE);
      const y0 = Math.floor((w.y + 4) / TILE);
      const y1 = Math.floor((w.y + w.h - 3) / TILE);
      for (let ty = y0; ty <= y1; ty++) {
        const t = tileAt(this.level, tx, ty);
        if (t === Tile.Crate) this.breakCrate(tx, ty);
        if (isSolid(t)) w.life = 0;
      }
      for (const s of this.projectiles) if (overlaps(w, s)) s.life = 0;
    }
    this.waves = this.waves.filter((w) => w.life > 0);

    for (const s of this.projectiles) {
      s.life--;
      s.vy += s.gravity;
      s.x += s.vx;
      s.y += s.vy;
      if (overlaps(s, this.player)) {
        this.hurtPlayer(Math.sign(s.vx) || 1);
        s.life = 0;
      }
      const t = tileAt(this.level, Math.floor((s.x + s.w / 2) / TILE), Math.floor((s.y + s.h / 2) / TILE));
      if (isSolid(t)) s.life = 0;
      if (s.life <= 0) this.burst(s.x + 3, s.y + 3, s.kind === "fogo" ? "#f07b2e" : "#86c452", 4);
    }
    this.projectiles = this.projectiles.filter((s) => s.life > 0);
  }

  private updateItems() {
    const p = this.player;
    for (const i of this.items) {
      if (i.rising > 0) {
        i.rising--;
        i.y -= 1;
        continue;
      }
      if (!overlaps(p, i)) continue;
      i.taken = true;
      const cx = i.x + 6;
      switch (i.type) {
        case "moeda":
          this.collectCoin(cx, i.y);
          this.burst(cx, i.y + 6, "#ffe27a", 3);
          break;
        case "flor":
          this.flowers[i.flower] = true;
          this.addScore(SCORE.flower, cx, i.y);
          this.burst(cx, i.y + 6, "#ffc629", 14);
          this.sound("flower");
          break;
        case "fruta":
          this.stats.hearts = Math.min(PLAYER.hearts, this.stats.hearts + 1);
          this.addScore(SCORE.item, cx, i.y);
          this.sound("item");
          break;
        case "guarana":
          p.star = PLAYER.starTime;
          this.addScore(SCORE.item, cx, i.y);
          this.sound("item");
          break;
        case "vida":
          this.gainLife(cx, i.y);
          break;
      }
    }
    this.items = this.items.filter((i) => !i.taken);
  }

  private updateTriggers() {
    const p = this.player;
    for (const s of this.springs) {
      if (s.t > 0) s.t--;
      if (p.vy > 0 && overlaps(p, { x: s.x, y: s.y + 2, w: TILE, h: 10 })) {
        p.y = s.y + 2 - p.h;
        this.bouncePlayer(7.2);
        s.t = 16;
        this.sound("spring");
      }
    }
    this.level.checkpoints.forEach((c, i) => {
      if (i > this.checkpoint && p.x + p.w > c.x && p.x < c.x + TILE && p.y < c.y) {
        this.checkpoint = i;
        this.burst(c.x + 8, c.y - 26, "#ffc629", 10);
        this.sound("checkpoint");
      }
    });
    this.level.hints.forEach((h, i) => {
      if (i > this.hint && p.x >= h.x) {
        this.hint = i;
        this.hintTime = 330;
      }
    });
    if (this.hintTime > 0) this.hintTime--;

    const g = this.level.goal;
    const door: Rect = { x: g.x + 12, y: g.y - 40, w: 10, h: 40 };
    if (overlaps(p, door) && (!this.boss || this.boss.finished)) {
      this.status = "clearing";
      this.statusTime = 0;
      this.burst(g.x + 16, g.y - 20, "#ffc629", 20);
      this.sound("clear");
    }
  }

  private updateCamera(viewW: number) {
    const p = this.player;
    let min = 0;
    let max = this.width - viewW;
    const arena = this.level.boss;
    if (arena && this.boss?.active && !this.boss.finished) {
      const size = arena.x1 - arena.x0;
      if (size <= viewW) min = max = arena.x0 - (viewW - size) / 2;
      else {
        min = arena.x0;
        max = arena.x1 - viewW;
      }
    }
    const target = p.x + p.w / 2 - viewW * 0.45 + p.dir * viewW * 0.07 + p.vx * 8;
    const clamped = Math.max(min, Math.min(max, target));
    this.cameraX += (clamped - this.cameraX) * 0.09;
  }

  private particle(x: number, y: number, vx: number, vy: number, g: number, life: number, size: number, color: string) {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push({ x, y, vx, vy, g, life, max: life, size, color });
  }

  private updateEffects() {
    for (const p of this.particles) {
      p.life--;
      p.vy += p.g;
      p.x += p.vx;
      p.y += p.vy;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const p of this.popups) {
      p.life--;
      p.y -= 0.4;
    }
    this.popups = this.popups.filter((p) => p.life > 0);
    for (const [k, v] of this.bumps) {
      if (v <= 1) this.bumps.delete(k);
      else this.bumps.set(k, v - 1);
    }
  }
}
