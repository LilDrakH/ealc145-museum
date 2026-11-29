// Shared helpers used by both the game (index.html) and the bibliography page.
const Common = (() => {
  const DATA_URL = 'data/exhibits.json';

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  // Tiny formatting language for exhibits.json text fields:
  //   *italic*   -> <em>italic</em>   (use for titles of books/films in citations)
  //   blank line -> new paragraph
  function fmt(s) {
    return esc(s)
      .replace(/https?:\/\/[^\s<]+?(?=[.,;:)]?(\s|$|<))/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`)
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/\n\s*\n/g, '</p><p>')
      .replace(/\n/g, '<br>');
  }

  // Plain text version (no markup) for places like the game canvas.
  function plain(s) {
    return String(s ?? '').replace(/\*(.+?)\*/g, '$1');
  }

  async function loadData() {
    if (location.protocol === 'file:') {
      throw new Error(
        'This site has to be opened through a web server, not by double-clicking index.html.\n\n' +
        'In VS Code: install the "Live Server" extension, right-click index.html and choose "Open with Live Server".\n' +
        'Or run serve.ps1 (see README.md).'
      );
    }
    let res;
    try {
      res = await fetch(DATA_URL, { cache: 'no-cache' });
    } catch (e) {
      throw new Error('Could not load ' + DATA_URL + ': ' + e.message);
    }
    if (!res.ok) throw new Error('Could not load ' + DATA_URL + ' (HTTP ' + res.status + ').');
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      throw new Error(
        'There is a typo in data/exhibits.json, so it could not be read.\n\n' + e.message +
        '\n\nCommon causes: a missing comma between entries, a comma after the last entry, ' +
        'or a " quote mark inside text (write it as \\" instead).'
      );
    }
    normalize(data);
    validate(data);
    return data;
  }

  // Accept a couple of equivalent shapes for exhibits.json so the game code can rely on one.
  function normalize(data) {
    data.gallery = data.gallery || {};
    data.rooms = data.rooms || [];
    data.artworks = data.artworks || [];
    // works listed inside a room ("works": [...]) are moved into the shared artworks list
    data.rooms.forEach((r) => {
      (r.works || []).forEach((w) => data.artworks.push(Object.assign({ room: r.id }, w)));
    });
    data.artworks.forEach((a) => {
      if (a.creatorDate === undefined) a.creatorDate = [a.creator, a.date].filter(Boolean).join(', ');
      a.comingSoon = String(a.status || '').toLowerCase() === 'planned release';
    });
    // lobby text: "lobby": {...} if present, otherwise older field names
    const lobby = data.lobby || {};
    data.lobby = {
      entranceSign: lobby.entranceSign || data.gallery.title || '',
      welcomePlacard: lobby.welcomePlacard || data.gallery.welcome || '',
      cat: lobby.cat || data.lobbyCat || null,
    };
    data.taskWindow = data.taskWindow || {};
    data.bibliography = data.bibliography || [];
  }

  // The work on the big pedestal: "centerpiece": true, or else the room's first original.
  function centerpieceOf(data, roomId) {
    const arts = data.artworks.filter((a) => a.room === roomId);
    return arts.find((a) => a.centerpiece) || arts.find((a) => a.role === 'original') || arts[0] || null;
  }

  function validate(data) {
    const problems = [];
    if (!Array.isArray(data.rooms)) problems.push('"rooms" must be a list.');
    if (!Array.isArray(data.artworks)) problems.push('"artworks" must be a list.');
    if (problems.length) throw new Error('data/exhibits.json: ' + problems.join(' '));
    const roomIds = new Set(data.rooms.map((r) => r.id));
    const seen = new Set();
    data.artworks.forEach((a, i) => {
      const where = `artwork #${i + 1} ("${a.id || 'no id'}")`;
      if (!a.id) problems.push(`${where} has no "id".`);
      if (seen.has(a.id)) problems.push(`${where}: the id "${a.id}" is used twice.`);
      seen.add(a.id);
      if (!roomIds.has(a.room)) problems.push(`${where}: room "${a.room}" does not match any room id (${[...roomIds].join(', ')}).`);
      if (a.role !== 'original' && a.role !== 'modern') problems.push(`${where}: role must be "original" or "modern".`);
    });
    data.rooms.forEach((r) => {
      const n = data.artworks.filter((a) => a.room === r.id && a.centerpiece).length;
      if (n > 1) problems.push(`room "${r.id}" has ${n} works marked "centerpiece": true (only the first is used).`);
    });
    if (problems.length) {
      console.warn('exhibits.json problems:\n' + problems.join('\n'));
      data._problems = problems;
    }
  }

  return { esc, fmt, plain, loadData, centerpieceOf };
})();
