import type { Journal } from "./journal";

const FONT = "600 13px 'Overpass Variable', sans-serif";
const TOP = 20;
const BOTTOM = 22;
/** The scale never gets finer than this, or the usual wobble would look like news. */
const LOWEST_TOP = 0.5;
/** Pixels of a second as long as all of them fit. */
const WIDEST = 4;

/** How much longer than necessary the ways of the ants were, second by second. */
export class Chart {
  private readonly context: CanvasRenderingContext2D;
  private readonly style: CSSStyleDeclaration;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.context = canvas.getContext("2d")!;
    this.style = getComputedStyle(canvas);
  }

  draw(journal: Journal): void {
    const { canvas, context } = this;
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    canvas.width = width * devicePixelRatio;
    canvas.height = height * devicePixelRatio;
    context.scale(devicePixelRatio, devicePixelRatio);

    const detours = journal.seconds.map((_, index) => journal.average(index)?.detour ?? null);
    const highest = Math.max(LOWEST_TOP, ...detours.map((detour) => detour ?? 0));
    const pace = Math.min(WIDEST, width / detours.length);
    const floor = height - BOTTOM;
    const y = (detour: number) => floor - (detour / highest) * (floor - TOP);

    context.font = FONT;
    context.fillStyle = this.color("--muted");
    context.fillText(`+${Math.round(highest * 100)}%`, 0, TOP - 8);
    context.fillText("the shortest way", 0, height - 5);
    context.fillStyle = this.color("--line");
    context.fillRect(0, TOP, width, 1);
    journal.seconds.forEach(({ isEdit }, index) => {
      if (isEdit) context.fillRect(index * pace, TOP, 2, floor - TOP);
    });
    context.fillStyle = this.color("--ink");
    context.fillRect(0, floor, width, 1);

    context.beginPath();
    detours.forEach((detour, index) => {
      if (detour === null) return;
      if (detours[index - 1] == null) context.moveTo(index * pace, y(detour));
      else context.lineTo(index * pace, y(detour));
    });
    context.lineWidth = 2.5;
    context.lineJoin = "round";
    context.strokeStyle = this.color("--road-edge");
    context.stroke();
  }

  private color(name: string): string {
    return this.style.getPropertyValue(name);
  }
}
