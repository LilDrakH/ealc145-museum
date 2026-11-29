// Paints a room's static background (floor, walls, doors, painted paths) into one canvas.
const Render = (() => {
  const T = 16;
  const rgb = PX.hexToRgb;
  const BOOKS = ['#7a1f1a', '#2a4a6a', '#3e6a3a', '#8a6a2a', '#5a2a5a', '#2a2a2a', '#9a4a2a'].map(rgb);
  const FLOWERS = ['#f2d24a', '#f08aa8', '#ffffff', '#c07ae8'].map(rgb);

  function palette(p) {
    const out = {};
    for (const [k, v] of Object.entries(p)) if (typeof v === 'string' && v[0] === '#') out[k] = rgb(v);
    return out;
  }

  function floorPixel(type, gx, gy, P) {
    const h = PX.hash, sh = PX.shadeRgb, mix = PX.mix;
    switch (type) {
      case 'grass': {
        let c = P.base; const n = h(gx, gy);
        if (n < 0.05) c = P.speck; else if (n < 0.11) c = P.alt; else if (n < 0.13) c = P.line;
        if (h(gx >> 1, gy >> 1, 7) < 0.005) c = FLOWERS[(h(gx >> 1, gy >> 1, 9) * 4) | 0];
        return c;
      }
      case 'cobble': {
        const row = Math.floor(gy / 6), off = (row & 1) * 4;
        const bx = Math.floor((gx + off) / 8);
        let c = mix(P.base, P.alt, h(bx, row, 3));
        if (gy % 6 === 0 || (gx + off) % 8 === 0) c = P.line;
        else if (h(gx, gy) < 0.06) c = P.speck;
        return c;
      }
      case 'paper': {
        let c = mix(P.base, P.alt, PX.vnoise(gx / 22, gy / 22, 3));
        if (h(gx, gy) < 0.022) c = P.speck;
        else if (h(gx >> 2, gy, 5) < 0.018) c = P.line;
        return c;
      }
      case 'planks': {
        const r = gy >> 2, o = (r * 13) % 32, idx = (gx + o) >> 5;
        let c = h(r, idx, 2) < 0.5 ? P.base : P.alt;
        if ((gy & 3) === 0 || ((gx + o) & 31) === 0) c = P.line;
        else if (h(gx, gy) < 0.05) c = P.speck;
        return c;
      }
      case 'stone': {
        const row = gy >> 4, off = (row & 1) * 8, bx = (gx + off) >> 4;
        let c = mix(P.base, P.alt, h(bx, row, 4));
        if ((gy & 15) === 0 || ((gx + off) & 15) === 0) c = P.line;
        else { const n = h(gx, gy); if (n < 0.07) c = P.speck; else if (n < 0.11) c = sh(c, -0.1); }
        return c;
      }
      case 'marble': {
        const chk = ((gx >> 4) + (gy >> 4)) & 1;
        let c = chk ? P.base : P.alt;
        if (Math.abs(PX.vnoise(gx / 14, gy / 14, 11) - 0.5) < 0.009) c = P.line;
        if ((gx & 15) === 0 || (gy & 15) === 0) c = sh(c, -0.05);
        return c;
      }
      case 'mist': {
        let c = mix(P.base, P.alt, h(gx >> 3, gy >> 3, 6));
        if ((gx & 7) === 0 || (gy & 7) === 0) c = P.line;
        else if (h(gx, gy) < 0.035) c = P.speck;
        return c;
      }
      case 'wood': {
        const col = Math.floor(gx / 6), o = (col * 11) % 24;
        let c = h(col, Math.floor((gy + o) / 24), 3) < 0.5 ? P.base : P.alt;
        if (gx % 6 === 0 || (gy + o) % 24 === 0) c = P.line;
        else if (h(gx, gy) < 0.05) c = P.speck;
        return c;
      }
    }
    return P.base;
  }

  function wallTopPixel(gx, gy, W, detail, edges) {
    const h = PX.hash, sh = PX.shadeRgb;
    let c = W.top;
    if (detail === 'hedge') {
      const n = PX.vnoise(gx / 3, gy / 3, 2);
      c = n > 0.62 ? sh(W.top, 0.18) : n < 0.3 ? sh(W.top, -0.25) : W.top;
    } else if (h(gx, gy) < 0.05) c = sh(c, 0.08);
    const lx = gx & 15, ly = gy & 15;
    if ((edges.l && lx === 0) || (edges.r && lx === 15) || (edges.b && ly === 15)) c = sh(W.top, detail === 'hedge' ? -0.35 : 0.22);
    return c;
  }

  function wallFacePixel(gx, fy, W, detail) {
    const h = PX.hash, sh = PX.shadeRgb;
    let c = W.face;
    switch (detail) {
      case 'hedge': {
        const n = PX.vnoise(gx / 3, fy / 3, 5);
        c = n > 0.6 ? sh(W.face, 0.15) : n < 0.3 ? sh(W.face, -0.3) : W.face;
        return fy > 28 ? sh(W.face, -0.4) : c;
      }
      case 'ink':
        if (PX.vnoise(gx / 2.5, 0.5, 8) > 0.68) c = sh(c, 0.07);
        if (h(gx, fy) < 0.04) c = sh(c, -0.12);
        if (fy >= 13 && fy <= 14) c = sh(W.face, -0.3);
        break;
      case 'lacquer':
        if (fy >= 14 && fy <= 15) c = W.trim;
        else if (gx % 32 === 0) c = sh(W.trim, -0.35);
        else if (h(gx, fy) < 0.03) c = sh(c, 0.08);
        break;
      case 'brick': {
        const r = fy >> 3, off = (r & 1) * 8;
        if ((fy & 7) === 0 || ((gx + off) & 15) === 0) c = sh(c, -0.45);
        else if (h(gx, fy) < 0.06) c = sh(c, 0.08);
        break;
      }
      case 'slats': {
        if ((gx & 3) === 0) c = sh(c, -0.3);
        const wx = gx % 48;
        if (fy >= 7 && fy <= 22 && wx >= 14 && wx <= 34) {
          c = W.glow;
          if ((wx - 14) % 5 === 0 || (fy - 7) % 5 === 0) c = sh(W.face, -0.25);
        }
        break;
      }
      case 'panel':
        if (fy < 16) { c = W.plaster; if (h(gx, fy) < 0.03) c = sh(c, -0.05); }
        else {
          const px = gx % 24;
          c = (px < 2 || px > 21 || fy < 19 || fy > 27) ? W.face : sh(W.face, 0.1);
          if (fy === 16 || fy === 17) c = W.trim;
        }
        break;
      case 'shelves': {
        const shelf = (fy - 3) % 9, level = Math.floor((fy - 3) / 9);
        if (fy < 3) break;
        if (shelf === 0) { c = sh(W.face, -0.3); break; }
        const book = Math.floor(gx / 3) + level * 17;
        const tall = 2 + Math.floor(h(book, 3) * 3);
        if (shelf < tall) { c = sh(W.face, -0.55); break; }
        c = BOOKS[Math.floor(h(book, level) * BOOKS.length)];
        if (gx % 3 === 0) c = sh(c, -0.4);
        if (shelf === tall + 2) c = sh(c, 0.25);
        break;
      }
    }
    if (fy <= 1) c = W.trim;
    else if (fy === 2) c = sh(W.trim, -0.45);
    if (fy >= 30) c = sh(W.face, -0.5);
    return c;
  }

  function background(room) {
    const theme = room.theme;
    const Wd = room.W * T, Ht = room.H * T;
    const cv = PX.canvas(Wd, Ht), ctx = cv.getContext('2d');
    const img = ctx.createImageData(Wd, Ht);
    const data = img.data;
    const F = palette(theme.floor), WL = palette(theme.wall);
    const PP = theme.path && theme.path.type ? palette(theme.path) : null;
    const g = room.grid;
    const at = (x, y) => (y < 0 || y >= room.H || x < 0 || x >= room.W) ? '#' : g[y][x];
    const isWall = (ch) => ch === '#' || ch === 'F' || ch === 'B';

    for (let ty = 0; ty < room.H; ty++) {
      for (let tx = 0; tx < room.W; tx++) {
        const ch = g[ty][tx];
        const edges = { l: !isWall(at(tx - 1, ty)), r: !isWall(at(tx + 1, ty)), b: !isWall(at(tx, ty + 1)) };
        const upperFace = ch === 'F' && at(tx, ty - 1) !== 'F' && at(tx, ty - 1) !== 'D';
        const isDoorTop = ch === 'D';
        const doorUpper = isDoorTop && at(tx, ty - 1) !== 'D';
        for (let ly = 0; ly < T; ly++) {
          for (let lx = 0; lx < T; lx++) {
            const gx = tx * T + lx, gy = ty * T + ly;
            let c;
            if (ch === '#') c = wallTopPixel(gx, gy, WL, theme.wall.detail, edges);
            else if (ch === 'F') c = wallFacePixel(gx, (upperFace ? 0 : 16) + ly, WL, theme.wall.detail);
            else if (ch === 'D') {
              const fy = (doorUpper ? 0 : 16) + ly;
              const left = at(tx - 1, ty) !== 'D', right = at(tx + 1, ty) !== 'D';
              const fl = floorPixel(theme.floor.type, gx, gy, F);
              c = PX.mix([8, 6, 6], fl, Math.max(0, (fy - 8) / 30));
              if ((left && lx < 2) || (right && lx > 13)) c = PX.shadeRgb(WL.trim, lx === 0 || lx === 15 ? -0.4 : 0);
              if (fy < 2) c = PX.shadeRgb(WL.trim, -0.2);
            } else if (ch === 'e') {
              const fl = floorPixel(theme.floor.type, gx, gy, F);
              const fromLeft = tx === 0;
              const depth = fromLeft ? (15 - lx) : lx;
              c = PX.mix(fl, [8, 6, 6], Math.min(1, depth / 12));
              const top = at(tx, ty - 1) !== 'e', bot = at(tx, ty + 1) !== 'e';
              if ((top && ly < 2) || (bot && ly > 13)) c = WL.trim;
            } else if (ch === 'p' && PP) c = floorPixel(PP.type ? theme.path.type : 'cobble', gx, gy, PP);
            else c = floorPixel(theme.floor.type, gx, gy, F);
            const i = (gy * Wd + gx) * 4;
            data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255;
          }
        }
      }
    }
    ctx.putImageData(img, 0, 0);

    // soft shadow under the top wall
    for (let tx = 0; tx < room.W; tx++) {
      for (let ty = 1; ty < room.H; ty++) {
        const ch = g[ty][tx];
        if ((ch === '.' || ch === 'p') && (isWall(at(tx, ty - 1)) || at(tx, ty - 1) === 'D')) {
          ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(tx * T, ty * T, T, 3);
          ctx.fillStyle = 'rgba(0,0,0,0.1)'; ctx.fillRect(tx * T, ty * T + 3, T, 2);
        }
      }
    }

    if (room.paths) drawPaths(ctx, room.paths, theme.path);
    if (room.paint) room.paint(ctx);
    return cv;
  }

  // Painted floor paths: axis-aligned segments plus round "nodes" at the ends.
  function drawPaths(ctx, paths, style) {
    const seg = (s, grow, color) => {
      const w = s.w + grow * 2;
      const x = Math.min(s.x1, s.x2) - w / 2, y = Math.min(s.y1, s.y2) - w / 2;
      const ww = Math.abs(s.x2 - s.x1) + w, hh = Math.abs(s.y2 - s.y1) + w;
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(ww), Math.round(hh));
    };
    paths.segments.forEach((s) => seg(s, 1, style.edge));
    paths.segments.forEach((s) => seg(s, 0, style.fill));
    paths.nodes.forEach((n) => {
      const r = n.r || 4;
      PX.ellipse(ctx, n.x, n.y, r + 1, r + 1, style.edge);
      PX.ellipse(ctx, n.x, n.y, r, r, style.node);
      PX.ellipse(ctx, n.x, n.y, Math.max(1, r - 2.5), Math.max(1, r - 2.5), style.fill);
    });
  }

  return { background, drawPaths };
})();
