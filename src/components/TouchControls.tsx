import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { Action } from "../game/engine/input";
import type { Game } from "../game/game";
import { cn } from "../utils/cn";

function Arrow({ flip }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 8 8" shapeRendering="crispEdges" className={cn("size-9", flip && "-scale-x-100")} aria-hidden>
      <path fill="currentColor" d="M2 0h2v1h1v1h1v1h1v2H6v1H5v1H4v1H2z" />
    </svg>
  );
}

/** Direcional: o polegar pode deslizar de um lado ao outro sem levantar. */
function Pad({ game, tall }: { game: Game; tall: boolean }) {
  const [side, setSide] = useState<Action | null>(null);
  const pointer = useRef<number | null>(null);

  const apply = (next: Action | null) => {
    (["left", "right"] as const).forEach((a) => (a === next ? game.input.press(a, "touch") : game.input.release(a, "touch")));
    setSide(next);
  };
  const track = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    apply(e.clientX < r.left + r.width / 2 ? "left" : "right");
  };
  const end = (e: PointerEvent) => {
    if (e.pointerId !== pointer.current) return;
    pointer.current = null;
    apply(null);
  };

  return (
    <div
      role="group"
      aria-label="Direcional: esquerda e direita"
      className="pointer-events-auto flex touch-none gap-1 p-2"
      onPointerDown={(e) => {
        pointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        track(e);
      }}
      onPointerMove={(e) => e.pointerId === pointer.current && track(e)}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      {(["left", "right"] as const).map((a) => (
        <span
          key={a}
          className={cn("notched grid place-items-center bg-ink/60 text-cream", tall ? "size-20" : "size-16", side === a && "bg-clay")}
        >
          <Arrow flip={a === "left"} />
        </span>
      ))}
    </div>
  );
}

function HoldButton({ game, action, className, children }: { game: Game; action: Action; className?: string; children: ReactNode }) {
  const [down, setDown] = useState(false);
  const release = () => {
    game.input.release(action, "touch");
    setDown(false);
  };
  return (
    <button
      type="button"
      tabIndex={-1}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        game.input.press(action, "touch");
        setDown(true);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
      className={cn("notched pointer-events-auto grid touch-none place-items-center text-lg", className, down && "brightness-125")}
    >
      {children}
    </button>
  );
}

export function TouchControls({ game, tall, runLocked, top }: { game: Game; tall: boolean; runLocked: boolean; top: number }) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 flex justify-between px-[max(0.75rem,env(safe-area-inset-left))]",
        tall ? "items-center" : "items-end pb-[max(0.5rem,env(safe-area-inset-bottom))]",
      )}
      style={tall ? { top } : undefined}
    >
      <Pad game={game} tall={tall} />
      <div className="grid grid-cols-[auto_auto] items-end gap-2 p-2">
        <button
          type="button"
          tabIndex={-1}
          aria-pressed={runLocked}
          onPointerDown={() => game.toggleRun()}
          className={cn(
            "notched pointer-events-auto col-span-2 h-11 touch-none justify-self-end px-4 text-base",
            runLocked ? "bg-ipe text-ink" : "bg-ink/60 text-cream",
          )}
        >
          Correr
        </button>
        <HoldButton game={game} action="howl" className={cn("bg-ink/60 text-cream", tall ? "size-18" : "size-16")}>
          Uivar
        </HoldButton>
        <HoldButton game={game} action="jump" className={cn("bg-guara/85 text-ink", tall ? "size-22" : "size-18")}>
          Pular
        </HoldButton>
      </div>
    </div>
  );
}
