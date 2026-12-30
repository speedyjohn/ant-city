import { HEIGHT, WIDTH } from "./land";

/** Scent is coarser than the land, so that ants walking side by side smell the same trail. */
const CELL = 2;
export const COLUMNS = WIDTH / CELL;
export const ROWS = HEIGHT / CELL;

/** One smell, spread over the land and slowly fading. */
export class Scent {
  readonly cells = new Float32Array(COLUMNS * ROWS);

  at(x: number, y: number): number {
    return this.cells[indexOf(x, y)]!;
  }

  /**
   * The stronger smell wins, they don't add up. Otherwise a crowd that walks in circles
   * would smell better than one ant that found a short way.
   */
  leave(x: number, y: number, strength: number): void {
    const index = indexOf(x, y);
    if (strength > this.cells[index]!) this.cells[index] = strength;
  }

  fade(factor: number): void {
    for (let i = 0; i < this.cells.length; i++) this.cells[i]! *= factor;
  }

  clear(): void {
    this.cells.fill(0);
  }
}

const indexOf = (x: number, y: number) => ((y / CELL) | 0) * COLUMNS + ((x / CELL) | 0);
