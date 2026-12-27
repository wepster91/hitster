// Geschudde stapel per editie: elke kaart komt één keer langs voordat er
// opnieuw wordt geschud. De stand blijft bewaard na herladen.
const key = (sku) => `hitster.speel.${sku}`;

export function shuffle(list, rnd = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function newDeck(numbers) {
  return { order: shuffle(numbers), pos: 0 };
}

export function loadDeck(sku, numbers) {
  try {
    const d = JSON.parse(localStorage.getItem(key(sku)));
    const all = new Set(numbers);
    if (d.order.length === all.size && d.order.every((n) => all.delete(n)) && d.pos >= 0 && d.pos <= d.order.length) return d;
  } catch {
    /* geen of ongeldige stand */
  }
  return newDeck(numbers);
}

export function saveDeck(sku, deck) {
  try {
    localStorage.setItem(key(sku), JSON.stringify(deck));
  } catch {
    /* opslag geblokkeerd: stand geldt alleen voor nu */
  }
}
