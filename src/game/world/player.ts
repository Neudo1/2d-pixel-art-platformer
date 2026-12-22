import { PLAYER, TILE } from "../config";
import { Tile, type Body, type Controls } from "../types";
import { moveX, moveY, tileAt } from "./physics";
import type { Platform } from "./entities";
import type { World } from "./world";

export interface Player extends Body {
  dir: 1 | -1;
  coyote: number;
  buffer: number;
  /** Verdadeiro enquanto a subida atual veio de um pulo que pode ser encurtado. */
  cuttable: boolean;
  cut: boolean;
  inv: number;
  star: number;
  howl: number;
  hurt: number;
  riding: Platform | null;
  anim: number;
}

export function createPlayer(x: number, y: number): Player {
  return {
    x,
    y,
    w: PLAYER.w,
    h: PLAYER.h,
    vx: 0,
    vy: 0,
    onGround: false,
    dir: 1,
    coyote: 0,
    buffer: 0,
    cuttable: false,
    cut: false,
    inv: 0,
    star: 0,
    howl: 0,
    hurt: 0,
    riding: null,
    anim: 0,
  };
}

function approach(v: number, target: number, amount: number) {
  return v < target ? Math.min(v + amount, target) : Math.max(v - amount, target);
}

export function updatePlayer(p: Player, c: Controls, world: World) {
  if (p.inv > 0) p.inv--;
  if (p.star > 0) p.star--;
  if (p.howl > 0) p.howl--;
  if (p.hurt > 0) p.hurt--;

  // Acompanha a plataforma móvel em que está apoiado.
  if (p.riding) {
    moveX(world.level, p, p.riding.dx);
    p.y = p.riding.y - p.h;
  }

  const axis = p.hurt > 0 ? 0 : Number(c.right) - Number(c.left);
  if (axis !== 0) {
    p.dir = axis as 1 | -1;
    const target = axis * (c.run ? PLAYER.run : PLAYER.walk);
    const turning = Math.sign(p.vx) !== axis && p.vx !== 0;
    const accel = (p.onGround ? PLAYER.accel : PLAYER.airAccel) * (turning ? 2 : 1);
    p.vx = approach(p.vx, target, accel);
  } else if (p.hurt === 0) {
    p.vx = approach(p.vx, 0, p.onGround ? PLAYER.friction : PLAYER.airAccel);
  }

  p.coyote = p.onGround ? PLAYER.coyote : Math.max(0, p.coyote - 1);
  p.buffer = c.jumpPressed ? PLAYER.buffer : Math.max(0, p.buffer - 1);
  if (p.buffer > 0 && p.coyote > 0) {
    p.vy = -PLAYER.jump;
    p.buffer = 0;
    p.coyote = 0;
    p.onGround = false;
    p.cuttable = true;
    p.cut = false;
    world.sound("jump");
    world.dust(p.x + p.w / 2, p.y + p.h, 4);
  }

  if (c.howlPressed && p.howl === 0 && p.hurt === 0) {
    p.howl = PLAYER.howlCooldown;
    world.shootWave(p);
  }

  if (p.vy < 0) {
    if (p.cuttable && !c.jump) p.cut = true;
    p.vy += p.cut ? PLAYER.gravityCut : PLAYER.gravityUp;
  } else {
    p.cut = false;
    p.cuttable = false;
    p.vy = Math.min(p.vy + PLAYER.gravityDown, PLAYER.maxFall);
  }

  if (moveX(world.level, p, p.vx)) p.vx = 0;
  const wasAir = !p.onGround;
  const fallSpeed = p.vy;
  const prevBottom = p.y + p.h;
  const bumped = moveY(world.level, p, p.vy);
  if (bumped) world.hitBlock(bumped.tx, bumped.ty);

  p.riding = null;
  if (p.vy >= 0 && !p.onGround) {
    for (const plat of world.platforms) {
      if (plat.fallen || p.x + p.w <= plat.x || p.x >= plat.x + plat.w) continue;
      const tolerance = 1 + Math.max(0, -plat.dy);
      if (prevBottom <= plat.y + tolerance && p.y + p.h >= plat.y) {
        p.y = plat.y - p.h;
        p.vy = 0;
        p.onGround = true;
        p.riding = plat;
        if (plat.kind === "crumble" && plat.timer === 0) plat.timer = 1;
        break;
      }
    }
  }
  if (wasAir && p.onGround && fallSpeed > 3) world.dust(p.x + p.w / 2, p.y + p.h, 3);
  p.anim += Math.abs(p.vx);

  // Perigos do cenário.
  const cx = Math.floor((p.x + p.w / 2) / TILE);
  const feet = p.y + p.h;
  if (tileAt(world.level, cx, Math.floor((feet - 4) / TILE)) === Tile.Spike) world.hurtPlayer(-p.dir);
  if (tileAt(world.level, cx, Math.floor((feet - 9) / TILE)) === Tile.Liquid || p.y > 15 * TILE) {
    world.killPlayer();
  }
}
