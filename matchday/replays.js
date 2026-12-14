(() => {
  const panel = document.getElementById('watch-panel');
  const filters = panel && panel.querySelector('.watch-filters');
  const grid = panel && panel.querySelector('.provider-grid');
  const note = panel && panel.querySelector('.rights-note');
  if (!panel || !filters || !grid || !note || document.getElementById('replays-toggle')) return;
  const style = document.createElement('link'); style.rel = 'stylesheet'; style.href = 'replays.css?v=2'; document.head.append(style);
  const holder = document.createElement('div'); holder.id='providers-view'; filters.before(holder); holder.append(filters, panel.querySelector('.provider-count'), grid, note);
  holder.insertAdjacentHTML('beforebegin', '<div class="watch-view-switch" role="group" aria-label="Choose official viewing section">\n          <button type="button" class="filter-chip active" id="providers-toggle" aria-controls="providers-view" aria-pressed="true">Watch providers</button>\n          <button type="button" class="filter-chip" id="replays-toggle" aria-controls="replays-view" aria-pressed="false">Replays &amp; archives</button>\n        </div>');
  panel.insertAdjacentHTML('beforeend', '<section id="replays-view" class="replays-view" aria-labelledby="replays-title" hidden>\n          <div class="replays-heading">\n            <p class="eyebrow">Official archives</p>\n            <h3 id="replays-title">Selected full-match replays &amp; archives</h3>\n            <p class="replays-intro">Browse official replay and archive destinations. Availability, territory and costs can vary; registration may be required. Check each service for its current catalogue.</p>\n          </div>\n          <div class="replay-grid">\n            <article class="replay-card">\n              <div class="replay-card-mark" aria-hidden="true">F+</div>\n              <div class="replay-card-info">\n                <h4>FIFA+ on DAZN</h4>\n                <p>Selected World Cup replays and highlights</p>\n                <a class="replay-link" href="https://www.dazn.com/en-KE/competition/Competition:50kvbmxi5r9amj2e39hznggqj" target="_blank" rel="noopener noreferrer">Visit FIFA+ on DAZN <span aria-hidden="true">↗</span></a>\n              </div>\n            </article>\n            <article class="replay-card">\n              <div class="replay-card-mark" aria-hidden="true">U</div>\n              <div class="replay-card-info">\n                <h4>UEFA.tv</h4>\n                <p>UEFA Champions League video archive</p>\n                <a class="replay-link" href="https://www.uefa.com/uefachampionsleague/uefatv/" target="_blank" rel="noopener noreferrer">Visit UEFA.tv <span aria-hidden="true">↗</span></a>\n              </div>\n            </article>\n            <article class="replay-card">\n              <div class="replay-card-mark" aria-hidden="true">PL</div>\n              <div class="replay-card-info">\n                <h4>Premier League Archive</h4>\n                <p>Official league archive</p>\n                <a class="replay-link" href="https://www.premierleague.com/en/welcome/the-archive/overview" target="_blank" rel="noopener noreferrer">Visit the Premier League Archive <span aria-hidden="true">↗</span></a>\n              </div>\n            </article>\n          </div>\n        </section>');
})();
(() => {
  'use strict';

  const providersButton = document.getElementById('providers-toggle');
  const replaysButton = document.getElementById('replays-toggle');
  const providersView = document.getElementById('providers-view');
  const replaysView = document.getElementById('replays-view');

  if (!providersButton || !replaysButton || !providersView || !replaysView) return;

  function showView(view) {
    const showReplays = view === 'replays';
    providersView.hidden = showReplays;
    replaysView.hidden = !showReplays;
    providersButton.setAttribute('aria-pressed', String(!showReplays));
    replaysButton.setAttribute('aria-pressed', String(showReplays));
    providersButton.classList.toggle('active', !showReplays);
    replaysButton.classList.toggle('active', showReplays);
  }

  providersButton.addEventListener('click', () => showView('providers'));
  replaysButton.addEventListener('click', () => showView('replays'));
})();
