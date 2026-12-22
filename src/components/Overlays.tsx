import type { ReactNode } from "react";
import type { Game, UiState } from "../game/game";
import { cn } from "../utils/cn";
import { MenuList, type MenuOption } from "./MenuList";
import { PixelIcon } from "./PixelIcon";

const fmt = (n: number) => n.toLocaleString("pt-BR");
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function Dialog({ title, options, children }: { title: string; options: MenuOption[]; children?: ReactNode }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-ink/60 p-5">
      <section role="dialog" aria-modal aria-label={title} className="panel scroll-area max-h-full w-full max-w-md p-4">
        <h2 className="mb-3 text-center text-3xl leading-tight text-ipe sm:text-4xl">{title}</h2>
        {children}
        <MenuList options={options} />
      </section>
    </div>
  );
}

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="mb-3 px-2 text-lg tabular-nums">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4">
          <dt className="text-straw">{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Tally({ ui }: { ui: UiState }) {
  const r = ui.result;
  if (!r) return null;
  return (
    <>
      <div className="mb-3 flex justify-center gap-3" role="img" aria-label={`${r.flowers.filter(Boolean).length} de 3 flores de ipê`}>
        {r.flowers.map((f, i) => (
          <PixelIcon key={i} name="flor" className={cn(!f && "opacity-60 brightness-[0.25]")} />
        ))}
      </div>
      <Rows
        rows={[
          ["Tempo", clock(r.time)],
          ["Bônus de tempo", fmt(r.timeBonus)],
          ["Bônus de energia", fmt(r.heartBonus)],
          ["Pontuação total", fmt(ui.score)],
        ]}
      />
    </>
  );
}

const Record = ({ show }: { show: boolean }) => (show ? <p className="mb-2 text-center text-lg text-guara">Novo recorde!</p> : null);

export function Overlays({ ui, game }: { ui: UiState; game: Game }) {
  const menu: MenuOption = { label: "Voltar ao menu", onSelect: () => game.toMenu() };
  const retry = (label: string): MenuOption => ({ label, onSelect: () => game.start(ui.levelIndex) });

  switch (ui.screen) {
    case "intro":
      return (
        <div className="pointer-events-none absolute inset-0 grid place-items-center" style={ui.tall ? { height: ui.canvas.height } : undefined}>
          <div className="level-card outlined text-center text-cream" role="status">
            <p className="text-2xl">Fase {ui.levelIndex + 1}</p>
            <p className="text-[clamp(2.2rem,10vmin,4.5rem)] leading-none text-ipe">{ui.levelName}</p>
            <p className="mt-3 text-xl">{ui.levelSubtitle}</p>
          </div>
        </div>
      );
    case "paused":
      return (
        <Dialog
          title="Jogo pausado"
          options={[
            { label: "Continuar", onSelect: () => game.togglePause() },
            { label: "Som", detail: ui.muted ? "Desligado" : "Ligado", onSelect: () => game.toggleMute() },
            { ...retry("Recomeçar fase"), detail: "Zera os pontos" },
            menu,
          ]}
        />
      );
    case "result":
      return (
        <Dialog title="Fase concluída" options={[{ label: "Próxima fase", onSelect: () => game.nextLevel() }, menu]}>
          <Tally ui={ui} />
        </Dialog>
      );
    case "gameover":
      return (
        <Dialog title="Fim de jogo" options={[retry("Tentar de novo"), menu]}>
          <Record show={ui.newRecord} />
          <Rows
            rows={[
              ["Fase", ui.levelName],
              ["Pontuação", fmt(ui.score)],
              ["Recorde", fmt(ui.highScore)],
            ]}
          />
        </Dialog>
      );
    case "victory":
      return (
        <Dialog title="O fogo se apagou" options={[{ label: "Jogar de novo", onSelect: () => game.start(0) }, menu]}>
          <p className="mb-3 text-center text-lg leading-snug text-balance">O Boitatá voltou a dormir e o cerrado pode brotar outra vez. Você venceu!</p>
          <Record show={ui.newRecord} />
          <Tally ui={ui} />
        </Dialog>
      );
    default:
      return null;
  }
}
