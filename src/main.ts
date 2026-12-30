import "@fontsource-variable/overpass";
import "./style.css";
import { Chart } from "./chart";
import { Colony, STEPS_PER_SECOND, type Habits } from "./colony";
import { Distances } from "./distance";
import { Journal } from "./journal";
import type { Land, Point } from "./land";
import { fromHash, toHash } from "./link";
import { Pen, type Tool } from "./pen";
import { Random } from "./random";
import { SCENES } from "./scenes";
import { View } from "./view";

/** Milliseconds of a frame that may go into the ants, the rest is for drawing. */
const BUDGET = 9;
const SPEEDS = [1, 4, 16];
const MOST_UNDO = 30;
/** Seconds the first colony has already lived when the page opens. */
const HEAD_START = 40;
/** A city that looks good on the first screen. */
const FIRST_CITY = 7;

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const status = byId("status");
const pause = byId("pause");
const undo = byId<HTMLButtonElement>("undo");
const speedButton = byId("speed");
const showRoute = byId<HTMLInputElement>("route");
const showScent = byId<HTMLInputElement>("scent");

const random = new Random(Date.now());
const habits: Habits = { ants: 0, memory: 0, curiosity: 0 };
const journal = new Journal();
const chart = new Chart(byId<HTMLCanvasElement>("chart"));

let colony: Colony;
let distances: Distances;
let route: Point[] = [];
let history: Land[] = [];
let isPaused = false;
let speed = 1;
let owed = 0;
let last = 0;
let shownSecond = -1;
let hasFoundFood = false;

function measure(): void {
  distances = new Distances(colony.land);
  route = distances.route();
}

function settle(land: Land): void {
  colony = new Colony(land, habits, random);
  colony.onTrip = (trip) => journal.add(trip, distances);
  journal.clear();
  measure();
  showResult();
}

function open(land: Land, message: string, name: string | null = null): void {
  remember();
  settle(land);
  markScene(name);
  status.textContent = message;
}

function remember(): void {
  history.push(colony.land.copy());
  if (history.length > MOST_UNDO) history.shift();
  undo.disabled = false;
}

/** Keeps the ants and their trails, as if the wall was taken away again. */
function goBack(): void {
  pen.lift();
  const land = history.pop();
  undo.disabled = history.length === 0;
  if (!land) return;
  const hasMoved = land.nest.x !== colony.land.nest.x || land.nest.y !== colony.land.nest.y;
  colony.land.cells.set(land.cells);
  colony.land.moveNest(land.nest);
  if (hasMoved) moveOut();
  else colony.landChanged();
  finishEdit();
  status.textContent = "The map is as it was before.";
}

function moveOut(): void {
  colony.forgetTrails();
  journal.clear();
}

function finishEdit(): void {
  journal.markEdit();
  measure();
  markScene(null);
  showResult();
}

function markScene(name: string | null): void {
  for (const button of byId("scenes").children) {
    button.setAttribute("aria-pressed", String(button.textContent === name));
  }
}

function setPaused(paused: boolean): void {
  isPaused = paused;
  pause.textContent = paused ? "Play" : "Pause";
}

function setSpeed(next: number): void {
  speed = next;
  speedButton.textContent = `${speed}x`;
  speedButton.setAttribute("aria-label", `Speed ${speed}x`);
}

function showResult(): void {
  const average = journal.average();
  const percent = average ? Math.round(average.detour * 100) : null;
  byId("detour").textContent = percent === null ? "-" : `+${percent}%`;
  byId("detour-label").textContent = average
    ? `longer than needed\n${Math.round(average.trips).toLocaleString("en")} trips a minute`
    : route.length
      ? "Nobody has come home with food yet"
      : "There is no food they could reach";
  if (average && !hasFoundFood)
    status.textContent = "Somebody came home with food. The others follow the smell.";
  hasFoundFood = average !== null;
  chart.draw(journal);
}

function step(): void {
  colony.step();
  journal.tick(colony.steps);
}

function advance(milliseconds: number): void {
  owed += (speed * milliseconds * STEPS_PER_SECOND) / 1000;
  const deadline = performance.now() + BUDGET;
  while (owed >= 1 && performance.now() < deadline) {
    step();
    owed--;
  }
  // A slow computer shows slower ants instead of trying to catch up.
  owed = Math.min(owed, 1);
}

function frame(now: number): void {
  if (!isPaused) advance(Math.min(now - last, 100));
  last = now;
  view.draw(colony, {
    showScent: showScent.checked,
    route: showRoute.checked ? route : [],
    cursor: pen.cursor,
  });
  const second = Math.floor(colony.steps / STEPS_PER_SECOND);
  if (second !== shownSecond) showResult();
  shownSecond = second;
  requestAnimationFrame(frame);
}

async function copyLink(): Promise<void> {
  window.history.replaceState(null, "", toHash(colony.land));
  try {
    await navigator.clipboard.writeText(location.href);
    status.textContent = "Copied. The link holds this map.";
  } catch {
    status.textContent = "The link is in the address bar now.";
  }
}

function openLink(): void {
  if (!location.hash) return;
  try {
    open(fromHash(location.hash), "This map came with the link.");
  } catch {
    status.textContent = "This link is damaged, there is no map in it.";
  }
}

function bindHabit(id: string, apply: (value: number) => string): void {
  const input = byId<HTMLInputElement>(id);
  const update = () =>
    (input.parentElement!.querySelector("output")!.textContent = apply(Number(input.value)));
  input.addEventListener("input", update);
  update();
}

bindHabit("ants-count", (value) => String((habits.ants = value)));
bindHabit("memory", (value) => `${(habits.memory = value)} s`);
bindHabit("curiosity", (value) => {
  habits.curiosity = value / 300;
  return `${value}%`;
});

settle(SCENES.City!(new Random(FIRST_CITY)));
const view = new View(byId("map"), byId<HTMLCanvasElement>("ground"), byId<HTMLCanvasElement>("ants"));
const pen = new Pen(view, () => colony.land);

pen.onStart = remember;
pen.onChange = () => {
  if (pen.tool === "nest") moveOut();
  else colony.landChanged();
};
pen.onEnd = () => {
  finishEdit();
  status.textContent = {
    wall: "Their old trail fades, and they look for another way.",
    food: "They will find it, if somebody walks past.",
    nest: "The colony has moved and starts again.",
    erase: "A shorter way? Somebody curious has to find it first.",
  }[pen.tool];
};

for (const [name, build] of Object.entries(SCENES)) {
  const button = document.createElement("button");
  Object.assign(button, { type: "button", textContent: name });
  button.addEventListener("click", () => open(build(random), "Nobody knows where the food is yet.", name));
  byId("scenes").append(button);
}

const tools = [...document.querySelectorAll<HTMLInputElement>("#tools input")];
for (const input of tools) {
  input.addEventListener("change", () => {
    pen.lift();
    pen.tool = input.value as Tool;
  });
}
pause.addEventListener("click", () => setPaused(!isPaused));
speedButton.addEventListener("click", () => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!));
undo.addEventListener("click", goBack);
showScent.addEventListener("change", () => (byId("smells").hidden = !showScent.checked));
byId("copy").addEventListener("click", () => void copyLink());

document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.code === "KeyZ") goBack();
  else if (event.ctrlKey || event.metaKey || event.altKey) return;
  else if (/^[1-4]$/.test(event.key)) tools[Number(event.key) - 1]!.click();
  else if (event.key === "s") speedButton.click();
  else if (event.key === " " && !isControl(event.target)) setPaused(!isPaused);
  else return;
  event.preventDefault();
});
document.addEventListener("click", (event) => {
  // After a click with the mouse the space bar should pause the ants, not press the button again.
  if (event.detail > 0 && isControl(event.target)) event.target.blur();
});
addEventListener("hashchange", openLink);

const isControl = (target: EventTarget | null): target is HTMLElement =>
  target instanceof HTMLButtonElement || (target instanceof HTMLInputElement && target.type === "checkbox");

// The chart is text on a canvas, so it needs a second try when its font arrives late.
void document.fonts.load("600 13px 'Overpass Variable'").then(() => chart.draw(journal));

markScene("City");
setSpeed(1);
setPaused(matchMedia("(prefers-reduced-motion: reduce)").matches);
for (let i = 0; i < HEAD_START * STEPS_PER_SECOND; i++) step();
showResult();
status.textContent = "Orange roads carry the most food. Draw a wall across one.";
openLink();
history = [];
undo.disabled = true;
requestAnimationFrame((now) => {
  last = now;
  frame(now);
});
