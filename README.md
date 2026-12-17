# tanvir-tasin.github.io

Personal portfolio for **Md. Tanvirul Islam Tasin** — Computer Science and
Engineering undergraduate at United International University, Dhaka.

Live at [tanvir-tasin.github.io](https://tanvir-tasin.github.io/).

## Design

The hero pairs a loss landscape with Three.js rain that tilts with the pointer.

The project showcase rotates while in view. Visitors can pause, swipe,
use arrow keys, filter by category, and read case studies. The four demos
use local examples. No inference service, booking system or network API
is called. The experience timeline tracks scrolling and links to relevant
case studies and achievements.

The [ML Playground](playground/) trains a neural network in the browser.
Choose Rings, Moons, XOR or Linear, draw labeled samples, and compare
Tanh or ReLU models on the same held-out test set. Each epoch stores a
weight snapshot so visitors can rewind and resume. A pinned run keeps
its test loss curve visible during the next experiment.

The portfolio loads the same experiment between Projects and Games,
with a link to open it in a separate tab. No ML server or API key is required.

The [arcade](#arcade) contains four original games with Canvas artwork and
optional Web Audio effects. All game logic runs locally.

Highlights rotate every seven seconds while visible. Choose a category or
thumbnail, swipe, or use the arrow keys to browse. Select the featured image
to enlarge it. See [the image guide](images/README.md) for optional photographs.

- **Type** — Archivo (display), Hanken Grotesk (body), Azeret Mono (labels and data)
- **Palette** — crimson `#e31837`, magenta `#7c1a8e`, indigo `#1a156c` on `#08070f`

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page content and structure |
| `style.css` | Layout, typography, motion and responsive styles |
| `script.js` | WebGL hero animation — Three.js and custom GLSL shaders |
| `site.js` | Navigation, project demos, experience timeline, dialogs and email copy |
| `games/` | Arcade controls, artwork, game logic and responsive styles |
| `tests/arcade.test.mjs` | Gameplay and scoring tests using Node's built-in test runner |

No build step. Dependencies are loaded from a CDN at runtime.

## Running locally

```bash
python3 -m http.server 4173
```

Then open <http://localhost:4173>.

## Arcade

Open <http://localhost:4173/#games> and select Easy, Normal or Expert.
Each game supports arrow keys or WASD.

| Game | Objective | Pointer or touch |
| --- | --- | --- |
| Circuit Clash | Collect six points from gems or rival crashes. Ties go to sudden death. | Swipe or use the direction pad |
| Pulse Hockey | Score five goals against the computer. | Move or drag the blue striker |
| Maze Relay | Take the gem to the exit before the bot in two races. | Swipe or hold the direction pad |
| Lightfall | Catch stars and avoid mines for 60 seconds. | Move or drag horizontally |

Press P to pause or resume, or use the pause menu to restart.
Leaving the tab pauses play. Escape closes the game. Wins and the best
Lightfall score are saved per difficulty in local storage when available.

Run the gameplay tests with `node --test tests/arcade.test.mjs`.

## Notes

- The render loop pauses when the hero leaves the viewport or the tab is hidden.
- `prefers-reduced-motion` is respected: the hero renders one static frame and
  scroll reveals and both automatic slideshows are disabled.
