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
