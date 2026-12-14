(() => {
  'use strict';
  const slugs = {pl:'eng.1',bl1:'ger.1',ucl:'uefa.champions',ERE:'ned.1','esp.1':'esp.1','ita.1':'ita.1','fra.1':'fra.1','ksa.1':'ksa.1',uel2026:'uefa.europa',uecl2026:'uefa.europa.conf',bl2:'ger.2'};
  const fixtureView = document.getElementById('fixture-view');
  const tableView = document.getElementById('standings-view');
  const output = document.getElementById('standings-output');
  const info = document.getElementById('standings-info');
  const controls = [...document.querySelectorAll('[data-centre-view]')];
  const refresh = document.getElementById('standings-refresh');
  const cache = new Map();
  let selectedView = 'fixtures';
  let requestId = 0;
  const league = () => document.querySelector('[data-league][aria-pressed="true"]')?.dataset.league || 'pl';
  function element(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function stat(stats, name) {
    const s = (stats || []).find((item) => item.name === name);
    if (!s) return '–';
    if (s.displayValue !== undefined && s.displayValue !== null && s.displayValue !== '') return String(s.displayValue);
    if (s.value !== undefined && s.value !== null && Number.isFinite(Number(s.value))) return String(s.value);
    return '–';
  }
  function draw(data, fetchedAt) {
    output.replaceChildren();
    const groups = (Array.isArray(data.children) ? data.children : []).filter((g) => Array.isArray(g?.standings?.entries) && g.standings.entries.length);
    if (!groups.length) {
      output.append(element('p', 'standings-message', 'No table is available for this competition right now.'));
      info.textContent = 'Source: ESPN. Check again later.';
      return;
    }
    const season = data.season?.displayName || 'Current season';
    info.textContent = `${season} · Retrieved ${new Date(fetchedAt).toLocaleString()} · Source: ESPN. Updates may be delayed. Recent form is not available from this source.`;
    groups.forEach((group) => {
      const block = element('section', 'standings-group');
      if (group.name) block.append(element('h3', 'standings-group-title', group.name));
      const wrap = element('div', 'standings-scroll');
      wrap.tabIndex = 0;
      wrap.setAttribute('role', 'region');
      wrap.setAttribute('aria-label', `${group.name || 'League'} standings, scroll horizontally for more columns`);
      const table = element('table', 'standings-table');
      const caption = element('caption', 'visually-hidden', `${group.name || season} standings`);
      const header = element('thead');
      const headerRow = element('tr');
      [['#','Position'], ['Team','Team'], ['P','Played'], ['W','Wins'], ['D','Draws'], ['L','Losses'], ['GD','Goal difference'], ['Pts','Points']].forEach(([short, long]) => {
        const th = element('th', '', short);
        th.scope = 'col'; th.title = long; th.setAttribute('aria-label', long); headerRow.append(th);
      });
      header.append(headerRow);
      const body = element('tbody');
      group.standings.entries.forEach((entry, index) => {
        const tr = element('tr');
        const team = entry.team?.displayName || entry.team?.name || 'Team TBC';
        [stat(entry.stats,'rank'), team, stat(entry.stats,'gamesPlayed'), stat(entry.stats,'wins'), stat(entry.stats,'ties'), stat(entry.stats,'losses'), stat(entry.stats,'pointDifferential'), stat(entry.stats,'points')].forEach((value, i) => {
          const cell = element(i === 1 ? 'th' : 'td', i === 1 ? 'standing-team' : '', value);
          if (i === 1) cell.scope = 'row';
          tr.append(cell);
        });
        body.append(tr);
      });
      table.append(caption, header, body); wrap.append(table); block.append(wrap); output.append(block);
    });
  }
  async function load(force = false) {
    if (selectedView !== 'table') return;
    const key = league(), slug = slugs[key];
    const id = ++requestId;
    if (!slug) { output.replaceChildren(element('p','standings-message','No table is available for this competition.')); return; }
    const saved = cache.get(key);
    if (!force && saved && Date.now() - saved.at < 300000) { refresh.disabled = false; draw(saved.data, saved.at); return; }
    output.replaceChildren(element('p','standings-message','Loading table…'));
    info.textContent = '';
    refresh.disabled = true;
    try {
      const response = await fetch(`https://site.web.api.espn.com/apis/v2/sports/soccer/${encodeURIComponent(slug)}/standings`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!data || !Array.isArray(data.children)) throw new Error('Unexpected table data');
      const at = Date.now(); cache.set(key, {data, at});
      if (id === requestId && selectedView === 'table' && league() === key) draw(data, at);
    } catch (error) {
      if (id !== requestId || selectedView !== 'table' || league() !== key) return;
      if (saved) {
        draw(saved.data, saved.at);
        info.textContent = `Could not refresh. Showing the table retrieved ${new Date(saved.at).toLocaleString()}. Source: ESPN. Recent form unavailable.`;
      } else {
        output.replaceChildren(element('p','standings-message','Could not load this table. Check your connection and try again.'));
        info.textContent = 'Source: ESPN';
      }
    } finally { if (id === requestId) refresh.disabled = false; }
  }
  controls.forEach((button) => button.addEventListener('click', () => {
    selectedView = button.dataset.centreView;
    controls.forEach((item) => { const active = item === button; item.classList.toggle('active', active); item.setAttribute('aria-pressed', String(active)); });
    fixtureView.hidden = selectedView !== 'fixtures';
    tableView.hidden = selectedView !== 'table';
    if (selectedView === 'table') load();
  }));
  document.querySelectorAll('[data-league]').forEach((button) => button.addEventListener('click', () => { if (selectedView === 'table') load(); }));
  refresh.addEventListener('click', () => load(true));
})();

// Load the official replay catalogue without changing fixtures or provider filters.
const replayScript = document.createElement('script');
replayScript.src = 'replays.js?v=2';
document.head.appendChild(replayScript);
