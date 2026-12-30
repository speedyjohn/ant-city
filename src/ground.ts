import type { Colony } from "./colony";
import { FOOD, HEIGHT, WALL, WIDTH } from "./land";
import { COLUMNS, ROWS } from "./scent";
import fragment from "./ground.frag?raw";

const VERTEX = `#version 300 es
in vec2 corner;
uniform bool isUpright;
out vec2 place;
void main() {
  gl_Position = vec4(corner, 0, 1);
  vec2 screen = vec2(corner.x, -corner.y) * 0.5 + 0.5;
  place = isUpright ? screen.yx : screen;
}`;

/** Traffic that gives the brightest pixel of the texture. */
const BUSIEST = 400;
/** Natural logarithm of the faintest scent that is shown. */
const FAINTEST = -3;

type Channels = "RED" | "RG";

/** Draws the map itself: land, walls, food, and the roads or the scent on it. */
export class Ground {
  private readonly gl: WebGL2RenderingContext;
  private readonly program: WebGLProgram;
  private readonly land = new Uint8Array(WIDTH * HEIGHT * 2);
  private readonly roads = new Uint8Array(WIDTH * HEIGHT);
  private readonly scent = new Uint8Array(COLUMNS * ROWS * 2);

  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { antialias: false });
    if (!gl) throw new Error("WebGL 2 is missing");
    this.gl = gl;
    this.program = this.compile();
    gl.useProgram(this.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    ["land", "roads", "scent"].forEach((name, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(this.uniform(name), unit);
    });
  }

  draw(colony: Colony, showScent: boolean, isUpright: boolean): void {
    const { gl } = this;
    colony.land.cells.forEach((cell, i) => {
      this.land[i * 2] = cell === WALL ? 255 : 0;
      this.land[i * 2 + 1] = cell === FOOD ? 255 : 0;
    });
    this.upload(0, "RG", WIDTH, HEIGHT, this.land);
    if (showScent) {
      for (let i = 0; i < COLUMNS * ROWS; i++) {
        this.scent[i * 2] = toByte(1 - Math.log(colony.toNest.cells[i]!) / FAINTEST);
        this.scent[i * 2 + 1] = toByte(1 - Math.log(colony.toFood.cells[i]!) / FAINTEST);
      }
      this.upload(2, "RG", COLUMNS, ROWS, this.scent);
    } else {
      colony.roads.forEach((traffic, i) => (this.roads[i] = toByte(Math.sqrt(traffic / BUSIEST))));
      this.upload(1, "RED", WIDTH, HEIGHT, this.roads);
    }
    gl.uniform1i(this.uniform("showScent"), Number(showScent));
    gl.uniform1i(this.uniform("isUpright"), Number(isUpright));
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private upload(unit: number, channels: Channels, width: number, height: number, data: Uint8Array): void {
    const { gl } = this;
    const format = channels === "RED" ? gl.R8 : gl.RG8;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, width, height, 0, gl[channels], gl.UNSIGNED_BYTE, data);
  }

  private uniform(name: string): WebGLUniformLocation | null {
    return this.gl.getUniformLocation(this.program, name);
  }

  private compile(): WebGLProgram {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, "corner");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) ?? "The shader does not compile");
    }
    return program;
  }
}

const toByte = (value: number) => Math.min(Math.max(value, 0), 1) * 255;
