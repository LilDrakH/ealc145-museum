// Room layouts. Exhibit rooms are generated from ONE template using exhibits.json,
// so adding an artwork to the data file automatically adds a pedestal + floor path.
const Rooms = (() => {
  const T = 16;
  const cache = {};

  class RoomBuilder {
    constructor(id, name, themeName, W, H) {
      this.id = id; this.name = name; this.themeName = themeName;
      this.theme = getTheme(themeName);
      this.W = W; this.H = H;
      this.grid = [];
      for (let y = 0; y < H; y++) {
        const row = [];
        for (let x = 0; x < W; x++) {
          if (x === 0 || x === W - 1 || y === 0 || y === H - 1) row.push('#');
          else if (y === 1 || y === 2) row.push('F');
          else row.push('.');
        }
        this.grid.push(row);
      }
      this.solid = new Set();
      this.objects = [];
      this.interactables = [];
      this.doors = [];
      this.spawns = {};
      this.paths = { segments: [], nodes: [] };
      this.painters = [];
      this.pathRows = new Set();
    }
    set(x, y, ch) { if (y >= 0 && y < this.H && x >= 0 && x < this.W) this.grid[y][x] = ch; }
    fill(x, y, w, h, ch) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, ch); }
    block(x, y, w = 1, h = 1) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.solid.add((x + i) + ',' + (y + j)); }
    isSolid(x, y) {
      const ch = this.grid[y] && this.grid[y][x];
      return ch === undefined || ch === '#' || ch === 'F' || ch === 'B' || this.solid.has(x + ',' + y);
    }
    isFree(x, y) {
      return this.grid[y] && (this.grid[y][x] === '.') && !this.solid.has(x + ',' + y);
    }
    add(o) { this.objects.push(o); return o; }
    seg(x1, y1, x2, y2, w) {
      this.paths.segments.push({ x1, y1, x2, y2, w });
      if (y1 === y2) this.pathRows.add(Math.floor(y1 / T));
    }
    node(x, y, r) { this.paths.nodes.push({ x, y, r }); }
    paint(fn) { this.painters.push(fn); }
    finish() {
      const painters = this.painters;
      return {
        id: this.id, name: this.name, themeName: this.themeName, theme: this.theme,
        W: this.W, H: this.H, grid: this.grid, solid: this.solid,
        isSolid: this.isSolid.bind(this),
        objects: this.objects, interactables: this.interactables, doors: this.doors,
        spawns: this.spawns, paths: this.paths, onEnter: this.onEnter, intro: this.intro,
        paint: (ctx) => painters.forEach((p) => p(ctx)),
      };
    }
  }

  // Helpers -----------------------------------------------------------------
  const img = (key, x, y, opts = {}) => Object.assign({ type: 'image', key, x, y, ox: 0.5, oy: 1 }, opts);
  const text = (str, x, y, opts = {}) => Object.assign({ type: 'text', text: str, x, y, size: 8, color: '#ffffff', ox: 0.5, oy: 0.5, depth: 20000 }, opts);

  function wrap(str, max) {
    const words = String(str).split(/\s+/);
    const lines = []; let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; }
      else cur = (cur + ' ' + w).trim();
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function bottomDoorMat(rb, x0, w, color) {
    rb.paint((ctx) => {
      const y = (rb.H - 1) * T;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(x0 * T + 2, y + 2, w * T - 4, 12);
      ctx.fillStyle = color;
      ctx.fillRect(x0 * T + 3, y + 3, w * T - 6, 10);
      const cx = Math.floor((x0 + w / 2) * T);
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 4; i++) ctx.fillRect(cx - 4 + i, y + 6 + i, 1, 1), ctx.fillRect(cx + 3 - i, y + 6 + i, 1, 1);
    });
  }

  // ---------------------------------------------------------------------------
  // OUTSIDE
  // ---------------------------------------------------------------------------
  function outside(data) {
    const rb = new RoomBuilder('outside', 'Museum Grounds', 'outside', 38, 19);
    for (let y = 0; y < rb.H; y++) for (let x = 0; x < rb.W; x++) {
      rb.grid[y][x] = (x === 0 || x === rb.W - 1 || y === 0 || y === rb.H - 1) ? '#' : '.';
    }
    rb.fill(4, 0, 16, 9, 'B');
    rb.fill(11, 7, 2, 2, 'D');
    rb.fill(10, 9, 4, 9, 'p');
    rb.fill(8, 9, 8, 2, 'p');
    rb.fill(14, 12, 7, 2, "p"); // garden path out to the bridge
    rb.fill(8, 12, 8, 6, "p"); // the path splits around the welcome sign
    rb.fill(10, 13, 4, 3, "."); // grass bed holding the sign and the cat

    rb.doors.push({ x: 11 * T, y: 7 * T, w: 32, h: 30, to: 'lobby', spawn: 'from_outside', label: '▲ Enter the museum' });
    rb.spawns.default = { x: 12 * T, y: 17 * T + 6, dir: "up" };
    rb.spawns.from_lobby = { x: 12 * T, y: 10 * T + 6, dir: 'down' };

    [[2, 4], [2, 8], [3, 12], [6, 15]].forEach(([tx, ty]) => {
      rb.block(tx, ty);
      rb.add(img('tree', tx * T + 8, (ty + 1) * T));
    });
    garden(rb);
    welcomeBed(rb, data);
    rb.interactables.push({
      x: 10 * T, y: 13 * T, w: 64, h: 48, reach: 12, label: 'read the sign',
      action: { type: 'info', title: data.gallery.title, html: welcomeHTML(data) },
    });
    rb.add(text(data.gallery.museumName || 'EALC 145 MUSEUM', 192, 42, { color: '#f0c75a' }));
    rb.add(img('lantern', 96, 47, { oy: 0, depth: 3000, tween: 'sway' }));
    rb.add(img('lantern', 288, 47, { oy: 0, depth: 3000, tween: 'sway' }));
    rb.paint(facade);
    rb.intro = null;
    return rb.finish();
  }

  // Grass bed in the middle of the entrance path: the welcome sign, with the cat lounging beside it.
  function welcomeBed(rb, data) {
    const x0 = 10, y0 = 13, w = 4, h = 3;
    rb.paint((ctx) => {
      const R = (x, y, ww, hh, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, ww, hh); };
      const px = x0 * T, py = y0 * T, pw = w * T, ph = h * T;
      R(px, py, pw, 3, '#8f897c'); R(px, py + ph - 3, pw, 3, '#8f897c');
      R(px, py, 3, ph, '#8f897c'); R(px + pw - 3, py, 3, ph, '#8f897c');
      for (let i = 0; i < pw; i += 5) { R(px + i, py, 3, 1, '#b3ad9e'); R(px + i, py + ph - 3, 3, 1, '#b3ad9e'); }
      for (let j = 0; j < ph; j += 5) { R(px, py + j, 1, 3, '#b3ad9e'); R(px + pw - 3, py + j, 1, 3, '#b3ad9e'); }
      const r = PX.rng(31);
      for (let i = 0; i < 22; i++) {
        const fx = px + 5 + Math.floor(r() * (pw - 10)), fy = py + 5 + Math.floor(r() * (ph - 10));
        R(fx, fy, 2, 2, ['#f2a6b8', '#f0c75a', '#ffffff', '#e47a96'][i % 4]); R(fx, fy + 2, 1, 1, '#3c7a2e');
      }
    });
    rb.block(x0, y0, w, h);
    rb.add(img('signpost', 12 * T, 15 * T - 2));
    if (data.lobby && data.lobby.cat) {
      const cx = 13, cy = 14;
      rb.add({ type: 'cat', x: cx * T + 6, y: (cy + 1) * T - 1 });
      rb.interactables.push({
        x: cx * T, y: cy * T, w: 16, h: 16, reach: 12, raw: true, priority: 1, label: data.lobby.cat.prompt || '',
        action: { type: 'cat' },
      });
    }
  }

  // Classical-style garden east of the museum: a koi pond with a zigzag bridge
  // out to an island pavilion, plus willows, plum trees, bamboo and stone lanterns.
  function garden(rb) {
    const K = (x, y) => x + ',' + y;
    const bridge = new Set();
    const span = (x, y, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) bridge.add(K(x + i, y + j)); };
    span(21, 12, 4, 2); span(23, 8, 2, 4); span(25, 8, 4, 2);
    const corners = new Set(['21,3', '22,3', '21,4', '34,3', '35,3', '35,4', '21,15', '22,15', '35,15', '34,15', '35,14'].map(String));
    const island = (x, y) => x >= 29 && x <= 33 && y >= 4 && y <= 10;
    const pond = new Set(); // every tile with water under it (bridge included)
    for (let y = 3; y <= 15; y++) for (let x = 21; x <= 35; x++) if (!corners.has(K(x, y)) && !island(x, y)) pond.add(K(x, y));
    const water = [...pond].filter((k) => !bridge.has(k)).map((k) => k.split(',').map(Number));
    water.forEach(([x, y]) => rb.block(x, y));

    // water + stone rim, painted onto the ground
    rb.paint((ctx) => {
      const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
      const r = PX.rng(77);
      pond.forEach((k) => {
        const [x, y] = k.split(',').map(Number), px = x * T, py = y * T;
        R(px, py, T, T, '#3a86a8');
        if (!pond.has(K(x, y - 1))) R(px, py, T, 5, '#2f6f8f'); // shade under the north bank
        for (let i = 0; i < 2; i++) R(px + Math.floor(r() * 11), py + 4 + Math.floor(r() * 10), 3 + Math.floor(r() * 3), 1, '#6fb6cf');
      });
      pond.forEach((k) => {
        const [x, y] = k.split(',').map(Number), px = x * T, py = y * T;
        const rim = (sx, sy, w, h) => {
          R(sx, sy, w, h, '#8f897c');
          for (let i = 0; i < Math.max(w, h); i += 4) R(sx + (w > h ? i : 0), sy + (w > h ? 0 : i), w > h ? 3 : w, w > h ? h : 3, '#b3ad9e');
        };
        if (!pond.has(K(x, y - 1))) rim(px, py - 2, T, 3);
        if (!pond.has(K(x, y + 1))) rim(px, py + T - 2, T, 3);
        if (!pond.has(K(x - 1, y))) rim(px - 1, py, 3, T);
        if (!pond.has(K(x + 1, y))) rim(px + T - 2, py, 3, T);
      });
    });

    // bridge deck, railings and lotus pads sit above the swimming koi
    rb.add({
      type: 'canvas', key: 'garden-overlay', x: 0, y: 0, ox: 0, oy: 0, depth: 2,
      make: () => {
        const c = PX.canvas(rb.W * T, rb.H * T), ctx = c.getContext('2d');
        const R = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
        const wet = (x, y) => pond.has(K(x, y)) && !bridge.has(K(x, y));
        bridge.forEach((k) => {
          const [x, y] = k.split(',').map(Number), px = x * T, py = y * T;
          const vertical = (x === 23 || x === 24) && y >= 10 && y <= 11;
          R(px, py, T, T, '#a8743f');
          for (let i = 0; i < T; i += 4) vertical ? R(px, py + i, T, 1, '#7a5028') : R(px + i, py, 1, T, '#7a5028');
          R(px, py + T - 1, T, 1, '#6a4422');
        });
        bridge.forEach((k) => {
          const [x, y] = k.split(',').map(Number), px = x * T, py = y * T;
          const post = (sx, sy) => { R(sx, sy - 3, 3, 5, '#741520'); R(sx, sy - 4, 3, 1, '#e3b341'); };
          if (wet(x, y - 1)) { R(px, py, T, 2, '#a3202b'); R(px, py, T, 1, '#c7403a'); post(px, py + 1); post(px + 13, py + 1); }
          if (wet(x, y + 1)) { R(px, py + T - 2, T, 2, '#a3202b'); R(px, py + T - 2, T, 1, '#c7403a'); post(px, py + T - 1); post(px + 13, py + T - 1); }
          if (wet(x - 1, y)) { R(px, py, 2, T, '#a3202b'); R(px, py, 1, T, '#c7403a'); post(px, py + 2); post(px, py + 14); }
          if (wet(x + 1, y)) { R(px + T - 2, py, 2, T, '#a3202b'); R(px + T - 1, py, 1, T, '#741520'); post(px + T - 3, py + 2); post(px + T - 3, py + 14); }
        });
        [[22, 5, 0], [26, 4, 1], [27, 13, 0], [33, 13, 1], [22, 10, 1], [34, 7, 0], [30, 12, 0], [27, 6, 1]].forEach(([x, y, flower]) => {
          const px = x * T + 3, py = y * T + 4;
          R(px + 1, py, 7, 6, '#4f8f3a'); R(px, py + 1, 9, 4, '#4f8f3a'); R(px + 2, py + 1, 5, 1, '#78b85a'); R(px + 4, py + 2, 2, 1, '#3a86a8');
          R(px + 8, py + 6, 5, 4, '#5f9f46'); R(px + 9, py + 5, 3, 1, '#5f9f46');
          if (flower) { R(px + 3, py - 2, 3, 3, '#f2a6b8'); R(px + 4, py - 3, 1, 1, '#ffffff'); R(px + 4, py - 1, 1, 1, '#f0c75a'); }
        });
        return c;
      },
    });
    rb.add({ type: 'koi', tiles: [...pond].map((k) => k.split(',').map(Number)), count: 8, depth: 1 });

    // island pavilion
    rb.block(29, 4, 5, 4);
    rb.add(img('pavilion', 31 * T + 8, 8 * T));
    rb.interactables.push({
      x: 29 * T, y: 6 * T, w: 80, h: 32, reach: 12, label: 'look around the pavilion',
      action: { type: 'info', title: 'Fish-Viewing Pavilion', html: `<p>A small open pavilion (<em>ting</em> 亭) on an island, reached by a zigzag bridge, in the spirit of the classical gardens of Suzhou and Hangzhou.</p>
        <p>Gardens like these were built as miniature landscapes: water, rock and plants arranged so that every turn of the path shows a new view. The bent bridge slows the walk and turns you toward the water; the koi below have long been a garden favorite and a symbol of abundance.</p>
        <p class="muted">Just a place to rest between exhibits. The way back into the museum is the red door.</p>` },
    });

    const put = (key, tx, ty, w = 1) => { rb.block(tx, ty, w, 1); rb.add(img(key, tx * T + 8 * w, (ty + 1) * T)); };
    // flank the bridge entrance and the island landing
    put('stone-lantern', 19, 11); put('stone-lantern', 19, 14); put('stone-lantern', 33, 10);
    put('rock', 29, 10);
    // rocks standing in the water
    rb.add(img('rock', 34 * T + 8, 12 * T)); rb.add(img('rock', 22 * T + 8, 8 * T));
    // trees and planting around the pond
    put('willow', 20, 9); put('willow', 23, 16);
    put('plum', 16, 16); put('plum', 28, 16); put('plum', 34, 16); put('plum', 5, 10);
    put('rock', 19, 16); put('stone-lantern', 31, 16);
    [[36, 3], [36, 6], [36, 9], [36, 12], [36, 15], [24, 1], [28, 1], [32, 1]].forEach(([x, y]) => put('bamboo', x, y));
    put("bench", 17, 15, 2);
  }

  function welcomeHTML(data) {
    const g = data.gallery;
    return `<p class="lead">${Common.fmt(g.course || '')}</p>
      <p>${Common.fmt(g.welcome || 'Welcome! Walk up the path and through the doors to enter the museum.')}</p>
      <h3>How to visit</h3>
      <ul class="controls">
        <li><kbd>←↑↓→</kbd> or <kbd>W A S D</kbd> walk</li>
        <li><kbd>E</kbd> / <kbd>Space</kbd> / <kbd>Enter</kbd> look at an artwork or read a sign</li>
        <li><kbd>Esc</kbd> close a panel</li>
      </ul>`;
  }

  function facade(ctx) {
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    const X = 64, Wd = 256;
    // wall + base
    R(X, 44, Wd, 84, '#e8dcc0');
    R(X, 44, Wd, 3, '#c9b896');
    R(X, 122, Wd, 22, '#9a9284');
    R(X, 122, Wd, 2, '#b8af9f');
    // windows
    [82, 122, 234, 274].forEach((wx) => {
      R(wx - 1, 61, 22, 36, '#8e1f16');
      R(wx, 62, 20, 34, '#2a1a10');
      for (let i = 0; i <= 20; i += 5) R(wx + i, 62, 1, 34, '#c99a4a');
      for (let j = 0; j <= 34; j += 8) R(wx, 62 + j, 20, 1, '#c99a4a');
    });
    // columns
    [72, 112, 152, 224, 264, 304].forEach((cx) => {
      R(cx - 4, 47, 8, 75, '#a3202b');
      R(cx - 4, 47, 2, 75, '#c7403a');
      R(cx + 3, 47, 1, 75, '#741520');
      R(cx - 5, 118, 10, 4, '#6b5a4a');
      R(cx - 5, 47, 10, 3, '#e3b341');
    });
    // door
    R(168, 76, 48, 48, '#a3202b');
    R(170, 78, 44, 3, '#e3b341');
    R(174, 82, 36, 42, '#1a0e08');
    R(178, 98, 28, 26, '#2e1c10');
    R(182, 108, 20, 16, '#4a2e18');
    R(174, 82, 4, 42, '#6b1610'); R(206, 82, 4, 42, '#6b1610');
    for (let j = 86; j < 120; j += 6) { R(175, j, 2, 2, '#e3b341'); R(207, j, 2, 2, '#e3b341'); }
    // steps
    R(160, 124, 64, 20, '#c4bba9');
    for (let i = 0; i < 4; i++) { R(160, 124 + i * 5, 64, 1, '#8a8274'); R(160 + i * 2, 124 + i * 5 + 1, 64 - i * 4, 1, '#d8d0c0'); }
    // beam
    R(X - 8, 34, Wd + 16, 12, '#8e1f16');
    R(X - 8, 34, Wd + 16, 1, '#c0392b');
    R(X - 8, 45, Wd + 16, 1, '#4a0f0a');
    for (let x = X - 4; x < X + Wd + 8; x += 8) R(x, 39, 2, 2, '#e3b341');
    // sign board
    R(124, 33, 136, 18, '#e3b341');
    R(126, 35, 132, 14, '#24150d');
    // roof
    for (let y = 2; y < 34; y++) {
      const inset = Math.round((34 - y) * 0.75);
      const l = X - 14 + inset, r = X + Wd + 14 - inset;
      let c = (y % 4 === 0) ? '#2c3240' : '#3a4152';
      if (y < 7) c = '#22262f';
      R(l, y, r - l, 1, c);
      for (let x = l + 3; x < r - 2; x += 7) R(x, y, 1, 1, '#4f586c');
    }
    R(X - 18, 30, 8, 3, '#22262f'); R(X - 21, 27, 4, 3, '#22262f'); R(X - 22, 25, 2, 2, '#e3b341');
    R(X + Wd + 10, 30, 8, 3, '#22262f'); R(X + Wd + 17, 27, 4, 3, '#22262f'); R(X + Wd + 20, 25, 2, 2, '#e3b341');
    R(X + 26, 0, 6, 4, '#e3b341'); R(X + Wd - 32, 0, 6, 4, '#e3b341');
  }

  // ---------------------------------------------------------------------------
  // LOBBY
  // ---------------------------------------------------------------------------
  // Lobby doors, filled in the order the rooms are listed in exhibits.json:
  // three on the left wall (top to bottom), two on the far wall either side of the
  // title sign, then one on the right wall above the EXIT.
  const LOBBY_SLOTS = [
    { wall: 'left', row: 5 }, { wall: 'left', row: 10 }, { wall: 'left', row: 15 },
    { wall: 'top', col: 6 }, { wall: 'top', col: 22 },
    { wall: 'right', row: 5 },
  ];
  const LOBBY_EXIT_ROW = 12;

  function lobby(data) {
    const rb = new RoomBuilder('lobby', 'Lobby', 'lobby', 30, 19);
    const rooms = data.rooms.slice(0, LOBBY_SLOTS.length);
    const th = rb.theme;
    const W = rb.W, H = rb.H;
    const SPINE_L = 3 * T, SPINE_R = (W - 3) * T, HALL_Y = 120;

    // a door-name plaque; side-wall plaques hang just inside the room above the doorway
    const plaque = (r, x, y, ox) => {
      const rt = getTheme(r.theme);
      rb.add({ type: 'canvas', key: 'plaque_' + r.id, make: () => Sprites.plaque(62, 13, rt.accent, PX.shade(rt.accent, -0.55)), x, y, ox, oy: 0, depth: 19000 });
      const cx = x + (0.5 - ox) * 62;
      rb.add(text(Common.plain(r.shortName || r.name).toUpperCase().slice(0, 8), cx, y + 7, { color: '#fff6e0' }));
    };

    // doors to exhibit rooms
    rooms.forEach((r, i) => {
      const s = LOBBY_SLOTS[i];
      const label = Common.plain(r.name);
      if (s.wall === 'top') {
        const cx = (s.col + 1) * T;
        rb.fill(s.col, 1, 2, 2, 'D');
        rb.doors.push({ x: s.col * T, y: T, w: 32, h: 30, to: r.id, spawn: 'from_lobby', label: '▲ ' + label });
        rb.spawns['from_' + r.id] = { x: cx, y: 3 * T + 12, dir: 'down' };
        plaque(r, cx, 1, 0.5);
        // carpet stub up to the door
        rb.seg(cx, HALL_Y, cx, 50, th.path.branch);
        rb.node(cx, 52, 4);
      } else {
        const left = s.wall === 'left';
        const cy = (s.row + 1) * T;
        rb.fill(left ? 0 : W - 1, s.row, 1, 2, 'e');
        rb.doors.push({
          x: left ? 0 : (W - 1) * T + 6, y: s.row * T, w: left ? 6 : 10, h: 32, to: r.id, spawn: 'from_lobby',
          label: (left ? '◄ ' : '► ') + label,
        });
        rb.spawns['from_' + r.id] = { x: left ? T + 10 : (W - 2) * T + 4, y: cy + 4, dir: left ? 'right' : 'left' };
        // like the EXIT sign: mounted on the side wall just above the doorway, arrow pointing at it
        const rt = getTheme(r.theme);
        const name = Common.plain(r.shortName || r.name).toUpperCase().slice(0, 8);
        const sw = name.length * 8 + 18;
        const sx = left ? T - 3 : (W - 1) * T + 3 - sw, sy = s.row * T - 3;
        rb.add({ type: 'canvas', key: 'doorsign_' + r.id, make: () => Sprites.doorSign(sw, PX.shade(rt.accent, -0.25), left ? 'left' : 'right'),
          x: sx, y: sy, ox: 0, oy: 1, depth: 19000 });
        rb.add(text(name, sx + (left ? 11 : 1) + (sw - 12) / 2, sy - 6, { color: '#ffffff' }));
        rb.seg(left ? 0 : W * T, cy, left ? SPINE_L : SPINE_R, cy, th.path.branch);
        rb.node(left ? SPINE_L : SPINE_R, cy, 3);
      }
    });

    // entrance (bottom) and exit (right wall, below the right-hand room)
    rb.fill(14, H - 1, 2, 1, 'd');
    bottomDoorMat(rb, 14, 2, '#5e0f16');
    rb.doors.push({ x: 14 * T, y: (H - 1) * T + 4, w: 32, h: 12, to: 'outside', spawn: 'from_lobby', label: '▼ Back outside' });
    rb.spawns.from_outside = { x: 15 * T, y: (H - 2) * T + 10, dir: 'up' };
    rb.spawns.default = rb.spawns.from_outside;

    const ER = LOBBY_EXIT_ROW;
    rb.fill(W - 1, ER, 1, 2, 'e');
    rb.doors.push({
      x: (W - 1) * T + 6, y: ER * T, w: 10, h: 32, to: 'archive', spawn: 'from_lobby',
      label: '► EXIT',
    });
    rb.spawns.from_archive = { x: (W - 2) * T + 4, y: (ER + 1) * T + 4, dir: 'left' };
    rb.add({ type: 'image', key: 'exit-sign', x: (W - 2) * T + 14, y: ER * T - 3, ox: 0.5, oy: 1, depth: 19000, tag: 'exit-sign' });
    rb.add(text('EXIT', (W - 2) * T + 9, ER * T - 9, { color: '#ffffff' }));

    // carpet "tree": trunk from the entrance to a cross hall, with a spine down each side wall
    const sideRows = (wall) => rooms.map((r, i) => LOBBY_SLOTS[i]).filter((s) => s.wall === wall).map((s) => (s.row + 1) * T);
    rb.seg(240, H * T, 240, HALL_Y, th.path.trunk);
    rb.seg(SPINE_L, HALL_Y, SPINE_R, HALL_Y, th.path.branch);
    const lRows = sideRows('left');
    if (lRows.length) rb.seg(SPINE_L, Math.min(HALL_Y, ...lRows), SPINE_L, Math.max(HALL_Y, ...lRows), th.path.branch);
    const rRows = [...sideRows('right'), (ER + 1) * T];
    rb.seg(SPINE_R, Math.min(HALL_Y, ...rRows), SPINE_R, Math.max(HALL_Y, ...rRows), th.path.branch);
    rb.seg(SPINE_R, (ER + 1) * T, W * T, (ER + 1) * T, th.path.branch);
    rb.node(240, HALL_Y, 6);

    // entrance sign (title board)
    const g = data.gallery;
    const title = Common.plain(data.lobby.entranceSign || g.title || '');
    const ci = title.indexOf(':');
    const lines = ci > 0 ? [title.slice(0, ci + 1).toUpperCase(), ...wrap(title.slice(ci + 1).trim(), 21)] : wrap(title, 21);
    const bh = 12 + lines.length * 11;
    rb.add({ type: 'canvas', key: 'lobby-board', make: () => Sprites.board(192, bh), x: 240, y: 50, ox: 0.5, oy: 0, depth: 50 + bh + 10 });
    lines.forEach((ln, i) => rb.add(text(ln, 240, 50 + 11 + i * 11, { color: i === 0 && ci > 0 ? '#f0c75a' : '#f3ead2', depth: 20000 })));
    rb.block(9, 3, 12, Math.ceil((bh + 10) / T));
    rb.interactables.push({
      x: 144, y: 50, w: 192, h: bh + 10, reach: 12, label: 'read the sign',
      action: { type: 'info', title: data.lobby.entranceSign || g.title, html: statementHTML(data) },
    });

    // welcome placard on a stand beside the entrance
    if (data.lobby.welcomePlacard) {
      const wy = H - 2;
      rb.add({ type: 'canvas', key: 'welcome-stand', make: () => Sprites.board(28, 18), x: 12 * T + 8, y: wy * T + 12, ox: 0.5, oy: 1 });
      rb.block(12, wy);
      rb.interactables.push({
        x: 12 * T - 6, y: (wy - 1) * T + 6, w: 28, h: 22, reach: 12, label: 'read the welcome placard',
        action: { type: 'info', title: g.title, html: `<p>${Common.fmt(data.lobby.welcomePlacard)}</p>` },
      });
    }

    // furniture
    [[64, 3], [416, 3]].forEach(([px, ty]) => { rb.block(Math.floor((px - 8) / T), ty, 2, 1); rb.add(img('plant', px, (ty + 1) * T)); });
    [[24, H - 2], [456, H - 2], [24, 3], [456, 3]].forEach(([px, ty]) => { rb.block(Math.floor(px / T), ty); rb.add(img('plant', px, (ty + 1) * T)); });
    [[7, 12], [21, 12]].forEach(([tx, ty]) => { rb.block(tx, ty, 2, 1); rb.add(img('bench', (tx + 1) * T, (ty + 1) * T)); });

    rb.intro = null;
    return rb.finish();
  }

  function statementHTML(data) {
    const g = data.gallery;
    return `<p class="lead">${Common.fmt(g.course || '')}</p>
      <p>${Common.fmt(g.statement || '')}</p>
      ${g.curators ? `<p class="small"><strong>Curated by:</strong> ${Common.fmt(g.curators)}</p>` : ''}
      <h3>The rooms</h3>
      <ul>${data.rooms.map((r) => `<li><strong>${Common.fmt(r.name)}</strong>${r.description ? ': ' + Common.fmt(r.description) : ''}</li>`).join('')}</ul>`;
  }

  // ---------------------------------------------------------------------------
  // EXHIBIT ROOM TEMPLATE
  // ---------------------------------------------------------------------------
  function exhibit(data, roomDef) {
    const arts = data.artworks.filter((a) => a.room === roomDef.id);
    const center = Common.centerpieceOf(data, roomDef.id);
    // centerpiece first, then the other originals (placed beside it), then the modern works
    const originals = [center, ...arts.filter((a) => a !== center && a.role === 'original')].filter(Boolean);
    const moderns = arts.filter((a) => a !== center && a.role !== 'original');
    const pairs = Math.max(1, Math.ceil(moderns.length / 2));
    const W = 21, H = Math.max(15, 10 + pairs * 4);
    const rb = new RoomBuilder(roomDef.id, Common.plain(roomDef.name), roomDef.theme, W, H);
    const th = rb.theme;
    const CX = 10.5 * T;

    rb.fill(9, H - 1, 3, 1, 'd');
    bottomDoorMat(rb, 9, 3, PX.shade(th.accent, -0.3));
    rb.doors.push({ x: 9 * T, y: (H - 1) * T + 4, w: 48, h: 12, to: 'lobby', spawn: 'from_' + roomDef.id, label: '▼ Back to the Lobby' });
    rb.spawns.from_lobby = { x: CX, y: (H - 2) * T + 8, dir: 'up' };
    rb.spawns.default = rb.spawns.from_lobby;

    const addDisplay = (art, size, px, py) => {
      const d = Sprites.DISPLAY[size];
      rb.add({ type: 'display', artId: art.id, size, x: px, y: py, depth: py + d.h, comingSoon: art.comingSoon });
      rb.interactables.push({
        x: px, y: py, w: d.w, h: d.h, reach: 12,
        label: 'view ' + Common.plain(art.title),
        action: { type: 'art', id: art.id },
      });
    };

    // trunk of the "family tree" from the entrance to the centerpiece
    rb.seg(CX, H * T, CX, 100, th.path.trunk);

    // centerpiece (first original)
    if (originals[0]) {
      addDisplay(originals[0], 'center', CX - 24, 3 * T);
      rb.block(9, 3, 3, 3);
      rb.add(img('glow-gold', CX, 76, { oy: 0.5, scale: 1.7, depth: 40, blend: 'ADD', tween: 'pulse' }));
    }
    rb.node(CX, 102, 5);

    // other originals flank the centerpiece
    const sideSlots = [5, 14, 2, 17];
    originals.slice(1, 5).forEach((art, i) => {
      const sx = sideSlots[i];
      addDisplay(art, 'side', sx * T, 4 * T);
      rb.block(sx, 4, 2, 2);
      const bx = (sx + 1) * T;
      rb.seg(CX, 100, bx, 100, th.path.branch);
      rb.seg(bx, 100, bx, 97, th.path.branch);
      rb.node(bx, 100, 3);
    });

    // modern works alternate left / right down the hall; a painted branch reaches each one
    moderns.forEach((art, i) => {
      const p = Math.floor(i / 2), left = i % 2 === 0;
      const r = 8 + p * 4;
      const sx = left ? 1 : W - 3;
      addDisplay(art, 'modern', sx * T, r * T);
      rb.block(sx, r, 2, 2);
      const by = r * T + 24;
      const ex = left ? (sx + 2) * T + 2 : sx * T - 2;
      rb.seg(CX, by, ex, by, th.path.branch);
      rb.node(ex, by, 3);
      rb.node(CX, by, 3);
    });

    // the room's character, placed as described in "position"
    const ch = roomDef.character;
    if (ch) {
      const pos = String(ch.position || '').toLowerCase();
      const ghost = Sprites.isGhost(roomDef.theme) || pos.includes('ghost') || pos.includes('float');
      // "beside the centerpiece": next to the big pedestal; otherwise: in front of it, just off the painted path
      const beside = pos.includes('beside') || pos.includes('next to');
      const tx = beside ? 12 : 11, ty = beside ? 5 : 7;
      const px = tx * T + 8, feetY = (ty + 1) * T - 2;
      if (!ghost) rb.block(tx, ty);
      rb.add({ type: 'character', key: Sprites.characterKey(roomDef.theme), x: px, y: feetY, ghost });
      rb.interactables.push({
        x: px - 8, y: feetY - 22, w: 16, h: 22, reach: 12, label: Common.plain(ch.prompt || ch.name || ''),
        action: { type: 'talk', roomId: roomDef.id }, priority: 1,
      });
    }

    const decor = DECOR[roomDef.theme];
    if (decor) decor(rb, { W, H, CX });

    rb.intro = { title: Common.plain(roomDef.name), text: Common.plain(roomDef.description || '') };
    return rb.finish();
  }

  // free floor tiles along the side walls, away from pedestals and paths
  function sideSlots(rb, every = 2) {
    const out = [];
    for (const x of [1, rb.W - 2]) {
      let last = -99;
      for (let y = 4; y <= rb.H - 3; y++) {
        const ok = rb.isFree(x, y) && !rb.solid.has(x + ',' + (y - 1)) && !rb.solid.has(x + ',' + (y + 1)) &&
          !rb.pathRows.has(y) && !rb.pathRows.has(y - 1) && y - last >= every;
        if (ok) { out.push([x, y]); last = y; }
      }
    }
    return out;
  }

  const DECOR = {
    journey(rb, { W, H, CX }) {
      [2, 5, 15, 18].forEach((tx) => rb.add(img('scroll', tx * T + 8, 17, { oy: 0, depth: 10 })));
      sideSlots(rb, 3).forEach(([x, y]) => { rb.block(x, y); rb.add(img('rock', x * T + 8, (y + 1) * T)); });
      const r = PX.rng(11);
      for (let i = 0; i < 6; i++) {
        const x = 60 + r() * (W * T - 120), y = 70 + r() * (H * T - 130);
        rb.add(img('cloud', x, y, { oy: 0.5, depth: 1, alpha: 0.8, tween: 'drift' }));
      }
      rb.paint((ctx) => { // faint ink splashes on the paper floor
        const rr = PX.rng(5);
        for (let i = 0; i < 10; i++) {
          const x = 24 + rr() * (W * T - 48), y = 60 + rr() * (H * T - 90);
          ctx.fillStyle = 'rgba(20,20,20,0.10)';
          for (let k = 0; k < 14; k++) ctx.fillRect(Math.round(x + (rr() - 0.5) * 14), Math.round(y + (rr() - 0.5) * 8), 2, 1);
        }
      });
    },
    mulan(rb, { W, H }) {
      [2, 5, 8, 12, 15, 18].forEach((tx) => rb.add(img('banner', tx * T + 8, 17, { oy: 0, depth: 10 })));
      sideSlots(rb, 3).forEach(([x, y]) => { rb.block(x, y); rb.add(img('standard', x * T + 8, (y + 1) * T)); });
      [[3, H - 3], [W - 4, H - 3]].forEach(([x, y]) => { if (rb.isFree(x, y)) { rb.block(x, y); rb.add(img('drum', x * T + 8, (y + 1) * T)); } });
    },
    qin(rb, { W, H }) {
      [[1, 3], [3, 3], [W - 2, 3], [W - 4, 3]].forEach(([x, y]) => {
        if (rb.isFree(x, y)) { rb.block(x, y); rb.add(img('warrior', x * T + 8, (y + 1) * T)); }
      });
      sideSlots(rb, 2).forEach(([x, y]) => { rb.block(x, y); rb.add(img('warrior', x * T + 8, (y + 1) * T)); });
      [[3, H - 2], [W - 4, H - 2]].forEach(([x, y]) => { if (rb.isFree(x, y)) { rb.block(x, y); rb.add(img('ding', x * T + 8, (y + 1) * T)); } });
    },
    ghost(rb, { W, H }) {
      rb.add({ type: 'darkness', alpha: rb.theme.darkness || 0.3, depth: 10000 });
      [3, 7, 13, 17].forEach((tx) => {
        rb.add(img('lantern-pale', tx * T + 8, 18, { oy: 0, depth: 10, tween: 'sway' }));
        rb.add(img('glow-warm', tx * T + 8, 26, { oy: 0.5, depth: 10001, blend: 'ADD', tween: 'flicker' }));
      });
      sideSlots(rb, 3).forEach(([x, y]) => {
        rb.block(x, y);
        rb.add(img('pole-lantern', x * T + 8, (y + 1) * T));
        rb.add(img('glow-warm', x * T + 8, (y + 1) * T - 22, { oy: 0.5, depth: 10001, blend: 'ADD', tween: 'flicker' }));
      });
      rb.add(img('glow-teal', 10.5 * T, 76, { oy: 0.5, scale: 2, depth: 10001, blend: 'ADD', tween: 'pulse' }));
      rb.add({ type: 'mist', count: 7, depth: 10002 });
      rb.add({ type: 'motes', count: 16, depth: 10003 });
    },
    peach(rb, { W, H }) {
      sideSlots(rb, 3).forEach(([x, y]) => { rb.block(x, y); rb.add(img('plant', x * T + 8, (y + 1) * T)); });
      [[3, H - 3], [W - 4, H - 3]].forEach(([x, y]) => { if (rb.isFree(x, y)) { rb.block(x, y); rb.add(img('rock', x * T + 8, (y + 1) * T)); } });
      rb.paint((ctx) => { // a few fallen petals on the pale floor
        const rr = PX.rng(9);
        for (let i = 0; i < 40; i++) {
          ctx.fillStyle = i % 3 ? 'rgba(232,140,150,0.55)' : 'rgba(244,182,184,0.7)';
          ctx.fillRect(Math.round(20 + rr() * (W * T - 40)), Math.round(56 + rr() * (H * T - 80)), 2, 1);
        }
      });
      rb.add({ type: 'petals', count: 14, depth: 10003 });
    },
    sorrow(rb, { W, H }) {
      rb.add({ type: 'darkness', alpha: rb.theme.darkness || 0.15, depth: 10000 });
      [3, 7, 13, 17].forEach((tx) => {
        rb.add(img('lantern', tx * T + 8, 18, { oy: 0, depth: 10, tween: 'sway' }));
        rb.add(img('glow-warm', tx * T + 8, 26, { oy: 0.5, depth: 10001, blend: 'ADD', tween: 'flicker' }));
      });
      sideSlots(rb, 3).forEach(([x, y]) => {
        rb.block(x, y);
        rb.add(img('candle', x * T + 8, (y + 1) * T));
        rb.add(img('glow-warm', x * T + 8, (y + 1) * T - 10, { oy: 0.5, depth: 10001, blend: 'ADD', tween: 'flicker' }));
      });
      rb.add(img('glow-gold', 10.5 * T, 76, { oy: 0.5, scale: 2, depth: 10001, blend: 'ADD', tween: 'pulse' }));
    },
  };

  // ---------------------------------------------------------------------------
  // FINAL ROOM -> bibliography
  // ---------------------------------------------------------------------------
  function archive(data) {
    const rb = new RoomBuilder('archive', 'Bibliography Hall', 'archive', 13, 10);
    rb.fill(0, 5, 1, 2, 'e');
    rb.doors.push({ x: 0, y: 5 * T, w: 6, h: 32, to: 'lobby', spawn: 'from_archive', label: '◄ Back to the Lobby' });
    rb.spawns.from_lobby = { x: 26, y: 6 * T + 4, dir: 'right' };
    rb.spawns.default = rb.spawns.from_lobby;
    rb.seg(0, 96, 104, 96, rb.theme.path.trunk);
    rb.seg(104, 96, 104, 80, rb.theme.path.trunk);
    rb.add(img('lectern', 104, 5 * T));
    rb.block(5, 3, 3, 2);
    [[40, 4 * T], [168, 4 * T]].forEach(([x, y]) => {
      rb.add(img('candle', x, y));
      rb.add(img('glow-warm', x, y - 10, { oy: 0.5, depth: 10001, blend: 'ADD', tween: 'flicker' }));
    });
    rb.interactables.push({ x: 90, y: 50, w: 28, h: 30, reach: 14, label: 'open the bibliography', action: { type: 'bib' } });
    rb.onEnter = 'finale';
    rb.intro = null;
    return rb.finish();
  }

  function build(id, data) {
    if (cache[id]) return cache[id];
    let room;
    if (id === 'outside') room = outside(data);
    else if (id === 'lobby') room = lobby(data);
    else if (id === 'archive') room = archive(data);
    else {
      const def = data.rooms.find((r) => r.id === id);
      if (!def) return build('lobby', data);
      room = exhibit(data, def);
    }
    cache[id] = room;
    return room;
  }

  return { build, T };
})();
