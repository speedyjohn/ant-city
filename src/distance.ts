import { FOOD, HEIGHT, Land, WALL, WIDTH, type Point } from "./land";

/** Straight, diagonal and knight moves. With only the first two, slanted ways would come out 8% too long. */
const MOVES = [-2, -1, 0, 1, 2].flatMap((dy) =>
  [-2, -1, 0, 1, 2]
    .filter((dx) => Math.max(Math.abs(dx), Math.abs(dy)) === 1 || Math.abs(dx * dy) === 2)
    .map((dx) => ({ dx, dy, length: Math.hypot(dx, dy) })),
);

/** The shortest way from every cell to the nest. The ants don't know it, it is there to judge them. */
export class Distances {
  readonly cells = new Float64Array(WIDTH * HEIGHT).fill(Infinity);
  private readonly next = new Int32Array(WIDTH * HEIGHT).fill(-1);

  constructor(private readonly land: Land) {
    // One list of cells per unit of distance is enough of a priority queue here.
    const queue: number[][] = [[]];
    for (let i = 0; i < this.cells.length; i++) {
      if (!land.isNest((i % WIDTH) + 0.5, Math.floor(i / WIDTH) + 0.5)) continue;
      this.cells[i] = 0;
      queue[0]!.push(i);
    }
    for (let distance = 0; distance < queue.length; distance++) {
      const cells = queue[distance] ?? [];
      // The list can grow while it is read.
      for (const cell of cells) {
        if (Math.floor(this.cells[cell]!) === distance) this.spread(cell, queue);
      }
    }
  }

  private spread(cell: number, queue: number[][]): void {
    const x = (cell % WIDTH) + 0.5;
    const y = Math.floor(cell / WIDTH) + 0.5;
    for (const { dx, dy, length } of MOVES) {
      const total = this.cells[cell]! + length;
      if (this.land.at(x + dx, y + dy) === WALL) continue;
      const to = cell + dy * WIDTH + dx;
      if (total >= this.cells[to]! || !this.isFree(x, y, x + dx, y + dy)) continue;
      this.cells[to] = total;
      this.next[to] = cell;
      (queue[Math.floor(total)] ??= []).push(to);
    }
  }

  /** The way from the closest food to the nest, or nothing if there is none. */
  route(): Point[] {
    let start = -1;
    for (let i = 0; i < this.cells.length; i++) {
      if (this.land.cells[i] !== FOOD || this.cells[i] === Infinity) continue;
      if (start < 0 || this.cells[i]! < this.cells[start]!) start = i;
    }
    const cells: Point[] = [];
    for (let i = start; i >= 0; i = this.next[i]!) {
      cells.push({ x: (i % WIDTH) + 0.5, y: Math.floor(i / WIDTH) + 0.5 });
    }
    return this.straighten(cells);
  }

  private straighten(points: Point[]): Point[] {
    const result = points.slice(0, 1);
    for (let i = 0; i < points.length - 1;) {
      const from = points[i]!;
      let far = i + 1;
      for (let j = far + 1; j < points.length; j++) {
        if (this.isFree(from.x, from.y, points[j]!.x, points[j]!.y)) far = j;
      }
      result.push(points[far]!);
      i = far;
    }
    return result;
  }

  private isFree(x: number, y: number, toX: number, toY: number): boolean {
    const steps = Math.ceil(Math.hypot(toX - x, toY - y) * 3);
    for (let i = 1; i < steps; i++) {
      if (this.land.at(x + ((toX - x) * i) / steps, y + ((toY - y) * i) / steps) === WALL) return false;
    }
    return true;
  }
}
