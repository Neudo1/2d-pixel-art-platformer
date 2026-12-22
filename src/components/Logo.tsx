const G = [".#####.", "##...##", "##.....", "##.....", "##..###", "##...##", "##...##", ".#####."];
const U = ["##...##", "##...##", "##...##", "##...##", "##...##", "##...##", "##...##", ".#####."];
const A = [".#####.", "##...##", "##...##", "##...##", "#######", "##...##", "##...##", "##...##"];
const R = ["######.", "##...##", "##...##", "##...##", "######.", "##.##..", "##..##.", "##...##"];
const ACCENT: [number, number][] = [[36, 0], [37, 0], [35, 1], [36, 1]];

const ROW_COLORS = ["#fff07a", "#ffd84d", "#ffc629", "#ffb02a", "#f9952b", "#f07b2e", "#e0622a", "#d9541e"];

const cells: { x: number; y: number; c: string }[] = [];
[G, U, A, R, A].forEach((letter, i) =>
  letter.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === "#") cells.push({ x: i * 8 + x, y: y + 3, c: ROW_COLORS[y] });
    }),
  ),
);
ACCENT.forEach(([x, y]) => cells.push({ x, y, c: "#fff1cf" }));

export function Logo({ className }: { className?: string }) {
  return (
    <h1 className={className}>
      <svg viewBox="-1 -1 41 14.2" shapeRendering="crispEdges" className="block w-full" role="img" aria-label="Guará: A Trilha do Fogo">
        {cells.map((c, i) => (
          <rect key={`s${i}`} x={c.x - 0.5} y={c.y - 0.5} width={2} height={2.5} fill="#1d1014" />
        ))}
        {cells.map((c, i) => (
          <rect key={`c${i}`} x={c.x} y={c.y} width={1.02} height={1.02} fill={c.c} />
        ))}
      </svg>
      <span aria-hidden className="outlined mt-1 block text-center text-[clamp(1.1rem,5.2vmin,2rem)] leading-none text-cream">
        A Trilha do Fogo
      </span>
    </h1>
  );
}
