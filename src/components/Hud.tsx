import type { Game, UiState } from "../game/game";
import { cn } from "../utils/cn";
import { PixelIcon } from "./PixelIcon";

export function Hud({ ui, game, touch }: { ui: UiState; game: Game; touch: boolean }) {
  const hint = ui.hint && (touch ? ui.hint.touch : ui.hint.keyboard);
  return (
    <div className="outlined pointer-events-none absolute inset-0 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))] text-xl leading-none text-cream tabular-nums">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <div className="flex gap-0.5" role="img" aria-label={`Energia: ${ui.hearts} de 3`}>
              {[0, 1, 2].map((i) => (
                <PixelIcon key={i} name="coracao" className={cn(i >= ui.hearts && "opacity-60 brightness-[0.25]")} />
              ))}
            </div>
            <div className="flex items-center gap-1" role="img" aria-label={`Vidas: ${ui.lives}`}>
              <PixelIcon name="vida" />
              <span>×{ui.lives}</span>
            </div>
          </div>
          <div
            className="flex gap-1"
            role="img"
            aria-label={`Flores de ipê: ${ui.flowers.filter(Boolean).length} de 3`}
          >
            {ui.flowers.map((f, i) => (
              <PixelIcon key={i} name="flor" scale={1.5} className={cn(!f && "opacity-60 brightness-[0.25]")} />
            ))}
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="flex flex-col items-end gap-2">
            <span aria-label={`Pontos: ${ui.score}`}>{String(ui.score).padStart(6, "0")}</span>
            <span className="flex items-center gap-1" aria-label={`Moedas: ${ui.coins}`}>
              <PixelIcon name="moeda0" />
              {ui.coins}
            </span>
          </div>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Pausar"
            onClick={() => game.togglePause()}
            className="notched pointer-events-auto grid size-11 place-items-center bg-ink/75 hover:bg-clay"
          >
            <span className="flex gap-1.5">
              <i className="h-4 w-1.5 bg-cream" />
              <i className="h-4 w-1.5 bg-cream" />
            </span>
          </button>
        </div>
      </div>

      {ui.boss && (
        <div className="mx-auto mt-2 w-56 max-w-[60%]" role="img" aria-label={`Boitatá: ${ui.boss.hp} de ${ui.boss.max}`}>
          <p className="mb-1.5 text-center text-lg">Boitatá</p>
          <div className="flex gap-1 bg-ink p-1">
            {Array.from({ length: ui.boss.max }, (_, i) => (
              <i key={i} className={cn("h-2.5 flex-1", i < ui.boss!.hp ? "bg-guara" : "bg-bark")} />
            ))}
          </div>
        </div>
      )}
      {!ui.boss && ui.star > 0 && (
        <p className="mt-1 flex items-center justify-center gap-2">
          <PixelIcon name="guarana" /> {ui.star}
        </p>
      )}
      {!ui.boss && ui.star === 0 && hint && (
        <p className="mx-auto mt-3 max-w-[min(30rem,86%)] text-center text-lg leading-snug text-balance">{hint}</p>
      )}
    </div>
  );
}
