import type { Controls } from "../types";

export type Action = "left" | "right" | "jump" | "run" | "howl";

const KEYS: Record<string, Action> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ArrowUp: "jump",
  KeyW: "jump",
  Space: "jump",
  ShiftLeft: "run",
  ShiftRight: "run",
  KeyX: "howl",
  KeyK: "howl",
  KeyJ: "howl",
};

/**
 * Une teclado e toque em um único estado de ações. Novas fontes (um gamepad,
 * por exemplo) só precisam chamar `press` e `release`.
 */
export class Input {
  /** Quando falso, as teclas ficam livres para navegar pelos menus. */
  enabled = false;
  runLocked = false;
  onPause: () => void = () => {};
  onMute: () => void = () => {};
  private held = new Map<Action, Set<string>>();
  private pressed = new Set<Action>();

  constructor() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
  }

  destroy() {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
  }

  press(action: Action, source: string) {
    let s = this.held.get(action);
    if (!s) this.held.set(action, (s = new Set()));
    if (s.size === 0) this.pressed.add(action);
    s.add(source);
  }

  release(action: Action, source: string) {
    this.held.get(action)?.delete(source);
  }

  clear() {
    this.held.clear();
    this.pressed.clear();
  }

  /** Lê o estado e consome os toques; chame uma vez por passo da simulação. */
  read(): Controls {
    const on = (a: Action) => (this.held.get(a)?.size ?? 0) > 0;
    const c: Controls = {
      left: on("left"),
      right: on("right"),
      run: on("run") !== this.runLocked,
      jump: on("jump") || this.pressed.has("jump"),
      jumpPressed: this.pressed.has("jump"),
      howlPressed: this.pressed.has("howl"),
    };
    this.pressed.clear();
    return c;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.code === "Escape" || e.code === "KeyP") && !e.repeat) {
      this.onPause();
      return;
    }
    if (e.code === "KeyM" && !e.repeat) {
      this.onMute();
      return;
    }
    const action = KEYS[e.code];
    if (!action || !this.enabled) return;
    e.preventDefault();
    if (!e.repeat) this.press(action, e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const action = KEYS[e.code];
    if (action) this.release(action, e.code);
  };
}
