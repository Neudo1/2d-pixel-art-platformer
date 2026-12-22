import { overlaps } from "./physics";
import type { World } from "./world";

const MAX_HP = 6;
const SEGMENTS = 16;
const SPACING = 4;

type Phase = "voo" | "aviso" | "rasante" | "cansado" | "fuga" | "derrota";

/**
 * Boitatá, a serpente de fogo.
 * Ciclo: voa cuspindo fogo -> avisa -> cruza a arena rente ao chão -> cansa.
 * A cabeça só pode ser ferida nos momentos em que não está invulnerável;
 * com metade da vida o ciclo acelera.
 */
export class Boss {
  readonly maxHp = MAX_HP;
  hp = MAX_HP;
  x: number;
  y: number;
  readonly w = 22;
  readonly h = 16;
  dir: 1 | -1 = -1;
  phase: Phase = "voo";
  t = 0;
  inv = 0;
  active = false;
  /** Posições passadas da cabeça; o corpo segue esse rastro. */
  trail: { x: number; y: number }[] = [];
  private readonly arena: { x0: number; x1: number; floor: number };

  constructor(arena: { x0: number; x1: number; floor: number }) {
    this.arena = arena;
    this.x = arena.x1 - 80;
    this.y = 40;
    this.fillTrail();
  }

  get defeated() {
    return this.phase === "derrota";
  }

  get finished() {
    return this.phase === "derrota" && this.t > 130;
  }

  private get fast() {
    return this.hp <= MAX_HP / 2;
  }

  private fillTrail() {
    this.trail = Array.from({ length: SEGMENTS * SPACING }, (_, i) => ({ x: this.x + i * 0.9, y: this.y }));
  }

  segments() {
    return Array.from({ length: SEGMENTS }, (_, i) => {
      const p = this.trail[Math.min((i + 1) * SPACING, this.trail.length) - 1];
      return { x: p.x + this.w / 2, y: p.y + this.h / 2, r: Math.max(2, 8 - i * 0.36) };
    });
  }

  private go(phase: Phase) {
    this.phase = phase;
    this.t = 0;
  }

  private moveTo(x: number, y: number, speed: number) {
    const dx = x - this.x;
    const dy = y - this.y;
    const d = Math.hypot(dx, dy);
    if (d <= speed) {
      this.x = x;
      this.y = y;
      return true;
    }
    this.x += (dx / d) * speed;
    this.y += (dy / d) * speed;
    return false;
  }

  update(world: World) {
    if (!this.active) return;
    this.t++;
    if (this.inv > 0) this.inv--;
    const { x0, x1, floor } = this.arena;
    const p = world.player;
    const mid = (x0 + x1) / 2 - this.w / 2;
    const speed = this.fast ? 1.35 : 1;

    switch (this.phase) {
      case "voo": {
        const a = this.t * 0.022 * speed;
        this.moveTo(mid + Math.cos(a) * 150, 52 + Math.sin(a * 2) * 26, 2.6 * speed);
        this.dir = p.x < this.x ? -1 : 1;
        const rate = this.fast ? 52 : 76;
        if (this.t % rate === rate - 1) {
          const dx = p.x - this.x;
          const dy = p.y - this.y;
          const d = Math.hypot(dx, dy) || 1;
          world.shoot({
            kind: "fogo",
            x: this.x + this.w / 2 - 4,
            y: this.y + this.h / 2,
            w: 8,
            h: 8,
            vx: (dx / d) * 1.7,
            vy: (dy / d) * 1.7,
            gravity: 0,
            life: 180,
          });
          world.sound("spit");
        }
        if (this.t > (this.fast ? 210 : 280)) this.go("aviso");
        break;
      }
      case "aviso": {
        // Vai para o lado oposto ao jogador e encara, dando tempo de reagir.
        if (this.t === 1) this.dir = p.x < mid ? -1 : 1;
        const side = this.dir < 0 ? x1 - this.w - 14 : x0 + 14;
        const there = this.moveTo(side, floor - this.h - 2, 3 * speed);
        if (!there) this.t = Math.min(this.t, 2);
        if (this.t === 3) world.shake(8);
        if (this.t > 34) this.go("rasante");
        break;
      }
      case "rasante": {
        this.x += this.dir * 2.7 * speed;
        this.y = floor - this.h - 2 + Math.sin(this.t * 0.2) * 2;
        if (this.x < x0 + 14 || this.x + this.w > x1 - 14) this.go("cansado");
        break;
      }
      case "cansado": {
        if (this.t === 1) {
          world.shake(12);
          this.dir = -this.dir as 1 | -1;
        }
        if (this.t > (this.fast ? 90 : 120)) this.go("fuga");
        break;
      }
      case "fuga": {
        if (this.moveTo(mid, 50, 3) || this.t > 90) this.go("voo");
        break;
      }
      case "derrota": {
        this.y = Math.min(this.y + 0.5, floor - this.h);
        if (this.t % 7 === 0 && this.t < 120) {
          const s = this.segments()[Math.floor(this.t / 7) % SEGMENTS];
          world.burst(s.x, s.y, "#ffc629", 10);
          world.shake(4);
        }
        return;
      }
    }

    if (this.phase !== "cansado") {
      this.trail.unshift({ x: this.x, y: this.y });
      this.trail.length = SEGMENTS * SPACING;
    }
    this.collide(world);
  }

  private collide(world: World) {
    const p = world.player;
    for (const w of world.waves) {
      if (overlaps(w, this) && this.hurt(world)) w.life = 0;
    }
    if (overlaps(p, this)) {
      const above = p.vy > 0 && p.y + p.h < this.y + 10;
      if (p.star > 0) this.hurt(world);
      else if (above) {
        this.hurt(world);
        world.bouncePlayer();
        p.inv = Math.max(p.inv, 24);
      } else if (this.inv === 0 && this.phase !== "cansado") world.hurtPlayer(p.x < this.x ? -1 : 1);
      return;
    }
    // O corpo queima, exceto quando a serpente está cansada.
    if (this.phase === "cansado" || this.phase === "fuga") return;
    // Depois da fuga a cauda ainda está perto do chão; espera ela subir.
    if (this.phase === "voo" && this.t < SEGMENTS * SPACING) return;
    for (const s of this.segments()) {
      const r = s.r - 2;
      if (r > 1 && overlaps(p, { x: s.x - r, y: s.y - r, w: r * 2, h: r * 2 })) {
        world.hurtPlayer(p.x < s.x ? -1 : 1);
        return;
      }
    }
  }

  private hurt(world: World): boolean {
    if (this.inv > 0 || this.phase === "derrota") return false;
    this.hp--;
    this.inv = 70;
    world.shake(10);
    world.burst(this.x + this.w / 2, this.y + this.h / 2, "#ffc629", 14);
    if (this.hp <= 0) {
      this.go("derrota");
      world.bossDefeated(this.x, this.y);
    } else {
      world.sound("bossHit");
      this.go("fuga");
    }
    return true;
  }
}
