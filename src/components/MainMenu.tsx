import { useEffect, useState } from "react";
import type { Game, UiState } from "../game/game";
import { LEVEL_NAMES } from "../game/levels";
import type { SpriteName } from "../game/render/sprites";
import { cn } from "../utils/cn";
import { Logo } from "./Logo";
import { MenuList, type MenuOption } from "./MenuList";
import { PixelIcon } from "./PixelIcon";

type View = "home" | "levels" | "help";

const KEYS: [string, string][] = [
  ["Setas ou A e D", "Andar"],
  ["Shift", "Correr"],
  ["Espaço, W ou ↑", "Pular"],
  ["X, J ou K", "Uivar"],
  ["Esc ou P", "Pausar"],
  ["M", "Ligar ou desligar o som"],
];

const ENEMIES: [SpriteName, string, string][] = [
  ["formiga0", "Saúva", "Patrulha sem parar. Pule em cima."],
  ["sapo0", "Sapo", "Salta na sua direção. Pule em cima."],
  ["vespa0", "Marimbondo", "Mergulha quando você passa embaixo."],
  ["ourico0", "Ouriço", "Espinhos! Só o uivo derrota."],
  ["planta0", "Cuspideira", "Atira sementes. O uivo desfaz os tiros."],
  ["morcegoDorme", "Morcego", "Acorda quando você chega perto."],
  ["brasa", "Brasa", "Salta da lava. Desvie, não dá para derrotar."],
];

const ITEMS: [SpriteName, string, string][] = [
  ["moeda0", "Moeda", "50 moedas valem uma vida."],
  ["flor", "Flor de ipê", "Há 3 escondidas em cada fase."],
  ["fruta", "Lobeira", "Recupera um coração."],
  ["guarana", "Guaraná", "8 segundos de invencibilidade."],
  ["vida", "Cabeça de guará", "Uma vida extra."],
];

function Guide({ rows }: { rows: [SpriteName, string, string][] }) {
  return (
    <ul className="grid gap-x-6 gap-y-3 md:grid-cols-2">
      {rows.map(([icon, name, text]) => (
        <li key={name} className="flex items-center gap-3">
          <span className="grid w-11 shrink-0 place-items-center">
            <PixelIcon name={icon} />
          </span>
          <span className="leading-snug">
            <b className="font-medium text-ipe">{name}</b>
            <br />
            {text}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Help({ onBack }: { onBack: () => void }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-ink/60 p-5">
      <section className="panel flex max-h-full w-full max-w-2xl flex-col">
        <div className="scroll-area flex min-h-0 flex-col gap-5 p-5 text-base sm:text-lg" tabIndex={0}>
          <h2 className="text-3xl text-ipe">Como jogar</h2>
          <p className="leading-snug">Atravesse cada fase até o portal de pedra. No fim da trilha, enfrente o Boitatá.</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5">
            {KEYS.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-ipe">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <p className="leading-snug">No celular, use os botões na tela.</p>
          <h3 className="text-2xl text-ipe">Itens</h3>
          <Guide rows={ITEMS} />
          <h3 className="text-2xl text-ipe">Inimigos</h3>
          <Guide rows={ENEMIES} />
        </div>
        <MenuList className="border-t-4 border-clay p-2" options={[{ label: "Voltar", onSelect: onBack }]} />
      </section>
    </div>
  );
}

export function MainMenu({ ui, game }: { ui: UiState; game: Game }) {
  const [view, setView] = useState<View>("home");

  useEffect(() => {
    const back = (e: KeyboardEvent) => e.code === "Escape" && setView("home");
    window.addEventListener("keydown", back);
    return () => window.removeEventListener("keydown", back);
  }, []);

  const go = (v: View) => () => {
    game.audio.play("select");
    setView(v);
  };

  if (view === "help") return <Help onBack={go("home")} />;

  const home: MenuOption[] = [
    ...(ui.unlocked > 0
      ? [{ label: "Continuar", detail: `Fase ${ui.unlocked + 1}`, onSelect: () => game.start(ui.unlocked) }]
      : []),
    { label: "Novo jogo", onSelect: () => game.start(0) },
    { label: "Escolher fase", onSelect: go("levels") },
    { label: "Como jogar", onSelect: go("help") },
    { label: "Som", detail: ui.muted ? "Desligado" : "Ligado", onSelect: () => game.toggleMute() },
  ];
  const levels: MenuOption[] = [
    ...LEVEL_NAMES.map((name, i) => ({
      label: `${i + 1}. ${name}`,
      disabled: i > ui.unlocked,
      detail: i > ui.unlocked ? "Bloqueada" : undefined,
      onSelect: () => game.start(i),
    })),
    { label: "Voltar", onSelect: go("home") },
  ];

  return (
    <div
      className={cn(
        "absolute inset-0 flex flex-col",
        ui.tall ? "items-center" : "w-[min(56%,34rem)] min-w-88 justify-center gap-[4vh] pl-[max(2rem,env(safe-area-inset-left),5vw)]",
      )}
    >
      <div className={cn("flex justify-center", ui.tall && "items-start pt-[7%]")} style={ui.tall ? { height: ui.canvas.height } : undefined}>
        <Logo className={ui.tall ? "w-[74vw]" : "w-[min(100%,58vh)]"} />
      </div>
      <div className={cn("flex min-h-0 flex-col", ui.tall && "w-full max-w-md grow justify-center px-6 pb-4")}>
        <nav className="panel p-1.5" aria-label={view === "home" ? "Menu principal" : "Escolher fase"}>
          <MenuList key={view} options={view === "home" ? home : levels} className="scroll-area max-h-[56vh]" />
        </nav>
        {ui.highScore > 0 && (
          <p className="outlined mt-4 text-center text-lg text-cream tabular-nums">Recorde: {ui.highScore.toLocaleString("pt-BR")}</p>
        )}
      </div>
    </div>
  );
}
