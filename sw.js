/* Lisa share hardening. No shared data is persisted or forwarded. */
'use strict';
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

const pendingShares = new Map();
const MAX_FIELD = 4096;
const SHARE_TTL_MS = 60_000;
const MAX_PENDING = 32;

function cleanHome() {
  const location = new URL('/', self.location.origin);
  location.search = '';
  location.hash = '';
  return new Response(null, {
    status: 303,
    headers: {
      'Location': location.href,
      'Cache-Control': 'no-store, max-age=0',
      'Referrer-Policy': 'no-referrer'
    }
  });
}

function boundedString(value) {
  return typeof value === 'string' ? value.slice(0, MAX_FIELD) : '';
}

function saveForResultingClient(clientId, data) {
  if (!clientId || !data) return;
  const now = Date.now();
  for (const [id, entry] of pendingShares) {
    if (entry.expiresAt <= now) pendingShares.delete(id);
  }
  if (pendingShares.size >= MAX_PENDING) {
    const oldest = pendingShares.keys().next().value;
    if (oldest) pendingShares.delete(oldest);
  }
  pendingShares.set(clientId, { data, expiresAt: now + SHARE_TTL_MS });
}

async function interceptShareNavigation(event) {
  const request = event.request;
  const url = new URL(request.url);
  let data = null;
  try {
    if (request.method === 'POST') {
      const form = await request.formData();
      data = {
        title: boundedString(form.get('title')),
        text: boundedString(form.get('text')),
        url: boundedString(form.get('url'))
      };
    } else {
      data = {
        title: boundedString(url.searchParams.get('title')),
        text: boundedString(url.searchParams.get('text')),
        url: boundedString(url.searchParams.get('url'))
      };
    }
    if (data.title || data.text || data.url) {
      // Only the final same-origin document may retrieve its one-time payload.
      saveForResultingClient(event.resultingClientId, data);
    }
  } catch (_) {
    // Fail closed: discard malformed shares and never pass the request upstream.
  }
  return cleanHome();
}

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || request.mode !== 'navigate') return;

  // Handles the old GET manifest target during migration, and any local POST
  // navigation. Crucially, neither branch calls fetch() or falls through.
  const legacyGet = request.method === 'GET' && url.pathname === '/' &&
    ['url', 'text', 'title'].some(key => url.searchParams.has(key));
  const localPost = request.method === 'POST' && url.pathname === '/';
  if (legacyGet || localPost) {
    event.respondWith(interceptShareNavigation(event));
  }
});

self.addEventListener('message', event => {
  if (!event.ports || !event.ports[0] || !event.source || !event.source.id) return;
  const sourceUrl = event.source.url || '';
  if (new URL(sourceUrl, self.location.origin).origin !== self.location.origin) return;
  if (!event.data || event.data.type !== 'LISA_TAKE_SHARE') return;

  const key = event.source.id;
  const entry = pendingShares.get(key);
  if (entry) pendingShares.delete(key); // single use, including expired attempts
  const payload = entry && entry.expiresAt > Date.now()
    ? { type: 'LISA_SHARE_PAYLOAD', data: entry.data }
    : { type: 'LISA_SHARE_NONE' };
  event.ports[0].postMessage(payload);
});
