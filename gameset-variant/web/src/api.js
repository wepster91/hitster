async function call(path, opts = {}) {
  const res = await fetch(path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
  });
  let body = null;
  try {
    body = await res.json();
  } catch {
    /* non-JSON */
  }
  if (!res.ok) throw Object.assign(new Error(body?.error || `HTTP ${res.status}`), { status: res.status, body });
  return body;
}

export const api = {
  gamesets: () => call('/api/gamesets'),
  gameset: (sku) => call(`/api/gamesets/${sku}`),
  cardYear: (id, title, artist) => call(`/api/card-year/${id}`, { method: 'POST', body: JSON.stringify({ title, artist }) }),
  preview: (id) => call(`/api/preview/${id}`),
  storeYears: (list) => call('/api/years', { method: 'POST', body: JSON.stringify(list) }),
  newGame: (state) => call('/api/games', { method: 'POST', body: JSON.stringify({ state }) }),
  getGame: (code) => call(`/api/games/${encodeURIComponent(code)}`),
  putGame: (code, body) => call(`/api/games/${code}`, { method: 'PUT', body: JSON.stringify(body) }),
  endGame: (code) => call(`/api/games/${code}/end`, { method: 'POST' }),
  answer: (code, body) => call(`/api/games/${code}/answer`, { method: 'POST', body: JSON.stringify(body) }),
  adminStatus: () => call('/api/admin/status'),
  adminSetup: (password, code) => call('/api/admin/setup', { method: 'POST', body: JSON.stringify({ password, code }) }),
  adminLogin: (password) => call('/api/admin/login', { method: 'POST', body: JSON.stringify({ password }) }),
  adminLogout: () => call('/api/admin/logout', { method: 'POST' }),
  sessions: () => call('/api/admin/games'),
  removeSessions: (codes) => call('/api/admin/games/remove', { method: 'POST', body: JSON.stringify({ codes }) }),
  config: () => call('/api/config'),
  resolve: (input, creds = {}) =>
    call('/api/resolve', { method: 'POST', body: JSON.stringify({ input, ...creds }) }),
  track: (id, signal) => call(`/api/track/${id}`, { signal }),
  apple: (title, artist, signal) =>
    call('/api/apple', { method: 'POST', body: JSON.stringify({ title, artist }), signal }),
  year: (title, artist) => call('/api/year', { method: 'POST', body: JSON.stringify({ title, artist }) }),
};
