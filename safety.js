(function () {
  'use strict';
  const brands = [
    { name: 'Safaricom', tokens: ['safaricom', 'mpesa'], domains: ['safaricom.co.ke'] },
    { name: 'KCB', tokens: ['kcb', 'kcbgroup'], domains: ['kcbgroup.com'] },
    { name: 'Equity Bank', tokens: ['equitybank', 'equitygroupholdings'], domains: ['equitygroupholdings.com'] },
    { name: 'Co-operative Bank', tokens: ['coopbank', 'co-opbank'], domains: ['co-opbank.co.ke'] },
    { name: 'Absa', tokens: ['absa', 'absabank'], domains: ['absabank.co.ke'] },
    { name: 'NCBA', tokens: ['ncba', 'ncbagroup'], domains: ['ncbagroup.com'] }
  ];
  function setToolStatus(text) {
    const status = document.getElementById('toolstatus');
    if (!status) return;
    if (window.lisaI18n) window.lisaI18n.setText(status, text);
    else status.textContent = text;
  }
  function distanceOne(a, b) {
    if (a === b || Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, n = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++n > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else { i++; j++; }
    }
    return n + (i < a.length || j < b.length ? 1 : 0) === 1;
  }
  window.lisaBrandWarning = function (host) {
    host = host.toLowerCase().replace(/\.$/, '');
    let labels = host.split('.');
    let parts = labels.flatMap(function (label) { return label.split('-'); }).filter(Boolean);
    for (const brand of brands) {
      let official = brand.domains.some(function (domain) { return host === domain || host.endsWith('.' + domain); });
      if (official) continue;
      let match = brand.tokens.some(function (token) {
        return labels.some(function (label) { return label === token || label.startsWith(token + '-') || label.endsWith('-' + token); }) ||
          parts.some(function (part) { return part === token || (token.length >= 5 && distanceOne(part, token)); });
      });
      if (match) return 'Possible ' + brand.name + ' impersonation: this address resembles a brand in Lisa’s small list but is not on its listed domain. It may be legitimate. Verify the official address independently before sharing information.';
    }
    return '';
  };

  // If an old PWA share reaches the network before the new worker controls it,
  // discard the query locally. This cannot undo the request already made.
  const legacyParams = new URLSearchParams(location.search);
  if (['url', 'text', 'title'].some(function (key) { return legacyParams.has(key); })) {
    history.replaceState(null, '', location.pathname);
    const notice = function () {
      setToolStatus('An old share was discarded. It may already have reached the website. Please paste links manually instead.');
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', notice);
    else notice();
  }

  async function receive() {
    if (!('serviceWorker' in navigator)) return;
    let registration;
    try { registration = await navigator.serviceWorker.ready; } catch (e) { return; }
    const worker = navigator.serviceWorker.controller || registration.active;
    if (!worker) return;
    let response;
    try {
      response = await new Promise(function (resolve) {
        const channel = new MessageChannel();
        let done = false;
        const finish = function (value) { if (done) return; done = true; channel.port1.close(); resolve(value); };
        const timer = setTimeout(function () { finish(null); }, 2000);
        channel.port1.onmessage = function (event) { clearTimeout(timer); finish(event.data); };
        worker.postMessage({ type: 'LISA_TAKE_SHARE' }, [channel.port2]);
      });
    } catch (e) { return; }
    if (!response || response.type !== 'LISA_SHARE_PAYLOAD' || !response.data) return;
    const data = response.data;
    const raw = String(data.url || data.text || data.title || '').slice(0, 4096).trim();
    if (!raw) return;
    const explicitScheme = raw.match(/(?:^|[\s"'(<])([a-z][a-z0-9+.-]*):/i);
    if (explicitScheme && !['http', 'https'].includes(explicitScheme[1].toLowerCase())) {
      setToolStatus('Lisa rejected this shared item: only http(s) links can be checked. Nothing was checked. Never share passwords, OTPs or private tokens.');
      return;
    }
    const match = raw.match(/https?:\/\/[^\s<>"']+/i);
    const input = document.getElementById('address');
    input.value = match ? match[0] : raw;
    setToolStatus('Shared text is shown for review only—not checked. Tap Check link only if you choose. Never share passwords, OTPs or private tokens.');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', receive);
  else receive();
  if ('serviceWorker' in navigator) window.addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(function () {});
  });
})();
