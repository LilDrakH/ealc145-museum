// Builds the bibliography page from data/exhibits.json.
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
  document.getElementById('bib-title').innerHTML = 'Bibliography';
  document.getElementById('bib-course').innerHTML = `<em>${F(g.title || '')}</em><br>${F(g.course || '')}`;

  // Alphabetical order, ignoring markup and leading quotes.
  const sortKey = (s) => Common.plain(s).replace(/^["“'‘]/, '').toLowerCase();
  const cite = (s) => `<li>${F(s)}</li>`;

  let html = '';
  data.rooms.forEach((r) => {
    const arts = data.artworks.filter((a) => a.room === r.id && a.citation);
    if (!arts.length) return;
    const th = getTheme(r.theme);
    const orig = arts.filter((a) => a.role === 'original');
    const mod = arts.filter((a) => a.role !== 'original');
    html += `<section class="bib-room" style="--accent:${th.accent}">
      <h2>${F(r.name)}</h2>
      ${orig.length ? `<h3>Original works</h3><ul class="works">${orig.map((a) => cite(a.citation)).join('')}</ul>` : ''}
      ${mod.length ? `<h3>Modern reimaginings</h3><ul class="works">${mod.map((a) => cite(a.citation)).join('')}</ul>` : ''}
    </section>`;
  });

  const extra = (data.bibliography || []).slice().sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
  if (extra.length) {
    html += `<section class="bib-room"><h2>Additional sources</h2><ul class="works">${extra.map(cite).join('')}</ul></section>`;
  }
  const credits = data.credits || [];
  if (credits.length) {
    html += `<section class="bib-room credits"><h2>Credits</h2><ul class="works">${credits.map(cite).join('')}</ul></section>`;
  }
  out.innerHTML = html;
})();
