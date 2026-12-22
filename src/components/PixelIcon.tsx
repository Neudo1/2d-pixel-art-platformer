import { sprite, spriteUrl, type SpriteName } from "../game/render/sprites";
import { cn } from "../utils/cn";

/** Mostra um sprite do jogo na interface, em múltiplos inteiros de pixel. */
export function PixelIcon({ name, scale = 2, className }: { name: SpriteName; scale?: number; className?: string }) {
  const s = sprite(name);
  return (
    <img
      src={spriteUrl(name)}
      alt=""
      draggable={false}
      width={s.w * scale}
      height={s.h * scale}
      className={cn("pixelated max-w-none shrink-0", className)}
      style={{ width: s.w * scale, height: s.h * scale }}
    />
  );
}
