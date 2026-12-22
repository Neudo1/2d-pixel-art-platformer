import type { ThemeId } from "../types";

export interface Theme {
  /** Faixas do céu, de cima para baixo. */
  sky: string[];
  soil: string;
  soilDark: string;
  soilLight: string;
  top: string;
  topDark: string;
  topLight: string;
  plank: string;
  plankDark: string;
  liquid: string;
  liquidLight: string;
  liquidDark: string;
  /** Cor de fundo da página, continuando o chão para fora da tela do jogo. */
  page: string;
  /** Partículas de ambiente: cor e direção. */
  ambient: { color: string; vx: number; vy: number; count: number };
}

export const THEMES: Record<ThemeId, Theme> = {
  cerrado: {
    sky: ["#3c86a3", "#5fa3ac", "#93bfae", "#c9d3a4", "#f0d58f", "#f6b45f"],
    soil: "#a3452a",
    soilDark: "#7d3021",
    soilLight: "#c0603a",
    top: "#d9a637",
    topDark: "#a8742a",
    topLight: "#f3d066",
    plank: "#b57840",
    plankDark: "#6e4226",
    liquid: "#2f7f95",
    liquidLight: "#a8e0dc",
    liquidDark: "#1f5a70",
    page: "#4a1c16",
    ambient: { color: "#ffd84d", vx: -0.35, vy: 0.25, count: 14 },
  },
  mata: {
    sky: ["#1c4f4a", "#2a6a58", "#418564", "#69a374", "#9cc188", "#c9d99a"],
    soil: "#5b4030",
    soilDark: "#402b24",
    soilLight: "#77563c",
    top: "#5fa93f",
    topDark: "#35722f",
    topLight: "#a0d65a",
    plank: "#8b6338",
    plankDark: "#4c3120",
    liquid: "#245f63",
    liquidLight: "#7fc7a8",
    liquidDark: "#163f48",
    page: "#241812",
    ambient: { color: "#b6e06a", vx: -0.2, vy: 0.3, count: 12 },
  },
  gruta: {
    sky: ["#0c1430", "#0f1b3c", "#13254b", "#17315a", "#1b3f69", "#205078"],
    soil: "#3a4a74",
    soilDark: "#27325a",
    soilLight: "#566a98",
    top: "#4fa7b8",
    topDark: "#2f6f8c",
    topLight: "#9be8e4",
    plank: "#7a6a8c",
    plankDark: "#3f3558",
    liquid: "#1e7fa8",
    liquidLight: "#8ff0ee",
    liquidDark: "#12507a",
    page: "#121a36",
    ambient: { color: "#8ff0ee", vx: 0.08, vy: -0.15, count: 16 },
  },
  serra: {
    sky: ["#0f1a33", "#182846", "#253a5a", "#38516c", "#55707f", "#7f948f"],
    soil: "#5a5862",
    soilDark: "#3d3c4a",
    soilLight: "#7b7a80",
    top: "#7f9a78",
    topDark: "#506b5a",
    topLight: "#b9cba0",
    plank: "#86745f",
    plankDark: "#443a3a",
    liquid: "#2a4a6a",
    liquidLight: "#a0c0d0",
    liquidDark: "#1a3048",
    page: "#1f1f2b",
    ambient: { color: "#c9d8d8", vx: -1.3, vy: 0.12, count: 14 },
  },
  queimada: {
    sky: ["#2a1218", "#45191b", "#6e241c", "#9c361d", "#cc5420", "#ee8a30"],
    soil: "#43302f",
    soilDark: "#2c1e21",
    soilLight: "#5f4540",
    top: "#6e5a52",
    topDark: "#3b2c2b",
    topLight: "#e0622a",
    plank: "#5d4034",
    plankDark: "#2b1b1a",
    liquid: "#e8541c",
    liquidLight: "#ffd84d",
    liquidDark: "#a82a14",
    page: "#1c1114",
    ambient: { color: "#ff9a3a", vx: 0.3, vy: -0.6, count: 26 },
  },
};
