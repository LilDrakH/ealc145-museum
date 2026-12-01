// All pixel art in this project is original and drawn in code (no image files needed).
// Small sprites are written as text grids: each character is one pixel, looked up in a palette.
const PX = (() => {
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return c;
  }

  function hexToRgb(h) {
    h = h.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function rgbToHex(c) {
    return '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  }
  function mix(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  function shadeRgb(c, amt) {
    return amt >= 0 ? mix(c, [255, 255, 255], amt) : mix(c, [0, 0, 0], -amt);
  }
  function shade(hex, amt) {
    return rgbToHex(shadeRgb(hexToRgb(hex), amt));
  }

  // Deterministic hash noise in [0,1)
  function hash(x, y, s = 0) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function vnoise(x, y, s = 0) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
      s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  function fromStrings(rows, palette, flip = false) {
    const h = rows.length, w = Math.max(...rows.map((r) => r.length));
    const c = canvas(w, h), ctx = c.getContext('2d');
    drawStrings(ctx, rows, palette, 0, 0, flip, w);
    return c;
  }
  function drawStrings(ctx, rows, palette, ox, oy, flip = false, w = null) {
    w = w || Math.max(...rows.map((r) => r.length));
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const col = palette[row[x]];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(ox + (flip ? w - 1 - x : x), oy + y, 1, 1);
      }
    });
  }

  // Pixel blob made of circles, with outline and simple top-light shading.
  function blob(w, h, circles, fill, outline, dark, light) {
    const c = canvas(w, h), ctx = c.getContext('2d');
    const inside = (x, y) => circles.some(([cx, cy, r]) => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let col = null;
        if (inside(x, y)) {
          col = fill;
          if (dark && !inside(x, y + 2)) col = dark;
          else if (light && !inside(x, y - 2) && !inside(x - 1, y - 1)) col = light;
        } else if (outline && (inside(x + 1, y) || inside(x - 1, y) || inside(x, y + 1) || inside(x, y - 1))) {
          col = outline;
        }
        if (col) { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); }
      }
    }
    return c;
  }

  function ellipse(ctx, cx, cy, rx, ry, color) {
    ctx.fillStyle = color;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  function rect(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  return { canvas, hexToRgb, rgbToHex, mix, shadeRgb, shade, hash, vnoise, rng, fromStrings, drawStrings, blob, ellipse, rect };
})();

// ---------------------------------------------------------------------------
// Sprite library
// ---------------------------------------------------------------------------
const Sprites = (() => {
  const T = 16;

  // ---- Player: a museum visitor in a cardinal-and-gold jacket with a backpack ----
  const PLAYER_PAL = {
    k: '#24161f', h: '#3b2620', s: '#f1c28f', e: '#24161f', r: '#a3202b', R: '#741520',
    g: '#f0b832', n: '#6e4a2c', p: '#34405e', b: '#1d1820',
  };
  const BODY_DOWN = [
    '......kkkk......',
    '....kkhhhhkk....',
    '...khhhhhhhhk...',
    '...khhhhhhhhk...',
    '..khhhhhhhhhhk..',
    '..khsshhhhsshk..',
    '..kssessssessk..',
    '..kssssssssssk..',
    '...kssssssssk...',
    '..kRnrggggrnRk..',
    '.ksRrrrggrrrRsk.',
    '.kskrrrrrrrrksk.',
    '..kkRrrrrrrRkk..',
  ];
  const BODY_UP = [
    '......kkkk......',
    '....kkhhhhkk....',
    '...khhhhhhhhk...',
    '...khhhhhhhhk...',
    '..khhhhhhhhhhk..',
    '..khhhhhhhhhhk..',
    '..khhhhhhhhhhk..',
    '..kshhhhhhhhsk..',
    '...kkhhhhhhkk...',
    '..kRrkkkkkkrRk..',
    '.ksRknnnnnnkRsk.',
    '.kskknnnnnnkksk.',
    '..kkRkkkkkkRkk..',
  ];
  const BODY_SIDE = [ // facing left
    '......kkkk......',
    '....kkhhhhkk....',
    '...khhhhhhhhk...',
    '..khhhhhhhhhk...',
    '..khhhhhhhhhhk..',
    '..kshhhhhhhhhk..',
    '.kseshhhhhhhhk..',
    '.kssssshhhhhk...',
    '..kssssssskk....',
    '...kRrrrrrnnk...',
    '...ksrrrrrnnnk..',
    '...ksrrrrrnnnk..',
    '...kkRrrrrkkk...',
  ];
  const LEGS_FRONT = {
    idle: ['....kppppppk....', '....kppkkppk....', '....kbbkkbbk....'],
    w1:   ['....kppppppk....', '....kppkkbbk....', '....kbbk........'],
    w2:   ['....kppppppk....', '....kbbkkppk....', '........kbbk....'],
  };
  const LEGS_SIDE = {
    idle: ['....kppppk......', '....kppppk......', '....kbbbbk......'],
    w1:   ['...kpppppk......', '..kppk.kppk.....', '..kbbk.kbbk.....'],
  };
  const pad = (r) => r.padEnd(16, '.');
  const rev = (r) => pad(r).split('').reverse().join('');

  function playerSheet() {
    const frames = [
      [BODY_DOWN, LEGS_FRONT.idle, false], [BODY_DOWN, LEGS_FRONT.w1, false], [BODY_DOWN, LEGS_FRONT.w2, false],
      [BODY_UP, LEGS_FRONT.idle, false], [BODY_UP, LEGS_FRONT.w1, false], [BODY_UP, LEGS_FRONT.w2, false],
      [BODY_SIDE, LEGS_SIDE.idle, false], [BODY_SIDE, LEGS_SIDE.w1, false],
      [BODY_SIDE, LEGS_SIDE.idle, true], [BODY_SIDE, LEGS_SIDE.w1, true],
    ];
    const c = PX.canvas(16 * frames.length, 16), ctx = c.getContext('2d');
    frames.forEach(([body, legs, flip], i) => {
      const rows = body.concat(legs).map(flip ? rev : pad);
      PX.drawStrings(ctx, rows, PLAYER_PAL, i * 16, 0, false, 16);
    });
    return { canvas: c, count: frames.length };
  }

  // ---- Terracotta warrior (Qin room) ----
  const WARRIOR = [
    '......kkkk......',
    '.....kddddk.....',
    '....kttttttk....',
    '....ktkttktk....',
    '....kttttttk....',
    '.....kttttk.....',
    '...kkaaaaaakk...',
    '..kaAaAaAaAaak..',
    '..ktaaaaaaaatk..',
    '..ktAaAaAaAatk..',
    '..ktaaaaaaaatk..',
    '..kt.kaaaak.tk..',
    '..kk.kaaaak.kk..',
    '...kcccccccck...',
    '...kcCccccCck...',
    '...kcccccccck...',
    '...kcCccccCck...',
    '....kcc..cck....',
    '....kpp..ppk....',
    '....kpp..ppk....',
    '...kppp..pppk...',
    '...kkkk..kkkk...',
    '..kbbbbbbbbbbk..',
    '..kkkkkkkkkkkk..',
  ];
  const WARRIOR_PAL = { k: '#3a2418', d: '#5a3a28', t: '#b5764a', a: '#9a5f3a', A: '#7d4a2c', c: '#a86a42', C: '#8a5534', p: '#94603c', b: '#6b6b6b' };

  // ---- Bronze ding vessel (Qin room) ----
  const DING = [
    '..kk........kk..',
    '..kBk......kBk..',
    '.kkBkkkkkkkkBkk.',
    '.kBBBBBBBBBBBBk.',
    '.kbbbbbbbbbbbbk.',
    '..kbBbbGBbbBbk..',
    '..kbbbGbbbbbbk..',
    '..kbBbbBBbGBbk..',
    '...kbbbbbbbbk...',
    '....kkkkkkkk....',
    '....kb.kk.bk....',
    '....kb.kk.bk....',
    '...kbk.kk.kbk...',
    '...kk..kk..kk...',
  ];
  const DING_PAL = { k: '#1e1a14', B: '#c9964a', b: '#946a33', G: '#5f8c74' };

  // ---- Paper lantern ----
  const LANTERN = [
    '....kk....',
    '...kyyk...',
    '..kRRRRk..',
    '.kRrrrrRk.',
    'kRrrwrrrRk',
    'kRrrwrrrRk',
    'kRrrrrrrRk',
    'kRrrrrrrRk',
    '.kRrrrrRk.',
    '..kRRRRk..',
    '...kyyk...',
    '....yy....',
    '....y.....',
    '....yy....',
  ];
  const LANTERN_RED = { k: '#3a0d08', y: '#e3b341', R: '#a3201b', r: '#d6382a', w: '#ff9a6a' };
  const LANTERN_PALE = { k: '#1b2a28', y: '#b89a55', R: '#c9c2a0', r: '#efe7c4', w: '#fffbe6' };

  const EBUBBLE = [
    '.kkkkkkkkk.',
    'kwwwwwwwwwk',
    'kwwkkkkwwwk',
    'kwwkwwwwwwk',
    'kwwkkkwwwwk',
    'kwwkwwwwwwk',
    'kwwkkkkwwwk',
    'kwwwwwwwwwk',
    '.kkkkkkkkk.',
    '....kwk....',
    '.....k.....',
  ];

  // ---- Room characters (original designs after traditional/historical depictions) ----
  // Mulan: Ming-Qing print style soldier: bronze helmet with red plume, lamellar armour, spear.
  const MULAN = [
    '.......rr.......',
    '......rrrr......',
    '.......rr.......',
    '......kkkk......',
    '....kkGGGGkk....',
    '...kGGGGGGGGk...',
    '...kGgGGGGgGk...',
    '..kGGGGGGGGGGk..',
    '..kGhhhhhhhhGk..',
    '..kGssessessGk..',
    '..kGssssssssGk..',
    '...kGssmmssGk...',
    '.....kssssk.....',
    '...kRAAAAAARk...',
    '..kRAaAaAaAARk..',
    '..kRAAAyyAAARk..',
    '.ksRaAaAaAaARsk.',
    '..kRrrrrrrrrRk..',
    '..kRrArrrrArRk..',
    '..kRrrrrrrrrRk..',
    '...kRrrrrrrRk...',
    '....kppkkppk....',
    '....kbbkkbbk....',
    '...kbbbkkbbbk...',
  ];
  const MULAN_PAL = { k: '#1e1418', r: '#c8282a', R: '#7a1418', G: '#a8843a', g: '#e3c06a', h: '#2a1a14', s: '#f0c49a', e: '#1e1418', m: '#c0504a', A: '#6e5a3a', a: '#9a8452', y: '#e3b341', p: '#3a2a20', b: '#2a1a14' };

  // Sun Wukong: opera / woodblock style: golden circlet, red-and-yellow tunic, tiger-skin kilt, iron staff.
  const WUKONG = [
    '................',
    '................',
    '......kkkk......',
    '....kkffffkk....',
    '...kffffffffk...',
    '..kffffffffffk..',
    '..kyyyyyyyyyyk..',
    '.kpkffffffffkpk.',
    '.kpkfppppppfkpk.',
    '..kkfpeppepfkk..',
    '...kfppppppfk...',
    '...kffpmmpffk...',
    '....kffffffk....',
    '...kYYrrrrYYk...',
    '..kfYYrrrrYYfk..',
    '..kfYrrrrrrYfk..',
    '..kfkyyyyyykfk..',
    '...kOoOoOoOok...',
    '...kOOoOOoOOk...',
    '....kOoOoOok....',
    '....kffkkffk....',
    '....kffkkffk....',
    '....kbbkkbbk....',
    '...kbbbkkbbbk...',
  ];
  const WUKONG_PAL = { k: '#1e1418', f: '#b07a3a', p: '#eab48a', y: '#f2c440', Y: '#e0b030', r: '#b8282a', O: '#e08a2a', o: '#2a1a10', e: '#1a1010', m: '#8a3020', b: '#1a1210' };

  // Qin Shi Huang: Han-style imperial portrait: mianguan crown with bead strings, black robe with red trim.
  const QIN = [
    '.kkkkkkkkkkkkkk.',
    '.kBBBBBBBBBBBBk.',
    '.kkkkkkkkkkkkkk.',
    '..y..kBBBBk..y..',
    '..y.khhhhhhk.y..',
    '..ykhsssssshky..',
    '..ykssessesskyy.',
    '..ykssssssssky..',
    '..yksshhhhssky..',
    '...kshhhhhhsk...',
    '....kkhhhhkk....',
    '...kRDDDDDDRk...',
    '..kDDRDDDDRDDk..',
    '.kDDDDRyyRDDDDk.',
    '.kDDDDyyyyDDDDk.',
    'kDDDDDDDDDDDDDDk',
    'kDsDDDDDDDDDDsDk',
    '.kDDDDDRRDDDDDk.',
    '..kDDDDRRDDDDk..',
    '..kDDDDRRDDDDk..',
    '..kDDDDRRDDDDk..',
    '..kRRRRRRRRRRk..',
    '...kbbk..kbbk...',
    '................',
  ];
  const QIN_PAL = { k: '#050507', B: '#1a1a22', D: '#30303e', R: '#a01c1c', y: '#d8a848', h: '#1a1210', s: '#e8c09a', e: '#1a1010', b: '#2a1a10' };

  // Nie Xiaoqian: a pale ghost in white with long black hair; the robe fades away instead of feet.
  const NIE = [
    '................',
    '......kkkk......',
    '....kkhhhhkk....',
    '...khhhhhhhhk...',
    '...khhhhhhhhk...',
    '..khhsssssshhk..',
    '..khsesssseshk..',
    '..khsssmmssshk..',
    '..khhsssssshhk..',
    '..khhwwwwwwhhk..',
    '.khhwWwwwwWwhhk.',
    '.khhwwwwwwwwhhk.',
    '.khswwwwwwwwshk.',
    '.khwwwwppwwwwhk.',
    '.khwwwwwwwwwwhk.',
    '..hwwwwwwwwwwh..',
    '..hwwWwwwwWwwh..',
    '..hwwwwwwwwwwh..',
    '...wwwwwwwwww...',
    '...w.wwwwww.w...',
    '....wwwwwwww....',
    '.....w.ww.w.....',
    '......w..w......',
    '................',
  ];
  const NIE_PAL = { k: '#2a2a3a', h: '#14121a', s: '#f4e6e0', e: '#1a1020', m: '#c06070', w: '#e8f4f0', W: '#bcd8d2', p: '#e0a0b0' };

  // The fisherman from "Peach Blossom Spring": bamboo hat, plain blue-grey robe, rope belt, fishing rod.
  const FISHER = [
    '................',
    '.......kk.......',
    '.....kkttkk.....',
    '...kkttttttkk...',
    '.kkttttTTttttkk.',
    'kTTTTTTTTTTTTTTk',
    '.kkkkhhhhhhkkkk.',
    '....khsssshk....',
    '....ksessesk....',
    '....kssmmssk....',
    '.....kssssk.....',
    '...kkBBBBBBkk...',
    '..kBBBbBBbBBBk..',
    '.kBBBBBbbBBBBBk.',
    '.kBBkrrrrrrkBBk.',
    '.ksskBBBBBBkssk.',
    '..kkBBBbbBBBkk..',
    '...kBBBbbBBBk...',
    '...kBBBbbBBBk...',
    '....kppkkppk....',
    '....ksskkssk....',
    '...kfffkkfffk...',
    '................',
    '................',
  ];
  const FISHER_PAL = { k: '#1e1418', t: '#d8b86a', T: '#a8843a', h: '#2a1a14', s: '#e8b88a', e: '#1a1010', m: '#a0503a', B: '#5a7a8a', b: '#3e5a68', r: '#c8a060', p: '#6a5a48', f: '#8a6a3a' };

  // Yang Guifei: Tang court style: high bun with gold pins and a peony, high-waisted red dress, pale shawl.
  const YANG = [
    '......khhk......',
    '....kkhhhhkk....',
    '..gkhhhffhhhkg..',
    '...khhhhhhhhk...',
    '...khhhhhhhhk...',
    '..khhsssssshhk..',
    '..khsesssseshk..',
    '..khsssmmssshk..',
    '...khsssssshk...',
    '....kSssssSk....',
    '..kSSRRRRRRSSk..',
    '.kSSRrRRRRrRSSk.',
    '.kSRRyyyyyyRRSk.',
    '.kSRRRRrrRRRRSk.',
    'kSsRRRRrrRRRRsSk',
    'kS.kRRRrrRRRk.Sk',
    '.S.kRRRrrRRRk.S.',
    '.S.kRRrRRrRRk.S.',
    '..kRRRrRRrRRRk..',
    '..kRRrRRRRrRRk..',
    '.kRRRRRRRRRRRRk.',
    '.kkkkbbkkbbkkkk.',
    '................',
    '................',
  ];
  const YANG_PAL = { k: '#1e1418', h: '#140e12', g: '#e3c06a', f: '#e86a8a', s: '#f6dcc8', e: '#1a1010', m: '#c02030', R: '#b82838', r: '#e05a6a', S: '#f0e0c8', y: '#d8a848', b: '#5a1a20' };

  const CHARACTERS = {
    mulan: { rows: MULAN, pal: MULAN_PAL, prop: 'spear' },
    journey: { rows: WUKONG, pal: WUKONG_PAL, prop: 'staff' },
    qin: { rows: QIN, pal: QIN_PAL, prop: null },
    ghost: { rows: NIE, pal: NIE_PAL, prop: null, ghost: true },
    peach: { rows: FISHER, pal: FISHER_PAL, prop: 'rod' },
    sorrow: { rows: YANG, pal: YANG_PAL, prop: 'fan' },
  };

  function character(theme) {
    const def = CHARACTERS[theme] || CHARACTERS.qin;
    const c = PX.canvas(20, 26), x = c.getContext('2d');
    PX.drawStrings(x, def.rows.map(pad), def.pal, 0, 2, false, 16);
    if (def.prop === 'spear') {
      PX.rect(x, 16, 4, 1, 22, '#5a3a1a'); PX.rect(x, 17, 4, 1, 22, '#3a2410');
      PX.rect(x, 16, 0, 2, 4, '#d8dce0'); PX.rect(x, 16, 0, 1, 1, '#1e1418'); PX.rect(x, 17, 0, 1, 1, '#1e1418');
      PX.rect(x, 15, 5, 4, 2, '#c8282a');
    } else if (def.prop === 'staff') {
      PX.rect(x, 16, 1, 2, 24, '#6a1818');
      PX.rect(x, 16, 1, 2, 3, '#f2c440'); PX.rect(x, 16, 22, 2, 3, '#f2c440');
      PX.rect(x, 18, 1, 1, 24, '#1e1418');
    } else if (def.prop === 'rod') {
      // bamboo rod held in the right hand, rising to the top-right, with the line hanging down
      for (let i = 0; i < 16; i++) PX.rect(x, 15 + Math.floor(i / 4), 17 - i, 1, 1, i % 5 === 4 ? '#7a6a2a' : '#b8a050');
      PX.rect(x, 19, 2, 1, 12, '#d8dce0');
      PX.rect(x, 19, 14, 1, 1, '#c8282a');
    } else if (def.prop === 'fan') {
      // small round silk fan in the left hand
      PX.rect(x, 0, 14, 3, 3, '#f3e0a8'); PX.rect(x, 1, 13, 1, 5, '#f3e0a8');
      PX.rect(x, 1, 15, 1, 1, '#e86a8a');
      PX.rect(x, 1, 18, 1, 2, '#7a4a20');
    }
    return c;
  }

  // Small head-and-shoulders crop used as the dialogue portrait.
  function portrait(theme) {
    const def = CHARACTERS[theme] || CHARACTERS.qin;
    const c = PX.canvas(16, 16), x = c.getContext('2d');
    PX.drawStrings(x, def.rows.slice(def.rows[0].trim() === '' ? 1 : 0).slice(0, 16).map(pad), def.pal, 0, 0, false, 16);
    return c;
  }

  // ---- Lobby cat (frames: tail swish x3, happy) ----
  function cat(frame) {
    const tails = [
      [[13, 13.5], [15, 12.5], [16, 10.5], [16.5, 8.5]],
      [[13, 13.5], [15, 12.5], [17, 11.5], [18, 9.5]],
      [[13, 13.5], [15, 13.5], [17, 12.5], [18.5, 11.5]],
    ];
    const tail = tails[frame === 3 ? 1 : frame].map(([a, b]) => [a, b, 1.3]);
    const c = PX.blob(20, 17, [[8.5, 11.5, 5], [8.5, 6.5, 4.3], [5.4, 3, 1.6], [11.6, 3, 1.6], ...tail], '#e0903a', '#3a2010', '#b8682a', '#f2b060');
    const x = c.getContext('2d');
    PX.ellipse(x, 8.5, 12, 2.2, 3, '#fbf2e2');
    PX.rect(x, 6, 15, 2, 1, '#fbf2e2'); PX.rect(x, 9, 15, 2, 1, '#fbf2e2');
    [[7, 3], [8, 3], [10, 3]].forEach(([a, b]) => PX.rect(x, a, b, 1, 1, '#b8682a'));
    PX.rect(x, 5, 3, 1, 1, '#f0a0a0'); PX.rect(x, 11, 3, 1, 1, '#f0a0a0');
    if (frame === 3) { // happy: ^ ^ eyes
      PX.rect(x, 6, 6, 1, 1, '#2a1810'); PX.rect(x, 7, 5, 1, 1, '#2a1810');
      PX.rect(x, 10, 5, 1, 1, '#2a1810'); PX.rect(x, 11, 6, 1, 1, '#2a1810');
    } else {
      PX.rect(x, 6, 6, 1, 2, '#2a1810'); PX.rect(x, 11, 6, 1, 2, '#2a1810');
    }
    PX.rect(x, 8, 8, 2, 1, '#e07080');
    return c;
  }

  const HEART = ['.kk.kk.', 'krrkrrk', 'krwrrrk', 'krrrrrk', '.krrrk.', '..krk..', '...k...'];

  // ---------------- procedural sprites ----------------
  function banner() { // hanging wall banner, Mulan room
    const c = PX.canvas(12, 27), x = c.getContext('2d');
    PX.rect(x, 0, 0, 12, 2, '#5a3a1a');
    PX.rect(x, 0, 0, 1, 2, '#e3b341'); PX.rect(x, 11, 0, 1, 2, '#e3b341');
    PX.rect(x, 1, 2, 10, 20, '#e3b341');
    PX.rect(x, 2, 2, 8, 19, '#b0281c');
    PX.rect(x, 2, 2, 8, 1, '#7a160e');
    for (let i = 0; i < 5; i++) { // swallowtail
      PX.rect(x, 1 + i, 22 + i > 26 ? 26 : 22, 1, i, '#e3b341');
    }
    for (let i = 0; i < 4; i++) {
      PX.rect(x, 2 + Math.floor(i / 2), 22 + i, 3 - Math.floor(i / 2), 1, '#b0281c');
      PX.rect(x, 7 + Math.ceil(i / 2), 22 + i, 3 - Math.floor(i / 2), 1, '#b0281c');
    }
    PX.ellipse(x, 6, 11, 3.2, 3.2, '#e3b341');
    PX.ellipse(x, 6, 11, 2, 2, '#7a160e');
    PX.rect(x, 5, 10, 2, 2, '#e3b341');
    return c;
  }

  function standardPole() { // standing military banner on a pole
    const c = PX.canvas(16, 42), x = c.getContext('2d');
    PX.rect(x, 3, 0, 2, 38, '#4a2e14');
    PX.rect(x, 3, 0, 1, 38, '#6b4420');
    PX.rect(x, 2, 0, 4, 2, '#e3b341');
    PX.rect(x, 5, 3, 10, 18, '#e3b341');
    PX.rect(x, 6, 4, 8, 16, '#c0392b');
    PX.rect(x, 6, 4, 8, 1, '#8e1f16');
    for (let i = 0; i < 4; i++) PX.rect(x, 6 + i, 20 + i, 8 - i * 2 > 0 ? 8 - i * 2 : 1, 1, '#e3b341');
    PX.ellipse(x, 10, 11, 2.6, 2.6, '#e3b341');
    PX.rect(x, 9, 10, 2, 2, '#8e1f16');
    PX.rect(x, 0, 37, 8, 5, '#3a2a20');
    PX.rect(x, 0, 37, 8, 1, '#5a4636');
    return c;
  }

  function drum() {
    const c = PX.canvas(20, 22), x = c.getContext('2d');
    PX.rect(x, 3, 18, 2, 4, '#3a1a0c'); PX.rect(x, 15, 18, 2, 4, '#3a1a0c');
    PX.ellipse(x, 10, 13, 9, 7, '#1c0705');
    PX.ellipse(x, 10, 13, 8, 6.2, '#a3201b');
    PX.rect(x, 2, 11, 16, 1, '#e3b341');
    PX.rect(x, 2, 15, 16, 1, '#e3b341');
    for (let i = 3; i < 18; i += 3) { PX.rect(x, i, 11, 1, 1, '#fff1b8'); PX.rect(x, i, 15, 1, 1, '#fff1b8'); }
    PX.ellipse(x, 10, 6, 8.5, 4, '#1c0705');
    PX.ellipse(x, 10, 6, 7.5, 3.2, '#e7cf9a');
    PX.ellipse(x, 10, 6, 3, 1.3, '#d4b77d');
    return c;
  }

  function scroll() { // hanging ink-landscape scroll, Journey room
    const c = PX.canvas(14, 30), x = c.getContext('2d');
    PX.rect(x, 0, 0, 14, 2, '#3a2a1a');
    PX.rect(x, 1, 2, 12, 26, '#c9b58a');
    PX.rect(x, 2, 3, 10, 24, '#f1e8cf');
    const r = PX.rng(42);
    const mountain = (peakX, peakY, spread, col) => {
      for (let y = peakY; y < 26; y++) {
        const half = Math.floor((y - peakY) * spread);
        for (let xx = peakX - half; xx <= peakX + half; xx++) {
          if (xx >= 2 && xx < 12 && r() > 0.15) PX.rect(x, xx, y, 1, 1, col);
        }
      }
    };
    mountain(9, 9, 0.6, '#9a958a');
    mountain(5, 12, 0.7, '#3a3834');
    mountain(10, 17, 0.9, '#1e1d1b');
    PX.rect(x, 2, 23, 10, 4, '#f1e8cf');
    PX.rect(x, 3, 22, 8, 1, '#9a958a');
    PX.rect(x, 10, 5, 2, 2, '#b3261e');
    PX.rect(x, 0, 27, 14, 3, '#3a2a1a');
    PX.rect(x, 0, 28, 14, 1, '#5a4430');
    return c;
  }

  function cloud() { // auspicious cloud, Journey room
    const c = PX.blob(30, 16, [[7, 9, 5], [14, 7, 6.5], [22, 9, 5.5], [16, 11, 4]], '#f6efdc', '#1e1d1b', '#d9cfb3', '#ffffff');
    const x = c.getContext('2d');
    const swirl = (cx, cy, rad) => {
      for (let a = 0; a < Math.PI * 1.7; a += 0.25) {
        const rr = rad * (a / (Math.PI * 1.7));
        PX.rect(x, Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), 1, 1, '#1e1d1b');
      }
    };
    swirl(14, 7, 3.5); swirl(7, 9, 2.5); swirl(22, 9, 2.8);
    return c;
  }

  function rock() { // scholar's rock on a stand, Journey room
    const c = PX.canvas(16, 24), x = c.getContext('2d');
    const b = PX.blob(16, 20, [[8, 6, 4.5], [6, 11, 4], [10, 14, 4.2], [8, 17, 3]], '#8d8a82', '#1e1d1b', '#5e5b55', '#b3afa5');
    x.drawImage(b, 0, 0);
    [[7, 6], [9, 12], [6, 15], [10, 9]].forEach(([a, bb]) => PX.rect(x, a, bb, 2, 1, '#1e1d1b'));
    PX.rect(x, 2, 20, 12, 3, '#3a2a1a');
    PX.rect(x, 2, 20, 12, 1, '#5a4430');
    PX.rect(x, 3, 23, 2, 1, '#3a2a1a'); PX.rect(x, 11, 23, 2, 1, '#3a2a1a');
    return c;
  }

  function mist() {
    const c = PX.canvas(96, 40), x = c.getContext('2d');
    x.save();
    x.translate(48, 20); x.scale(1, 0.42);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 48);
    g.addColorStop(0, 'rgba(190,240,225,0.55)');
    g.addColorStop(0.6, 'rgba(160,220,205,0.22)');
    g.addColorStop(1, 'rgba(160,220,205,0)');
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, 48, 0, Math.PI * 2); x.fill();
    x.restore();
    return c;
  }

  function glow(color) {
    const c = PX.canvas(64, 64), x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, color.replace('A', '0.55'));
    g.addColorStop(0.5, color.replace('A', '0.18'));
    g.addColorStop(1, color.replace('A', '0'));
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return c;
  }

  function poleLantern() {
    const c = PX.canvas(12, 36), x = c.getContext('2d');
    PX.rect(x, 5, 8, 2, 26, '#1b2a28');
    PX.rect(x, 2, 6, 8, 2, '#1b2a28');
    x.drawImage(PX.fromStrings(LANTERN, LANTERN_PALE), 1, 7);
    PX.rect(x, 2, 33, 8, 3, '#0e1a19');
    return c;
  }

  function plant() {
    const c = PX.canvas(16, 26), x = c.getContext('2d');
    const leaves = PX.blob(16, 18, [[8, 6, 5], [4, 10, 4], [12, 10, 4], [8, 12, 4]], '#3f8a3e', '#1f4a22', '#2e6b30', '#62b25a');
    x.drawImage(leaves, 0, 0);
    PX.rect(x, 3, 17, 10, 2, '#7a3b22');
    PX.rect(x, 4, 19, 8, 6, '#a65a32');
    PX.rect(x, 4, 19, 8, 1, '#c97a4a');
    PX.rect(x, 5, 25, 6, 1, '#5a2a16');
    return c;
  }

  function bench() {
    const c = PX.canvas(32, 14), x = c.getContext('2d');
    PX.rect(x, 2, 9, 2, 5, '#3a2416'); PX.rect(x, 28, 9, 2, 5, '#3a2416');
    PX.rect(x, 0, 3, 32, 7, '#3a2416');
    PX.rect(x, 1, 3, 30, 2, '#9a6a3e');
    PX.rect(x, 1, 6, 30, 2, '#8a5c34');
    PX.rect(x, 1, 5, 30, 1, '#5a3a20');
    return c;
  }

  function tree() {
    const c = PX.canvas(34, 46), x = c.getContext('2d');
    PX.rect(x, 14, 28, 6, 16, '#5a3a20');
    PX.rect(x, 14, 28, 2, 16, '#7a5230');
    PX.rect(x, 12, 43, 10, 3, '#3a2614');
    const canopy = PX.blob(34, 34, [[17, 12, 11], [8, 18, 7.5], [26, 18, 7.5], [17, 22, 9]], '#3e8a3c', '#1d4520', '#2c6a2e', '#5fae55');
    x.drawImage(canopy, 0, 0);
    const r = PX.rng(7);
    for (let i = 0; i < 14; i++) PX.rect(x, 6 + Math.floor(r() * 22), 6 + Math.floor(r() * 20), 1, 1, '#7cc46a');
    return c;
  }

  // ---- Garden (outside) ----
  // Open pavilion (ting): stone base, four red columns, dark tiled roof with upturned eaves.
  function pavilion() {
    const c = PX.canvas(64, 64), x = c.getContext('2d');
    // stone platform + steps
    PX.rect(x, 4, 50, 56, 10, '#8f8a7e'); PX.rect(x, 4, 50, 56, 2, '#b9b3a4'); PX.rect(x, 4, 59, 56, 1, '#5e5a52');
    PX.rect(x, 24, 58, 16, 6, '#a7a193'); PX.rect(x, 24, 61, 16, 1, '#7b766b');
    // floor under the roof (shadowed)
    PX.rect(x, 8, 44, 48, 7, '#5f5a50');
    // columns
    [9, 21, 41, 53].forEach((cx) => { PX.rect(x, cx - 1, 26, 4, 25, '#a3202b'); PX.rect(x, cx - 1, 26, 1, 25, '#c7403a'); PX.rect(x, cx + 2, 26, 1, 25, '#741520'); PX.rect(x, cx - 2, 49, 6, 2, '#3a2a20'); });
    // railing between the outer columns
    PX.rect(x, 12, 40, 9, 2, '#741520'); PX.rect(x, 44, 40, 9, 2, '#741520');
    // beam with gold dots
    PX.rect(x, 4, 22, 56, 5, '#8e1f16'); PX.rect(x, 4, 22, 56, 1, '#c0392b');
    for (let i = 7; i < 58; i += 6) PX.rect(x, i, 24, 2, 1, '#e3b341');
    // roof: layered, wider at the bottom, corners sweeping up
    for (let y = 4; y < 22; y++) {
      const half = 10 + Math.round((y - 4) * 1.35);
      const l = 32 - half, w = half * 2;
      PX.rect(x, l, y, w, 1, y % 3 === 0 ? '#2b3340' : '#38404f');
    }
    PX.rect(x, 2, 19, 6, 3, '#38404f'); PX.rect(x, 0, 16, 4, 3, '#38404f'); PX.rect(x, 0, 15, 2, 1, '#e3b341');
    PX.rect(x, 56, 19, 6, 3, '#38404f'); PX.rect(x, 60, 16, 4, 3, '#38404f'); PX.rect(x, 62, 15, 2, 1, '#e3b341');
    PX.rect(x, 4, 21, 56, 1, '#1e232c');
    PX.rect(x, 30, 0, 4, 5, '#e3b341'); PX.rect(x, 31, 0, 2, 1, '#fff1b8');
    return c;
  }

  // Weeping willow: brown trunk, long drooping strands.
  function willow() {
    const c = PX.canvas(40, 50), x = c.getContext('2d');
    PX.rect(x, 18, 26, 5, 22, '#5a3a20'); PX.rect(x, 18, 26, 2, 22, '#7a5230'); PX.rect(x, 16, 47, 9, 3, '#3a2614');
    const crown = PX.blob(40, 26, [[20, 10, 11], [10, 14, 8], [30, 14, 8]], '#7fae4a', '#3a5a22', '#5d8c38', '#a6d06a');
    x.drawImage(crown, 0, 0);
    const r = PX.rng(4);
    for (let i = 0; i < 18; i++) {
      const sx = 3 + Math.floor(r() * 34), len = 10 + Math.floor(r() * 16);
      for (let j = 0; j < len; j++) PX.rect(x, sx + (j > len * 0.6 ? 1 : 0), 14 + j, 1, 1, j % 4 === 0 ? '#a6d06a' : '#5d8c38');
    }
    return c;
  }

  // Stone lantern (toro-style garden lantern).
  function stoneLantern() {
    const c = PX.canvas(14, 24), x = c.getContext('2d');
    PX.rect(x, 2, 21, 10, 3, '#6d6a62');
    PX.rect(x, 5, 13, 4, 8, '#8f8a80'); PX.rect(x, 5, 13, 1, 8, '#aaa497');
    PX.rect(x, 3, 7, 8, 6, '#8f8a80'); PX.rect(x, 5, 8, 4, 3, '#ffd27a'); PX.rect(x, 6, 9, 2, 1, '#fff1b8');
    PX.rect(x, 0, 4, 14, 3, '#6d6a62'); PX.rect(x, 0, 4, 14, 1, '#aaa497');
    PX.rect(x, 3, 1, 8, 3, '#6d6a62'); PX.rect(x, 6, 0, 2, 1, '#6d6a62');
    return c;
  }

  // Clump of bamboo.
  function bamboo() {
    const c = PX.canvas(20, 40), x = c.getContext('2d');
    [[3, 4], [8, 0], [13, 6], [16, 10]].forEach(([sx, top]) => {
      PX.rect(x, sx, top, 2, 40 - top, '#5e9a3a'); PX.rect(x, sx, top, 1, 40 - top, '#86c25a');
      for (let y = top + 6; y < 40; y += 7) PX.rect(x, sx, y, 2, 1, '#3c6a24');
    });
    const r = PX.rng(12);
    for (let i = 0; i < 16; i++) { const lx = Math.floor(r() * 17), ly = Math.floor(r() * 30); PX.rect(x, lx, ly, 3, 1, '#4d8a32'); PX.rect(x, lx + 1, ly + 1, 2, 1, '#86c25a'); }
    return c;
  }

  // Plum tree in blossom.
  function plumTree() {
    const c = PX.canvas(30, 40), x = c.getContext('2d');
    PX.rect(x, 13, 18, 4, 20, '#4a2e1c'); PX.rect(x, 11, 37, 8, 3, '#2e1c10');
    [[13, 22, 7, 16], [16, 20, 23, 12], [14, 16, 9, 8], [16, 15, 21, 6]].forEach(([x1, y1, x2, y2]) => {
      const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
      for (let i = 0; i <= n; i++) PX.rect(x, Math.round(x1 + (x2 - x1) * i / n), Math.round(y1 + (y2 - y1) * i / n), 2, 1, '#4a2e1c');
    });
    const r = PX.rng(21);
    for (let i = 0; i < 70; i++) {
      const bx = 3 + Math.floor(r() * 24), by = 2 + Math.floor(r() * 20);
      PX.rect(x, bx, by, 2, 2, i % 4 === 0 ? '#ffffff' : (i % 2 ? '#f2a6b8' : '#e47a96'));
    }
    return c;
  }

  function signpost() {
    const c = PX.canvas(18, 24), x = c.getContext('2d');
    PX.rect(x, 8, 10, 2, 14, '#4a2e18');
    PX.rect(x, 0, 2, 18, 11, '#3a2416');
    PX.rect(x, 1, 3, 16, 9, '#b07a46');
    PX.rect(x, 1, 3, 16, 1, '#d09a62');
    PX.rect(x, 3, 6, 11, 1, '#5a3a20');
    PX.rect(x, 3, 8, 8, 1, '#5a3a20');
    return c;
  }

  function lectern() {
    const c = PX.canvas(28, 30), x = c.getContext('2d');
    PX.rect(x, 11, 12, 6, 15, '#3a2416');
    PX.rect(x, 12, 12, 2, 15, '#5a3a22');
    PX.rect(x, 6, 26, 16, 4, '#2a1a10');
    PX.rect(x, 2, 6, 24, 8, '#4a2e1a');
    PX.rect(x, 3, 2, 22, 8, '#f3ead2');
    PX.rect(x, 13, 2, 2, 8, '#c9b58a');
    for (let i = 0; i < 3; i++) { PX.rect(x, 5, 4 + i * 2, 7, 1, '#9a8f78'); PX.rect(x, 16, 4 + i * 2, 7, 1, '#9a8f78'); }
    PX.rect(x, 14, 9, 1, 5, '#a3202b');
    return c;
  }

  function candle() {
    const c = PX.canvas(6, 12), x = c.getContext('2d');
    PX.rect(x, 2, 0, 2, 3, '#ffd27a'); PX.rect(x, 2, 1, 1, 1, '#fff6d0');
    PX.rect(x, 1, 3, 4, 7, '#efe4c8');
    PX.rect(x, 0, 10, 6, 2, '#8a6a3a');
    return c;
  }

  function mote() {
    const c = PX.canvas(2, 2), x = c.getContext('2d');
    PX.rect(x, 0, 0, 2, 2, '#d8ffb0');
    return c;
  }

  function shadow() {
    const c = PX.canvas(12, 5), x = c.getContext('2d');
    PX.ellipse(x, 6, 2.5, 6, 2.5, 'rgba(0,0,0,0.28)');
    return c;
  }

  // Wall-mounted sign with an arrow toward the doorway (the EXIT sign, and the side-wall room signs).
  function doorSign(w, fill, dir = 'right', edge = '#e8f5ea') {
    const c = PX.canvas(w, 13), x = c.getContext('2d');
    PX.rect(x, 0, 0, w, 13, edge);
    PX.rect(x, 1, 1, w - 2, 11, fill);
    PX.rect(x, 1, 1, w - 2, 1, PX.shade(fill, 0.18));
    if (dir === 'right') {
      PX.rect(x, w - 9, 6, 5, 1, edge);
      PX.rect(x, w - 6, 4, 1, 5, edge);
      PX.rect(x, w - 5, 5, 1, 3, edge);
      PX.rect(x, w - 4, 6, 1, 1, edge);
    } else {
      PX.rect(x, 4, 6, 5, 1, edge);
      PX.rect(x, 5, 4, 1, 5, edge);
      PX.rect(x, 4, 5, 1, 3, edge);
      PX.rect(x, 3, 6, 1, 1, edge);
    }
    return c;
  }
  const exitSign = () => doorSign(42, '#1f8a4c', 'right');

  // Wooden board used for the lobby title sign.
  function board(w, h) {
    const c = PX.canvas(w, h + 10), x = c.getContext('2d');
    PX.rect(x, 12, h - 4, 4, 14, '#2a1a10'); PX.rect(x, w - 16, h - 4, 4, 14, '#2a1a10');
    PX.rect(x, 0, 0, w, h, '#c99a4a');
    PX.rect(x, 2, 2, w - 4, h - 4, '#2a1810');
    PX.rect(x, 4, 4, w - 8, h - 8, '#a3202b');
    PX.rect(x, 5, 5, w - 10, h - 10, '#24150d');
    PX.rect(x, 0, h - 1, w, 1, '#7a5a26');
    [[3, 3], [w - 4, 3], [3, h - 4], [w - 4, h - 4]].forEach(([a, b]) => PX.rect(x, a, b, 1, 1, '#fff1b8'));
    return c;
  }

  function plaque(w, h, fill, border) {
    const c = PX.canvas(w, h), x = c.getContext('2d');
    PX.rect(x, 0, 0, w, h, border);
    PX.rect(x, 1, 1, w - 2, h - 2, fill);
    PX.rect(x, 1, 1, w - 2, 1, PX.shade(fill, 0.2));
    return c;
  }

  // ---- Artwork display (pedestal + frame + pixelated thumbnail) ----
  const DISPLAY = {
    modern: { w: 32, h: 32, frame: [2, 0, 28, 20], thumb: [4, 2, 24, 16], plinthY: 20 },
    side:   { w: 32, h: 32, frame: [2, 0, 28, 20], thumb: [4, 2, 24, 16], plinthY: 20 },
    center: { w: 48, h: 48, frame: [2, 0, 44, 30], thumb: [4, 2, 40, 26], plinthY: 30 },
  };

  function display(thumbCanvas, theme, size, comingSoon) {
    const c = displayBase(thumbCanvas, theme, size);
    if (comingSoon) { // amber "coming soon" corner ribbon
      const x = c.getContext('2d');
      const d = DISPLAY[size];
      const [fx, fy, fw] = d.frame;
      for (let i = 0; i < 9; i++) PX.rect(x, fx + fw - 9 + i, fy, 9 - i, 1, i % 3 === 1 ? '#fff1b8' : '#f0a020');
      for (let i = 0; i < 9; i++) PX.rect(x, fx + fw - 1, fy + i, 1, 1, '#a86a10');
    }
    return c;
  }

  function displayBase(thumbCanvas, theme, size) {
    const d = DISPLAY[size];
    const c = PX.canvas(d.w, d.h), x = c.getContext('2d');
    const P = theme.pedestal;
    const [fx, fy, fw, fh] = d.frame;
    const [tx, ty, tw, th] = d.thumb;
    const frameCol = size === 'modern' ? theme.frame : P.trim;
    // plinth
    if (size === 'center') {
      PX.rect(x, 6, d.plinthY, d.w - 12, 8, P.top);
      PX.rect(x, 6, d.plinthY + 2, d.w - 12, 6, P.body);
      PX.rect(x, 2, d.plinthY + 8, d.w - 4, 3, P.top);
      PX.rect(x, 2, d.plinthY + 11, d.w - 4, d.h - d.plinthY - 12, P.body);
      PX.rect(x, 2, d.plinthY + 12, d.w - 4, 1, P.trim);
      PX.rect(x, 0, d.h - 2, d.w, 2, PX.shade(P.body, -0.5));
      // emblem
      PX.rect(x, d.w / 2 - 2, d.plinthY + 4, 4, 2, P.trim);
      PX.rect(x, d.w / 2 - 1, d.plinthY + 3, 2, 4, P.trim);
      PX.rect(x, d.w / 2 - 3, d.plinthY + 14, 6, 2, P.trim);
    } else {
      PX.rect(x, 3, d.plinthY, d.w - 6, 3, P.top);
      PX.rect(x, 3, d.plinthY + 3, d.w - 6, d.h - d.plinthY - 4, P.body);
      PX.rect(x, 3, d.plinthY + 4, d.w - 6, 1, P.trim);
      PX.rect(x, 2, d.h - 2, d.w - 4, 2, PX.shade(P.body, -0.5));
      if (size === 'side') PX.rect(x, d.w / 2 - 2, d.plinthY + 6, 4, 2, P.trim);
    }
    // easel legs behind the frame bottom
    PX.rect(x, fx + 4, fy + fh - 1, 2, 2, PX.shade(frameCol, -0.5));
    PX.rect(x, fx + fw - 6, fy + fh - 1, 2, 2, PX.shade(frameCol, -0.5));
    // frame
    PX.rect(x, fx, fy, fw, fh, PX.shade(frameCol, -0.45));
    PX.rect(x, fx + 1, fy, fw - 2, fh - 1, frameCol);
    PX.rect(x, fx + 1, fy, fw - 2, 1, PX.shade(frameCol, 0.35));
    PX.rect(x, tx - 1, ty - 1, tw + 2, th + 2, PX.shade(frameCol, -0.55));
    x.drawImage(thumbCanvas, tx, ty);
    return c;
  }

  // Draws the source image into a tiny canvas ("pixel version" for the game).
  function thumbnail(img, w, h, fallbackColor, label) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    if (img) {
      x.imageSmoothingEnabled = true;
      x.imageSmoothingQuality = 'high';
      const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      const s = Math.max(w / iw, h / ih);
      const dw = iw * s, dh = ih * s;
      try {
        x.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
        // posterize slightly so it reads as pixel art
        const id = x.getImageData(0, 0, w, h);
        for (let i = 0; i < id.data.length; i += 4) {
          for (let k = 0; k < 3; k++) id.data[i + k] = Math.round(id.data[i + k] / 24) * 24;
          id.data[i + 3] = 255;
        }
        x.putImageData(id, 0, 0);
        return c;
      } catch (e) { /* fall through to placeholder */ }
    }
    // "image coming soon": a quiet little landscape icon instead of a picture
    x.fillStyle = '#e9e0cc'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#ddd2ba';
    for (let i = -h; i < w; i += 4) for (let j = 0; j < h; j++) if (i + j >= 0 && i + j < w) x.fillRect(i + j, j, 1, 1);
    const cx = Math.floor(w / 2), cy = Math.floor(h / 2);
    x.fillStyle = '#b8ab90';
    x.fillRect(cx - 6, cy - 4, 12, 9);
    x.fillStyle = '#e9e0cc'; x.fillRect(cx - 5, cy - 3, 10, 7);
    x.fillStyle = '#b8ab90';
    x.fillRect(cx + 2, cy - 2, 2, 2);
    for (let i = 0; i < 4; i++) x.fillRect(cx - 4 + i, cy + 3 - i, 1, i + 1), x.fillRect(cx + 3 - i, cy + 3 - i, 1, i + 1);
    return c;
  }

  function loadImage(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => { console.warn('Could not load image: ' + src); resolve(null); };
      img.src = src;
    });
  }

  // ---- Register everything with Phaser ----
  function addCanvas(scene, key, c) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    return scene.textures.addCanvas(key, c);
  }

  function registerAll(scene) {
    const sheet = playerSheet();
    const tex = addCanvas(scene, 'player', sheet.canvas);
    for (let i = 0; i < sheet.count; i++) tex.add(i, 0, i * 16, 0, 16, 16);
    const a = scene.anims;
    const fr = (list) => list.map((f) => ({ key: 'player', frame: f }));
    a.create({ key: 'walk-down', frames: fr([1, 0, 2, 0]), frameRate: 8, repeat: -1 });
    a.create({ key: 'walk-up', frames: fr([4, 3, 5, 3]), frameRate: 8, repeat: -1 });
    a.create({ key: 'walk-left', frames: fr([7, 6]), frameRate: 6, repeat: -1 });
    a.create({ key: 'walk-right', frames: fr([9, 8]), frameRate: 6, repeat: -1 });

    addCanvas(scene, 'warrior', PX.fromStrings(WARRIOR, WARRIOR_PAL));
    addCanvas(scene, 'ding', PX.fromStrings(DING, DING_PAL));
    addCanvas(scene, 'lantern', PX.fromStrings(LANTERN, LANTERN_RED));
    addCanvas(scene, 'lantern-pale', PX.fromStrings(LANTERN, LANTERN_PALE));
    addCanvas(scene, 'ebubble', PX.fromStrings(EBUBBLE, { k: '#1a1a1a', w: '#ffffff' }));
    addCanvas(scene, 'banner', banner());
    addCanvas(scene, 'standard', standardPole());
    addCanvas(scene, 'drum', drum());
    addCanvas(scene, 'scroll', scroll());
    addCanvas(scene, 'cloud', cloud());
    addCanvas(scene, 'rock', rock());
    addCanvas(scene, 'mist', mist());
    addCanvas(scene, 'glow-warm', glow('rgba(255,190,110,A)'));
    addCanvas(scene, 'glow-teal', glow('rgba(140,255,220,A)'));
    addCanvas(scene, 'glow-gold', glow('rgba(255,225,140,A)'));
    addCanvas(scene, 'pole-lantern', poleLantern());
    addCanvas(scene, 'plant', plant());
    addCanvas(scene, 'bench', bench());
    addCanvas(scene, 'tree', tree());
    addCanvas(scene, 'signpost', signpost());
    addCanvas(scene, 'pavilion', pavilion());
    addCanvas(scene, 'willow', willow());
    addCanvas(scene, 'stone-lantern', stoneLantern());
    addCanvas(scene, 'bamboo', bamboo());
    addCanvas(scene, 'plum', plumTree());
    addCanvas(scene, 'lectern', lectern());
    addCanvas(scene, 'candle', candle());
    addCanvas(scene, 'mote', mote());
    addCanvas(scene, 'shadow', shadow());
    addCanvas(scene, 'exit-sign', exitSign());
    addCanvas(scene, 'heart', PX.fromStrings(HEART, { k: '#3a0a10', r: '#e0304a', w: '#ffb0c0' }));
    for (const theme of Object.keys(CHARACTERS)) addCanvas(scene, 'char-' + theme, character(theme));
    const catSheet = PX.canvas(80, 17);
    for (let i = 0; i < 4; i++) catSheet.getContext('2d').drawImage(cat(i), i * 20, 0);
    const ct = addCanvas(scene, 'cat', catSheet);
    for (let i = 0; i < 4; i++) ct.add(i, 0, i * 20, 0, 20, 17);
    a.create({ key: 'cat-idle', frames: [0, 0, 1, 2, 1, 0, 0, 0].map((f) => ({ key: 'cat', frame: f })), frameRate: 5, repeat: -1 });
  }

  function portraitURL(theme) { return portrait(theme).toDataURL(); }

  return { T, registerAll, addCanvas, display, DISPLAY, thumbnail, loadImage, board, plaque, doorSign, portraitURL, characterKey: (t) => 'char-' + (CHARACTERS[t] ? t : 'qin'), isGhost:(t) => !!(CHARACTERS[t] && CHARACTERS[t].ghost) };
})();
