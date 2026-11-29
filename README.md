# Then and Now: Reimagining Chinese Stories Across Time

A walk-through pixel-art museum for **EALC 145 (USC)**. Visitors walk a character around a museum
with the keyboard (or touch buttons on a phone), stop at artworks and read museum-style placards.

- **Outside** → path to the museum doors
- **Lobby** → gallery title sign + four doorways
- **Four exhibit rooms**: Mulan · Journey to the West · The First Emperor and Jing Ke · Nie Xiaoqian.
  The ORIGINAL work sits on a big pedestal at the far end; painted floor paths branch from it to each
  MODERN version, like a family tree.
- **EXIT** (right side of the lobby) → Bibliography Hall → the bibliography page.

Controls: **WASD / arrow keys** walk · **E / Space / Enter** look · **Esc** close.

Everything is plain HTML/CSS/JavaScript with [Phaser 3](https://phaser.io) loaded from a CDN.
There is no build step. All pixel art is original and drawn in code (`js/sprites.js`).

---

## 1. Open and preview it in VS Code

1. In VS Code: **File → Open Folder…** and pick this folder (`EALCProject`).
2. Install the **Live Server** extension (VS Code will suggest it: click *Install* on the popup,
   or search "Live Server" by Ritwick Dey in the Extensions panel).
3. Right-click `index.html` → **Open with Live Server**. The museum opens in your browser and
   reloads whenever you save a file.

> **Why not just double-click `index.html`?** Browsers block a page opened straight from disk from
> reading `data/exhibits.json`. It needs a (local) web server. Live Server is one.
>
> No VS Code? Run this in PowerShell from the project folder, then open http://localhost:8000:
> `powershell -ExecutionPolicy Bypass -File .\serve.ps1`

Handy shortcut while testing: `index.html?room=journey` jumps straight into a room
(`outside`, `lobby`, `mulan`, `journey`, `qin`, `nie`, `archive`).

---

## 2. Edit the exhibit text (no code needed)

**All** text lives in one file: [`data/exhibits.json`](data/exhibits.json). Every `[PLACEHOLDER]` is
something to replace.

Each artwork looks like this:

```json
{
  "id": "journey-blackmyth",
  "room": "journey",
  "role": "modern",
  "title": "Black Myth: Wukong",
  "creator": "Game Science",
  "date": "2024",
  "medium": "Video game (action RPG)",
  "image": "images/journey/journey-blackmyth.jpg",
  "caption": "A short description shown under the title.",
  "curatorNote": "What this version keeps, changes or adds compared to the original.",
  "citation": "Game Science. *Black Myth: Wukong*. Shenzhen: Game Science, 2024."
}
```

| Field | What it does |
|---|---|
| `id` | A unique name with no spaces (used internally). |
| `room` | Which room: `mulan`, `journey`, `qin` or `nie`. |
| `role` | `"original"` (goes on the big centerpiece pedestal) or `"modern"` (goes on a side pedestal). |
| `image` | Path to the picture file (see below). |
| `caption`, `curatorNote`, `citation` | Placard text. |

**Formatting:** wrap a title in `*asterisks*` to make it *italic* (use this for book and film titles in
citations). A blank line inside the text (`\n\n`) starts a new paragraph.

**JSON rules (the usual causes of errors):**
- Every entry needs a comma after it, **except the last one** in a list.
- Text goes inside `"double quotes"`. To use a quote mark inside text, write `\"`.
- If you make a typo, the game shows an error page telling you which line is broken.

### Add an artwork
Copy one `{ ... }` block in the `"artworks"` list, paste it right after, put a comma between them,
and change the fields. A new pedestal and a new painted floor branch appear automatically; rooms get
longer when you add more modern works. The first `"original"` in a room is the centerpiece; any
extra originals stand on smaller pedestals beside it.

### Swap in a real image
1. Put the image in the matching folder, e.g. `images/journey/black-myth-poster.jpg`.
   JPG, PNG, WebP and SVG all work. Around 1200–2000 px wide is plenty.
2. Change that artwork's `"image"` to the new path: `"image": "images/journey/black-myth-poster.jpg"`.
3. Save. The game makes the small pixel thumbnail automatically, and the placard shows the full-
   resolution image.

Keep file names lowercase with no spaces (GitHub Pages is case-sensitive: `Poster.JPG` ≠ `poster.jpg`).

### Other text
- `"gallery"`: the title, course line, curator names and theme statement (shown on the lobby sign).
- `"rooms"`: each room's name, short door label (max 8 letters), color theme and description.
- `"bibliography"`: extra sources that aren't tied to one artwork (readings, articles, websites).
- `"credits"`: font/engine credits. If you add any outside assets (e.g. CC0 art from Kenney.nl), credit them here.

The bibliography page (`bibliography.html`) is built automatically from every artwork's `citation`
plus the `bibliography` and `credits` lists.

---

## 3. Put it online with GitHub Pages (free)

### First time
1. Go to https://github.com/new and create a **public**, **empty** repository
   (don't add a README), e.g. `ealc145-museum`.
2. In VS Code open a terminal (**Terminal → New Terminal**) and run:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\connect-github.ps1 https://github.com/YOUR-USERNAME/ealc145-museum.git
   ```
   This commits everything and pushes it to GitHub.
3. On GitHub open the repository → **Settings → Pages** → *Source*: **Deploy from a branch** →
   Branch: **main**, folder **/ (root)** → **Save**.
4. After 1–2 minutes the site is live at `https://YOUR-USERNAME.github.io/ealc145-museum/`.

### After that (every update)
Use VS Code's **Source Control** panel (the branch icon on the left): type a message, click
**Commit**, then **Sync Changes**. Or in the terminal:
```powershell
git add -A
git commit -m "Add Mulan captions"
git push
```
GitHub Pages republishes automatically in a minute or two.

### Working as a group
Add groupmates under **Settings → Collaborators** on GitHub. Each person runs
`git clone https://github.com/YOUR-USERNAME/ealc145-museum.git`, opens the folder in VS Code, and
uses **Sync Changes** (pull before you start, push when you're done) so you don't overwrite each other.

---

## Project layout

```
index.html            the game page
bibliography.html     the final page (built from exhibits.json)
data/exhibits.json    ALL exhibit text and image paths  ← edit this
images/<room>/        artwork images                    ← put pictures here
css/                  styles for the HUD, placards and bibliography
js/game.js            Phaser scenes: movement, collisions, doors, interaction
js/rooms.js           room layouts (exhibit rooms come from one template)
js/themes.js          colors/floors/walls for each room theme
js/sprites.js         all pixel art (player, statues, lanterns, banners…)
js/render.js          paints floors, walls and the branching floor paths
js/ui.js              placard overlay, family-tree diagram, mini-map, touch controls
serve.ps1             tiny local web server (alternative to Live Server)
connect-github.ps1    one-time GitHub setup
```

## Credits
Engine: Phaser 3 (MIT). Fonts: Press Start 2P, EB Garamond, Source Sans 3 (SIL Open Font License,
via Google Fonts). All sprites, tiles and the player character are original pixel art made for this
project; no third-party game art is used.
