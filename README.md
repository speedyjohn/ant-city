# Ant City

An ant colony builds its own roads. Draw a wall across them and watch it find another way.

![A wall cuts the main road, the ants wander around for a while and then agree on a new one](docs/demo.gif)

No ant knows the map. Each one smells what is right in front of it and leaves a smell behind, and a few seconds later there is a road network that is only about 10% longer than it had to be.

- **Wall, Food, Nest, Erase** - the legend of the map is also the toolbox
- **City, Two bridges, Maze, Open field** - maps to start with. City and Maze are different every time
- **The big number** - how much longer the ways of the last trips were than the shortest possible ones. The chart shows it over time, with a line where you changed the map
- **Show the shortest way** - the ants don't get to see it
- **Show what they smell** - blue leads home, pink leads to the food
- **Ants, Scent, Curiosity** - what the colony is like. Try a scent that fades within a second
- **Copy link** - the whole map is in the link

White, yellow and orange roads carry more and more food, like on a road map. A green dot is an ant with food.

| Key | |
|---|---|
| `1` to `4` | wall, food, nest, erase |
| `Space` | pause |
| `S` | speed |
| `Ctrl+Z` | undo |
| arrows, `Enter` | move the pen, put it down or lift it, when the map is focused. `Shift` for small steps |

## Running it

You need Node 20+.

```bash
npm install
npm run dev
```

Tests: `npm test`. There is no server, `npm run build` makes a static site.

## How it works

There are two smells. An ant that comes from the nest leaves "home is this way", an ant with food leaves "food is this way", and each follows the smell the other kind left. The smell an ant leaves gets weaker the longer it has been walking, so a strong smell means "I was there a moment ago". All of it is in [colony.ts](src/colony.ts).

Some details that make it work:

- smells don't add up, the stronger one wins. When they add up, a crowd walking in circles smells better than one ant that found a short way
- everything fades, so a trail that ends at a new wall is forgotten
- sometimes an ant without food ignores the trail for a second and a half. Set curiosity to zero, let them walk around a long wall and then erase a door in it: they keep walking around
- ants can't smell through walls

To judge the ants, the page also calculates the real shortest way from every cell to the nest, with Dijkstra's algorithm. Besides straight and diagonal steps it uses the moves of a chess knight, because with only the first two a slanted way comes out up to 8% too long. Each trip is compared with the shortest way from the exact spot where the ant took its food.

"Two bridges" is the experiment of Goss, Aron, Deneubourg and Pasteels with real ants, [Self-organized shortcuts in the Argentine ant](https://doi.org/10.1007/BF00462870) (1989).

It is TypeScript and not Python, because the ants walk in the browser, between two frames. The map is drawn with WebGL 2.

## Limits

- food never runs out
- ants walk through each other, so there are no traffic jams
- moving the nest starts the colony over
- a link holds the map, not the ants and their trails
- real ants also remember what they saw, these only have a nose
- if the system asks for reduced motion, the ants start paused

The font is Overpass (OFL).
