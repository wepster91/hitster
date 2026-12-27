// Voorbeelden naar echte antwoorden van Wikipedia (en/nl/de).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseTitle, decide, isOtherVersion, musicbrainzYear, pageTitles, pagesWithAliases, sameArtist, sameTitle, wikipediaYear } from '../src/research.js';

const page = (title, content) => ({ title, revisions: [{ slots: { main: { content } } }] });

test('titels en artiesten vergelijken', () => {
  assert.equal(baseTitle("Got the Feelin' - Radio Edit"), "Got the Feelin'");
  assert.equal(baseTitle('Karma Police (feat. X)'), 'Karma Police');
  assert.equal(baseTitle('Alive'), 'Alive');
  assert.ok(isOtherVersion('Layla - Live Acoustic'));
  assert.ok(!isOtherVersion('Alive'));
  assert.ok(sameTitle('Major Tom (völlig losgelöst)', 'Major Tom'));
  assert.ok(!sameTitle('Hello', 'Hello Again'));
  assert.ok(sameArtist('Beatles', ['The Beatles']));
  assert.ok(sameArtist('Simon & Garfunkel', ['Simon and Garfunkel']));
  assert.ok(!sameArtist('Queensrÿche', ['Queen']));
});

test('Wikipedia: Engels, Nederlands en Duits', () => {
  const en = `{{Infobox song\n| name = Got the Feelin{{'-}}\n| artist = [[Five (group)|Five]]\n| released = {{start date|1998|6|2|df=y}}<ref>{{cite web|date=2020}}</ref>\n| recorded = 1996\n| prev_year = 1997\n}}`;
  assert.deepEqual(wikipediaYear([page('Five (group)', '{{Infobox musical artist|name=Five}}'), page("Got the Feelin'", en)], "Got the Feelin'", ['Five']), { year: 1998, page: "Got the Feelin'" });
  const nl = "{{Infobox single\n| Titel = ''Dag zuster Ursula''\n| Artiest = [[Rob de Nijs]]\n| Releasedatum = [[1973]]\n| Vorige = 1972<br />x\n}}";
  assert.equal(wikipediaYear([page('Dag zuster Ursula', nl)], 'Dag Zuster Ursula', ['Rob De Nijs']).year, 1973);
  const de = '{{Infobox Song\n| Titel = Major Tom\n| Interpret = [[Peter Schilling]]\n| Veröffentlichung = [[Musikjahr 1982|November 1982]]\n}}';
  assert.equal(wikipediaYear([page('Major Tom (völlig losgelöst)', de)], 'Major Tom', ['Peter Schilling']).year, 1982);
});

test('Wikipedia: cover en origineel op één pagina', () => {
  const t = '{{Infobox song|name=Valerie|artist=[[The Zutons]]|released=19 June 2006}} tekst {{Infobox song|name=Valerie|artist={{hlist|[[Mark Ronson]]|[[Amy Winehouse]]}}|released={{Start date|2007|10|15}}}}';
  assert.equal(wikipediaYear([page('Valerie (The Zutons song)', t)], 'Valerie', ['Mark Ronson', 'Amy Winehouse']).year, 2007);
  assert.equal(wikipediaYear([page('Valerie (The Zutons song)', t)], 'Valerie', ['The Zutons']).year, 2006);
  assert.equal(wikipediaYear([page('Valerie (The Zutons song)', t)], 'Valerie', ['Steve Winwood']), null);
});

test('Wikipedia: veel titels per verzoek, met doorverwijzingen', () => {
  assert.deepEqual(pageTitles('en', 'Murder On The Dancefloor', 'X'), ['Murder On The Dancefloor', 'Murder On The Dancefloor (song)', 'Murder On The Dancefloor (X song)', 'Murder on the Dancefloor', 'Murder on the Dancefloor (song)', 'Murder on the Dancefloor (X song)']);
  assert.deepEqual(pageTitles('en', 'A|B', 'X'), []);
  const box = '{{Infobox song|name=Officiële Naam|artist=X|released=1979}}';
  const pages = pagesWithAliases({ redirects: [{ from: 'Bijnaam', to: 'Officiële Naam' }], pages: [{ title: 'Weg', missing: true }, page('Officiële Naam', box)] });
  assert.equal(pages.length, 1);
  assert.equal(wikipediaYear(pages, 'Bijnaam', ['X']).year, 1979);
});

test('MusicBrainz: vroegste echte studioversie', () => {
  const r = (title, name, date, extra = {}) => ({ title, 'first-release-date': date, 'artist-credit': [{ name }], ...extra });
  const list = [r('Hello', 'Adele', '2015-10-23'), r('Hello', 'Adele', '2014', { disambiguation: 'live' }), r('Hello (karaoke)', 'X', '1990'), r('Hello Again', 'Adele', '1999'), r('Hello', 'Adele', '')];
  assert.deepEqual(musicbrainzYear(list, 'Hello', ['Adele']), { year: 2015, seen: [2015] });
  assert.equal(musicbrainzYear([], 'x', ['y']), null);
});

test('beslissen', () => {
  assert.deepEqual(decide({ wikipedia: { year: 1998 }, musicbrainz: { year: 1998 } }), { year: 1998, status: 'eens', basis: 'wikipedia+musicbrainz' });
  assert.deepEqual(decide({ wikipedia: { year: 1998 }, musicbrainz: { year: 1997 } }), { year: 1998, status: 'bijna', basis: null });
  assert.equal(decide({ wikipedia: { year: 1998 }, musicbrainz: { year: 2003 } }).status, 'verschil');
  assert.equal(decide({ musicbrainz: { year: 2003 } }).status, 'een-bron');
  assert.equal(decide({ wikipedia: null }).status, 'geen');
  assert.equal(decide({ wikipedia: { year: 1998 }, spotify: { year: 1998 } }).status, 'eens');
  assert.equal(decide({ wikipedia: { year: 1998 }, spotify: { year: 1998 }, musicbrainz: { year: 1980 } }).status, 'verschil');
  assert.equal(decide({ musicbrainz: { year: 2003 }, spotify: { year: 2003 } }).basis, 'musicbrainz+spotify');
});
