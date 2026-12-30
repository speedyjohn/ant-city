#version 300 es
precision highp float;

uniform sampler2D land;
uniform sampler2D roads;
uniform sampler2D scent;
uniform bool showScent;
in vec2 place;
out vec4 color;

const vec3 LAND = vec3(0.945, 0.937, 0.910);
const vec3 WALL = vec3(0.330, 0.360, 0.400);
const vec3 FOOD = vec3(0.560, 0.780, 0.530);
const vec3 FOOD_EDGE = vec3(0.330, 0.590, 0.340);
const vec3 STREET = vec3(1.0);
const vec3 STREET_EDGE = vec3(0.800, 0.785, 0.740);
const vec3 ROAD = vec3(1.000, 0.860, 0.390);
const vec3 ROAD_EDGE = vec3(0.880, 0.650, 0.160);
const vec3 HIGHWAY = vec3(0.985, 0.640, 0.250);
const vec3 HIGHWAY_EDGE = vec3(0.830, 0.420, 0.090);
const vec3 NEST_SCENT = vec3(0.150, 0.420, 0.800);
const vec3 FOOD_SCENT = vec3(0.800, 0.180, 0.480);

/** Reads a texture with a smooth curve between its pixels, so that nothing looks like squares. */
vec4 soft(sampler2D image, vec2 place) {
  vec2 size = vec2(textureSize(image, 0));
  vec2 at = place * size - 0.5;
  vec2 f = fract(at);
  at -= f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0;
  vec2 w3 = f * f * f / 6.0;
  vec2 low = w0 + w1;
  vec2 high = 1.0 - low;
  vec2 a = (at - 0.5 + w1 / low) / size;
  vec2 b = (at + 1.5 + w3 / high) / size;
  return low.y * (low.x * texture(image, a) + high.x * texture(image, vec2(b.x, a.y))) +
    high.y * (low.x * texture(image, vec2(a.x, b.y)) + high.x * texture(image, b));
}

float above(float value, float limit) {
  float edge = max(fwidth(value), 0.001) * 0.7;
  return smoothstep(limit - edge, limit + edge, value);
}

/** The land is all or nothing, so its edges need more smoothing than the rest. */
vec4 softer(sampler2D image) {
  vec2 pixel = 0.75 / vec2(textureSize(image, 0));
  return (soft(image, place + pixel) + soft(image, place - pixel) +
    soft(image, place + vec2(pixel.x, -pixel.y)) + soft(image, place - vec2(pixel.x, -pixel.y))) / 4.0;
}

void main() {
  vec2 ground = softer(land).rg;
  vec3 c = LAND;
  if (showScent) {
    vec2 smell = soft(scent, place).rg;
    c = mix(c, NEST_SCENT, 0.75 * smell.r * smell.r);
    c = mix(c, FOOD_SCENT, 0.75 * smell.g * smell.g);
  } else {
    float traffic = soft(roads, place).r;
    c = mix(c, STREET_EDGE, above(traffic, 0.06));
    c = mix(c, STREET, above(traffic, 0.09));
    c = mix(c, ROAD_EDGE, above(traffic, 0.19));
    c = mix(c, ROAD, above(traffic, 0.22));
    c = mix(c, HIGHWAY_EDGE, above(traffic, 0.36));
    c = mix(c, HIGHWAY, above(traffic, 0.40));
  }
  c = mix(c, FOOD_EDGE, above(ground.g, 0.35));
  c = mix(c, FOOD, above(ground.g, 0.6));
  c = mix(c, WALL, above(ground.r, 0.5));
  color = vec4(c, 1.0);
}
