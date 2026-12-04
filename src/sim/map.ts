export const TS = 32, W = 30, H = 20;
export type P = { x: number; y: number };
export interface DeskSlot { id: number; x: number; y: number; seat: P }

export const blocked: boolean[][] = Array.from({ length: H }, () => Array(W).fill(false));
const block = (x0: number, y0: number, x1: number, y1: number) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) blocked[y][x] = true; };

// CEO office (glass walls), door gap at x=22, y=3..4
block(22, 0, 22, 2); block(22, 5, 22, 6); block(23, 6, 29, 6);
block(25, 2, 27, 3); // CEO desk
// Meeting room walls, doors top-left (11..12,8) and bottom-right (17..18,14)
block(10, 8, 10, 14); block(19, 8, 19, 14); block(13, 8, 19, 8); block(10, 14, 16, 14);
block(13, 10, 16, 12); // table
// Break area
block(1, 13, 2, 13); // coffee
block(3, 17, 5, 17); // couch
block(6, 15, 7, 16); // table
block(8, 18, 8, 18);

export const CEO_SEAT: P = { x: 26, y: 1 };
export const CEO_VISIT: P = { x: 26, y: 4 };
export const CEO_DOOR_SPOT: P = { x: 24, y: 4 };
export const MEETING_SEATS: P[] = [
  { x: 13, y: 9 }, { x: 14, y: 9 }, { x: 15, y: 9 }, { x: 16, y: 9 },
  { x: 13, y: 13 }, { x: 14, y: 13 }, { x: 15, y: 13 }, { x: 16, y: 13 },
  { x: 12, y: 10 }, { x: 12, y: 11 }, { x: 12, y: 12 }, { x: 17, y: 10 }, { x: 17, y: 11 }, { x: 17, y: 12 },
];
export const CEO_MEETING_SEAT: P = { x: 14, y: 9 };
export const BREAK_SPOTS: P[] = [
  { x: 2, y: 14 }, { x: 3, y: 14 }, { x: 4, y: 14 }, { x: 1, y: 16 }, { x: 2, y: 16 }, { x: 3, y: 16 }, { x: 4, y: 16 }, { x: 5, y: 16 }, { x: 1, y: 18 }, { x: 2, y: 18 }, { x: 4, y: 18 }, { x: 5, y: 18 },
];
const deskPos: [number, number][] = [[2, 2], [6, 2], [10, 2], [14, 2], [2, 5], [6, 5], [10, 5], [14, 5], [22, 11], [26, 11], [13, 16], [17, 16], [21, 16], [25, 16]];
export const DESKS: DeskSlot[] = deskPos.map(([x, y], id) => ({ id, x, y, seat: { x, y: y + 1 } }));
DESKS.forEach(d => block(d.x, d.y, d.x + 1, d.y));

export function nearestFree(p: P): P {
  if (!blocked[p.y]?.[p.x]) return p;
  for (let r = 1; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const x = p.x + dx, y = p.y + dy;
    if (x >= 0 && y >= 0 && x < W && y < H && !blocked[y][x]) return { x, y };
  }
  return p;
}

// A* over the tile grid, 8-way moves without corner cutting.
export function findPath(from: P, to: P): P[] {
  to = nearestFree(to);
  const key = (x: number, y: number) => y * W + x;
  const g = new Map<number, number>(), prev = new Map<number, number>();
  const open: { k: number; f: number }[] = [];
  const h = (x: number, y: number) => { const dx = Math.abs(x - to.x), dy = Math.abs(y - to.y); return dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy); };
  const sk = key(from.x, from.y);
  g.set(sk, 0); open.push({ k: sk, f: h(from.x, from.y) });
  const closed = new Set<number>();
  while (open.length) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open.splice(bi, 1)[0];
    if (closed.has(cur.k)) continue; closed.add(cur.k);
    const cx = cur.k % W, cy = Math.floor(cur.k / W);
    if (cx === to.x && cy === to.y) {
      const out: P[] = []; let k = cur.k;
      while (k !== sk) { out.push({ x: k % W, y: Math.floor(k / W) }); k = prev.get(k)!; }
      return out.reverse();
    }
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || blocked[ny][nx]) continue;
      if (dx && dy && (blocked[cy][nx] || blocked[ny][cx])) continue;
      const nk = key(nx, ny); if (closed.has(nk)) continue;
      const ng = g.get(cur.k)! + (dx && dy ? Math.SQRT2 : 1);
      if (ng < (g.get(nk) ?? Infinity)) { g.set(nk, ng); prev.set(nk, cur.k); open.push({ k: nk, f: ng + h(nx, ny) }); }
    }
  }
  return [];
}
