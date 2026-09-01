# Images

Every image on the site is an optional slot. If a file listed here is missing,
`site.js` flags its frame and CSS shows a designed placeholder instead — the
page never renders a broken-image icon. So you can add these one at a time.

## Profile picture

| File | Used by | Recommended |
| --- | --- | --- |
| `profile.jpg` | Hero portrait, and the `og:image` link preview | Portrait crop, 4:5 ratio, ~592 × 740 px |

Until it exists the frame shows a **TT** monogram.

If your face sits noticeably high or low in the crop, retune the focal point in
`style.css`:

```css
.portrait { --portrait-focus: 45%; }  /* default is 32% */
```

## Achievement pictures

Drop these into `images/achievements/`. Each frame is cropped to **4:3**, so
landscape shots work best — roughly 1200 × 900 px is plenty.

| File | Caption on the card |
| --- | --- |
| `code-samurai.jpg` | Finalist — Code Samurai Inter-University Hackathon |
| `gemma-hackathon.jpg` | 2nd Runner Up — GemmaHackathon |
| `lead-academy.jpg` | 1st Runner Up — Lead Academy Presentation Contest |
| `photography-contest.jpg` | Winner — "Life at UIU-2024" Photography Contest |
| `project-show.jpg` | Top 10 — UIU Project Show, Agribot |
| `model-un.jpg` | Delegate — Intra-University Model United Nations |

An empty slot shows the caret mark and its card stays non-clickable. Once the
file is in place the card opens a full-size lightbox on click.

### Adding or renaming a slot

The captions live in `index.html` under the `.gallery` list. Copy one `<li>`
block, change the `src`, `alt`, `.rank`, `.shot__title`, and `.shot__sub`, and
that's the whole change — no JavaScript to touch.

### Serving a higher-resolution version

To keep the grid light but still open a large image in the lightbox, put a
`data-full` attribute on the tile's button:

```html
<button class="shot__btn" type="button" data-full="images/achievements/code-samurai-full.jpg">
```

## Keeping the page fast

GitHub Pages serves these as-is, so resize before committing rather than
shipping 4 MB camera originals. Aim for under ~300 KB each:

```bash
mogrify -resize 1200x900^ -gravity center -extent 1200x900 -quality 82 images/achievements/*.jpg
```
