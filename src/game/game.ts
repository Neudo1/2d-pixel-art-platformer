import { PLAYER, RULES, SCORE, STEP, VIEW_H, VIEW_W_MAX, VIEW_W_MIN } from "./config";
import { AudioEngine } from "./engine/audio";
import { Input } from "./engine/input";
import { loadSave, writeSave, type SaveData } from "./engine/storage";
import { LEVELS } from "./levels";
import { Renderer } from "./render/renderer";
import type { RunStats, ThemeId } from "./types";
import { World } from "./world/world";

export type Screen = "menu" | "intro" | "playing" | "paused" | "result" | "gameover" | "victory";

export interface LevelResult {
  time: number;
  timeBonus: number;
  heartBonus: number;
  flowers: boolean[];
}

/** Retrato imutável do jogo que a interface em React consome. */
export interface UiState {
  screen: Screen;
  /** Tela alta (retrato): os controles de toque ficam abaixo do jogo. */
  tall: boolean;
  canvas: { width: number; height: number };
  levelIndex: number;
  levelName: string;
  levelSubtitle: string;
  theme: ThemeId;
  score: number;
  coins: number;
  lives: number;
  hearts: number;
  flowers: boolean[];
  seconds: number;
  star: number;
  boss: { hp: number; max: number } | null;
  hint: { keyboard: string; touch: string } | null;
  result: LevelResult | null;
  newRecord: boolean;
  highScore: number;
  unlocked: number;
  muted: boolean;
  runLocked: boolean;
}

const INTRO_FRAMES = 110;
const newStats = (): RunStats => ({ score: 0, coins: 0, lives: RULES.lives, hearts: PLAYER.hearts });

/** Liga simulação, desenho, som e entrada, e controla a troca de telas. */
export class Game {
  readonly input = new Input();
  readonly audio = new AudioEngine();
  private readonly renderer: Renderer;
  private readonly save: SaveData;
  private world: World | null = null;
  private stats = newStats();
  private listeners = new Set<() => void>();
  private ui: UiState;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private menuTime = 0;
  private introTime = 0;
  private dirty = true;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new Renderer(canvas);
    this.save = loadSave();
    this.save.unlocked = Math.max(0, Math.min(LEVELS.length - 1, this.save.unlocked));
    this.audio.muted = this.save.muted;
    this.ui = {
      screen: "menu",
      tall: false,
      canvas: { width: 0, height: 0 },
      levelIndex: 0,
      levelName: "",
      levelSubtitle: "",
      theme: "cerrado",
      ...this.stats,
      flowers: [false, false, false],
      seconds: 0,
      star: 0,
      boss: null,
      hint: null,
      result: null,
      newRecord: false,
      highScore: this.save.highScore,
      unlocked: this.save.unlocked,
      muted: this.save.muted,
      runLocked: false,
    };
    this.input.onPause = () => this.togglePause();
    this.input.onMute = () => this.toggleMute();
    document.addEventListener("visibilitychange", this.onHide);
    window.addEventListener("blur", this.onBlur);
    window.addEventListener("pointerdown", this.unlockAudio);
    window.addEventListener("keydown", this.unlockAudio);
    this.audio.setMusic("cerrado");
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    document.removeEventListener("visibilitychange", this.onHide);
    window.removeEventListener("blur", this.onBlur);
    window.removeEventListener("pointerdown", this.unlockAudio);
    window.removeEventListener("keydown", this.unlockAudio);
    this.input.destroy();
    this.audio.destroy();
  }

  // --- Assinatura para o React ---------------------------------------------

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  getState = () => this.ui;

  private set(patch: Partial<UiState>) {
    this.ui = { ...this.ui, ...patch };
    this.listeners.forEach((fn) => fn());
  }

  // --- Ações da interface ----------------------------------------------------

  /** Ajusta a largura visível da fase à proporção da tela. */
  resize(width: number, height: number) {
    if (!width || !height) return;
    const tall = width / height < VIEW_W_MIN / VIEW_H;
    const viewW = tall ? VIEW_W_MIN : Math.min(VIEW_W_MAX, Math.ceil((width / height) * VIEW_H));
    const scale = tall ? width / VIEW_W_MIN : height / VIEW_H;
    if (viewW !== this.renderer.viewW) this.renderer.resize(viewW);
    this.world?.snapCamera(viewW);
    this.dirty = true;
    this.set({ tall, canvas: { width: viewW * scale, height: VIEW_H * scale } });
  }

  /** Começa uma partida nova a partir da fase indicada. */
  start(level: number) {
    this.stats = newStats();
    this.set({ newRecord: false });
    this.loadLevel(level);
  }

  nextLevel() {
    this.loadLevel(this.ui.levelIndex + 1);
  }

  toMenu() {
    this.commitScore();
    this.world = null;
    this.audio.suspend(false);
    this.audio.setMusic("cerrado");
    this.changeScreen("menu", { theme: "cerrado", hint: null, boss: null });
  }

  togglePause() {
    if (this.ui.screen === "playing") {
      this.audio.suspend(true);
      this.changeScreen("paused");
    } else if (this.ui.screen === "paused") {
      this.audio.suspend(false);
      this.changeScreen("playing");
    }
  }

  toggleMute() {
    this.save.muted = !this.save.muted;
    this.audio.setMuted(this.save.muted);
    writeSave(this.save);
    this.set({ muted: this.save.muted });
  }

  toggleRun() {
    this.input.runLocked = !this.input.runLocked;
    this.set({ runLocked: this.input.runLocked });
  }

  // --- Fluxo -----------------------------------------------------------------

  private changeScreen(screen: Screen, patch: Partial<UiState> = {}) {
    this.input.enabled = screen === "playing" || screen === "intro";
    this.input.clear();
    if (this.input.enabled) (document.activeElement as HTMLElement | null)?.blur?.();
    this.dirty = true;
    this.acc = 0;
    this.set({ screen, ...patch });
  }

  private loadLevel(index: number) {
    const level = LEVELS[index]();
    this.stats.hearts = PLAYER.hearts;
    this.world = new World(level, this.stats);
    this.world.onSound = (n) => this.audio.play(n);
    this.world.snapCamera(this.renderer.viewW);
    this.introTime = 0;
    this.audio.suspend(false);
    this.audio.setMusic(level.theme);
    this.changeScreen("intro", {
      levelIndex: index,
      levelName: level.name,
      levelSubtitle: level.subtitle,
      theme: level.theme,
      result: null,
      hint: null,
      boss: null,
    });
    this.syncHud();
  }

  private finishLevel(w: World) {
    const seconds = Math.floor(w.time / 60);
    const result: LevelResult = {
      time: seconds,
      timeBonus: Math.max(0, w.level.par - seconds) * SCORE.second,
      heartBonus: this.stats.hearts * SCORE.heart,
      flowers: [...w.flowers],
    };
    this.stats.score += result.timeBonus + result.heartBonus;
    const last = this.ui.levelIndex === LEVELS.length - 1;
    if (!last) this.save.unlocked = Math.max(this.save.unlocked, this.ui.levelIndex + 1);
    this.commitScore();
    this.syncHud();
    this.changeScreen(last ? "victory" : "result", { result, unlocked: this.save.unlocked });
  }

  private commitScore() {
    if (this.stats.score > this.save.highScore) {
      this.save.highScore = this.stats.score;
      this.set({ highScore: this.save.highScore, newRecord: true });
    }
    writeSave(this.save);
  }

  // --- Laço principal ----------------------------------------------------------

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    let dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    // Em telas de 60 Hz, encaixa exatamente um passo por quadro.
    if (Math.abs(dt - STEP) < 0.002) dt = STEP;
    this.acc += dt;
    let stepped = false;
    while (this.acc >= STEP - 1e-6) {
      this.acc -= STEP;
      this.step();
      stepped = true;
    }
    if (stepped || this.dirty) this.render();
  };

  private step() {
    const { screen } = this.ui;
    if (screen === "menu") {
      this.menuTime++;
    } else if (screen === "intro") {
      if (++this.introTime > INTRO_FRAMES) this.set({ screen: "playing" });
    } else if (screen === "playing" && this.world) {
      const w = this.world;
      w.update(this.input.read(), this.renderer.viewW);
      this.syncHud();
      if (w.status === "cleared") this.finishLevel(w);
      else if (w.status === "gameover") {
        this.audio.setMusic(null);
        this.commitScore();
        this.changeScreen("gameover");
      }
    }
  }

  private render() {
    if (this.ui.screen === "paused" && !this.dirty) return;
    this.dirty = false;
    if (this.world) this.renderer.draw(this.world);
    else this.renderer.drawMenu(this.menuTime);
  }

  /** Só notifica o React quando algum valor visível mudou. */
  private syncHud() {
    const w = this.world;
    if (!w) return;
    const u = this.ui;
    const s = this.stats;
    const seconds = Math.floor(w.time / 60);
    const star = Math.ceil(w.player.star / 60);
    const hint = w.hintTime > 0 ? w.level.hints[w.hint] : null;
    const hp = w.boss?.active && !w.boss.finished ? w.boss.hp : -1;
    const flowersChanged = w.flowers.some((f, i) => f !== u.flowers[i]);
    if (
      u.score === s.score &&
      u.coins === s.coins &&
      u.lives === s.lives &&
      u.hearts === s.hearts &&
      u.seconds === seconds &&
      u.star === star &&
      u.hint === hint &&
      (u.boss?.hp ?? -1) === hp &&
      !flowersChanged
    )
      return;
    this.set({
      score: s.score,
      coins: s.coins,
      lives: s.lives,
      hearts: s.hearts,
      seconds,
      star,
      hint,
      boss: hp >= 0 ? { hp, max: w.boss!.maxHp } : null,
      flowers: flowersChanged ? [...w.flowers] : u.flowers,
    });
  }

  private onHide = () => {
    if (document.hidden) {
      if (this.ui.screen === "playing") this.togglePause();
      this.audio.suspend(true);
    } else if (this.ui.screen !== "paused") this.audio.suspend(false);
  };

  private onBlur = () => {
    if (this.ui.screen === "playing") this.togglePause();
  };

  private unlockAudio = () => this.audio.unlock();
}
