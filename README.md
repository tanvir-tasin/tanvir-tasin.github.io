# tanvir-tasin.github.io

Personal portfolio for **Md. Tanvirul Islam Tasin** — Computer Science and
Engineering undergraduate at United International University, Dhaka.

Live at [tanvir-tasin.github.io](https://tanvir-tasin.github.io/).

## Design

The hero animation is a field of light streaks descending under gravity — a
visual echo of gradient descent, which is what the research section is about.
The rest of the page follows that idea: a "descent rail" in the left gutter
tracks scroll position and marks each section, and the hero's crimson-to-indigo
gradient returns exactly once, on the research section.

- **Type** — Archivo (display), Hanken Grotesk (body), Azeret Mono (labels and data)
- **Palette** — crimson `#e31837`, magenta `#7c1a8e`, indigo `#1a156c` on `#08070f`

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page content and structure |
| `style.css` | All styling, tokens declared in `:root` |
| `script.js` | WebGL hero animation — Three.js and custom GLSL shaders |
| `site.js` | Navigation, descent rail, scroll reveals |

No build step. Dependencies are loaded from a CDN at runtime.

## Running locally

```bash
python3 -m http.server 4173
```

Then open <http://localhost:4173>.

## Notes

- The render loop pauses when the hero leaves the viewport or the tab is hidden.
- `prefers-reduced-motion` is respected: the hero renders one static frame and
  scroll reveals are disabled.
