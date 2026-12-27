# Hitster Kaartengenerator

Zelf-hostbare webapp die van Spotify-links printklare Hitster-kaarten maakt: QR-code met neonringen op de voorkant, artiest / jaartal / titel op een gekleurde achterkant. Herbouw in Node + React van [WhiteShunpo/hitster-card-generator](https://github.com/WhiteShunpo/hitster-card-generator) (Streamlit/Python, MIT).

## Starten

**Windows, zonder Docker:** dubbelklik `start-windows.bat` (vereist Node.js 20+). De eerste keer installeert en bouwt hij alles, daarna opent de app op http://localhost:3000.

**Docker / homelab:**

```bash
docker compose up -d --build
# → http://<host>:3000
```

Optioneel een Spotify API-sleutel voor playlists met meer dan ~100 nummers: `cp .env.example .env`, invullen, opnieuw `docker compose up -d`. Zonder sleutel werken losse tracklinks onbeperkt; je kunt de sleutel ook in de app zelf invullen (Instellingen → Algemeen).

### Ontwikkelen

```bash
cd server && npm install && npm run dev     # API op :3000
cd web    && npm install && npm run dev     # Vite op :5173, proxyt /api naar :3000
cd server && npm test                       # offline tests (fetch gemockt)
```

## Gebruik

1. **Nummers toevoegen** — in Spotify Desktop een playlist openen, `Ctrl+A`, `Ctrl+C`, plakken. Playlist- en albumlinks werken ook, net als `spotify:track:`-URI's en `intl-nl/`-links.
2. **Controleren** — jaartallen worden opgezocht via iTunes → MusicBrainz → Spotify. Pas fouten direct aan in de tabel, of klik ↻ om opnieuw te zoeken na het corrigeren van artiest/titel. Lijst wordt in de browser bewaard; export/import als `songs.json` (compatibel met het origineel).
3. **Apple Music (optioneel)** — kies bij Instellingen → *QR-code opent* voor Apple Music. Links worden via iTunes gezocht (alleen bij exact dezelfde artiest + titel); ontbrekende links zoek je in bulk of plak je via het ♫-icoon.
4. **PDF maken** — A4, voor- en achterkanten om en om, achterkant gespiegeld. Dubbelzijdig printen op *werkelijke grootte*.

## Architectuur

```
server/   Express (Node 22)
  src/spotify.js   input parsen, track-/playlistpagina's scrapen, optioneel Web API
  src/years.js     jaartal-lookup met globale rate limits (MusicBrainz 1 req/s,
                   iTunes back-off bij 403/429) en 7 dagen cache
  src/sanitize.js  "– Remastered 2011", "(feat. …)" etc. van titels halen
web/      React + Vite
  src/render.js    canvas-port van de Pillow-renderer (zelfde 2000×2000-maten)
  src/pdf.js       PDF in de browser met jsPDF
```

Kaarten worden in de browser getekend en de PDF wordt daar ook gemaakt, dus de server doet alleen het ophalen van metadata en blijft licht.

## Verschillen met het origineel

- Jaartal: iTunes-resultaten van dezelfde artiest krijgen voorrang (het origineel pakte het oudste resultaat van wie dan ook, waardoor covers soms een te vroeg jaar gaven); en een eerder Spotify-jaar wint van een later opzoekresultaat.
- Transparante QR op neonringen: de ringen lopen niet meer door de code heen, zodat elke kaart betrouwbaar scant.
- Zwart/wit QR-modules passen zich automatisch aan de achterplaat aan (in het origineel kon wit-op-wit ontstaan).
- Extra: kaartformaat, ruimte tussen kaarten, omslaan langs korte zijde, resolutie, albumlinks, JSON import/export, handmatige nummers, lange teksten krimpen automatisch.

## Omgevingsvariabelen

| Variabele | Standaard | |
|---|---|---|
| `PORT` | `3000` | |
| `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` | — | voor grote playlists |
| `MAX_TRACKS` | `1000` | max. per keer ophalen |
| `ITUNES_COUNTRY` | `NL` | Apple Music-winkel voor jaartallen en links |
| `MUSICBRAINZ_UA` | generiek | zet hier je contactadres in, volgens de MusicBrainz-etiquette |

Niet gelieerd aan Hitster of Jumbo. Montserrat-font: SIL Open Font License.
