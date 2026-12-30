import { FOOD, HEIGHT, Land, NEST_RADIUS, WALL, WIDTH } from "./land";
import { Random } from "./random";
import { Scent } from "./scent";

export const STEPS_PER_SECOND = 60;

const SPEED = 0.7;
const SENSOR_REACH = 6;
const SENSOR_ANGLE = 0.6;
const MOST_TURN = 0.3;
const WOBBLE = 0.12;
/** Steps until the scent an ant leaves gets e times weaker, counted from the nest or the food. */
const FRESHNESS = 450;
/** An ant that brought nothing home for this long goes back to the nest and starts again. */
const PATIENCE = 60 * STEPS_PER_SECOND;
/** Steps a curious ant ignores the trails. */
const DETOUR = 90;
const FAINTEST = 1e-4;
/** How much of the road is left after a second without traffic. */
const ROAD_FADE = 0.86;
const SOURCE = 2;

export interface Habits {
  ants: number;
  /** Seconds until a scent has lost half of its strength. */
  memory: number;
  /** Chance per second that an ant leaves the trail to look around. */
  curiosity: number;
}

export interface Ant {
  x: number;
  y: number;
  angle: number;
  hasFood: boolean;
  /** Steps since the ant left the nest or the food. */
  age: number;
  /** Steps it will still ignore the trails. */
  curious: number;
  /** Where it picked up its food. */
  origin: number;
}

/** A finished way from the food at one cell back to the nest. */
export interface Trip {
  origin: number;
  length: number;
}

export class Colony {
  readonly ants: Ant[] = [];
  readonly toNest = new Scent();
  readonly toFood = new Scent();
  /** Where food is carried and how much of it. Only for the eye, the ants don't know it. */
  readonly roads = new Float32Array(WIDTH * HEIGHT);
  steps = 0;
  onTrip: (trip: Trip) => void = () => undefined;

  constructor(
    readonly land: Land,
    readonly habits: Habits,
    private readonly random: Random,
  ) {}

  step(): void {
    this.steps++;
    this.settle();
    for (const ant of this.ants) this.move(ant);
    if (this.steps % 6 === 0) {
      const factor = 0.5 ** (6 / STEPS_PER_SECOND / this.habits.memory);
      this.toNest.fade(factor);
      this.toFood.fade(factor);
      const wear = ROAD_FADE ** (6 / STEPS_PER_SECOND);
      for (let i = 0; i < this.roads.length; i++) this.roads[i]! *= wear;
    }
  }

  /** Ants under a new wall, or without a nest to go to, start again. */
  landChanged(): void {
    for (const ant of this.ants) {
      if (this.land.at(ant.x, ant.y) === WALL) this.leaveNest(ant);
    }
    for (let i = 0; i < this.roads.length; i++) if (this.land.cells[i] === WALL) this.roads[i] = 0;
  }

  forgetTrails(): void {
    this.toNest.clear();
    this.toFood.clear();
    this.roads.fill(0);
    this.ants.length = 0;
  }

  /** A few ants leave the nest at a time until the colony has its size. */
  private settle(): void {
    if (this.ants.length > this.habits.ants) this.ants.length = this.habits.ants;
    for (let i = 0; i < 3 && this.ants.length < this.habits.ants; i++) {
      const ant: Ant = { x: 0, y: 0, angle: 0, hasFood: false, age: 0, curious: 0, origin: 0 };
      this.leaveNest(ant);
      this.ants.push(ant);
    }
  }

  private leaveNest(ant: Ant): void {
    ant.angle = this.random.next() * 2 * Math.PI;
    ant.x = this.land.nest.x + Math.cos(ant.angle) * (NEST_RADIUS - 1);
    ant.y = this.land.nest.y + Math.sin(ant.angle) * (NEST_RADIUS - 1);
    ant.hasFood = false;
    ant.age = 0;
    ant.curious = 0;
  }

  private move(ant: Ant): void {
    this.steer(ant);
    this.walk(ant);
    ant.age++;

    const strength = Math.exp(-ant.age / FRESHNESS);
    (ant.hasFood ? this.toFood : this.toNest).leave(ant.x, ant.y, strength);
    if (ant.hasFood) this.roads[(ant.y | 0) * WIDTH + (ant.x | 0)]! += 1;

    if (ant.hasFood && this.land.isNest(ant.x, ant.y)) {
      this.onTrip({ origin: ant.origin, length: ant.age * SPEED });
      this.turnBack(ant, false);
    } else if (!ant.hasFood && this.land.at(ant.x, ant.y) === FOOD) {
      ant.origin = (ant.y | 0) * WIDTH + (ant.x | 0);
      this.turnBack(ant, true);
    } else if (!ant.hasFood && this.land.isNest(ant.x, ant.y)) {
      ant.age = 0;
    } else if (ant.age > PATIENCE) {
      this.leaveNest(ant);
    }
  }

  private turnBack(ant: Ant, hasFood: boolean): void {
    ant.hasFood = hasFood;
    ant.angle += Math.PI;
    ant.age = 0;
    ant.curious = 0;
  }

  /** Smells ahead, to the left and to the right, and turns to where it smells best. */
  private steer(ant: Ant): void {
    ant.angle += (this.random.next() - 0.5) * 2 * WOBBLE;
    if (ant.curious > 0) {
      ant.curious--;
      return;
    }
    if (!ant.hasFood && this.random.next() < this.habits.curiosity / STEPS_PER_SECOND) ant.curious = DETOUR;

    const ahead = this.smell(ant, 0);
    const left = this.smell(ant, -SENSOR_ANGLE);
    const right = this.smell(ant, SENSOR_ANGLE);
    if (Math.max(ahead, left, right) < FAINTEST || (ahead >= left && ahead >= right)) return;
    ant.angle += (left > right ? -1 : 1) * MOST_TURN * this.random.next();
  }

  private smell(ant: Ant, turn: number): number {
    const dx = Math.cos(ant.angle + turn) * SENSOR_REACH;
    const dy = Math.sin(ant.angle + turn) * SENSOR_REACH;
    // Ants don't smell through walls, so the way to the sensor has to be free too.
    if (this.land.at(ant.x + dx / 2, ant.y + dy / 2) === WALL) return -1;
    const [x, y] = [ant.x + dx, ant.y + dy];
    const ground = this.land.at(x, y);
    if (ground === WALL) return -1;
    if (ant.hasFood) return this.land.isNest(x, y) ? SOURCE : this.toNest.at(x, y);
    return ground === FOOD ? SOURCE : this.toFood.at(x, y);
  }

  /** One step ahead, or along the wall if there is one. */
  private walk(ant: Ant): void {
    const side = this.random.next() < 0.5 ? 1 : -1;
    for (let turn = 0; turn <= Math.PI; turn += 0.35) {
      for (const angle of [ant.angle + side * turn, ant.angle - side * turn]) {
        const x = ant.x + Math.cos(angle) * SPEED;
        const y = ant.y + Math.sin(angle) * SPEED;
        if (this.land.at(x, y) === WALL) continue;
        ant.x = x;
        ant.y = y;
        ant.angle = angle;
        return;
      }
    }
    this.leaveNest(ant);
  }
}
