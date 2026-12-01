# Then and Now: Reimagining Chinese Stories Across Time

A walk-through pixel-art museum for **EALC 145 (USC)**. Visitors walk a character around a museum
with the keyboard (or touch buttons on a phone), stop at artworks and read museum-style placards.

- **Outside** → path to the museum doors
- **Lobby** → gallery title sign + six doorways (3 on the left wall, 2 by the sign, 1 + EXIT on the right)
- **Six exhibit rooms**: Mulan · Journey to the West · The First Emperor and Jing Ke · Nie Xiaoqian ·
  Peach Blossom Spring · Song of Everlasting Sorrow.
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
(`outside`, `lobby`, `mulan`, `journey`, `qin`, `nie`, `peach`, `sorrow`, `archive`).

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
| `role` | `"original"` (placed next to the centerpiece) or `"modern"` (down the hall, with a painted path to it). |
| `centerpiece` | `true` on the ONE work that goes on the big pedestal at the end of the room. |
| `status` | Optional. `"planned release"` adds a "Coming soon" badge to the placard and the in-game frame. |
| `image` | Path to the picture file (see below). If the file doesn't exist yet, the game shows "Image coming soon". |
| `caption`, `curatorNote`, `citation` | Placard text. Leave `curatorNote` (or `citation`) as `""` to hide that section. |
| `relationship` | Optional label shown as the badge, e.g. `"DIRECT ADAPTATION"`. Without it the badge says Original Work / Modern Reimagining. |
| `videoUrl` | Optional YouTube link. Adds a "▶ Watch clip" button to the placard (the video only loads when clicked). |
| `videoStart`, `videoEnd` | Optional, in seconds (e.g. `133` = 2:13), to play only part of the video. |
| `imageCredit` | Where the picture came from. Shown under the image on the placard and listed under "Image Credits" on the bibliography page. |
| `alt` | Optional description of the picture for screen readers (defaults to the title). |

**Formatting:** wrap a title in `*asterisks*` to make it *italic* (use this for book and film titles in
citations). A blank line inside the text (`\n\n`) starts a new paragraph.

**JSON rules (the usual causes of errors):**
- Every entry needs a comma after it, **except the last one** in a list.
- Text goes inside `"double quotes"`. To use a quote mark inside text, write `\"`.
- If you make a typo, the game shows an error page telling you which line is broken.

### Add an artwork
Copy one `{ ... }` block in the `"artworks"` list, paste it right after, put a comma between them,
and change the fields. A new pedestal and a new painted floor branch appear automatically; rooms get
longer when you add more modern works. The work marked `"centerpiece": true` goes on the big pedestal
(if none is marked, the first `"original"` does); other originals stand on smaller pedestals beside it.

### Swap in a real image
1. Put the image in the matching folder, e.g. `images/journey/black-myth-poster.jpg`.
   JPG, PNG, WebP and SVG all work. Around 1200–2000 px wide is plenty.
2. Change that artwork's `"image"` to the new path: `"image": "images/journey/black-myth-poster.jpg"`.
3. Save. The game makes the small pixel thumbnail automatically, and the placard shows the full-
   resolution image.

Keep file names lowercase with no spaces (GitHub Pages is case-sensitive: `Poster.JPG` ≠ `poster.jpg`).

### Other text
- `"gallery"`: the title, course line, curator names and theme statement (shown when you read the lobby sign).
- `"lobby"` (optional): `"entranceSign"` (text on the big lobby sign; defaults to the gallery title) and
  `"welcomePlacard"` (the placard by the lobby door; defaults to `gallery.welcome`).
- `"lobbyCat"`: `prompt`, `bubble` (speech bubble) and `text` (the little message after petting).
- `"rooms"`: each room's name, short door label (max 8 letters), color `theme`
  (`mulan`, `journey`, `qin`, `ghost`, `peach`, `sorrow`), description, and (optionally) its
  `character`. The ORDER of the rooms sets the lobby doors: rooms 1–3 go on the left wall (top to
  bottom), 4–5 on the far wall either side of the big sign, and 6 on the right wall above the EXIT.
  A room's `character` has: `name`, `position` (`"beside the centerpiece"`, `"in front of the centerpiece"`, or
  mention `"ghost"` to make it float), `prompt` (shown as "Press E to …") and the dialogue `lines`.
- `"taskWindow"`: `start` (shown at the top of the task list) and `complete` (shown once all characters
  have been talked to; the EXIT sign then glows).
- `"bibliography"`: the full bibliography, shown on the final page **in the order you write it**.
  Web addresses become clickable links automatically.
- `"credits"`: font/engine credits, shown under the bibliography.

Talk progress is saved in the browser. To reset it while testing, open the browser console and run
`localStorage.clear()`.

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
