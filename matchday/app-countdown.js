(() => {
  'use strict';

  const FEED_URL = 'https://raw.githubusercontent.com/jakc118/jakc118.github.io/matchday-data/matchday-fixtures.json';
  const REFRESH_MS = 60_000;
  const LIVE_WINDOW_MS = 4 * 60 * 60 * 1000;
  const names = {
    pl: 'Premier League', bl1: 'Bundesliga', ucl: 'Champions League', ERE: 'Eredivisie',
    'esp.1': 'La Liga', 'ita.1': 'Serie A', 'fra.1': 'Ligue 1', 'ksa.1': 'Saudi Pro League',
    uel2026: 'Europa League', uecl2026: 'Conference League', bl2: '2. Bundesliga'
  };
  const list = document.getElementById('matches');
  const updated = document.getElementById('updated');
  const refreshButton = document.getElementById('refresh');
  const count = document.getElementById('match-count');
  let selectedLeague = 'pl';
  let selectedFilter = 'upcoming';
  let snapshot = null;
  let loading = false;

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function showEmpty(title, detail) {
    const box = node('div', 'empty');
    const strong = node('strong', '', title);
    box.append(strong, document.createTextNode(detail));
    list.replaceChildren(box);
  }

  function formatDay(date) {
    return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  }

  function formatTime(match, date) {
    if (match.timeTbc) return 'Time TBC';
    return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  }

  function countdownText(kickoff, now) {
    const minutes = Math.max(1, Math.ceil((kickoff - now) / 60000));
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor((minutes % 1440) / 60);
    const mins = minutes % 60;
    if (days) return `In ${days}d${hours ? ` ${hours}h` : ''}`;
    if (hours) return `In ${hours}h${mins ? ` ${mins}m` : ''}`;
    return `In ${mins}m`;
  }

  function updateCountdowns() {
    const now = Date.now();
    let expired = false;
    list.querySelectorAll('.kickoff-countdown').forEach((item) => {
      const kickoff = Number(item.dataset.kickoff);
      if (kickoff <= now) expired = true;
      else item.textContent = countdownText(kickoff, now);
    });
    if (expired) render();
  }

  function statusFor(match, kickoff, now) {
    if (match.finished) return { text: 'Finished', live: false };
    if (!match.timeTbc && kickoff <= now) return { text: 'Started · status unconfirmed', live: true };
    return { text: 'Scheduled', live: false };
  }

  function addMatch(match, now) {
    const kickoff = new Date(match.date);
    const card = node('article', 'match-card');
    const date = node('div', 'kickoff');
    date.append(node('span', 'kickoff-day', formatDay(kickoff)));
    date.append(node('span', 'kickoff-time', formatTime(match, kickoff)));
    const status = statusFor(match, kickoff.getTime(), now);
    date.append(node('span', `match-state${status.live ? ' is-live' : ''}`, status.text));
    if (!match.finished && !match.timeTbc && kickoff.getTime() > now) {
      const countdown = node('span', 'kickoff-countdown', countdownText(kickoff.getTime(), now));
      countdown.dataset.kickoff = String(kickoff.getTime());
      date.append(countdown);
    }

    const teams = node('div', 'teams');
    [match.home || 'TBC', match.away || 'TBC'].forEach((team) => {
      const line = node('div', 'team-line');
      line.append(node('span', 'team-bullet'), node('span', 'team', team));
      teams.append(line);
    });

    const score = node('div', 'scorebox');
    const homeScore = match.homeScore == null ? '–' : String(match.homeScore);
    const awayScore = match.awayScore == null ? '–' : String(match.awayScore);
    score.textContent = `${homeScore}\n${awayScore}`;
    score.setAttribute('aria-label', `Score: ${homeScore} to ${awayScore}`);
    card.append(date, teams, score);
    list.append(card);
  }

  function matchesForFilter(matches, now) {
    const sorted = matches
      .filter((match) => match && Number.isFinite(new Date(match.date).getTime()))
      .slice()
      .sort((a, b) => new Date(a.date) - new Date(b.date));
    if (selectedFilter === 'live') {
      return sorted.filter((m) => !m.finished && !m.timeTbc && now - new Date(m.date).getTime() <= LIVE_WINDOW_MS && new Date(m.date).getTime() <= now);
    }
    if (selectedFilter === 'recent') {
      return sorted.filter((m) => m.finished && new Date(m.date).getTime() <= now).reverse().slice(0, 6);
    }
    return sorted.filter((m) => !m.finished && (m.timeTbc || new Date(m.date).getTime() > now)).slice(0, 9);
  }

  function render() {
    if (!snapshot || !snapshot.leagues) {
      count.textContent = '';
      showEmpty('No fixture data yet', 'Please refresh or check again later.');
      updated.textContent = 'Fixture feed unavailable. Scores and coverage may be incomplete.';
      return;
    }
    const matches = snapshot.leagues[selectedLeague] || [];
    const shown = matchesForFilter(matches, Date.now());
    list.replaceChildren();
    count.textContent = `${shown.length} ${shown.length === 1 ? 'match' : 'matches'}`;
    if (!shown.length) {
      const emptyTitles = { upcoming: 'No upcoming fixtures', live: 'No live or delayed fixtures', recent: 'No recent results' };
      showEmpty(emptyTitles[selectedFilter], `Nothing to show for ${names[selectedLeague] || 'this competition'} right now.`);
    } else {
      shown.forEach((match) => addMatch(match, Date.now()));
    }
    const stamp = new Date(snapshot.updatedAt);
    const timeText = Number.isNaN(stamp.getTime()) ? 'unknown' : stamp.toLocaleString();
    updated.classList.remove('error');
    updated.replaceChildren(
      document.createTextNode(`Data as of ${timeText} · OpenLigaDB and ESPN. Coverage and live updates may be incomplete. `),
      Object.assign(document.createElement('a'), { href: 'https://www.openligadb.de/', target: '_blank', rel: 'noopener noreferrer', textContent: 'About the fixture source ↗' })
    );
  }

  async function loadFixtures() {
    if (loading) return;
    loading = true;
    refreshButton.disabled = true;
    refreshButton.classList.add('is-refreshing');
    refreshButton.setAttribute('aria-busy', 'true');
    list.setAttribute('aria-busy', 'true');
    try {
      const response = await fetch(`${FEED_URL}?at=${Math.floor(Date.now() / 60000)}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`Feed returned ${response.status}`);
      const data = await response.json();
      if (!data || !data.leagues || typeof data.leagues !== 'object') throw new Error('Unexpected fixture feed format');
      Object.keys(data.leagues).forEach((league) => {
        if (!Array.isArray(data.leagues[league])) {
          data.leagues[league] = [];
          return;
        }
        data.leagues[league] = data.leagues[league].map((item) => {
          if (!Array.isArray(item) || !Number.isFinite(Number(item[0]))) return null;
          return {
            date: new Date(Number(item[0]) * 60_000).toISOString(),
            home: item[1], away: item[2], finished: Boolean(item[3]),
            homeScore: item[4], awayScore: item[5], timeTbc: Boolean(item[6])
          };
        }).filter(Boolean);
      });
      snapshot = data;
      render();
    } catch (error) {
      if (snapshot) {
        updated.textContent = 'Could not refresh the fixture feed. Showing the last successful data; coverage and scores may be incomplete.';
        updated.classList.add('error');
        render();
        updated.textContent = 'Could not refresh the fixture feed. Showing the last successful data; coverage and scores may be incomplete.';
        updated.classList.add('error');
      } else {
        showEmpty('Fixtures are unavailable', 'Please try again later.');
        updated.textContent = 'Could not load the fixture feed. Check your connection and refresh.';
        updated.classList.add('error');
      }
    } finally {
      loading = false;
      refreshButton.disabled = false;
      refreshButton.classList.remove('is-refreshing');
      refreshButton.removeAttribute('aria-busy');
      list.setAttribute('aria-busy', 'false');
    }
  }

  document.querySelectorAll('[data-league]').forEach((button) => {
    button.addEventListener('click', () => {
      selectedLeague = button.dataset.league;
      document.querySelectorAll('[data-league]').forEach((item) => {
        const active = item === button;
        item.classList.toggle('active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      render();
    });
  });

  document.querySelectorAll('[data-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      selectedFilter = button.dataset.filter;
      document.querySelectorAll('[data-filter]').forEach((item) => {
        const active = item === button;
        item.classList.toggle('active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      render();
    });
  });

  const priceButtons = [...document.querySelectorAll('[data-price-filter]')];
  const providers = [...document.querySelectorAll('.provider-card[data-price]')];
  const providerCount = document.getElementById('provider-count');
  priceButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const price = button.dataset.priceFilter;
      priceButtons.forEach((item) => {
        const active = item === button;
        item.classList.toggle('active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      let visible = 0;
      providers.forEach((provider) => {
        const show = price === 'all' || provider.dataset.price === price;
        provider.hidden = !show;
        if (show) visible++;
      });
      providerCount.textContent = `${visible} ${visible === 1 ? 'provider' : 'providers'}`;
    });
  });

  const tabs = [...document.querySelectorAll('[role="tab"][data-view]')];
  function activateTab(tab, moveFocus = false) {
    tabs.forEach((item) => {
      const active = item === tab;
      item.classList.toggle('active', active);
      item.setAttribute('aria-selected', String(active));
      item.tabIndex = active ? 0 : -1;
      document.getElementById(item.dataset.view).hidden = !active;
    });
    if (moveFocus) tab.focus();
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activateTab(tab));
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      activateTab(tabs[(index + direction + tabs.length) % tabs.length], true);
    });
  });

  refreshButton.addEventListener('click', loadFixtures);
  window.setInterval(() => { if (!document.hidden) updateCountdowns(); }, 15_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) updateCountdowns(); });
  loadFixtures();
  window.setInterval(() => {
    if (!document.hidden) loadFixtures();
  }, REFRESH_MS);
})();
