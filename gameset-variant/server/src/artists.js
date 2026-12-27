// Soloartiest of groep. Staat per kaart in gamesets/<sku>.json (artist_type), dus
// zonder internet beschikbaar. tools/artist-types.js en de editie-importeur vullen
// het eenmalig in vanuit de database van Hitster (veld ArtistType).

/** Vult ontbrekende artist_type in; bestaande (zelf verbeterde) waarden blijven. Geeft het aantal nieuwe terug. */
export function fillArtistTypes(cards, database) {
  const types = new Map();
  for (const set of database.gamesets || [])
    for (const c of set.gameset_data?.cards || []) if (c.ArtistType === 'solo' || c.ArtistType === 'group') types.set(c.Spotify, c.ArtistType);
  let added = 0;
  for (const c of cards) {
    if (c.artist_type || !types.has(c.spotify)) continue;
    c.artist_type = types.get(c.spotify);
    added++;
  }
  return added;
}

/** Type per kaart. Heeft een kaart er geen, dan helpt een kaart van dezelfde artiest (all = alle edities). */
export function typesFor(cards, all) {
  const names = new Map(); // artiest -> type, of null als kaarten elkaar tegenspreken
  for (const c of all) {
    if (!c.artist_type || c.artists?.length !== 1) continue;
    const name = c.artists[0].toLowerCase();
    names.set(name, names.has(name) && names.get(name) !== c.artist_type ? null : c.artist_type);
  }
  const out = {};
  for (const c of cards) {
    const type = c.artist_type || (c.artists?.length > 1 ? 'group' : names.get(c.artists?.[0]?.toLowerCase()));
    if (type) out[c.spotify] = type;
  }
  return out;
}
