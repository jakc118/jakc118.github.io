(function () {
  'use strict';

  var KEY = 'lisa-private-check-history-v1';
  var LIMIT = 30;
  var state = { enabled: false, entries: [] };
  var section = document.createElement('section');
  section.className = 'panel upgrade history-panel';
  section.setAttribute('aria-labelledby', 'history-title');

  function el(tag, text, className) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) {
      if (text && window.lisaI18n) window.lisaI18n.setText(node, text);
      else node.textContent = text;
    }
    return node;
  }
  var heading = el('h2', 'Private check history');
  heading.id = 'history-title';
  section.appendChild(heading);
  var toggleLabel = el('label', '');
  toggleLabel.className = 'history-toggle';
  var toggle = document.createElement('input');
  toggle.type = 'checkbox';
  toggle.id = 'history-enabled';
  toggleLabel.appendChild(toggle);
  toggleLabel.appendChild(document.createTextNode(' Save completed checks on this device'));
  section.appendChild(toggleLabel);
  section.appendChild(el('p', 'Off by default. When enabled, Lisa stores only the domain/hostname, time and a cautious outcome summary in this device’s Lisa local app storage. It does not store the full link, path, query, fragment, credentials or warning text. Hostnames can themselves contain sensitive information, so avoid checking private links.'));
  section.appendChild(el('p', 'This history is not synced to an account. Anyone with access to this device or its app storage may see it. Clear it here, clear site/app data, or uninstall the app to remove it. Browser and installed-app storage may differ; do not assume they share history. When Lisa queries Cloudflare for a check, it still sends the domain and your IP address as before.', 'fine'));
  var status = el('p', '', 'history-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  section.appendChild(status);
  var list = el('ul', undefined, 'history-list');
  section.appendChild(list);
  var actions = el('div', undefined, 'history-actions');
  var clearButton = el('button', 'Clear history');
  clearButton.type = 'button';
  clearButton.disabled = true;
  actions.appendChild(clearButton);
  var confirmButton = el('button', 'Yes, delete all');
  confirmButton.type = 'button'; confirmButton.hidden = true; actions.appendChild(confirmButton);
  var cancelButton = el('button', 'Cancel');
  cancelButton.type = 'button'; cancelButton.hidden = true; actions.appendChild(cancelButton);
  section.appendChild(actions);

  function read() {
    try {
      var saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!saved || typeof saved !== 'object') return;
      state.enabled = saved.enabled === true;
      if (Array.isArray(saved.entries)) {
        state.entries = saved.entries.filter(function (item) {
          return item && typeof item.host === 'string' && item.host.length > 0 && item.host.length <= 253 &&
            typeof item.time === 'string' && !isNaN(Date.parse(item.time)) &&
            ['blocked', 'not-blocked', 'unknown', 'not-performed'].indexOf(item.outcome) >= 0 && typeof item.warnings === 'boolean';
        }).slice(0, LIMIT);
      }
    } catch (e) { state = { enabled: false, entries: [] }; }
  }
  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ enabled: state.enabled, entries: state.entries.slice(0, LIMIT) }));
      return true;
    } catch (e) { return false; }
  }
  function outcomeText(entry) {
    var text = entry.outcome === 'blocked' ? 'Cloudflare returned a block response' :
      entry.outcome === 'not-blocked' ? 'No malware-filter block returned — not a safety verdict' :
      entry.outcome === 'not-performed' ? 'Domain check not performed' : 'Live check unavailable or inconclusive';
    return text + (entry.warnings ? ' · Warning signs were present' : '');
  }
  function render() {
    toggle.checked = state.enabled;
    list.replaceChildren();
    state.entries.forEach(function (entry, index) {
      var li = el('li', undefined, 'history-item');
      var details = el('div', undefined, 'history-details');
      details.appendChild(el('strong', entry.host, 'history-host'));
      var date;
      try { date = new Intl.DateTimeFormat(window.lisaI18n && window.lisaI18n.getLanguage() === 'sw' ? 'sw-KE' : 'en-KE', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(entry.time)); }
      catch (e) { date = entry.time; }
      details.appendChild(el('span', date, 'history-time'));
      details.appendChild(el('span', outcomeText(entry), 'history-outcome'));
      li.appendChild(details);
      var remove = el('button', 'Delete');
      remove.type = 'button';
      remove.className = 'history-delete';
      if (window.lisaI18n) window.lisaI18n.setAttributeText(remove, 'aria-label', 'Delete history entry for {host}', {host:entry.host});
      else remove.setAttribute('aria-label', 'Delete history entry for ' + entry.host);
      remove.addEventListener('click', function () {
        state.entries.splice(index, 1);
        if (!persist()) { state.entries.splice(index, 0, entry); status.textContent = 'Could not update local history storage.'; }
        render();
      });
      li.appendChild(remove);
      list.appendChild(li);
    });
    clearButton.disabled = state.entries.length === 0;
    if (!state.entries.length) list.appendChild(el('li', state.enabled ? 'No checks saved yet.' : 'No saved checks.', 'history-empty'));
  }
  toggle.addEventListener('change', function () {
    var wasEnabled = state.enabled;
    state.enabled = toggle.checked;
    if (!persist()) {
      state.enabled = wasEnabled;
      toggle.checked = wasEnabled;
      status.textContent = 'Could not save this setting on this device. History remains ' + (wasEnabled ? 'on.' : 'off.');
      return;
    }
    status.textContent = state.enabled ? 'History is on. New completed checks will be saved here.' : 'History is off. New checks will not be saved; existing entries remain until you delete them.';
    render();
  });
  clearButton.addEventListener('click', function () {
    if (!state.entries.length) return;
    status.textContent = 'Delete all saved check history? This cannot be undone.';
    confirmButton.hidden = false; cancelButton.hidden = false; clearButton.hidden = true;
  });
  cancelButton.addEventListener('click', function () { confirmButton.hidden = true; cancelButton.hidden = true; clearButton.hidden = false; status.textContent = 'History not cleared.'; });
  confirmButton.addEventListener('click', function () {
    confirmButton.hidden = true; cancelButton.hidden = true; clearButton.hidden = false;
    var old = state.entries;
    state.entries = [];
    if (!persist()) { state.entries = old; status.textContent = 'Could not clear local history storage.'; }
    else status.textContent = 'Saved check history cleared from this device.';
    render();
  });

  document.addEventListener('lisa:languagechange', render);
  read();
  render();
  var checker = document.querySelector('section.checker');
  if (checker && checker.parentNode) checker.parentNode.insertBefore(section, checker.nextSibling);

  window.lisaHistory = {
    record: function (host, outcome, warnings) {
      if (!state.enabled || ['blocked', 'not-blocked', 'unknown', 'not-performed'].indexOf(outcome) < 0 || typeof host !== 'string') return;
      var cleanHost = host.toLowerCase().replace(/\.$/, '');
      if (!cleanHost || cleanHost.length > 253 || /[\s\/@?#\\]/.test(cleanHost)) return;
      var entry = { host: cleanHost, time: new Date().toISOString(), outcome: outcome, warnings: warnings === true };
      var previousEntries = state.entries.slice();
      state.entries.unshift(entry);
      if (state.entries.length > LIMIT) state.entries.length = LIMIT;
      if (!persist()) {
        state.entries = previousEntries;
        status.textContent = 'Could not save this completed check on this device.';
        return;
      }
      status.textContent = 'Completed check saved locally.';
      render();
    }
  };
})();
