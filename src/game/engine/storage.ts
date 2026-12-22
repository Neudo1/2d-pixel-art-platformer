export interface SaveData {
  highScore: number;
  /** Índice da fase mais avançada já liberada. */
  unlocked: number;
  muted: boolean;
}

const KEY = "guara-save-v1";
const DEFAULTS: SaveData = { highScore: 0, unlocked: 0, muted: false };

export function loadSave(): SaveData {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<SaveData>;
    return {
      highScore: Number(raw.highScore) || 0,
      unlocked: Number(raw.unlocked) || 0,
      muted: raw.muted === true,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function writeSave(data: SaveData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Navegação privada ou armazenamento bloqueado: o jogo segue sem salvar.
  }
}
