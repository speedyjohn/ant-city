import { FOOD, HEIGHT, Land, OPEN, WALL, WIDTH, type Point } from "./land";
import type { Random } from "./random";

const FOOD_RADIUS = 8;
const WALL_RADIUS = 2.5;

function city(random: Random): Land {
  const land = new Land(undefined, { x: 28, y: 122 });
  const street = 9;
  for (let x = 12; x < WIDTH - 24;) {
    const width = 20 + random.below(18);
    for (let y = 10; y < HEIGHT - 20;) {
      const height = 14 + random.below(18);
      // Some lots stay empty, those are the squares.
      if (random.next() < 0.88) {
        land.box(x, y, Math.min(width, WIDTH - 10 - x), Math.min(height, HEIGHT - 10 - y), WALL);
      }
      y += height + street;
    }
    x += width + street;
  }
  park(land, { x: 222, y: 34 });
  park(land, { x: 178, y: 130 });
  return land;
}

/** After Goss and others (1989): two ways to the food, one longer than the other. */
function bridges(): Land {
  const land = new Land(undefined, { x: 30, y: 80 });
  land.box(76, 0, 104, HEIGHT, WALL);
  path(land, [
    { x: 74, y: 80 },
    { x: 92, y: 80 },
    { x: 110, y: 52 },
    { x: 146, y: 52 },
    { x: 164, y: 80 },
    { x: 182, y: 80 },
  ]);
  path(land, [
    { x: 92, y: 80 },
    { x: 92, y: 134 },
    { x: 164, y: 134 },
    { x: 164, y: 80 },
  ]);
  land.dot({ x: 226, y: 80 }, FOOD_RADIUS, FOOD);
  return land;
}

function maze(random: Random): Land {
  const [columns, rows, size] = [8, 5, 32];
  const land = new Land(undefined, { x: size / 2, y: size / 2 });
  for (let x = 0; x <= columns; x++) land.box(x * size - 2, 0, 4, HEIGHT, WALL);
  for (let y = 0; y <= rows; y++) land.box(0, y * size - 2, WIDTH, 4, WALL);
  const seen = new Set([0]);
  const open = (from: number, to: number) => {
    const middle = (at: number) => ({
      x: ((at % columns) + 0.5) * size,
      y: (Math.floor(at / columns) + 0.5) * size,
    });
    land.line(middle(from), middle(to), 13.5, OPEN);
  };
  const neighbours = (at: number) =>
    [at % columns > 0 && at - 1, at % columns < columns - 1 && at + 1, at - columns, at + columns].filter(
      (to): to is number => to !== false && to >= 0 && to < columns * rows,
    );
  for (const trail = [0]; trail.length;) {
    const at = trail.at(-1)!;
    const fresh = neighbours(at).filter((to) => !seen.has(to));
    if (!fresh.length) {
      trail.pop();
      continue;
    }
    const to = fresh[random.below(fresh.length)]!;
    seen.add(to);
    trail.push(to);
    open(at, to);
  }
  // A few more doors, so that there is more than one way to choose from.
  for (let i = 0; i < 7; i++) {
    const at = random.below(columns * rows);
    const around = neighbours(at);
    open(at, around[random.below(around.length)]!);
  }
  land.dot({ x: WIDTH - size / 2, y: HEIGHT - size / 2 }, 6, FOOD);
  return land;
}

function field(): Land {
  const land = new Land(undefined, { x: 48, y: 80 });
  land.dot({ x: 208, y: 80 }, FOOD_RADIUS, FOOD);
  return land;
}

/** Clears a square around the food, so that a house never closes it in. */
function park(land: Land, center: Point): void {
  const half = FOOD_RADIUS + 7;
  land.box(center.x - half, center.y - half, half * 2, half * 2, OPEN);
  land.dot(center, FOOD_RADIUS, FOOD);
}

function path(land: Land, points: Point[]): void {
  for (let i = 1; i < points.length; i++) land.line(points[i - 1]!, points[i]!, WALL_RADIUS * 2, OPEN);
}

export const SCENES: Record<string, (random: Random) => Land> = {
  City: city,
  "Two bridges": bridges,
  Maze: maze,
  "Open field": field,
};
