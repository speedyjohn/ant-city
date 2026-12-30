import type { Colony } from "./colony";
import { Ground } from "./ground";
import { HEIGHT, NEST_RADIUS, WIDTH, type Point } from "./land";

const INK = "#1d2126";
const LOAD = "#2f7d3a";
const NEST = "#c8321f";

export interface Extras {
  showScent: boolean;
  /** The shortest way, if it should be shown. */
  route: Point[];
  /** Where the pen is, in the size of what it draws. */
  cursor: (Point & { radius: number }) | null;
}

/** The map on the screen. On a tall screen it lies on its side, to use the space. */
export class View {
  private readonly ground: Ground;
  private readonly context: CanvasRenderingContext2D;
  private isUpright = false;
  /** Pixels of the screen per cell. */
  private scale = 1;

  constructor(
    private readonly box: HTMLElement,
    private readonly below: HTMLCanvasElement,
    readonly canvas: HTMLCanvasElement,
  ) {
    this.ground = new Ground(below);
    this.context = canvas.getContext("2d")!;
    new ResizeObserver(() => this.resize()).observe(box);
    this.resize();
  }

  toLand(x: number, y: number): Point {
    const [column, row] = this.isUpright ? [y, x] : [x, y];
    return { x: column / this.scale, y: row / this.scale };
  }

  /** Turns a direction on the screen into one on the map. */
  turn(x: number, y: number): Point {
    return this.isUpright ? { x: y, y: x } : { x, y };
  }

  draw(colony: Colony, { showScent, route, cursor }: Extras): void {
    this.ground.draw(colony, showScent, this.isUpright);
    const { context, scale } = this;
    const zoom = scale * devicePixelRatio;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (this.isUpright) context.setTransform(0, zoom, zoom, 0, 0, 0);
    else context.setTransform(zoom, 0, 0, zoom, 0, 0);

    this.drawRoute(route);
    this.drawAnts(colony);
    this.drawNest(colony.land.nest);
    if (cursor) {
      context.beginPath();
      context.arc(cursor.x, cursor.y, cursor.radius, 0, 2 * Math.PI);
      context.lineWidth = 1.5 / scale;
      context.strokeStyle = INK;
      context.stroke();
    }
  }

  private drawRoute(route: Point[]): void {
    const { context } = this;
    context.beginPath();
    for (const { x, y } of route) context.lineTo(x, y);
    context.lineCap = "butt";
    context.lineWidth = 1.1;
    context.strokeStyle = INK;
    context.setLineDash([3, 2]);
    context.stroke();
    context.setLineDash([]);
  }

  private drawAnts({ ants }: Colony): void {
    const { context } = this;
    // On a small map real proportions would make them invisible.
    const size = Math.max(1, 3.4 / this.scale);
    context.lineCap = "round";
    context.lineWidth = 0.62 * size;
    context.strokeStyle = INK;
    context.beginPath();
    for (const { x, y, angle } of ants) {
      const [dx, dy] = [Math.cos(angle) * 0.8 * size, Math.sin(angle) * 0.8 * size];
      context.moveTo(x - dx, y - dy);
      context.lineTo(x + dx, y + dy);
    }
    context.stroke();
    context.fillStyle = LOAD;
    context.beginPath();
    for (const { x, y, angle, hasFood } of ants) {
      if (!hasFood) continue;
      const [dx, dy] = [Math.cos(angle) * 1.2 * size, Math.sin(angle) * 1.2 * size];
      context.moveTo(x + dx, y + dy);
      context.arc(x + dx, y + dy, 0.6 * size, 0, 2 * Math.PI);
    }
    context.fill();
  }

  private drawNest({ x, y }: Point): void {
    const { context } = this;
    for (const [radius, color] of [
      [NEST_RADIUS, INK],
      [NEST_RADIUS - 0.7, "#fff"],
      [NEST_RADIUS - 2.2, NEST],
    ] as const) {
      context.beginPath();
      context.arc(x, y, radius, 0, 2 * Math.PI);
      context.fillStyle = color;
      context.fill();
    }
  }

  private resize(): void {
    const { clientWidth, clientHeight } = this.box;
    this.isUpright = clientHeight > clientWidth;
    const [across, down] = this.isUpright ? [HEIGHT, WIDTH] : [WIDTH, HEIGHT];
    this.scale = Math.max(0.5, Math.min(clientWidth / across, clientHeight / down));
    for (const canvas of [this.below, this.canvas]) {
      canvas.style.width = `${across * this.scale}px`;
      canvas.style.height = `${down * this.scale}px`;
      canvas.width = Math.round(across * this.scale * devicePixelRatio);
      canvas.height = Math.round(down * this.scale * devicePixelRatio);
    }
  }
}
