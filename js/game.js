// Phaser scenes: loading, then one "World" scene that is rebuilt for each room.
const T = 16;
const ZOOM = 3;
const VIEW_W = 21 * T * ZOOM; // 1008 px: an exhibit room is exactly as wide as the screen
const VIEW_H = 12 * T * ZOOM; // 576 px
const SPEED = 82;             // walking speed, pixels per second

const Game = {
  data: null,
  thumbs: {},
  visited: new Set(JSON.parse(sessionStorage.getItem('ealc-visited') || '[]')),
  markVisited(id) {
    this.visited.add(id);
    sessionStorage.setItem('ealc-visited', JSON.stringify([...this.visited]));
  },
  visitedCount() {
    return this.data.rooms.filter((r) => this.visited.has(r.id)).length;
  },
  // characters talked to, saved between visits
  talked: (() => {
    try { return new Set(JSON.parse(localStorage.getItem('ealc145-talked') || '[]')); } catch (e) { return new Set(); }
  })(),
  markTalked(roomId) {
    this.talked.add(roomId);
    try { localStorage.setItem('ealc145-talked', JSON.stringify([...this.talked])); } catch (e) { /* private mode etc. */ }
    UI.updateTasks(this.talked);
  },
  allTalked() {
    const rooms = this.data.rooms.filter((r) => r.character);
    return rooms.length > 0 && rooms.every((r) => this.talked.has(r.id));
  },
  missingImages: new Set(),
};

class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }
  create() {
    this.add.text(VIEW_W / 2, VIEW_H / 2, 'Loading the museum…', { fontFamily: 'monospace', fontSize: '20px', color: '#e8dcc0' }).setOrigin(0.5);
    this.boot().catch((err) => { console.error(err); UI.fatal(err.message || String(err)); });
  }
  async boot() {
    const data = await Common.loadData();
    Game.data = data;
    UI.init(data);
    try { await document.fonts.load('8px "Press Start 2P"'); } catch (e) { /* fall back to monospace */ }
    Sprites.registerAll(this);
    // load every artwork once and make its small "pixel" thumbnails
    await Promise.all(data.artworks.map(async (a) => {
      const im = await Sprites.loadImage(a.image);
      if (!im) Game.missingImages.add(a.id);
      const room = data.rooms.find((r) => r.id === a.room);
      const col = room ? getTheme(room.theme).accent : '#666666';
      Game.thumbs[a.id] = {};
      for (const [size, d] of Object.entries(Sprites.DISPLAY)) {
        Game.thumbs[a.id][size] = Sprites.thumbnail(im, d.thumb[2], d.thumb[3], col);
      }
    }));
    UI.setMissingImages(Game.missingImages);
    UI.updateTasks(Game.talked);
    const params = new URLSearchParams(location.search);
    const start = params.get('room') || 'outside';
    const begin = () => this.scene.start('world', { roomId: start, spawn: 'default' });
    if (start === 'outside' && !params.get('room')) TitleScreen.show(begin); else begin();
  }
}

class WorldScene extends Phaser.Scene {
  constructor() { super('world'); }

  init(d) {
    this.roomId = d.roomId || 'outside';
    this.spawnName = d.spawn || 'default';
    this.transitioning = false;
  }

  create() {
    const data = Game.data;
    const room = this.room = Rooms.build(this.roomId, data);
    const theme = room.theme;
    this.cameras.main.setBackgroundColor(theme.bg);

    const bgKey = 'bg_' + room.id;
    if (!this.textures.exists(bgKey)) this.textures.addCanvas(bgKey, Render.background(room));
    this.add.image(0, 0, bgKey).setOrigin(0, 0).setDepth(-10000);

    this.objects = [];
    this.tagged = {};
    room.objects.forEach((o) => this.spawnObject(o, room));

    // player
    const sp = room.spawns[this.spawnName] || room.spawns.default || { x: room.W * T / 2, y: room.H * T / 2, dir: 'down' };
    this.shadow = this.add.image(sp.x, sp.y, 'shadow').setOrigin(0.5, 0.6);
    this.player = this.add.sprite(sp.x, sp.y + 1, 'player', 0).setOrigin(0.5, 1);
    this.pos = { x: sp.x, y: sp.y };
    this.facing = sp.dir || 'down';
    this.setIdleFrame();

    this.bubble = this.add.image(0, 0, 'ebubble').setOrigin(0.5, 1).setDepth(30000).setVisible(false);
    this.bubbleBob = 0;

    // camera
    const cam = this.cameras.main;
    cam.setZoom(ZOOM);
    const vw = VIEW_W / ZOOM, vh = VIEW_H / ZOOM;
    const rw = room.W * T, rh = room.H * T;
    cam.setBounds(rw < vw ? (rw - vw) / 2 : 0, rh < vh ? (rh - vh) / 2 : 0, Math.max(rw, vw), Math.max(rh, vh));
    cam.startFollow(this.player, true, 0.18, 0.18, 0, 8);
    cam.setRoundPixels(true);
    cam.fadeIn(260, 0, 0, 0);

    // input
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = this.input.keyboard.addKeys({
      up: K.UP, down: K.DOWN, left: K.LEFT, right: K.RIGHT,
      w: K.W, a: K.A, s: K.S, d: K.D, e: K.E, space: K.SPACE, enter: K.ENTER,
    });
    const onOpen = () => { this.input.keyboard.enabled = false; this.input.keyboard.disableGlobalCapture(); };
    const onClose = () => {
      Game.inputCooldownUntil = this.game.loop.time + 250; // the key that closed a panel shouldn't reopen it
      this.input.keyboard.enabled = true; this.input.keyboard.enableGlobalCapture(); this.input.keyboard.resetKeys();
    };
    if (!Game._uiHooked) { Game._uiHooked = true; UI.onOpen(() => Game.scene && Game.scene._onOpen()); UI.onClose(() => Game.scene && Game.scene._onClose()); }
    this._onOpen = onOpen; this._onClose = onClose;
    Game.scene = this;

    // enter room
    UI.setRoomLabel(room.name);
    UI.setPrompt(null);
    const first = !Game.visited.has(room.id);
    Game.markVisited(room.id);
    if (first && room.intro && room.intro.text) UI.toast(room.intro.title, room.intro.text, 5200);
    if (room.onEnter === 'finale') {
      this.time.delayedCall(1400, () => { this.cameras.main.fadeOut(400, 0, 0, 0); });
      this.time.delayedCall(1800, () => { window.location.href = 'bibliography.html'; });
    }
    if (this.tagged['exit-sign'] && Game.allTalked()) this.pulseExit();
    this.minimapTimer = 0;
    this.ignoreDoorsUntilClear = true;
  }

  spawnObject(o, room) {
    let obj = null;
    switch (o.type) {
      case 'image':
        obj = this.add.image(o.x, o.y, o.key).setOrigin(o.ox ?? 0.5, o.oy ?? 1);
        obj.setDepth(o.depth ?? o.y);
        break;
      case 'canvas':
        if (!this.textures.exists(o.key)) this.textures.addCanvas(o.key, o.make());
        obj = this.add.image(o.x, o.y, o.key).setOrigin(o.ox ?? 0.5, o.oy ?? 1).setDepth(o.depth ?? o.y);
        break;
      case 'display': {
        const key = 'disp_' + o.artId + '_' + o.size;
        if (!this.textures.exists(key)) {
          const thumbs = Game.thumbs[o.artId] || {};
          const d = Sprites.DISPLAY[o.size];
          const thumb = thumbs[o.size] || Sprites.thumbnail(null, d.thumb[2], d.thumb[3], room.theme.accent);
          this.textures.addCanvas(key, Sprites.display(thumb, room.theme, o.size, o.comingSoon));
        }
        obj = this.add.image(o.x, o.y, key).setOrigin(0, 0).setDepth(o.depth);
        break;
      }
      case 'character': {
        obj = this.add.image(o.x, o.y, o.key).setOrigin(0.4, 1).setDepth(o.y);
        if (o.ghost) {
          obj.setAlpha(0.72).setDepth(10005);
          const glow = this.add.image(o.x, o.y - 12, 'glow-teal').setScale(0.9).setBlendMode(Phaser.BlendModes.ADD).setDepth(10004);
          this.tweens.add({ targets: [obj, glow], y: '-=4', duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
          this.tweens.add({ targets: obj, alpha: { from: 0.55, to: 0.8 }, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        } else {
          this.add.image(o.x, o.y, 'shadow').setOrigin(0.5, 0.6).setDepth(o.y - 1);
        }
        break;
      }
      case 'cat':
        this.add.image(o.x, o.y, 'shadow').setOrigin(0.5, 0.6).setDepth(o.y - 1);
        obj = this.add.sprite(o.x, o.y, 'cat', 0).setOrigin(0.45, 1).setDepth(o.y);
        obj.play('cat-idle');
        this.cat = obj;
        break;
      case 'text':
        obj = this.add.text(Math.round(o.x), Math.round(o.y), o.text, {
          fontFamily: '"Press Start 2P", monospace', fontSize: (o.size || 8) + 'px', color: o.color, resolution: ZOOM,
        }).setOrigin(o.ox, o.oy).setDepth(o.depth);
        // keep pixel text on whole pixels so it stays crisp
        obj.x = Math.round(obj.x - obj.width * o.ox) + obj.width * o.ox;
        break;
      case 'darkness':
        obj = this.add.rectangle(0, 0, room.W * T, room.H * T, Phaser.Display.Color.HexStringToColor(room.theme.bg).color, o.alpha)
          .setOrigin(0, 0).setDepth(o.depth);
        break;
      case 'mist':
        for (let i = 0; i < o.count; i++) {
          const m = this.add.image(Phaser.Math.Between(0, room.W * T), Phaser.Math.Between(40, room.H * T), 'mist')
            .setDepth(o.depth).setAlpha(0.5).setScale(Phaser.Math.FloatBetween(1, 1.8));
          this.tweens.add({ targets: m, x: m.x + Phaser.Math.Between(-80, 80), alpha: { from: 0.15, to: 0.55 },
            duration: Phaser.Math.Between(6000, 11000), yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        }
        return;
      case 'petals': {
        // a few peach petals drifting down through the room
        if (!this.textures.exists('petal')) {
          const g = this.make.graphics({ x: 0, y: 0 }, false);
          g.fillStyle(0xf4b6b8, 1).fillRect(1, 0, 2, 1).fillRect(0, 1, 3, 1);
          g.fillStyle(0xe58f96, 1).fillRect(1, 2, 2, 1);
          g.generateTexture('petal', 3, 3);
          g.destroy();
        }
        for (let i = 0; i < o.count; i++) {
          const p = this.add.image(Phaser.Math.Between(8, room.W * T - 8), 30, 'petal').setDepth(o.depth).setAlpha(0);
          const fall = () => {
            p.setPosition(Phaser.Math.Between(8, room.W * T - 8), Phaser.Math.Between(24, 60)).setAlpha(0.9).setAngle(0);
            this.tweens.add({
              targets: p, y: Phaser.Math.Between(room.H * T * 0.5, room.H * T - 8), x: p.x + Phaser.Math.Between(-40, 40),
              angle: Phaser.Math.Between(-180, 180), alpha: 0, duration: Phaser.Math.Between(7000, 12000), ease: 'Sine.in', onComplete: fall,
            });
          };
          this.time.delayedCall(Phaser.Math.Between(0, 9000), fall);
        }
        return;
      }
      case 'koi': {
        // koi wander the pond, only along straight lines that stay over water
        if (!this.textures.exists('koi')) {
          [['koi', 0xf07a2a, 0xffffff], ['koi-w', 0xf4efe6, 0xe0552a]].forEach(([key, body, spot]) => {
            const g = this.make.graphics({ x: 0, y: 0 }, false);
            g.fillStyle(body, 1).fillRect(2, 1, 5, 2).fillRect(3, 0, 3, 1).fillRect(3, 3, 3, 1).fillRect(1, 1, 1, 2);
            g.fillRect(0, 0, 1, 1).fillRect(0, 3, 1, 1);
            g.fillStyle(spot, 1).fillRect(4, 1, 2, 1).fillRect(3, 2, 1, 1);
            g.fillStyle(body, 1).fillRect(7, 1, 1, 2);
            g.generateTexture(key, 8, 4);
            g.destroy();
          });
        }
        const water = new Set(o.tiles.map(([x, y]) => x + ',' + y));
        const wet = (px, py) => water.has(Math.floor(px / T) + ',' + Math.floor(py / T));
        const pick = (fx, fy) => {
          for (let k = 0; k < 24; k++) {
            const [tx, ty] = Phaser.Utils.Array.GetRandom(o.tiles);
            const nx = tx * T + Phaser.Math.Between(3, 13), ny = ty * T + Phaser.Math.Between(4, 13);
            const d = Math.hypot(nx - fx, ny - fy);
            if (d < 14 || d > 72) continue;
            let ok = true;
            for (let s = 1; s <= 10 && ok; s++) ok = wet(fx + (nx - fx) * s / 10, fy + (ny - fy) * s / 10);
            if (ok) return [nx, ny, d];
          }
          return null;
        };
        for (let i = 0; i < o.count; i++) {
          const [tx, ty] = Phaser.Utils.Array.GetRandom(o.tiles);
          const f = this.add.image(tx * T + 8, ty * T + 8, i % 3 === 2 ? 'koi-w' : 'koi').setDepth(o.depth).setAlpha(0.9);
          const swim = () => {
            const t = pick(f.x, f.y);
            if (!t) { this.time.delayedCall(400, swim); return; }
            const turn = Phaser.Math.Angle.Wrap(Math.atan2(t[1] - f.y, t[0] - f.x) - f.rotation);
            this.tweens.add({ targets: f, rotation: f.rotation + turn, duration: 350, ease: 'Sine.out' });
            this.tweens.add({ targets: f, x: t[0], y: t[1], duration: t[2] / Phaser.Math.Between(8, 16) * 1000, ease: 'Sine.inOut',
              onComplete: () => this.time.delayedCall(Phaser.Math.Between(150, 1600), swim) });
          };
          this.time.delayedCall(Phaser.Math.Between(0, 1500), swim);
        }
        return;
      }
      case 'motes':
        for (let i = 0; i < o.count; i++) {
          const m = this.add.image(Phaser.Math.Between(16, room.W * T - 16), Phaser.Math.Between(48, room.H * T - 16), 'mote')
            .setDepth(o.depth).setBlendMode(Phaser.BlendModes.ADD);
          this.tweens.add({ targets: m, x: m.x + Phaser.Math.Between(-24, 24), y: m.y + Phaser.Math.Between(-20, 20),
            alpha: { from: 0, to: 0.9 }, duration: Phaser.Math.Between(2000, 4200), yoyo: true, repeat: -1,
            delay: Phaser.Math.Between(0, 3000), ease: 'Sine.inOut' });
        }
        return;
    }
    if (!obj) return;
    if (o.alpha !== undefined) obj.setAlpha(o.alpha);
    if (o.scale) obj.setScale(o.scale);
    if (o.blend === 'ADD') obj.setBlendMode(Phaser.BlendModes.ADD);
    if (o.tween === 'drift') this.tweens.add({ targets: obj, x: obj.x + Phaser.Math.Between(10, 22) * (Math.random() < 0.5 ? -1 : 1), duration: Phaser.Math.Between(3500, 6500), yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    if (o.tween === 'pulse') this.tweens.add({ targets: obj, alpha: { from: 0.55, to: 1 }, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    if (o.tween === 'flicker') this.tweens.add({ targets: obj, alpha: { from: 0.6, to: 1 }, scale: { from: 0.95, to: 1.08 }, duration: Phaser.Math.Between(500, 900), yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    if (o.tween === 'sway') this.tweens.add({ targets: obj, angle: { from: -4, to: 4 }, duration: Phaser.Math.Between(1600, 2200), yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    if (o.tag) this.tagged[o.tag] = obj;
    this.objects.push(obj);
  }

  pulseExit() {
    const s = this.tagged['exit-sign'];
    if (!s || this.exitPulsing) return;
    this.exitPulsing = true;
    const glow = this.add.image(s.x, s.y - 6, 'glow-gold').setScale(1.4).setBlendMode(Phaser.BlendModes.ADD).setDepth(18999);
    this.tweens.add({ targets: s, alpha: { from: 1, to: 0.55 }, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.tweens.add({ targets: glow, alpha: { from: 0.3, to: 1 }, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  petCat() {
    const cat = this.cat;
    if (!cat || this.catBusy) return;
    const c = Game.data.lobby.cat;
    this.catBusy = true;
    cat.stop(); cat.setFrame(3);
    this.tweens.add({ targets: cat, y: cat.y - 4, duration: 140, yoyo: true, repeat: 2, ease: 'Quad.out' });
    const heart = this.add.image(cat.x + 1, cat.y - 18, 'heart').setDepth(30001);
    this.tweens.add({ targets: heart, y: heart.y - 16, alpha: { from: 1, to: 0 }, duration: 1500, ease: 'Sine.out', onComplete: () => heart.destroy() });
    let bubble = null;
    if (c.bubble) {
      const txt = this.add.text(0, 0, Common.plain(c.bubble), { fontFamily: '"Press Start 2P", monospace', fontSize: '8px', color: '#24161f', resolution: ZOOM }).setOrigin(0.5);
      const w = Math.ceil(txt.width) + 8, h = 14;
      const bx = Math.round(cat.x + 14), by = Math.round(cat.y - 30);
      const g = this.add.graphics().setDepth(30000);
      g.fillStyle(0x24161f).fillRect(bx - w / 2 - 1, by - h / 2 - 1, w + 2, h + 2);
      g.fillStyle(0xffffff).fillRect(bx - w / 2, by - h / 2, w, h);
      g.fillStyle(0xffffff).fillRect(bx - w / 2 + 3, by + h / 2, 3, 2);
      g.fillStyle(0x24161f).fillRect(bx - w / 2 + 2, by + h / 2 + 1, 1, 2);
      txt.setPosition(bx, by + 1).setDepth(30001);
      bubble = [g, txt];
    }
    if (c.text) UI.toast('', Common.plain(c.text), 3200);
    this.time.delayedCall(1900, () => {
      if (bubble) bubble.forEach((b) => b.destroy());
      cat.play('cat-idle');
      this.catBusy = false;
    });
  }

  // --------------------------------------------------------------- movement
  blocked(x, y) {
    // player's feet hitbox: 8px wide, 5px tall
    const pts = [[x - 4, y - 5], [x + 3, y - 5], [x - 4, y - 1], [x + 3, y - 1]];
    return pts.some(([px, py]) => this.room.isSolid(Math.floor(px / T), Math.floor(py / T)));
  }

  setIdleFrame() {
    this.player.anims.stop();
    this.player.setFrame({ down: 0, up: 3, left: 6, right: 8 }[this.facing]);
  }

  update(time, dtMs) {
    if (this.transitioning) return;
    const dt = Math.min(dtMs, 50) / 1000;
    const locked = UI.isOpen();
    const k = this.keys, t = UI.touch;
    let ix = 0, iy = 0;
    if (!locked) {
      if (k.left.isDown || k.a.isDown || t.left) ix -= 1;
      if (k.right.isDown || k.d.isDown || t.right) ix += 1;
      if (k.up.isDown || k.w.isDown || t.up) iy -= 1;
      if (k.down.isDown || k.s.isDown || t.down) iy += 1;
    }
    const moving = ix !== 0 || iy !== 0;
    if (moving) {
      const len = Math.hypot(ix, iy);
      const vx = (ix / len) * SPEED * dt, vy = (iy / len) * SPEED * dt;
      const nx = this.pos.x + vx;
      if (!this.blocked(nx, this.pos.y)) this.pos.x = nx;
      const ny = this.pos.y + vy;
      if (!this.blocked(this.pos.x, ny)) this.pos.y = ny;
      const hDir = ix < 0 ? 'left' : 'right', vDir = iy < 0 ? 'up' : 'down';
      if (ix && iy) { if (this.facing !== hDir && this.facing !== vDir) this.facing = hDir; }
      else this.facing = ix ? hDir : vDir;
      this.player.anims.play('walk-' + this.facing, true);
    } else if (this.player.anims.isPlaying) {
      this.setIdleFrame();
    }
    this.player.setPosition(Math.round(this.pos.x), Math.round(this.pos.y) + 1);
    this.player.setDepth(this.pos.y);
    this.shadow.setPosition(Math.round(this.pos.x), Math.round(this.pos.y)).setDepth(this.pos.y - 0.5);

    // doors
    let nearDoor = null, inDoor = null;
    for (const d of this.room.doors) {
      const inside = this.pos.x >= d.x && this.pos.x <= d.x + d.w && this.pos.y >= d.y && this.pos.y <= d.y + d.h;
      if (inside) inDoor = d;
      if (distToRect(this.pos.x, this.pos.y, d) < 22) nearDoor = d;
    }
    if (this.ignoreDoorsUntilClear) { if (!inDoor) this.ignoreDoorsUntilClear = false; }
    else if (inDoor) { this.go(inDoor.to, inDoor.spawn); return; }

    // interactables
    let target = null, best = 1e9;
    for (const it of this.room.interactables) {
      const dd = distToRect(this.pos.x, this.pos.y - 3, it);
      const score = dd - (it.priority || 0) * 8; // characters win over a nearby artwork
      if (dd <= it.reach && score < best) { best = score; target = it; }
    }
    if (target && !locked) {
      UI.setPrompt(target.label, true, target.raw);
      this.bubbleBob += dt * 5;
      this.bubble.setVisible(true).setPosition(Math.round(target.x + target.w / 2), Math.round(target.y - 2 + Math.sin(this.bubbleBob) * 1.5));
    } else {
      this.bubble.setVisible(false);
      if (!locked) UI.setPrompt(nearDoor ? (typeof nearDoor.label === 'function' ? nearDoor.label() : nearDoor.label) : null, false);
      else UI.setPrompt(null);
    }

    const justE = Phaser.Input.Keyboard.JustDown(k.e), justS = Phaser.Input.Keyboard.JustDown(k.space), justN = Phaser.Input.Keyboard.JustDown(k.enter);
    const pressed = !locked && (justE || justS || justN);
    const tapped = UI.consumeAction();
    const cooling = time < (Game.inputCooldownUntil || 0);
    if ((pressed || (tapped && !locked)) && target && !cooling) this.activate(target);

    this.minimapTimer -= dtMs;
    if (this.minimapTimer <= 0) {
      this.minimapTimer = 120;
      UI.drawMinimap(this.room.id, this.pos.x / (this.room.W * T), this.pos.y / (this.room.H * T), Game.visited);
    }
  }

  activate(it) {
    const a = it.action;
    this.setIdleFrame();
    if (a.type === 'art') UI.openArtwork(a.id);
    else if (a.type === 'info') UI.openInfo(a.title, a.html, this.room.theme.accent);
    else if (a.type === 'bib') window.location.href = 'bibliography.html';
    else if (a.type === 'cat') this.petCat();
    else if (a.type === 'talk') {
      const r = Game.data.rooms.find((rr) => rr.id === a.roomId);
      if (!r || !r.character) return;
      UI.openDialogue({
        name: r.character.name,
        portrait: Sprites.portraitURL(r.theme),
        ghost: Sprites.isGhost(r.theme),
        lines: (r.character.lines || []).map(Common.plain),
        accent: this.room.theme.accent,
        onClose: () => Game.markTalked(r.id),
      });
    }
  }

  go(to, spawn) {
    this.transitioning = true;
    UI.setPrompt(null);
    this.setIdleFrame();
    this.cameras.main.fadeOut(220, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart({ roomId: to, spawn }));
  }
}

function distToRect(px, py, r) {
  const dx = Math.max(r.x - px, 0, px - (r.x + r.w));
  const dy = Math.max(r.y - py, 0, py - (r.y + r.h));
  return Math.hypot(dx, dy);
}

// Title screen (HTML) shown before the first visit.
const TitleScreen = {
  show(onStart) {
    const el = document.getElementById('title-screen');
    const g = Game.data.gallery;
    el.querySelector('.ts-title').textContent = g.title;
    el.querySelector('.ts-course').textContent = g.course || '';
    el.classList.remove('hidden');
    let started = false;
    const start = (e) => {
      if (started) return;
      if (e && e.type === 'keydown' && !['Enter', ' ', 'e', 'E'].includes(e.key)) return;
      started = true;
      el.classList.add('hidden');
      window.removeEventListener('keydown', start);
      onStart();
    };
    el.querySelector('button').addEventListener('click', start);
    window.addEventListener('keydown', start);
    el.querySelector('button').focus();
  },
};

window.addEventListener('load', () => {
  Game.phaser = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: VIEW_W,
    height: VIEW_H,
    backgroundColor: '#0b0908',
    pixelArt: true,
    roundPixels: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [BootScene, WorldScene],
  });
});
