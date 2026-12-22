export const Tile = {
  Empty: 0,
  Ground: 1,
  OneWay: 2,
  BlockCoin: 3,
  BlockFruit: 4,
  BlockStar: 5,
  BlockLife: 6,
  BlockUsed: 7,
  Crate: 8,
  Spike: 9,
  Liquid: 10,
} as const;
export type TileId = (typeof Tile)[keyof typeof Tile];

export type ThemeId = "cerrado" | "mata" | "gruta" | "serra" | "queimada";

export type EnemyType =
  | "formiga"
  | "sapo"
  | "vespa"
  | "ourico"
  | "planta"
  | "morcego"
  | "brasa";

export type ItemType = "moeda" | "fruta" | "guarana" | "vida" | "flor";

export type SoundName =
  | "jump"
  | "coin"
  | "stomp"
  | "howl"
  | "hurt"
  | "die"
  | "item"
  | "flower"
  | "life"
  | "block"
  | "crate"
  | "spring"
  | "checkpoint"
  | "clear"
  | "spit"
  | "bossHit"
  | "bossDie"
  | "select";

export interface Body {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  onGround: boolean;
}

export interface Hint {
  x: number;
  keyboard: string;
  touch: string;
}

export interface PlatformSpec {
  kind: "mover" | "crumble";
  x: number;
  y: number;
  w: number;
  ax: number;
  ay: number;
  period: number;
}

/** Dados imutáveis de uma fase, em pixels (exceto a grade). */
export interface LevelData {
  id: string;
  name: string;
  subtitle: string;
  theme: ThemeId;
  par: number;
  cols: number;
  grid: Uint8Array;
  start: { x: number; y: number };
  goal: { x: number; y: number };
  enemies: { type: EnemyType; x: number; y: number }[];
  items: { type: ItemType; x: number; y: number }[];
  platforms: PlatformSpec[];
  springs: { x: number; y: number }[];
  checkpoints: { x: number; y: number }[];
  hints: Hint[];
  boss: { x0: number; x1: number; floor: number } | null;
}

/** Progresso da partida, compartilhado entre as fases. */
export interface RunStats {
  score: number;
  coins: number;
  lives: number;
  hearts: number;
}

export interface Controls {
  left: boolean;
  right: boolean;
  run: boolean;
  jump: boolean;
  jumpPressed: boolean;
  howlPressed: boolean;
}
