import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Hud } from "./components/Hud";
import { MainMenu } from "./components/MainMenu";
import { Overlays } from "./components/Overlays";
import { TouchControls } from "./components/TouchControls";
import { Game } from "./game/game";
import { THEMES } from "./game/render/themes";
import { cn } from "./utils/cn";

function useTouch() {
  const [touch, setTouch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  useEffect(() => {
    const on = (e: PointerEvent) => e.pointerType === "touch" && setTouch(true);
    window.addEventListener("pointerdown", on);
    return () => window.removeEventListener("pointerdown", on);
  }, []);
  return touch;
}

function Interface({ game }: { game: Game }) {
  const ui = useSyncExternalStore(game.subscribe, game.getState);
  const touch = useTouch();
  const inGame = ui.screen !== "menu";
  const active = ui.screen === "playing" || ui.screen === "intro";
  return (
    <>
      {inGame && ui.screen !== "victory" && <Hud ui={ui} game={game} touch={touch} />}
      {active && touch && <TouchControls game={game} tall={ui.tall} runLocked={ui.runLocked} top={ui.canvas.height} />}
      {ui.screen === "menu" ? <MainMenu ui={ui} game={game} /> : <Overlays key={ui.screen} ui={ui} game={game} />}
    </>
  );
}

/** Dimensiona a tela do jogo e a cor em volta dela sem recriar o canvas. */
function useStage(game: Game | null) {
  const noop = () => () => {};
  return useSyncExternalStore(game?.subscribe ?? noop, () => game?.getState() ?? null);
}

export default function App() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const stage = useStage(game);

  useEffect(() => {
    const g = new Game(canvas.current!);
    const el = root.current!;
    const observer = new ResizeObserver(() => g.resize(el.clientWidth, el.clientHeight));
    observer.observe(el);
    g.resize(el.clientWidth, el.clientHeight);
    setGame(g);
    return () => {
      observer.disconnect();
      g.destroy();
    };
  }, []);

  return (
    <main
      ref={root}
      className="relative flex h-dvh w-full justify-center overflow-hidden font-sans"
      style={{ background: stage ? THEMES[stage.theme].page : undefined }}
    >
      <canvas
        ref={canvas}
        aria-label="Tela do jogo Guará"
        className={cn("pixelated block shrink-0", !stage && "invisible")}
        style={stage ? { width: stage.canvas.width, height: stage.canvas.height } : undefined}
      />
      {game && <Interface game={game} />}
    </main>
  );
}
