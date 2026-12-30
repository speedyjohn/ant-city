import { describe, expect, it } from "vitest";
import { Colony } from "./colony";
import { Distances } from "./distance";
import { Journal } from "./journal";
import { FOOD, HEIGHT, Land, NEST_RADIUS, OPEN, WALL, WIDTH } from "./land";
import { fromHash, toHash } from "./link";
import { Random } from "./random";
import { SCENES } from "./scenes";

const habits = { ants: 400, memory: 8, curiosity: 0.05 };

function colonyOn(land: Land, own = habits) {
  const colony = new Colony(land, own, new Random(1));
  const journal = new Journal();
  let distances = new Distances(land);
  colony.onTrip = (trip) => journal.add(trip, distances);
  return {
    colony,
    journal,
    change(edit: () => void) {
      edit();
      colony.landChanged();
      distances = new Distances(land);
    },
    live(seconds: number) {
      for (let i = 0; i < seconds * 60; i++) {
        colony.step();
        journal.tick(colony.steps);
      }
      return journal.average();
    },
  };
}

const field = () => SCENES["Open field"]!(new Random(1));

describe("colony", { timeout: 60_000 }, () => {
  it.each(Object.keys(SCENES))("finds a good way on the map %s", (name) => {
    for (const seed of [1, 2]) {
      const result = colonyOn(SCENES[name]!(new Random(seed))).live(120);
      expect(result!.trips).toBeGreaterThan(100);
      expect(result!.detour).toBeLessThan(0.45);
    }
  });

  it("finds a way around a new wall, and back when it is gone", () => {
    const land = field();
    const { colony, change, live } = colonyOn(land);
    live(60);
    change(() => land.line({ x: 128, y: 20 }, { x: 128, y: 100 }, 2.5, WALL));
    expect(live(60)!.detour).toBeLessThan(0.3);
    expect(colony.ants.every(({ x, y }) => land.at(x, y) !== WALL)).toBe(true);
    change(() => land.line({ x: 128, y: 20 }, { x: 128, y: 100 }, 3.5, OPEN));
    expect(live(60)!.detour).toBeLessThan(0.3);
  });

  it("finds a new shortcut only if somebody is curious", () => {
    const detourWith = (curiosity: number) => {
      const land = new Land(undefined, { x: 48, y: 60 });
      land.dot({ x: 208, y: 60 }, 8, FOOD);
      land.box(120, 0, 16, 140, WALL);
      const { change, live } = colonyOn(land, { ...habits, curiosity });
      live(60);
      change(() => land.box(120, 48, 16, 24, OPEN));
      return live(180)!.detour;
    };
    expect(detourWith(0)).toBeGreaterThan(0.4);
    expect(detourWith(0.3)).toBeLessThan(0.3);
  });

  it("brings nothing home when the food is walled in", () => {
    const land = field();
    const { change, live } = colonyOn(land);
    live(30);
    change(() => land.box(126, 0, 5, HEIGHT, WALL));
    live(60);
    expect(live(10)).toBeNull();
  });

  it("follows the number of ants", () => {
    const own = { ...habits };
    const colony = new Colony(field(), own, new Random(1));
    for (let i = 0; i < 300; i++) colony.step();
    expect(colony.ants).toHaveLength(400);
    own.ants = 50;
    colony.step();
    expect(colony.ants).toHaveLength(50);
  });
});

describe("distances", { timeout: 60_000 }, () => {
  it("are straight on open land", () => {
    const land = new Land(undefined, { x: 40, y: 80 });
    const { cells } = new Distances(land);
    for (const [x, y] of [
      [200, 80],
      [150, 20],
      [90, 140],
    ] as const) {
      const straight = Math.hypot(x + 0.5 - 40, y + 0.5 - 80) - NEST_RADIUS;
      expect(cells[y * WIDTH + x]! / straight).toBeGreaterThan(0.99);
      expect(cells[y * WIDTH + x]! / straight).toBeLessThan(1.04);
    }
  });

  it("have no route to food behind a wall", () => {
    const land = field();
    expect(new Distances(land).route().length).toBeGreaterThan(1);
    land.box(126, 0, 5, HEIGHT, WALL);
    expect(new Distances(land).route()).toEqual([]);
  });

  it("reach every food on every map", () => {
    for (const build of Object.values(SCENES)) {
      for (let seed = 1; seed < 20; seed++) {
        const land = build(new Random(seed));
        const { cells } = new Distances(land);
        expect(land.cells.every((cell, i) => cell !== FOOD || cells[i]! < Infinity)).toBe(true);
      }
    }
  });
});

describe("land", () => {
  it("keeps the nest free and on the map", () => {
    const land = new Land();
    land.box(0, 0, WIDTH, HEIGHT, WALL);
    land.moveNest({ x: -50, y: 1000 });
    expect(land.nest).toEqual({ x: NEST_RADIUS, y: HEIGHT - NEST_RADIUS });
    land.dot(land.nest, 20, WALL);
    expect(land.at(land.nest.x, land.nest.y)).toBe(OPEN);
  });
});

describe("link", () => {
  it.each(Object.keys(SCENES))("brings back the map %s", (name) => {
    const land = SCENES[name]!(new Random(3));
    const hash = toHash(land);
    expect(hash.length).toBeLessThan(2000);
    const copy = fromHash(hash);
    expect(copy.nest).toEqual(land.nest);
    expect(copy.cells).toEqual(land.cells);
  });

  it.each(["#", "#map=", "#map=AAAA", "#map=%%%", "#other=1", "#map=KFD_____fw"])("refuses %s", (hash) => {
    expect(() => fromHash(hash)).toThrow();
  });
});
