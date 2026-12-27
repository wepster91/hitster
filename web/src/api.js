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
  if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
  return body;
}

export const api = {
  config: () => call('/api/config'),
  resolve: (input, creds = {}) =>
    call('/api/resolve', { method: 'POST', body: JSON.stringify({ input, ...creds }) }),
  track: (id, signal) => call(`/api/track/${id}`, { signal }),
  apple: (title, artist, signal) =>
    call('/api/apple', { method: 'POST', body: JSON.stringify({ title, artist }), signal }),
  year: (title, artist) => call('/api/year', { method: 'POST', body: JSON.stringify({ title, artist }) }),
};
