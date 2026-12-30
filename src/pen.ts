import { FOOD, HEIGHT, NEST_RADIUS, OPEN, WALL, WIDTH, type Land, type Point } from "./land";
import type { View } from "./view";

export const TOOLS = {
  wall: { radius: 2.5, material: WALL },
  food: { radius: 6, material: FOOD },
  nest: { radius: NEST_RADIUS, material: null },
  erase: { radius: 6, material: OPEN },
} as const;

export type Tool = keyof typeof TOOLS;

const KEYS: Record<string, [x: number, y: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Changes the map with the mouse, a finger or the arrow keys. */
export class Pen {
  tool: Tool = "wall";
  onStart: () => void = () => undefined;
  onChange: () => void = () => undefined;
  onEnd: () => void = () => undefined;

  private at: Point = { x: WIDTH / 2, y: HEIGHT / 2 };
  private isVisible = false;
  private isDown = false;

  constructor(
    private readonly view: View,
    private readonly land: () => Land,
  ) {
    const { canvas } = view;
    canvas.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || !event.isPrimary) return;
      canvas.setPointerCapture(event.pointerId);
      this.lift();
      this.at = view.toLand(event.offsetX, event.offsetY);
      this.press();
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!event.isPrimary) return;
      this.isVisible = event.pointerType === "mouse";
      this.moveTo(view.toLand(event.offsetX, event.offsetY));
    });
    canvas.addEventListener("pointerup", () => this.lift());
    canvas.addEventListener("pointercancel", () => this.lift());
    canvas.addEventListener("pointerleave", () => (this.isVisible = false));
    canvas.addEventListener("focus", () => (this.isVisible = canvas.matches(":focus-visible")));
    canvas.addEventListener("blur", () => {
      this.lift();
      this.isVisible = false;
    });
    canvas.addEventListener("keydown", (event) => this.onKey(event));
  }

  get cursor(): (Point & { radius: number }) | null {
    return this.isVisible ? { ...this.at, radius: TOOLS[this.tool].radius } : null;
  }

  private onKey(event: KeyboardEvent): void {
    const direction = KEYS[event.key];
    if (event.key === "Enter") {
      if (!event.repeat) {
        if (this.isDown) this.lift();
        else this.press();
      }
    } else if (direction) {
      const { x, y } = this.view.turn(...direction);
      const pace = event.shiftKey ? 1 : 4;
      this.moveTo({
        x: Math.min(Math.max(this.at.x + x * pace, 0), WIDTH),
        y: Math.min(Math.max(this.at.y + y * pace, 0), HEIGHT),
      });
    } else return;
    this.isVisible = true;
    event.preventDefault();
  }

  private press(): void {
    this.isDown = true;
    this.onStart();
    this.draw(this.at);
  }

  private moveTo(to: Point): void {
    const from = this.at;
    this.at = to;
    if (this.isDown) this.draw(from);
  }

  lift(): void {
    if (!this.isDown) return;
    this.isDown = false;
    this.onEnd();
  }

  private draw(from: Point): void {
    const { radius, material } = TOOLS[this.tool];
    if (material === null) this.land().moveNest(this.at);
    else this.land().line(from, this.at, radius, material);
    this.onChange();
  }
}
