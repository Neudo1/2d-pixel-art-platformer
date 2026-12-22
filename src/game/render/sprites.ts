/**
 * Sprites desenhados em texto: cada caractere é um pixel da paleta abaixo.
 * O contorno escuro é gerado automaticamente ao montar a imagem.
 */

const PALETTE: Record<string, string> = {
  k: "#1d1014",
  o: "#d9541e",
  O: "#f07b2e",
  d: "#a33a17",
  w: "#fff1cf",
  W: "#ffffff",
  r: "#c9302c",
  R: "#7c1620",
  y: "#ffc629",
  Y: "#fff07a",
  b: "#5a3420",
  B: "#a06a3c",
  g: "#4d8f3a",
  G: "#86c452",
  h: "#2b5a30",
  p: "#5d3a70",
  P: "#a069b0",
  s: "#7d8597",
  S: "#d3cbb8",
  u: "#2f6fa8",
  U: "#8fe0ea",
  n: "#ef9aa6",
};

const OUTLINE = "#1d1014";

const BODY = [
  "................oo..oo....",
  "................oko.oko...",
  "................owkoowko..",
  "................owooowoo..",
  "................OOOOOOOO..",
  "................OOOOkWOO..",
  "...............kOOOOkkOwkk",
  "..............kkoOOwwwwwk.",
  "..............kkoowwwww...",
  "wwo..OOOOOOOOkkkooww......",
  "wwwooOOOOOOOOkkooow.......",
  ".wwoooooooooookooo........",
  "...o.oooooooooooo.........",
  ".....odddddddoooo.........",
  ".....ood....doooo.........",
];

/** Patas: deslocamento do pé (x) e altura (y) de cada perna, por quadro. */
type LegPose = [number, number];
const LEG_ROOTS = [6, 9, 13, 15];
const LEG_LENGTH = 9;

function wolf(legs: LegPose[], headBob = 0): string[] {
  const W = 26;
  const H = BODY.length + LEG_LENGTH;
  const g = Array.from({ length: H }, () => Array<string>(W).fill("."));
  // Pernas de trás do lado oposto primeiro, para ficarem atrás.
  [1, 3, 0, 2].forEach((i) => {
    const [dx, lift] = legs[i];
    const len = LEG_LENGTH - lift;
    for (let s = 0; s < len; s++) {
      const x = LEG_ROOTS[i] + Math.round((dx * s) / Math.max(1, len - 1));
      const c = s < 2 ? (i % 2 ? "d" : "o") : "k";
      for (let k = 0; k < 2; k++) if (g[BODY.length + s]?.[x + k]) g[BODY.length + s][x + k] = c;
    }
  });
  BODY.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c === ".") return;
      const yy = x >= 14 && y < 9 ? y + headBob : y;
      if (yy >= 0) g[yy][x] = c;
    }),
  );
  return g.map((r) => r.join(""));
}

const pad = (rows: string[]) => {
  const w = Math.max(...rows.map((r) => r.length));
  return rows.map((r) => r.padEnd(w, "."));
};

const WASP_BODY = [
  "..kyykyykyyyyyy.",
  ".ykyykyykyyyWky.",
  "kykyyyyykyyyykk.",
  "..kyykyyk..yyy..",
  "....k..k...k....",
];

const ART = {
  loboParado: wolf([[0, 0], [-2, 0], [1, 0], [0, 0]]),
  loboRespira: wolf([[0, 0], [-2, 0], [1, 0], [0, 0]], 1),
  loboCorre0: wolf([[-5, 2], [-3, 1], [4, 1], [6, 2]]),
  loboCorre1: wolf([[-1, 0], [1, 2], [0, 0], [3, 1]], 1),
  loboCorre2: wolf([[4, 1], [6, 2], [-5, 1], [-3, 2]], 1),
  loboCorre3: wolf([[1, 2], [3, 0], [-2, 2], [0, 0]]),
  loboPula: wolf([[-5, 1], [-4, 3], [5, 4], [4, 5]]),
  loboCai: wolf([[-2, 3], [1, 2], [4, 1], [5, 2]]),

  formiga0: pad([
    "..............k..k",
    ".............k..k.",
    "..rrr.......rrrr..",
    ".rnrrr.rr..rrrrrr.",
    "rrrrrrrnrrrrrrWkr.",
    "RrrrrrrrrrrrrrkkrB",
    ".RRrrr.RR..Rrrrr.B",
    "..RRR..k.k..RRR...",
    ".....kk..k...k....",
    "....k...kk....k...",
  ]),
  formiga1: pad([
    ".............k..k.",
    ".............k.k..",
    "..rrr.......rrrr..",
    ".rnrrr.rr..rrrrrr.",
    "rrrrrrrnrrrrrrWkr.",
    "RrrrrrrrrrrrrrkkrB",
    ".RRrrr.RR..Rrrrr.B",
    "..RRR..k.k..RRR...",
    "......k...k..k....",
    "......k....k.k....",
  ]),
  sapo0: pad([
    "..........GG....",
    ".........GWkG...",
    ".....GGGGGkkGGG.",
    "...GGgGGGGGGGGGG",
    "..GGGGGgGGGGGGkk",
    ".GGgGGGGGGwwwww.",
    ".GGGGGgGGwwwww..",
    "GGggGGGGwwwww...",
    "Gghhg.GGG.GG....",
    ".GGGGG.GGG.GGG..",
  ]),
  sapo1: pad([
    "...........GG...",
    "..........GWkG..",
    ".......GGGGkkGGG",
    ".....GGgGGGGGGGG",
    "....GGGGgGGGGGkk",
    "...GGgGGGGwwwww.",
    "..GGGGGGwwwwGG..",
    ".GGg..GGww...GG.",
    "GGg...GG......G.",
    "GG...GG.........",
    ".G...G..........",
  ]),
  vespa0: pad(["....UUU.UU......", "...UUUU.UUU.....", "....UUUUUU......", ".....UUUU..yyy..", ...WASP_BODY]),
  vespa1: pad([
    "................",
    "................",
    ".UU.............",
    "UUUUUUUU...yyy..",
    ".UUUUUkyykyyyyy.",
    ...WASP_BODY.slice(1),
  ]),
  ourico0: pad([
    "....S..S..S.......",
    ".S..S..S..S..S....",
    "..S.bS.bS.bS.S....",
    "S..bbbbbbbbbb.....",
    ".SbbBbbBbbBbbb....",
    "..bbbbbbbbbbbbBB..",
    "SbbBbbBbbBbbbBBWk.",
    ".bbbbbbbbbbbBBBkkn",
    ".bbbbbbbbbbbBBBBB.",
    "...kk.....kk......",
  ]),
  ourico1: pad([
    "...S..S..S..S.....",
    ".S..S..S..S..S....",
    "..S.bS.bS.bS.S....",
    "S..bbbbbbbbbb.....",
    ".SbbBbbBbbBbbb....",
    "..bbbbbbbbbbbbBB..",
    "SbbBbbBbbBbbbBBWk.",
    ".bbbbbbbbbbbBBBkkn",
    ".bbbbbbbbbbbBBBBB.",
    ".....kk.kk........",
  ]),
  planta0: pad([
    "....rrrrrr......",
    "..rrrnrrrrrr....",
    ".rrnrrrrrnrrr...",
    ".rrrrrnrrrrrrr..",
    ".rrrrrrrrwrwrw..",
    ".rrrkkkkkkkkk...",
    ".RrrrrrrrwrwRw..",
    "..RRrrrrrrRR....",
    "....RRRRRR......",
    "......gG........",
    "......gG........",
    ".GG...gG...GG...",
    "GGGG..gG..GGGG..",
    ".gGGG.gG.GGGg...",
    "...gGGgGGGg.....",
    ".....gggg.......",
  ]),
  planta1: pad([
    ".....rrrrrrr....",
    "...rrrnrrrrrrr..",
    "..rrnrrrwrwrwr..",
    ".rrrrrwkkkkkk...",
    ".rrnrrkkkkkk....",
    ".rrrrrkkkkkk....",
    ".RrrrrwkkkkkwR..",
    "..RRrrrrwrwrRR..",
    "....RRRRRRRR....",
    "......gG........",
    "......gG........",
    ".GG...gG...GG...",
    "GGGG..gG..GGGG..",
    ".gGGG.gG.GGGg...",
    "...gGGgGGGg.....",
    ".....gggg.......",
  ]),
  morcegoDorme: pad([
    "...pp...",
    "..pPPp..",
    ".pPppPp.",
    "pPppppPp",
    "pPppppPp",
    "pPppppPp",
    ".pPppPp.",
    ".ykPPky.",
    "..pPPp..",
    "..p..p..",
  ]),
  morcego0: pad([
    "pp..............pp",
    "pPpp....p.p...ppPp",
    ".pPPpp..PPP.ppPPp.",
    "..pPPPppPPPpPPPp..",
    "...ppppykPykppp...",
    ".......PPPPP......",
    "........w.w.......",
  ]),
  morcego1: pad([
    "........p.p.......",
    "........PPP.......",
    "...ppppPPPPPppp...",
    "..pPPPpykPykPPPp..",
    ".pPPp..PPPPP.pPPp.",
    ".pPp....w.w...pPp.",
    ".pp............pp.",
  ]),
  brasa: pad([
    ".....y......",
    "....yy......",
    "....yYy..y..",
    "..o.yYy.yo..",
    "..oyyYYyyo..",
    ".ooYYYYYyyo.",
    ".oyYWWWYYyo.",
    "ooyYkWkWYyoo",
    "ooyYkWkWYyoo",
    ".ooyYYYYyoo.",
    "..oooyyooo..",
    "....oooo....",
  ]),
  boitata: pad([
    "....y....y................",
    "...yy...yy...y............",
    "...yOy.yOy..yy............",
    "....OOOOOOOOOy............",
    "..yOOOOOOOOOOOOO..........",
    "...ooorroooooOOOOO........",
    ".yoooorrooUUUoooOOOOO.....",
    "..oooorroUUWWUooooooOOO...",
    "yoooooorroUUWkUoooooooooo.",
    ".ooooooorooUUUooooooookko.",
    "..oooooooooooooooooooooooo",
    ".yoooooooooooooooorrrrrrr.",
    "..ooooooooorrrwRRRRRwRRw..",
    "...ooooooorRRRRRRRRRRR....",
    "....oooooorRRRRRRRRRR.....",
    ".....oooooorrrrrwrrrrwr...",
    "......oooyyyyyyyyyyyyy....",
    ".......yyyyyyyyyyy........",
  ]),

  moeda0: pad(["..yyyy..", ".yYYYYy.", "yYYyyYYy", "yYyWyyYy", "yYyyyyYy", "yYyyyyYy", "yYYyyYYy", ".yYYYYy.", "..yyyy.."]),
  moeda1: pad(["..yy..", ".yYYy.", ".yWYy.", ".yYyy.", ".yYyy.", ".yYyy.", ".yYYy.", ".yYYy.", "..yy.."]),
  moeda2: pad(["yy", "yY", "yY", "yY", "yY", "yY", "yY", "yY", "yy"]),
  fruta: pad([
    ".....bb....",
    "....bGG....",
    "...GGGGGG..",
    "..GYYGGGGG.",
    ".GYYGGGGGGg",
    ".GGYGGGGGGg",
    ".GGGGGGGGgg",
    ".GGGGGGGGgg",
    "..GGGGGGgg.",
    "...gggggg..",
  ]),
  guarana: pad([
    "....g.g....",
    "...gGGGg...",
    "..rrrrrrr..",
    ".rrrwwwrrr.",
    ".rrwwwwwrr.",
    ".rrwwkkwrrR",
    ".rrwwkkwrrR",
    ".rrrwwwrrrR",
    "..rrrrrrrR.",
    "...RRRRRR..",
  ]),
  vida: pad([
    "oo.........oo",
    "oko.......oko",
    "owko.....okwo",
    "owwoOOOOOowwo",
    ".oOOOOOOOOOo.",
    ".OOkOOOOOkOO.",
    ".OokOOOOOkoO.",
    "..oowwwwwoo..",
    "...wwkkkww...",
    "....wwkww....",
    ".....www.....",
  ]),
  flor: pad([
    "....yyyyy....",
    "...yyYYYyy...",
    ".yyyYYYYYyyy.",
    "yyYyyYYYyyYyy",
    "yYYYyyoyyYYYy",
    "yYYYyoooyYYYy",
    "yyYyyoooyyYyy",
    ".yyyyyoyyyyy.",
    "..yYYyyyYYy..",
    ".yYYYy.yYYYy.",
    ".yYYYy.yYYYy.",
    "..yyy...yyy..",
  ]),
  coracao: pad([".rr..rr.", "rnnrrrrr", "rnrrrrrr", "rrrrrrrr", ".rrrrrr.", "..rrrr..", "...rr..."]),
  molaSolta: pad([
    "...rrrrrrrr...",
    ".rrwwrrrrwwrr.",
    "rrrwwrrrrwwrrr",
    "rrrrrrwwrrrrrr",
    ".wwwwwwwwwwww.",
    "....SwwwwS....",
    "....SwwwwS....",
    "....SwwwwS....",
  ]),
  molaBaixa: pad([
    "..rrrrrrrrrr..",
    "rrwwrrwwrrwwrr",
    ".wwwwwwwwwwww.",
    "....SwwwwS....",
  ]),
  semente: pad([".GG.", "GYGg", "GGgg", ".gg."]),
  fogo: pad(["..yy..", ".yYYo.", "yYWYyo", "yYWYyo", ".yYyo.", "..oo.."]),
} satisfies Record<string, string[]>;

export type SpriteName = keyof typeof ART;

export interface Sprite {
  img: HTMLCanvasElement;
  flip: HTMLCanvasElement;
  white: HTMLCanvasElement;
  w: number;
  h: number;
}

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function mirror(src: HTMLCanvasElement) {
  const [c, ctx] = makeCanvas(src.width, src.height);
  ctx.translate(src.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return c;
}

function build(rows: string[]): Sprite {
  const w = rows[0].length + 2;
  const h = rows.length + 2;
  const [img, ctx] = makeCanvas(w, h);
  const filled = (x: number, y: number) => (rows[y]?.[x] ?? ".") !== ".";
  ctx.fillStyle = OUTLINE;
  for (let y = -1; y <= rows.length; y++)
    for (let x = -1; x <= rows[0].length; x++)
      if (!filled(x, y) && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)))
        ctx.fillRect(x + 1, y + 1, 1, 1);
  rows.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c === ".") return;
      ctx.fillStyle = PALETTE[c];
      ctx.fillRect(x + 1, y + 1, 1, 1);
    }),
  );
  const [white, wctx] = makeCanvas(w, h);
  wctx.drawImage(img, 0, 0);
  wctx.globalCompositeOperation = "source-in";
  wctx.fillStyle = "#fff1cf";
  wctx.fillRect(0, 0, w, h);
  return { img, flip: mirror(img), white, w, h };
}

const cache = new Map<SpriteName, Sprite>();

export function sprite(name: SpriteName): Sprite {
  let s = cache.get(name);
  if (!s) {
    s = build(ART[name]);
    cache.set(name, s);
  }
  return s;
}

const urls = new Map<SpriteName, string>();

/** Versão em data URL, para usar os mesmos sprites na interface em React. */
export function spriteUrl(name: SpriteName): string {
  let u = urls.get(name);
  if (!u) {
    u = sprite(name).img.toDataURL();
    urls.set(name, u);
  }
  return u;
}
