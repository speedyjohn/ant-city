import { FOOD, HEIGHT, Land, WIDTH } from "./land";

/** Puts a map into the part of an address after the #. */
export function toHash({ cells, nest }: Land): string {
  const bytes = [nest.x, nest.y];
  // Most rows look like the row above, so only the difference is stored, as runs of equal cells.
  let run = 0;
  let current = 0;
  const flush = () => {
    let number = run * 4 + current;
    for (; number > 127; number >>= 7) bytes.push((number & 127) | 128);
    bytes.push(number);
  };
  cells.forEach((cell, index) => {
    const change = cell ^ (cells[index - WIDTH] ?? 0);
    if (change !== current) {
      flush();
      current = change;
      run = 0;
    }
    run++;
  });
  flush();
  return `#map=${encode(bytes)}`;
}

/** The other way round. Throws if the link is damaged. */
export function fromHash(hash: string): Land {
  const [x, y, ...runs] = decode(new URLSearchParams(hash.replace(/^#/, "")).get("map") ?? "");
  if (x === undefined || y === undefined) throw new Error("No map");
  const cells = new Uint8Array(WIDTH * HEIGHT);
  let index = 0;
  let number = 0;
  let shift = 0;
  for (const byte of runs) {
    number |= (byte & 127) << shift;
    shift += 7;
    if (byte > 127) continue;
    const end = index + (number >>> 2);
    if (end > cells.length) throw new Error("Too many cells");
    for (; index < end; index++) {
      cells[index] = (number & 3) ^ (cells[index - WIDTH] ?? 0);
      if (cells[index]! > FOOD) throw new Error("Unknown material");
    }
    number = shift = 0;
  }
  if (index !== cells.length) throw new Error("Not enough cells");
  return new Land(cells, { x, y });
}

function encode(bytes: number[]): string {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

function decode(text: string): Uint8Array {
  return Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (char) => char.charCodeAt(0));
}
