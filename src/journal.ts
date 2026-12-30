import { STEPS_PER_SECOND, type Trip } from "./colony";
import type { Distances } from "./distance";

const MOST_SECONDS = 240;
/** Seconds that are averaged, one alone is too noisy. */
const WINDOW = 6;

export interface Average {
  /** Trips per minute. */
  trips: number;
  /** How much longer than the shortest way they were, 0.1 is 10%. */
  detour: number;
}

interface Second {
  trips: number;
  length: number;
  shortest: number;
  /** The map was changed in this second. */
  isEdit: boolean;
}

const newSecond = (): Second => ({ trips: 0, length: 0, shortest: 0, isEdit: false });

/** Writes down every trip and compares it with the shortest way that was possible. */
export class Journal {
  seconds: Second[] = [newSecond()];

  add({ origin, length }: Trip, distances: Distances): void {
    const shortest = distances.cells[origin]!;
    // The way this ant came is closed by now.
    if (shortest === Infinity) return;
    const second = this.seconds.at(-1)!;
    second.trips++;
    second.length += length;
    second.shortest += shortest;
  }

  tick(steps: number): void {
    if (steps % STEPS_PER_SECOND) return;
    this.seconds.push(newSecond());
    if (this.seconds.length > MOST_SECONDS) this.seconds.shift();
  }

  markEdit(): void {
    this.seconds.at(-1)!.isEdit = true;
  }

  clear(): void {
    this.seconds = [newSecond()];
  }

  /** The average of the seconds before this one, or null if nobody came home. */
  average(end = this.seconds.length - 1): Average | null {
    const recent = this.seconds.slice(Math.max(0, end - WINDOW), end);
    const sum = (key: "trips" | "length" | "shortest") =>
      recent.reduce((total, second) => total + second[key], 0);
    const trips = sum("trips");
    if (!trips) return null;
    return {
      trips: (trips / recent.length) * 60,
      detour: Math.max(0, sum("length") / sum("shortest") - 1),
    };
  }
}
