// HTML overlay: artwork placards, branching diagram, HUD (room label, prompt, mini-map), touch controls.
const UI = (() => {
  let data = null;
  let byId = {}, roomsById = {};
  let isOpenFlag = false;      // placard overlay
  let dlg = null;              // active dialogue state
  let wasLocked = false;
  let missing = new Set();
  const listeners = { open: [], close: [] };
  function syncLock() {
    const now = isOpenFlag || !!dlg;
    if (now !== wasLocked) { wasLocked = now; (now ? listeners.open : listeners.close).forEach((f) => f()); }
  }
  const $ = (s) => document.querySelector(s);
  const touch = { up: false, down: false, left: false, right: false, action: false };
  const isTouch = ('ontouchstart' in window) || window.matchMedia('(pointer: coarse)').matches;

  function init(d) {
    data = d;
    byId = {}; roomsById = {};
    d.artworks.forEach((a) => { byId[a.id] = a; });
    d.rooms.forEach((r) => { roomsById[r.id] = r; });

    $('#overlay').addEventListener('click', (e) => { if (e.target.id === 'overlay') close(); });
    $('#overlay .close').addEventListener('click', close);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isOpenFlag) { e.preventDefault(); close(); return; }
      if (dlg) {
        if (e.key === 'Escape') { e.preventDefault(); endDialogue(); }
        else if (['e', 'E', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); if (!e.repeat) advanceDialogue(); }
        return;
      }
      if ((e.key === 't' || e.key === 'T') && !isOpenFlag && !e.repeat) toggleTasks();
    });
    $('#dialogue').addEventListener('click', () => advanceDialogue());
    $('#tasks .tasks-toggle').addEventListener('click', toggleTasks);
    try { if (localStorage.getItem('ealc145-tasks-hidden') === '1') $('#tasks').classList.add('collapsed'); } catch (e) { /* ignore */ }
    buildTasks();
    setupTouch();
    if (d._problems && d._problems.length) {
      warn('Heads up: some entries in data/exhibits.json need fixing (they may not show up):\n• ' + d._problems.join('\n• '));
    }
  }

  // ------------------------------------------------------------ overlay
  function show(html, accent) {
    const ov = $('#overlay');
    const body = $('#overlay .placard-body');
    body.innerHTML = html;
    $('#overlay .placard').style.setProperty('--accent', accent || '#a3202b');
    ov.classList.remove('hidden');
    $('#overlay .placard').scrollTop = 0;
    $('#overlay .placard').focus({ preventScroll: true });
    body.querySelectorAll('[data-open]').forEach((el) => {
      const go = (e) => { e.preventDefault(); openArtwork(el.getAttribute('data-open')); };
      el.addEventListener('click', go);
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') go(e); });
    });
    // video clips load only when the visitor asks for them (never autoplay on open)
    body.querySelectorAll('[data-video]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wrap = document.createElement('div');
        wrap.className = 'video-frame';
        const f = document.createElement('iframe');
        f.src = btn.getAttribute('data-video');
        f.title = 'Video clip';
        f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        f.allowFullscreen = true;
        f.referrerPolicy = 'strict-origin-when-cross-origin';
        wrap.appendChild(f);
        btn.replaceWith(wrap);
      });
    });
    isOpenFlag = true;
    syncLock();
  }

  function close() {
    if (!isOpenFlag) return;
    $('#overlay').classList.add('hidden');
    $('#overlay .placard-body').innerHTML = ''; // stops any playing video
    isOpenFlag = false;
    syncLock();
  }

  function openArtwork(id) {
    const a = byId[id];
    if (!a) return;
    const room = roomsById[a.room] || {};
    const theme = getTheme(room.theme);
    const F = Common.fmt, E = Common.esc;
    const badge = a.relationship || (a.role === 'original' ? 'Original Work' : 'Modern Reimagining');
    const isMissing = missing.has(a.id) || !a.image;
    const html = `
      <div class="room-tag">${F(room.name || '')}</div>
      <div class="placard-grid">
        <figure class="art-frame ${isMissing ? 'missing' : ''}">
          ${a.comingSoon ? '<div class="soon-ribbon pixel">Coming soon</div>' : ''}
          <a href="${E(a.image)}" target="_blank" rel="noopener" title="Open full-size image">
            ${isMissing ? '' : `<img src="${E(a.image)}" alt="${E(a.alt || Common.plain(a.title))}" onerror="this.closest('figure').classList.add('missing')">`}
          </a>
          <div class="missing-note"><span class="pixel">Image coming soon</span></div>
          <figcaption>${a.imageCredit ? `<span class="img-credit">Image: ${F(a.imageCredit)}</span>` : ''}<a href="${E(a.image)}" target="_blank" rel="noopener">Open full-size image ↗</a></figcaption>
        </figure>
        <div class="label">
          <div class="badges">
            <span class="badge ${a.role === 'original' ? 'original' : 'modern'}">${badge}</span>
            ${a.comingSoon ? '<span class="badge soon">Coming soon</span>' : ''}
          </div>
          <h2 class="art-title">${F(a.title)}</h2>
          ${a.creatorDate ? `<p class="creator">${F(a.creatorDate)}</p>` : ''}
          ${a.medium ? `<p class="meta">${F(a.medium)}</p>` : ''}
          ${a.caption ? `<p class="caption">${F(a.caption)}</p>` : ''}
          ${String(a.curatorNote || '').trim() ? `<section class="note">
            <h3>Curator's Note</h3>
            <p>${F(a.curatorNote)}</p>
          </section>` : ''}
          ${videoEmbedURL(a) ? `<section class="video">
            <button type="button" class="watch pixel" data-video="${E(videoEmbedURL(a))}">▶ Watch clip</button>
          </section>` : ''}
          ${a.citation ? `<section class="citation">
            <h4>Citation</h4>
            <p>${F(a.citation)}</p>
          </section>` : ''}
        </div>
      </div>
      ${a.role === 'original' ? diagram(a) : backlink(a)}`;
    show(html, theme.accent);
  }

  // "videoUrl" (YouTube) + optional "videoStart"/"videoEnd" in seconds -> privacy-friendly embed URL
  function videoEmbedURL(a) {
    const url = String(a.videoUrl || '').trim();
    if (!url) return '';
    const m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
    if (!m) return '';
    const q = ['rel=0', 'autoplay=1'];
    if (Number(a.videoStart) > 0) q.push('start=' + Math.floor(a.videoStart));
    if (Number(a.videoEnd) > 0) q.push('end=' + Math.floor(a.videoEnd));
    return `https://www.youtube-nocookie.com/embed/${m[1]}?${q.join('&')}`;
  }

  function backlink(a) {
    const originals = data.artworks.filter((o) => o.room === a.room && o.role === 'original');
    if (!originals.length) return '';
    return `<div class="branch-from">Branches from: ${originals.map((o) =>
      `<a href="#" data-open="${Common.esc(o.id)}">${Common.fmt(o.title)}</a>`).join(' · ')}
      <span class="hint">(see the family tree at the centerpiece)</span></div>`;
  }

  // Branching diagram: originals in the middle, lines out to each modern version.
  function diagram(current) {
    const arts = data.artworks.filter((x) => x.room === current.room);
    const O = arts.filter((x) => x.role === 'original');
    const M = arts.filter((x) => x.role !== 'original');
    const NW = 150, NH = 104, VW = 720;
    const rowsM = Math.max(1, Math.ceil(M.length / 2));
    const VH = Math.max(O.length * (NH + 16), rowsM * (NH + 24)) + 30;
    const E = Common.esc;
    const node = (a, cx, cy) => {
      const t = Common.plain(a.title);
      const short = t.length > 22 ? t.slice(0, 21) + '…' : t;
      const dRaw = Common.plain(a.date || '').split(/[;(]/)[0].trim();
      const date = dRaw.length > 26 ? dRaw.slice(0, 25) + '…' : dRaw;
      const clip = 'c_' + a.id.replace(/[^a-z0-9]/gi, '');
      return `<g class="node ${a.id === current.id ? 'current' : ''} ${a.role}" data-open="${E(a.id)}" tabindex="0" role="button" aria-label="${E(t)}">
        <clipPath id="${clip}"><rect x="${cx - NW / 2 + 6}" y="${cy - NH / 2 + 6}" width="${NW - 12}" height="${NH - 36}" rx="3"/></clipPath>
        <rect class="box" x="${cx - NW / 2}" y="${cy - NH / 2}" width="${NW}" height="${NH}" rx="6"/>
        ${missing.has(a.id) || !a.image
          ? `<rect class="noimg" x="${cx - NW / 2 + 6}" y="${cy - NH / 2 + 6}" width="${NW - 12}" height="${NH - 36}" rx="3"/>
             <text x="${cx}" y="${cy - NH / 2 + 41}" text-anchor="middle" class="t3">Image coming soon</text>`
          : `<image href="${E(a.image)}" x="${cx - NW / 2 + 6}" y="${cy - NH / 2 + 6}" width="${NW - 12}" height="${NH - 36}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clip})"/>`}
        ${a.comingSoon ? `<rect class="soon" x="${cx + NW / 2 - 62}" y="${cy - NH / 2 - 8}" width="66" height="16" rx="3"/><text x="${cx + NW / 2 - 29}" y="${cy - NH / 2 + 4}" text-anchor="middle" class="t4">Coming soon</text>` : ''}
        <text x="${cx}" y="${cy + NH / 2 - 17}" text-anchor="middle" class="t1">${E(short)}</text>
        <text x="${cx}" y="${cy + NH / 2 - 5}" text-anchor="middle" class="t2">${E(date)}</text>
      </g>`;
    };
    const cx = VW / 2;
    const oy = (i) => VH / 2 + (i - (O.length - 1) / 2) * (NH + 16);
    const mpos = M.map((a, i) => {
      const left = i % 2 === 0, row = Math.floor(i / 2);
      const n = left ? Math.ceil(M.length / 2) : Math.floor(M.length / 2);
      const y = VH / 2 + (row - (n - 1) / 2) * (NH + 24);
      return { a, x: left ? NW / 2 + 10 : VW - NW / 2 - 10, y };
    });
    const root = { x: cx, y: VH / 2 };
    const lines = mpos.map((p) => {
      const sx = p.x < cx ? cx - NW / 2 : cx + NW / 2;
      const ex = p.x < cx ? p.x + NW / 2 : p.x - NW / 2;
      const mx = (sx + ex) / 2;
      return `<path class="branch" d="M${sx},${root.y} C${mx},${root.y} ${mx},${p.y} ${ex},${p.y}"/>`;
    }).join('');
    const olinks = O.length > 1 ? `<line class="trunk" x1="${cx}" y1="${oy(0)}" x2="${cx}" y2="${oy(O.length - 1)}"/>` : '';
    return `<section class="tree">
      <h3>Family tree: how this story branches</h3>
      <p class="hint">The original${O.length > 1 ? 's' : ''} in the middle; later versions branch out. Click any work to open it.</p>
      <svg viewBox="0 0 ${VW} ${VH}" class="tree-svg" role="group" aria-label="Branching diagram">
        ${olinks}${lines}
        ${O.map((a, i) => node(a, cx, oy(i))).join('')}
        ${mpos.map((p) => node(p.a, p.x, p.y)).join('')}
      </svg>
    </section>`;
  }

  function openInfo(title, html, accent) {
    show(`<div class="info"><h2 class="art-title">${Common.fmt(title)}</h2>${html}</div>`, accent);
  }

  // ------------------------------------------------------------ HUD
  function setRoomLabel(name) { $('#room-label').textContent = name; }

  let lastPrompt = null;
  // "Press E to <label>". raw = the label already is the full prompt (e.g. the cat's "Press E to pet").
  function setPrompt(textStr, isAction, raw) {
    const key = textStr ? textStr + (isAction ? '1' : '0') + (raw ? 'r' : '') : null;
    if (key === lastPrompt) return;
    lastPrompt = key;
    const el = $('#prompt');
    if (!textStr) { el.classList.add('hidden'); return; }
    if (isAction && raw) {
      const m = /^(press\s+e)(\s+.*)?$/i.exec(textStr);
      const k = isTouch ? 'Tap A' : (m ? m[1] : 'E');
      el.innerHTML = `<span class="key">${Common.esc(k)}</span>${Common.esc(m ? (m[2] || '') : ' ' + textStr)}`;
    } else if (isAction) {
      el.innerHTML = `<span class="key">${isTouch ? 'Tap A' : 'Press E'}</span> to ${Common.esc(textStr)}`;
    } else {
      el.innerHTML = Common.esc(textStr);
    }
    el.classList.remove('hidden');
  }

  let toastTimer = null;
  function toast(title, body, ms = 4200) {
    const el = $('#toast');
    el.innerHTML = `${title ? `<strong>${Common.esc(title)}</strong>` : ''}${body ? `<span>${Common.esc(body)}</span>` : ''}`;
    el.classList.remove('hidden');
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.classList.remove('show'); el.classList.add('hidden'); }, ms);
  }

  function warn(msg) {
    const el = $('#warning');
    el.textContent = msg;
    el.classList.remove('hidden');
    el.onclick = () => el.classList.add('hidden');
  }

  function fatal(msg) {
    const el = $('#fatal');
    el.querySelector('pre').textContent = msg;
    el.classList.remove('hidden');
  }

  // Mini-map: a schematic of the museum with the current room highlighted.
  function minimapLayout() {
    // same order as the lobby doors: left wall (top to bottom), far wall (left, right), right wall
    const L = { lobby: [34, 18, 64, 38], archive: [106, 40, 20, 13], outside: [50, 63, 32, 13] };
    const slots = [[4, 15, 24, 10], [4, 29, 24, 10], [4, 43, 24, 10], [38, 2, 24, 11], [70, 2, 24, 11], [104, 21, 24, 11]];
    data.rooms.slice(0, slots.length).forEach((r, i) => { L[r.id] = slots[i]; });
    return L;
  }

  // a short corridor from a room box to the lobby box
  function minimapLink(x, b, lob) {
    const cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2;
    if (b[0] + b[2] <= lob[0]) x.fillRect(b[0] + b[2], Math.round(cy) - 1, lob[0] - b[0] - b[2], 2);
    else if (b[0] >= lob[0] + lob[2]) x.fillRect(lob[0] + lob[2], Math.round(cy) - 1, b[0] - lob[0] - lob[2], 2);
    else if (b[1] + b[3] <= lob[1]) x.fillRect(Math.round(cx) - 1, b[1] + b[3], 2, lob[1] - b[1] - b[3]);
    else x.fillRect(Math.round(cx) - 1, lob[1] + lob[3], 2, b[1] - lob[1] - lob[3]);
  }

  function drawMinimap(roomId, fx, fy, visited) {
    const c = $('#minimap');
    if (!c || !data) return;
    const x = c.getContext('2d');
    const L = minimapLayout();
    x.clearRect(0, 0, c.width, c.height);
    x.fillStyle = 'rgba(10,8,6,0.78)';
    x.fillRect(0, 0, c.width, c.height);
    // connectors
    x.fillStyle = '#6b5a44';
    for (const id of Object.keys(L)) if (id !== 'lobby') minimapLink(x, L[id], L.lobby);
    for (const [id, b] of Object.entries(L)) {
      const r = data.rooms.find((rr) => rr.id === id);
      const th = r ? getTheme(r.theme) : (id === 'outside' ? THEMES.outside : id === 'archive' ? THEMES.archive : THEMES.lobby);
      const col = id === 'outside' ? '#5d9c48' : id === 'lobby' ? '#d8ccb4' : th.accent;
      x.fillStyle = id === roomId ? '#fff4c8' : col;
      x.globalAlpha = id === roomId || visited.has(id) ? 1 : 0.55;
      x.fillRect(b[0], b[1], b[2], b[3]);
      x.globalAlpha = 1;
      if (id === roomId) {
        x.strokeStyle = '#f0b832'; x.lineWidth = 2;
        x.strokeRect(b[0] - 1, b[1] - 1, b[2] + 2, b[3] + 2);
        x.fillStyle = '#a3202b';
        const px = b[0] + Math.max(1, Math.min(b[2] - 3, fx * b[2] - 1));
        const py = b[1] + Math.max(1, Math.min(b[3] - 3, fy * b[3] - 1));
        x.fillRect(Math.round(px), Math.round(py), 3, 3);
      } else if (visited.has(id) && r) {
        x.fillStyle = '#ffffff';
        x.fillRect(b[0] + b[2] - 6, b[1] + 3, 1, 2); x.fillRect(b[0] + b[2] - 5, b[1] + 4, 1, 2); x.fillRect(b[0] + b[2] - 4, b[1] + 2, 1, 3);
      }
    }
  }

  // ------------------------------------------------------------ touch
  function setupTouch() {
    const pad = $('#touch');
    if (!isTouch) return;
    pad.classList.remove('hidden');
    pad.querySelectorAll('[data-dir]').forEach((b) => {
      const d = b.getAttribute('data-dir');
      const on = (e) => { e.preventDefault(); touch[d] = true; b.classList.add('on'); };
      const off = (e) => { e.preventDefault(); touch[d] = false; b.classList.remove('on'); };
      b.addEventListener('pointerdown', on);
      b.addEventListener('pointerup', off);
      b.addEventListener('pointerleave', off);
      b.addEventListener('pointercancel', off);
    });
    const a = pad.querySelector('[data-action]');
    a.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (dlg) advanceDialogue(); else if (!isOpenFlag) touch.action = true;
    });
  }

  function consumeAction() { const v = touch.action; touch.action = false; return v; }

  // ------------------------------------------------------------ dialogue
  function openDialogue(opts) {
    if (!opts.lines || !opts.lines.length) { if (opts.onClose) opts.onClose(); return; }
    dlg = Object.assign({ i: 0, shown: 0, timer: null }, opts);
    const box = $('#dialogue');
    box.querySelector('.dlg-name').textContent = opts.name || '';
    const img = box.querySelector('.dlg-portrait img');
    img.src = opts.portrait || '';
    box.querySelector('.dlg-portrait').classList.toggle('ghost', !!opts.ghost);
    box.style.setProperty('--accent', opts.accent || '#a3202b');
    box.classList.remove('hidden');
    $('#prompt').classList.add('hidden'); lastPrompt = null;
    syncLock();
    typeLine();
  }

  function typeLine() {
    const line = dlg.lines[dlg.i];
    const textEl = $('#dialogue .dlg-text');
    $('#dialogue .dlg-more').classList.add('hidden');
    dlg.shown = 0;
    clearInterval(dlg.timer);
    dlg.timer = setInterval(() => {
      dlg.shown += 1;
      textEl.textContent = line.slice(0, dlg.shown);
      if (dlg.shown >= line.length) finishLine();
    }, 28);
  }

  function finishLine() {
    clearInterval(dlg.timer);
    $('#dialogue .dlg-text').textContent = dlg.lines[dlg.i];
    dlg.shown = dlg.lines[dlg.i].length;
    $('#dialogue .dlg-more').classList.remove('hidden');
  }

  function advanceDialogue() {
    if (!dlg) return;
    if (dlg.shown < dlg.lines[dlg.i].length) { finishLine(); return; } // first press: show the whole line
    dlg.i += 1;
    if (dlg.i >= dlg.lines.length) endDialogue(); else typeLine();
  }

  function endDialogue() {
    if (!dlg) return;
    clearInterval(dlg.timer);
    const done = dlg.onClose;
    dlg = null;
    $('#dialogue').classList.add('hidden');
    syncLock();
    if (done) done();
  }

  // ------------------------------------------------------------ task window
  function buildTasks() {
    const tw = data.taskWindow || {};
    const people = data.rooms.filter((r) => r.character);
    $('#tasks .tasks-start').textContent = Common.plain(tw.start || '');
    $('#tasks .tasks-list').innerHTML = people.map((r) =>
      `<li data-room="${Common.esc(r.id)}"><span class="box"></span>${Common.esc(Common.plain(r.character.name))}</li>`).join('');
    $('#tasks .tasks-done').textContent = Common.plain(tw.complete || '');
    $('#tasks').classList.toggle('hidden', !people.length);
  }

  function updateTasks(talked) {
    if (!data) return;
    let all = true;
    $('#tasks .tasks-list').querySelectorAll('li').forEach((li) => {
      const on = talked.has(li.getAttribute('data-room'));
      li.classList.toggle('done', on);
      if (!on) all = false;
    });
    $('#tasks').classList.toggle('complete', all);
  }

  function toggleTasks() {
    const el = $('#tasks');
    el.classList.toggle('collapsed');
    try { localStorage.setItem('ealc145-tasks-hidden', el.classList.contains('collapsed') ? '1' : '0'); } catch (e) { /* ignore */ }
  }

  return {
    init, openArtwork, openInfo, close, isOpen: () => isOpenFlag || !!dlg,
    openDialogue, updateTasks, setMissingImages: (s) => { missing = s; },
    onOpen: (f) => listeners.open.push(f), onClose: (f) => listeners.close.push(f),
    setRoomLabel, setPrompt, toast, warn, fatal, drawMinimap, touch, consumeAction, isTouch,
  };
})();
