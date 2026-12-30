export const WIDTH = 256;
export const HEIGHT = 160;
export const NEST_RADIUS = 5;

export const OPEN = 0;
export const WALL = 1;
export const FOOD = 2;

export interface Point {
  x: number;
  y: number;
}

const clamp = (value: number, size: number) =>
  Math.min(Math.max(Math.round(value), NEST_RADIUS), size - NEST_RADIUS);

/** The ground the ants live on: open land, walls and food, and one nest. */
export class Land {
  readonly cells: Uint8Array;
  nest: Point;

  constructor(cells = new Uint8Array(WIDTH * HEIGHT), nest: Point = { x: 40, y: HEIGHT / 2 }) {
    this.cells = cells;
    this.nest = nest;
    this.moveNest(nest);
  }

  copy(): Land {
    return new Land(this.cells.slice(), { ...this.nest });
  }

  /** What is at a point. Everything outside the map is a wall. */
  at(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return WALL;
    return this.cells[(y | 0) * WIDTH + (x | 0)]!;
  }

  isNest(x: number, y: number): boolean {
    return (x - this.nest.x) ** 2 + (y - this.nest.y) ** 2 < NEST_RADIUS ** 2;
  }

  moveNest(to: Point): void {
    this.nest = { x: clamp(to.x, WIDTH), y: clamp(to.y, HEIGHT) };
    this.clearNest();
  }

  /** A round dot of one material. The nest always stays free. */
  dot(center: Point, radius: number, material: number): void {
    this.each(center, radius, (index, x, y) => {
      if (material === OPEN || !this.nearNest(x, y)) this.cells[index] = material;
    });
  }

  line(from: Point, to: Point, radius: number, material: number): void {
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y)));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.dot({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }, radius, material);
    }
  }

  box(x: number, y: number, width: number, height: number, material: number): void {
    for (let row = Math.max(0, y); row < Math.min(HEIGHT, y + height); row++) {
      for (let column = Math.max(0, x); column < Math.min(WIDTH, x + width); column++) {
        if (!this.nearNest(column + 0.5, row + 0.5)) this.cells[row * WIDTH + column] = material;
      }
    }
  }

  private nearNest(x: number, y: number): boolean {
    return Math.hypot(x - this.nest.x, y - this.nest.y) < NEST_RADIUS + 2;
  }

  private clearNest(): void {
    this.dot(this.nest, NEST_RADIUS + 2, OPEN);
  }

  private each({ x, y }: Point, radius: number, visit: (index: number, x: number, y: number) => void): void {
    for (let row = Math.max(0, Math.floor(y - radius)); row < Math.min(HEIGHT, y + radius); row++) {
      for (let column = Math.max(0, Math.floor(x - radius)); column < Math.min(WIDTH, x + radius); column++) {
        const [cx, cy] = [column + 0.5, row + 0.5];
        if (Math.hypot(cx - x, cy - y) < radius) visit(row * WIDTH + column, cx, cy);
      }
    }
  }
}
