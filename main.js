(function () {
  'use strict';

  const input = document.getElementById('address');
  const button = document.getElementById('check');
  const err = document.getElementById('error');
  const box = document.getElementById('result');
  const title = document.getElementById('resultTitle');
  const body = document.getElementById('resultBody');
  const pasteButton = document.getElementById('paste');
  const clearButton = document.getElementById('clear');
  const toolStatus = document.getElementById('toolstatus');
  let requestVersion = 0;
  let activeController = null;

  function setText(element, text, values) {
    if (window.lisaI18n) window.lisaI18n.setText(element, text, values);
    else {
      let rendered = String(text);
      Object.keys(values || {}).forEach(function (key) { rendered = rendered.replace(new RegExp('\\{' + key + '\\}', 'g'), String(values[key])); });
      element.textContent = rendered;
    }
  }

  function add(parent, tag, text, cls) {
    const element = document.createElement(tag);
    if (cls) element.className = cls;
    if (text === '' || text === undefined || text === null) element.textContent = '';
    else setText(element, String(text));
    parent.appendChild(element);
    return element;
  }

  function invalidatePendingCheck() {
    requestVersion += 1;
    if (activeController) activeController.abort();
    activeController = null;
    button.disabled = false;
  }

  function addBreakdown(parent, url) {
    const section = document.createElement('section');
    section.className = 'breakdown';
    section.setAttribute('aria-labelledby', 'breakdown-title');
    const heading = add(section, 'h3', 'Link breakdown');
    heading.id = 'breakdown-title';
    const details = document.createElement('dl');

    function row(label, value, emphasize) {
      const item = document.createElement('div');
      item.className = 'breakdown-row';
      add(item, 'dt', label);
      const description = document.createElement('dd');
      if (emphasize) {
        const strong = document.createElement('strong');
        setText(strong, value);
        description.appendChild(strong);
      } else {
        setText(description, value);
      }
      item.appendChild(description);
      details.appendChild(item);
    }

    const defaultPort = url.protocol === 'https:' ? '443' : '80';
    const portDescription = url.port || defaultPort + ' (protocol default)';
    row('Protocol', url.protocol.slice(0, -1).toUpperCase());
    row('Full hostname (including subdomains)', url.hostname, true);
    row('Port', portDescription);
    row('Path', url.pathname !== '/' ? 'Present — hidden for privacy' : 'No path beyond the site root');
    const question = url.href.indexOf('?');
    const hash = url.href.indexOf('#');
    const hasQuery = Boolean(url.search) || (question >= 0 && (hash < 0 || question < hash));
    const hasFragment = Boolean(url.hash) || hash >= 0;
    row('Query string', hasQuery ? 'Present — hidden for privacy' : 'Not present');
    row('Fragment', hasFragment ? 'Present — hidden for privacy' : 'Not present');
    section.appendChild(details);
    add(section, 'p', 'This is a description of the address, not a safety or ownership verification. Path, query and fragment contents are not shown. Lisa does not open or request the page; its separate domain check sends only the hostname to Cloudflare.', 'fine');
    parent.appendChild(section);
  }

  async function check() {
    invalidatePendingCheck();
    const version = ++requestVersion;
    err.classList.add('hidden');
    box.classList.add('hidden');
    title.replaceChildren();
    body.replaceChildren();

    let raw = input.value.trim();
    if (!raw || /\s/.test(raw) || raw.length > 4096) {
      setText(err, 'Enter one valid website address without spaces.');
      err.classList.remove('hidden');
      return;
    }

    let url;
    try {
      if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(raw)) {
        if (/^(?:javascript|data|file|mailto|ftp):/i.test(raw)) throw Error();
        raw = 'https://' + raw;
      }
      url = new URL(raw);
      if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || (!url.hostname.includes('.') && url.hostname !== 'localhost')) throw Error();
    } catch (e) {
      setText(err, 'That does not look like a valid website address. Try the full link starting with https://');
      err.classList.remove('hidden');
      return;
    }

    const flags = [];
    const brandWarning = window.lisaBrandWarning(url.hostname);
    if (brandWarning) flags.push(brandWarning);
    const numeric = /^\d{1,3}(\.\d{1,3}){3}$/.test(url.hostname) || url.hostname.startsWith('[');
    if (url.username || url.password) {
      flags.push('Text before @ can hide the real destination. Do not use a link containing credentials.');
    }
    if (url.protocol === 'http:') {
      flags.push('This link uses HTTP, which does not encrypt information. Do not enter credentials.');
    }
    if (numeric) {
      flags.push('The address uses a numeric IP rather than a normal website name. The domain security check cannot be applied.');
    }
    if (url.hostname.includes('xn--')) {
      flags.push('The domain uses international characters. Similar-looking letters can be used for impersonation.');
    }
    if (url.hostname.split('.').length >= 5) {
      flags.push('The address has many domain levels. An organisation name earlier in a link does not prove ownership.');
    }
    if (url.hostname.length > 55) flags.push('The domain is unusually long. Check its spelling carefully.');

    box.classList.remove('hidden', 'danger');
    add(title, 'h2', 'Checking the domain…');
    add(body, 'p', 'Please wait. A clear-looking link is not proof of safety.');
    addBreakdown(body, url);
    button.disabled = true;

    let state = 'unknown';
    if (!numeric && url.hostname !== 'localhost') {
      const controller = new AbortController();
      activeController = controller;
      const timeout = setTimeout(function () { controller.abort(); }, 10000);
      try {
        const endpoint = 'https://security.cloudflare-dns.com/dns-query?name=' + encodeURIComponent(url.hostname) + '&type=A';
        const response = await fetch(endpoint, {
          headers: { accept: 'application/dns-json' },
          signal: controller.signal,
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          cache: 'no-store'
        });
        if (response.ok) {
          const data = await response.json();
          if (data.Status === 0 && Array.isArray(data.Answer)) {
            const answers = data.Answer.filter(function (item) { return item.type === 1 && typeof item.data === 'string'; });
            if (answers.some(function (item) { return item.data === '0.0.0.0'; })) state = 'blocked';
            else if (answers.length > 0) state = 'not-blocked';
          }
        }
      } catch (e) {
        state = 'unknown';
      } finally {
        clearTimeout(timeout);
        if (activeController === controller) activeController = null;
      }
    }

    if (version !== requestVersion) return;
    button.disabled = false;
    title.replaceChildren();
    body.replaceChildren();
    const bad = state === 'blocked' || flags.length > 0;
    box.classList.toggle('danger', bad);
    add(title, 'h2', state === 'blocked' ? 'Cloudflare flagged this domain' : flags.length ? 'Warning signs found' : state === 'unknown' ? 'Live check unavailable' : 'Safety not verified');
    add(body, 'p', 'Destination hostname: ' + url.hostname + (url.port ? ' · port ' + url.port : ''), 'url');
    if (state === 'blocked') {
      add(body, 'p', 'Cloudflare’s malware-filtering DNS returned a block response. Avoid this link; it may be associated with phishing or malware.');
    } else if (state === 'not-blocked') {
      add(body, 'p', 'Cloudflare did not return a malware-filter block for this domain at the time of this check. This does not mean the site or link is safe.');
    } else {
      add(body, 'p', 'Lisa could not obtain a usable Cloudflare result. This is not a pass or a safety verdict.');
    }
    if (flags.length) {
      const list = document.createElement('ul');
      flags.forEach(function (flag) { add(list, 'li', flag); });
      body.appendChild(list);
    }
    add(body, 'p', 'Find the organisation’s official address independently before signing in, paying or sharing personal details. Never share passwords or OTPs.');
    addBreakdown(body, url);
    add(body, 'p', 'This is a domain-level check only. Lisa cannot inspect the page, full link or redirects. A hostname is not proof of an organisation’s identity.', 'fine');
    if (!bad && state === 'not-blocked') {
      const openButton = add(body, 'button', 'Open link anyway', 'go');
      openButton.type = 'button';
      openButton.addEventListener('click', function () {
        window.open(url.href, '_blank', 'noopener,noreferrer');
      });
      add(body, 'p', 'Continue only if you independently trust this address.', 'fine');
    } else {
      add(body, 'p', 'Lisa will not offer a direct link when warning signs appear or the live check is unavailable.', 'fine');
    }
    try {
      if (window.lisaHistory && typeof window.lisaHistory.record === 'function') {
        window.lisaHistory.record(url.hostname, (numeric || url.hostname === 'localhost') ? 'not-performed' : state, flags.length > 0);
      }
    } catch (e) {}
    window.lisaExplain(body, state, flags, add);
  }

  function clearOld() {
    invalidatePendingCheck();
    box.classList.add('hidden');
    err.classList.add('hidden');
    title.replaceChildren();
    body.replaceChildren();
    setText(toolStatus, '');
  }

  input.addEventListener('input', clearOld);
  pasteButton.addEventListener('click', async function () {
    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) throw Error();
      const copied = await navigator.clipboard.readText();
      if (!copied.trim()) {
        setText(toolStatus, 'Nothing to paste yet. Copy a link first.');
        return;
      }
      input.value = copied.trim();
      clearOld();
      setText(toolStatus, 'Link pasted. Tap Check link to continue.');
    } catch (e) {
      setText(toolStatus, 'Touch and hold the address box, then tap Paste.');
      input.focus();
    }
  });
  clearButton.addEventListener('click', function () {
    input.value = '';
    clearOld();
    input.focus();
  });
  button.addEventListener('click', function () {
    input.blur();
    check();
  });
  input.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && !button.disabled) {
      event.preventDefault();
      check();
    }
  });
})();
