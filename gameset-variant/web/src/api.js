/** timeout: na vergrendelen kan een verzoek eeuwig blijven hangen; dan liever een fout en opnieuw. */
async function call(path, { timeout = 0, ...opts } = {}) {
  const stop = timeout ? new AbortController() : null;
  const timer = stop && setTimeout(() => stop.abort(), timeout);
  try {
    return await request(path, stop ? { ...opts, signal: stop.signal } : opts);
  } catch (e) {
    if (e.name === 'AbortError' && stop?.signal.aborted) throw new Error('De server antwoordt niet. Probeer het nog eens.');
    if (e instanceof TypeError) throw new Error('Geen verbinding. Probeer het nog eens.');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

async function request(path, opts) {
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
  gameset: (sku) => call(`/api/gamesets/${sku}`, { timeout: 20_000 }),
  cardYear: (id, title, artist) => call(`/api/card-year/${id}`, { method: 'POST', body: JSON.stringify({ title, artist }) }),
  preview: (id) => call(`/api/preview/${id}`, { timeout: 15_000 }),
  topFact: (pos) => call(`/api/top2000/fact/${pos}`, { timeout: 8000 }),
  storeYears: (list) => call('/api/years', { method: 'POST', body: JSON.stringify(list) }),
  newGame: (state) => call('/api/games', { method: 'POST', body: JSON.stringify({ state }) }),
  getGame: (code) => call(`/api/games/${encodeURIComponent(code)}`, { timeout: 10_000 }),
  putGame: (code, body) => call(`/api/games/${code}`, { method: 'PUT', body: JSON.stringify(body), timeout: 10_000 }),
  endGame: (code) => call(`/api/games/${code}/end`, { method: 'POST', timeout: 10_000 }),
  draw: (code, body) => call(`/api/games/${code}/draw`, { method: 'POST', body: JSON.stringify(body), timeout: 5000 }),
  answer: (code, body) => call(`/api/games/${code}/answer`, { method: 'POST', body: JSON.stringify(body), timeout: 10_000 }),
  boxCards: () => call('/api/box'),
  saveBoxCards: (cards) => call('/api/box', { method: 'PUT', body: JSON.stringify({ cards }) }),
  boxCard: (code) => call(`/api/games/${code}/box`, { timeout: 8000 }),
  ownSounds: () => call('/api/sounds'),
  addSound: (body) => call('/api/sounds', { method: 'POST', body: JSON.stringify(body), timeout: 60_000 }),
  removeSound: (id) => call(`/api/sounds/${id}`, { method: 'DELETE' }),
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
