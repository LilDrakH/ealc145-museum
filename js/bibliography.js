// Builds the bibliography page from data/exhibits.json -> "bibliography" (shown in the order written there).
(async () => {
  const out = document.getElementById('bib-content');
  let data;
  try {
    data = await Common.loadData();
  } catch (e) {
    out.innerHTML = `<pre class="err">${Common.esc(e.message)}</pre>`;
    return;
  }
  sessionStorage.removeItem('ealc-visited');
  const F = Common.fmt;
  const g = data.gallery || {};
  document.getElementById('bib-course').innerHTML = [g.title ? `<em>${F(g.title)}</em>` : '', F(g.course || '')].filter(Boolean).join('<br>');

  let html = `<ul class="works">${data.bibliography.map((s) => `<li>${F(s)}</li>`).join('')}</ul>`;
  // image credits come from each artwork's "imageCredit", in room order
  const roomName = Object.fromEntries((data.rooms || []).map((r) => [r.id, Common.plain(r.name)]));
  const imgs = (data.artworks || []).filter((a) => a.imageCredit);
  if (imgs.length) {
    html += `<section class="bib-room credits"><h2>Image Credits</h2><ul class="works">${imgs.map((a) =>
      `<li><strong>${F(a.title)}</strong> (${Common.esc(roomName[a.room] || a.room)}): ${F(a.imageCredit)}</li>`).join('')}</ul></section>`;
  }
  const credits = data.credits || [];
  if (credits.length) html += `<section class="bib-room credits"><h2>Credits</h2><ul class="works">${credits.map((s) => `<li>${F(s)}</li>`).join('')}</ul></section>`;
  out.innerHTML = html;
})();
