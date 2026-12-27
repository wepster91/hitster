// Eenvoudige begrenzing per adres, zodat niemand de server kan volspammen.
const buckets = new Map(); // sleutel -> { count, until }

/** Telt een poging; false als het maximum binnen het tijdvak is bereikt. */
export function allow(name, req, max, windowMs) {
  const now = Date.now();
  if (buckets.size > 5000) for (const [k, b] of buckets) if (b.until <= now) buckets.delete(k);
  const key = `${name}|${req.socket.remoteAddress || ''}`;
  const b = buckets.get(key);
  if (!b || b.until <= now) {
    buckets.set(key, { count: 1, until: now + windowMs });
    return true;
  }
  b.count++;
  return b.count <= max;
}

export const tooMany = (res) => res.status(429).json({ error: 'Te veel verzoeken. Wacht even en probeer het opnieuw.' });
