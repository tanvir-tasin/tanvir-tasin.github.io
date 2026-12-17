# Images

SVG illustrations are part of the site. JPG photographs are optional.
The page shows each illustration until its corresponding photo loads.

## Profile picture

| File | Used by | Recommended |
| --- | --- | --- |
| `profile.jpg` | About portrait | Portrait crop, 4:5 ratio, ~592 × 740 px |

The portrait stays hidden until the file loads.

If your face sits noticeably high or low in the crop, retune the focal point in
`style.css`:

```css
.portrait { --portrait-focus: 45%; }  /* default is 32% */
```

## Achievement pictures

Drop these into `images/achievements/`. Each frame is cropped to **32:19**, so
landscape shots work best — roughly 1280 × 760 px is plenty.

| File | Caption on the card |
| --- | --- |
| `code-samurai.jpg` | Finalist — Code Samurai Inter-University Hackathon |
| `gemma-hackathon.jpg` | 2nd Runner Up — GemmaHackathon |
| `lead-academy.jpg` | 1st Runner Up — Lead Academy Presentation Contest |
| `photography-contest.jpg` | Winner — "Life at UIU-2024" Photography Contest |
| `project-show.jpg` | Top 10 — UIU Project Show, Agribot |
| `model-un.jpg` | Delegate — Intra-University Model United Nations |

Each highlight can be enlarged. Adding a JPG replaces its SVG in the featured
view, thumbnail and lightbox. The lightbox follows the active category.

### Adding or renaming a slot

Copy a list item inside `.gallery` in `index.html`. Give it a unique `id`, a
short thumbnail label in `data-name`, and a `data-category` of `tech`, `speaking`
or `creative`. Update the image paths, photo alt text and caption. Keep the
`photo` class on the JPG. If relevant, set the case study button’s `data-project`
to the matching project ID. Otherwise remove that button.

To open a higher-resolution photo, set `data-full` on that image.

```html
<img class="photo" src="images/achievements/code-samurai.jpg"
     data-full="images/achievements/code-samurai-full.jpg"
     alt="Code Samurai Inter-University Hackathon" loading="lazy">
```

## Keeping the page fast

GitHub Pages serves these as-is, so resize before committing rather than
shipping 4 MB camera originals. Aim for under ~300 KB each:

```bash
mogrify -resize 1280x760^ -gravity center -extent 1280x760 -quality 82 images/achievements/*.jpg
```
