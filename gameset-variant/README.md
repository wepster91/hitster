# Hitster Kaartengenerator — gameset-variant

Variant van de Hitster Kaartengenerator die ook gameset-JSON van [Webster](https://codeberg.org/derkades/webster) inleest. Draait op poort 3001, dus naast het origineel.

1. Klik **Open JSON-bestand** en kies bijvoorbeeld `aaaa0078.json` (meerdere tegelijk kan), of plak de JSON in het tekstvak.
2. Klik **Jaartallen zoeken**. De JSON bevat geen jaartallen; controleer de gevonden jaren.
3. De QR-code bevat standaard de originele Hitster-link: `http://www.hitstergame.com/nl/<SKU>/<card_number>`. Bij Instellingen kun je ook Spotify of Apple Music kiezen.
4. Maak de PDF.

De editie (SKU) komt uit de bestandsnaam. Staat die er niet in, of plak je JSON, dan vraagt de app erom. De parser staat in `web/src/gameset.js`, met tests via `cd web && npm test`.

## Mappen

| Map | Inhoud |
| --- | --- |
| `scripts/` | alles om te starten: spelen, installeren op de server, edities en jaartallen |
| `web/` | de website (React): speelpagina, kaartengenerator en beheer |
| `server/` | de server, met de edities in `gamesets/` en hulpprogramma's in `tools/` |
| `server/data/` | lopende spellen en instellingen; alleen lokaal, niet op GitHub |
| `documenten/` | losse Excel-lijsten |

## Editie toevoegen

Start `scripts/voeg-editie-toe.bat` en vul de SKU in, bijvoorbeeld `aaaa0029`. Kaartnummers en Spotify-id's komen uit de database van Hitster, titels en artiesten van de openbare Spotify-pagina's. Lukt een kaart niet, dan kies je: opnieuw proberen, de editie zonder die kaart toevoegen, titel en artiest zelf invullen, of niet toevoegen. Zoek daarna de jaartallen op met `scripts/zoek-jaartallen.bat`.

## Mobiel spelen

Open op je telefoon `http://<ip-van-je-pc>:3001/speel` (het adres staat in het venster van `scripts/start-windows.bat`). Kies een editie, laat de QR-code met een ander apparaat scannen en tik op **Toon kaartje**. Elke kaart komt één keer langs.

Zet de pagina op het beginscherm (iPhone/iPad: Safari, *Deel*, *Zet op beginscherm*) voor een eigen icoon en een schermvullend spel. Icoon en naam staan in `web/public/manifest.json` en `web/public/icons/`.

De speelpagina vraagt eerst welk spel je wilt: **Hitster** of **Match my Beat**. De tegel **Karaoke** opent de karaoke-app op een andere server (`KARAOKE_URL` in `web/src/speel.jsx`). Een lopend spel hervat je bovenaan dat startscherm; na herladen ga je gewoon verder waar je was.

**Match my Beat** (3 tot 10 spelers): iedereen heeft 7 kaartjes met een uitspraak over muziek, op zijn eigen telefoon of via *Kies hier* op het gedeelde toestel. Eén speler is de jury en kiest welk gespeeld kaartje het best bij het nummer past. Speelt iedereen op zijn eigen telefoon, dan speelt de jury ook de muziek af en bedient de ronde; een gedeeld toestel is dan niet nodig. De muziek komt uit een editie of uit je eigen afspeellijst. De 200 kaartjes staan in `web/src/beat-cards.js` (nieuwe achteraan toevoegen), de regels in `web/src/beat.js` en de schermen in `web/src/beat.jsx`.

Onder elke QR-code kies je per toestel **QR-code** of **Fragment**: een stukje van ongeveer 30 seconden in de browser, via de openbare Deezer-API (`server/src/previews.js`). De server bewaart geen links of geluid. Deezer staat dit alleen toe voor niet-commercieel gebruik.

Speltypes van Hitster (in de app staat bij elke spelsoort een i-knop met uitgebreide uitleg, uit `web/src/rules.jsx`):

- **Classic** — het originele spel met tokens. Iedereen begint met één kaart en 2 tokens (hooguit 5) en legt per beurt het nieuwe kaartje op de juiste plek in zijn tijdlijn. Voordat de kaart omgaat, mogen anderen *HITSTER* roepen: met 1 token wijzen ze een andere plek aan, en hebben zij gelijk, dan stelen ze de kaart. Overslaan kost 1 token, een kaart kopen 3 tokens (daarna sla je een beurt over). Titel én artiest noemen levert 1 token op. Eerste met 10 kaarten wint.
- **Bingo** — een speler draait aan de discobal, die kiest een van de vijf vragen (solo of groep, vóór 2000, decennium, jaar met speling; op Expert ook titel, artiest en het exacte jaar). Iedereen vult zijn antwoord in op zijn eigen telefoon (spelcode, *Meespelen*, je naam kiezen) of op het toestel van de spelleider, met een klok van 25 seconden; de app kijkt het na en de spelleider kan het aanpassen. Speelt iedereen op zijn eigen telefoon, dan bedient wie aan de discobal draait die ronde en is een gedeeld toestel niet nodig. Wie het goed heeft, krijgt een kruisje op zijn bingokaart in die kleur. De eerste volle rij, kolom of diagonaal wint. Op Beginner mag je bij precies het goede jaar een kruisje van een ander wissen. Hebben er meer tegelijk een volle lijn, dan volgt een beslissingsronde.
  Solo of groep staat per kaart in `server/gamesets/<sku>.json` (`artist_type`). `scripts/voeg-editie-toe.bat` vult het bij nieuwe edities in; voor bestaande edities draai je één keer `scripts/vul-solo-of-groep.bat`.
- **Flying Mic** — teams vangen de microfoon (virtueel: de app kiest team en kleur; echt: je geeft het zelf aan) en doen de opdracht van de kleur. Fout: het volgende team mag. Goed: je mag de kaart op je tijdlijn leggen. Eerste team met 8 kaarten wint.
- **Battle of the Generations** — elk team kiest een tijdperk (Vinyl Classics vóór 1985, Cassette & CD Hits 1985 t/m 2005, Streaming Era na 2005) en krijgt alleen kaarten uit die tijd. Bij een fout mag alleen een team met hetzelfde tijdperk het nog proberen.
- **Titel en artiest raden** — tik na het tonen op *Geraden* of *Niet geraden*.
- **Alleen kaarten** — zonder spelers of score.

Op een iPad (staand en liggend) staat het scorebord naast de QR-code en de tijdlijn eronder. Kaarten krijgen de kleur van hun jaar. Op een laptop staan kaart, tijdlijn en scorebord naast elkaar en werkt ook het toetsenbord: pijltjes, Enter, J/N, Ctrl+Z en F voor volledig scherm. `scripts/speel-op-laptop.bat` start de app en opent het spel in een eigen venster. Tot 10 spelers. Het lopende spel staat op de server (`server/data/games/`, 30 dagen na de laatste beurt opgeruimd) en heeft een code van vier letters. Met die code, of de QR-code achter de knop *Code*, spelen andere toestellen mee of tonen ze alleen het scorebord. Valt de verbinding weg, dan speel je door en wordt de stand later verstuurd. Op `/admin` zie je alle lopende spellen met hun code, stand en verbonden toestellen, en ruim je oude spellen op. Met *Stand aanpassen* verander je tokens, punten, kaarten, kruisjes en de beurt; die knop staat ook in het spel zelf op toestellen die op `/admin` zijn aangemeld. Bij het eerste bezoek kies je een wachtwoord met een eenmalige code, die in het venster van de app en in `data/admin-code.txt` staat. Ook de kaartengenerator en het wijzigen van jaartallen werken alleen na aanmelden; spelen kan zonder. Vergeten? Verwijder `server/data/admin.json` en start de app opnieuw.

Edities staan in `server/gamesets/<sku>.json`. Jaartallen worden bij de eerste keer opgezocht en bewaard in `server/data/years.json`; verbeteringen in de tabel van de kaartengenerator worden automatisch overgenomen. `server/verified-years.json` bevat nagekeken jaartallen (eigen lijst, plus zoekwerk gemarkeerd met `research`); die gaan boven automatisch gevonden jaren. Voor de overige kaarten vergelijkt `scripts/zoek-jaartallen.bat` Wikipedia (en/nl/de), MusicBrainz en Spotify; de uitkomst komt in `server/data/years-research.json` en wordt met `node tools/apply-years.js` verwerkt; handmatige keuzes staan in `tools/year-overrides.txt`.

---

Zelf-hostbare webapp die van Spotify-links printklare Hitster-kaarten maakt: QR-code met neonringen op de voorkant, artiest / jaartal / titel op een gekleurde achterkant. Herbouw in Node + React van [WhiteShunpo/hitster-card-generator](https://github.com/WhiteShunpo/hitster-card-generator) (Streamlit/Python, MIT).

## Starten

**Windows, zonder Docker:** dubbelklik `scripts/start-windows.bat` (vereist Node.js 20+). De eerste keer installeert en bouwt hij alles, daarna opent de app op http://localhost:3001.

**Op een Linux-server, vanaf Windows:** dubbelklik `scripts/installeer-op-server.bat` (standaard 192.168.2.38; een ander adres geef je mee als parameter). Het script kopieert de app via SSH en start `scripts/install-linux.sh`. Dat gebruikt Docker Compose als dat er is, en anders een systemd-service met Node.js. Nogmaals uitvoeren werkt de app bij. Spelen kan zonder inlog; de kaartengenerator en jaartallen wijzigen alleen na aanmelden op `/admin`.

**Docker / homelab:**

```bash
docker compose up -d --build
# → http://<host>:3001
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
