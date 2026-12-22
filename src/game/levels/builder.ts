import { ROWS, TILE } from "../config";
import { Tile, type EnemyType, type ItemType, type LevelData, type ThemeId, type TileId } from "../types";

interface Meta {
  id: string;
  name: string;
  subtitle: string;
  theme: ThemeId;
  /** Tempo de referência (segundos) para o bônus. */
  par: number;
}

/**
 * Monta fases da esquerda para a direita, trecho por trecho.
 * `ground` e `gap` abrem um novo trecho; todo o resto usa coordenadas em
 * blocos relativas ao início do trecho atual (dx) e linhas absolutas (0 a 13).
 */
export class LevelBuilder {
  private cells = new Map<number, TileId>();
  private x = 0;
  private end = 0;
  private top = 11;
  private roofRows = 0;
  private data: Omit<LevelData, "cols" | "grid">;

  constructor(meta: Meta) {
    this.data = {
      ...meta,
      start: { x: 2 * TILE, y: 9 * TILE },
      goal: { x: 0, y: 0 },
      enemies: [],
      items: [],
      platforms: [],
      springs: [],
      checkpoints: [],
      hints: [],
      boss: null,
    };
  }

  private set(tx: number, ty: number, t: TileId) {
    this.cells.set(tx * ROWS + ty, t);
  }

  private open(width: number) {
    this.x = this.end;
    this.end += width;
    for (let i = 0; i < width; i++)
      for (let r = 0; r < this.roofRows; r++) this.set(this.x + i, r, Tile.Ground);
  }

  /** Define quantas linhas de teto os próximos trechos terão (cavernas). */
  roof(rows: number) {
    this.roofRows = rows;
    return this;
  }

  ground(width: number, top = 11) {
    this.open(width);
    this.top = top;
    return this.solid(0, top, width, ROWS - top);
  }

  gap(width: number, liquid = false) {
    this.open(width);
    if (liquid) this.fill(0, 12, width, 2, Tile.Liquid);
    return this;
  }

  private fill(dx: number, row: number, w: number, h: number, t: TileId) {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) this.set(this.x + dx + i, row + j, t);
    return this;
  }

  solid(dx: number, row: number, w: number, h = 1) {
    return this.fill(dx, row, w, h, Tile.Ground);
  }

  plank(dx: number, row: number, w: number) {
    return this.fill(dx, row, w, 1, Tile.OneWay);
  }

  crates(dx: number, row: number, w = 1, h = 1) {
    return this.fill(dx, row, w, h, Tile.Crate);
  }

  spikes(dx: number, w: number, row = this.top - 1) {
    return this.fill(dx, row, w, 1, Tile.Spike);
  }

  block(dx: number, row: number, content: "moeda" | "fruta" | "guarana" | "vida" = "moeda", w = 1) {
    const t = {
      moeda: Tile.BlockCoin,
      fruta: Tile.BlockFruit,
      guarana: Tile.BlockStar,
      vida: Tile.BlockLife,
    }[content];
    return this.fill(dx, row, w, 1, t);
  }

  item(type: ItemType, dx: number, row: number) {
    this.data.items.push({ type, x: (this.x + dx) * TILE + 2, y: row * TILE + 2 });
    return this;
  }

  coins(dx: number, row: number, n: number) {
    for (let i = 0; i < n; i++) this.item("moeda", dx + i, row);
    return this;
  }

  /** Arco de moedas que ensina a trajetória do pulo. */
  arc(dx: number, row: number, n: number, height = 2) {
    for (let i = 0; i < n; i++) {
      const k = n > 1 ? i / (n - 1) : 0.5;
      this.item("moeda", dx + i, row - Math.sin(k * Math.PI) * height);
    }
    return this;
  }

  flower(dx: number, row: number) {
    return this.item("flor", dx, row);
  }

  /** `row` é a linha que o inimigo ocupa; por padrão, em cima do chão do trecho. */
  enemy(type: EnemyType, dx: number, row = this.top - 1) {
    this.data.enemies.push({ type, x: (this.x + dx) * TILE, y: row * TILE });
    return this;
  }

  /** Plataforma móvel: vai e volta entre a origem e (origem + ax, ay), em blocos. */
  mover(dx: number, row: number, w: number, ax: number, ay: number, period = 240) {
    this.data.platforms.push({
      kind: "mover",
      x: (this.x + dx) * TILE,
      y: row * TILE,
      w: w * TILE,
      ax: ax * TILE,
      ay: ay * TILE,
      period,
    });
    return this;
  }

  crumble(dx: number, row: number, w = 2) {
    this.data.platforms.push({
      kind: "crumble",
      x: (this.x + dx) * TILE,
      y: row * TILE,
      w: w * TILE,
      ax: 0,
      ay: 0,
      period: 1,
    });
    return this;
  }

  spring(dx: number, row = this.top - 1) {
    this.data.springs.push({ x: (this.x + dx) * TILE, y: row * TILE + 4 });
    return this;
  }

  checkpoint(dx: number) {
    this.data.checkpoints.push({ x: (this.x + dx) * TILE, y: this.top * TILE });
    return this;
  }

  hint(dx: number, keyboard: string, touch = keyboard) {
    this.data.hints.push({ x: (this.x + dx) * TILE, keyboard, touch });
    return this;
  }

  goal(dx: number) {
    this.data.goal = { x: (this.x + dx) * TILE, y: this.top * TILE };
    return this;
  }

  /** Transforma o trecho atual na arena do chefe. */
  arena() {
    this.data.boss = { x0: this.x * TILE, x1: this.end * TILE, floor: this.top * TILE };
    return this;
  }

  build(): LevelData {
    const cols = this.end;
    const grid = new Uint8Array(cols * ROWS);
    for (const [key, t] of this.cells) {
      const tx = Math.floor(key / ROWS);
      if (tx < cols) grid[(key % ROWS) * cols + tx] = t;
    }
    return { ...this.data, cols, grid };
  }
}
