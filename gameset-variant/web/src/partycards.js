// Eigen kaartjes voor Alles uit de kast. Aanvullen mag: één regel per kaartje, achteraan.
// same = onderwerp, act en draw = wat je uitbeeldt of tekent, quiz = [vraag, antwoord] of met keuzes [vraag, antwoord, A, B, C], ban = [woord, vier verboden woorden].
const lines = (s) => s.trim().split('\n').map((x) => x.trim());
const pairs = (s) => lines(s).map((x) => x.split(' | '));

export const CARDS = {
  same: lines(`
    Een automerk
    Een supermarkt
    Een smaak chips
    Een frisdrank
    Een biermerk
    Een beleg op brood
    Een groente die kinderen niet lusten
    Een Disneyfiguur
    Een superheld
    Een voetbalclub
    Een Nederlandse zanger
    Een Nederlandse zangeres
    Een kledingwinkel
    Een sportmerk
    Een smaak ijs
    Een topping op pizza
    Een snack uit de frituur
    Een saus bij de friet
    Iets wat je eet met oud en nieuw
    Iets wat je eet met Kerst
    Een soort kaas
    Een pastagerecht
    Een vakantieland
    Een grote stad in Nederland
    Een stad in België
    Een bekende tovenaar
    Een figuur uit een sprookje
    Een schoonmaakmerk
    Een telefoonmerk
    Een app op je telefoon
    Een streamingdienst
    Een televisiezender
    Een presentator op tv
    Een quiz of spelprogramma op tv
    Een figuur uit Sesamstraat
    Een bordspel
    Een soort snoep
    Een chocolademerk
    Een koekje bij de koffie
    Een cocktail
    Een soort fruit
    Een pretpark
    Een attractie op de kermis
    Een bouwmarkt
    Een merk tandpasta
    Een figuur uit een computerspel
    Een beroemde piraat
    Een bekende James Bond-acteur
    Een vliegtuigmaatschappij
    Een fastfoodketen
    Een soort soep
    Een ontbijtproduct
    Een huisdier
    Een dansstijl
    Een muziekinstrument
    Een lid van de koninklijke familie
    Een Olympische sport
    Een merk wasmiddel
    Een karaokenummer
    Een cadeau dat niemand wil
    Een formule 1-coureur
    Een wielrenner
    Een cabaretier
    Een nieuwslezer
    Een Amerikaanse president
    Een schilder
    Een schaatser
    Een boyband
    Een meidengroep
    Een duo dat samen zingt
    Een kerstfilm
    Een tekenfilm uit je jeugd
    Een Nederlandse film
    Een serie op Netflix
    Een soap
    Een film met een vervolg
    Een schurk uit een film
    Een Waddeneiland
    Een Griekse god
    Een planeet
    Een rivier
    Een hoofdstad in Europa
    Een eiland om vakantie te vieren
    Een dag waarop je vrij bent
    Iets wat je op de camping vergeet
    Iets wat je bij de bakker koopt
    Iets in een EHBO-doos
    Iets wat in elke keukenla ligt
    Iets wat je kwijt bent als je haast hebt
    Iets wat je doet als de wifi uitvalt
    Een smoes om te laat te komen
    Een goed voornemen
    Een ergernis in het verkeer
    Een klusje dat je uitstelt
    Een woord dat je tegen een baby zegt
    Een beroep met een uniform
    Een vak op school
    Een bloem
    Een vogel in de tuin
    Een groot modehuis`),
  act: lines(`
    Een ei bakken
    Een luier verschonen
    Een selfie maken
    Inparkeren
    Een contactlens zoeken
    Een kerstboom optuigen
    Oliebollen bakken
    Vuurwerk afsteken
    Een slapende baby neerleggen
    Een spin vangen
    Een te strakke broek aantrekken
    Bellen zonder bereik
    De afwasmachine inruimen
    Een kat die een pil moet
    Een IKEA-kast in elkaar zetten
    Een wesp aan tafel
    Vissen
    Een band plakken
    Wakker worden met een kater
    Een pinautomaat die je pas opeet
    Titanic
    Jaws
    Star Wars
    Harry Potter
    Jurassic Park
    The Lion King
    Dirty Dancing
    Rocky
    Home Alone
    Spider-Man
    Heel Holland Bakt
    Boer zoekt Vrouw
    Wie is de Mol?
    Flodder
    We Will Rock You
    Macarena
    Vogeltjesdans
    De kat uit de boom kijken
    Met de deur in huis vallen
    Het regent pijpenstelen
    Een olifant in een porseleinkast
    Boter op je hoofd hebben
    Met je neus in de boter vallen
    De koe bij de horens vatten
    Iemand een oor aannaaien
    Tandarts
    Dirigent
    Buschauffeur
    Kapper
    Goochelaar
    Scheidsrechter
    Stewardess
    Stratenmaker
    Badmeester
    Mister Bean
    Zwarte panter
    Sneeuwpop
    Een dronken pinguïn
    Een haan die de wekker uitzet
    Michael Jackson
    Freddie Mercury
    Charlie Chaplin
    Elvis Presley
    Max Verstappen
    Tina Turner
    Zorro
    Sneeuwwitje
    Edward Scissorhands
    King Kong
    E.T.
    Forrest Gump
    Pirates of the Caribbean
    Mission: Impossible
    Ghostbusters
    Grease
    Baywatch
    Game of Thrones
    The Walking Dead
    Expeditie Robinson
    Ik hou van Holland
    Bloed, zweet en tranen
    Gangnam Style
    Van een mug een olifant maken
    Iemand om je vinger winden
    De handdoek in de ring gooien
    Op eieren lopen
    Uit je dak gaan
    Door de mand vallen
    De bloemetjes buiten zetten
    Op hete kolen zitten
    Een wachtwoord vergeten
    Een videovergadering zonder geluid
    Met een winkelwagen die naar links trekt
    Schoenen passen
    Een zonnebril zoeken die op je hoofd staat
    Een parasol in de storm
    Een lamp ophangen
    Naar de sauna gaan
    Bungeejumpen
    Sumoworstelaar`),
  quiz: pairs(`
    Hoeveel poten heeft een spin? | 8
    Wat is de hoofdstad van Australië? | Canberra
    Welke planeet staat het dichtst bij de zon? | Mercurius
    Hoeveel provincies heeft Nederland? | 12
    Wat is de langste rivier van Europa? | De Wolga
    Wie schilderde De Nachtwacht? | Rembrandt van Rijn
    In welk jaar viel de Berlijnse Muur? | 1989
    Hoeveel snaren heeft een viool? | 4
    Wat is het grootste zoogdier ter wereld? | De blauwe vinvis
    Welk land heeft een rood esdoornblad in de vlag? | Canada
    Hoeveel ringen staan er in het Olympische logo? | 5
    Wat is de hoofdstad van Portugal? | Lissabon
    Welk metaal is vloeibaar bij kamertemperatuur? | Kwik
    Hoeveel tanden heeft een volwassene met een compleet gebit? | 32
    Wie schreef het dagboek in Het Achterhuis? | Anne Frank
    Wat is de hoogste berg van Nederland op het vasteland? | De Vaalserberg
    Uit welk land komt de sport sumo? | Japan
    Hoeveel minuten duurt een voetbalwedstrijd zonder verlenging? | 90
    Welke kleur krijg je als je blauw en geel mengt? | Groen
    Wat is de chemische formule van water? | H2O
    Welk dier staat op het logo van Ferrari? | Een paard
    In welke stad staat de Sagrada Família? | Barcelona
    Hoeveel vakjes heeft een schaakbord? | 64
    Wie was de eerste mens op de maan? | Neil Armstrong
    Wat is de hoofdstad van Canada? | Ottawa
    Welke vogel kan achteruit vliegen? | De kolibrie
    Hoeveel elfstedensteden zijn er? | 11
    Van welke vrucht wordt guacamole gemaakt? | Avocado
    In welk land liggen de meeste piramides van Gizeh? | Egypte
    Wat is het kleinste land ter wereld? | Vaticaanstad
    Welke groep zong Dancing Queen? | ABBA
    Hoeveel kaarten zitten er in een kaartspel zonder jokers? | 52
    Wat meet je met een barometer? | Luchtdruk
    Welk eiland is het grootste Nederlandse Waddeneiland? | Texel
    Wat is de munteenheid van Zwitserland? | De Zwitserse frank
    Hoe heet een groep wolven? | Een roedel
    Welke zeestraat ligt tussen Engeland en Frankrijk? | Het Kanaal
    Hoeveel harten heeft een octopus? | 3
    In welk jaar begon de Eerste Wereldoorlog? | 1914
    Welk instrument heeft 88 toetsen? | De piano
    Wat is de hoofdstad van Turkije? | Ankara
    Welk ingrediënt laat brood rijzen? | Gist
    Hoeveel spelers staan er per team in het veld bij volleybal? | 6
    Hoe heet de hond van Kuifje? | Bobbie
    Welke planeet heeft de bekendste ringen? | Saturnus
    Wat is het hardste natuurlijke materiaal? | Diamant
    Uit welk land komt paella? | Spanje
    Hoeveel dagen heeft een schrikkeljaar? | 366
    Welk orgaan maakt insuline? | De alvleesklier
    In welke stad staat het Atomium? | Brussel
    Wie is de baas van de Smurfen? | Grote Smurf
    Hoeveel zijden heeft een zeshoek? | 6
    Van welk dier komt wol meestal? | Het schaap
    Welke oceaan ligt tussen Europa en Amerika? | De Atlantische Oceaan
    Wat is het Romeinse cijfer voor 50? | L
    Welk land won het WK voetbal van 2010? | Spanje
    Hoe noem je een baby van een kangoeroe? | Een joey
    Welke letter ligt op het toetsenbord rechts naast de Q? | W
    Hoeveel seconden zitten er in een uur? | 3600
    In welk land staat de toren van Pisa? | Italië
    Bananen groeien aan een boom. Waar of niet waar? | Niet waar. Een bananenplant heeft geen houten stam en is dus geen boom
    De Chinese Muur is met het blote oog te zien vanaf de maan. Waar of niet waar? | Niet waar. Daar is hij veel te smal voor
    Een tomaat is plantkundig gezien een vrucht. Waar of niet waar? | Waar
    Goudvissen onthouden maar drie seconden iets. Waar of niet waar? | Niet waar. Ze kunnen dingen maandenlang onthouden
    Een struisvogel steekt bij gevaar zijn kop in het zand. Waar of niet waar? | Niet waar. Hij rent weg of gaat plat liggen
    Een dag op Venus duurt langer dan een jaar op Venus. Waar of niet waar? | Waar. Venus draait heel langzaam om haar as
    De bliksem slaat nooit twee keer in op dezelfde plek. Waar of niet waar? | Niet waar. Hoge torens worden vaak meerdere keren geraakt
    De Eiffeltoren is in de zomer iets hoger dan in de winter. Waar of niet waar? | Waar. Het ijzer zet uit door de warmte
    Sushi betekent rauwe vis. Waar of niet waar? | Niet waar. Het woord slaat op de rijst met azijn
    Bugs Bunny is een figuur van Disney. Waar of niet waar? | Niet waar. Hij is van Warner Bros.
    Het Vrijheidsbeeld was een cadeau van Frankrijk. Waar of niet waar? | Waar
    Een kameel bewaart water in zijn bulten. Waar of niet waar? | Niet waar. Er zit vet in
    De Titanic zonk op haar eerste reis met passagiers. Waar of niet waar? | Waar
    Monaco is kleiner dan Vaticaanstad. Waar of niet waar? | Niet waar. Vaticaanstad is het kleinste land
    De Republiek Ierland hoort bij het Verenigd Koninkrijk. Waar of niet waar? | Niet waar. Alleen Noord-Ierland hoort erbij
    Freddie Mercury werd geboren op Zanzibar. Waar of niet waar? | Waar
    Een octopus heeft blauw bloed. Waar of niet waar? | Waar. Dat komt door koper in het bloed
    Op de Vaalserberg komen drie landen samen. Waar of niet waar? | Waar. Nederland, België en Duitsland
    De Olympische Zomerspelen zijn ooit in Amsterdam gehouden. Waar of niet waar? | Waar. In 1928
    De Elfstedentocht van 1987 was de laatste. Waar of niet waar? | Niet waar. In 1997 was er nog een
    Duncan Laurence won het Songfestival met Arcade. Waar of niet waar? | Waar. In 2019
    Alle ijsberen zijn linkshandig. Waar of niet waar? | Niet waar. Dat is een fabeltje
    Welke stad ligt het noordelijkst? | C. Berlijn | Amsterdam | Londen | Berlijn
    Wat is een zeekomkommer? | B. Een dier | Een groente | Een dier | Een schelp
    Wat betekent het Japanse woord karaoke letterlijk? | A. Leeg orkest | Leeg orkest | Dronken zanger | Gouden stem
    Welk land heeft de meeste inwoners? | B. India | China | India | Verenigde Staten
    Hoeveel botten heeft een volwassen mens ongeveer? | B. 206 | 106 | 206 | 306
    In welk land ligt Timboektoe? | A. Mali | Mali | Marokko | Madagaskar
    Met welk onderdeel begint een triatlon? | C. Zwemmen | Fietsen | Hardlopen | Zwemmen
    Waar wordt tequila van gemaakt? | A. Agave | Agave | Suikerriet | Maïs
    Wat verzamelt een filatelist? | B. Postzegels | Munten | Postzegels | Sigarenbandjes
    Welk dier is geen zoogdier? | C. Pinguïn | Dolfijn | Vleermuis | Pinguïn
    Wat is een brother-in-law in het Nederlands? | B. Zwager | Halfbroer | Zwager | Stiefbroer
    Welk land grenst niet aan Duitsland? | C. Italië | Denemarken | Polen | Italië
    Hoeveel is 15 procent van 200? | B. 30 | 20 | 30 | 35
    Welke artiest heet eigenlijk Stefani Germanotta? | A. Lady Gaga | Lady Gaga | Katy Perry | Pink
    Wat is de juiste spelling? | B. Onmiddellijk | Onmiddelijk | Onmiddellijk | Onmidellijk
    Hoeveel kleuren heeft een gewone Rubiks kubus? | B. 6 | 4 | 6 | 8
    Welk gas zit het meest in de lucht die we inademen? | B. Stikstof | Zuurstof | Stikstof | Koolstofdioxide
    Welke kaas hoort in tiramisu? | B. Mascarpone | Mozzarella | Mascarpone | Ricotta
    Op welk eiland ligt de stad Palma? | A. Mallorca | Mallorca | Ibiza | Menorca
    Hoe heet de angst voor spinnen? | B. Arachnofobie | Claustrofobie | Arachnofobie | Agorafobie
    Welk getal is een priemgetal? | C. 29 | 21 | 27 | 29
    Welke hoofdstad ligt aan de Donau? | B. Boedapest | Praag | Boedapest | Warschau
    Hoe lang is een marathon ongeveer? | B. 42 kilometer | 36 kilometer | 42 kilometer | 48 kilometer
    Met welk lied won Teach-In in 1975 het Songfestival? | A. Ding-a-dong | Ding-a-dong | Een beetje | De troubadour
    Wat voor dier is Baloe uit Jungle Book? | A. Een beer | Een beer | Een panter | Een tijger
    Wie speelt Jack in de film Titanic? | Leonardo DiCaprio
    Wie schreef de boeken over Harry Potter? | J.K. Rowling
    Welke band maakte Bohemian Rhapsody? | Queen
    Hoe heet de butler van Batman? | Alfred
    Welke vulkaan verwoestte de stad Pompeï? | De Vesuvius
    Uit welke stad kwamen The Beatles? | Liverpool
    Wat is het tegenovergestelde van een optimist? | Een pessimist`),
  draw: lines(`
    Paraplu
    Vuurtoren
    Zaklamp
    Stofzuiger
    Kurkentrekker
    Wasmachine
    Rolstoel
    Tandenborstel
    Vliegende schotel
    Luchtballon
    Gieter
    Strijkbout
    Hangmat
    Skateboard
    Kruiwagen
    Zandloper
    Vogelverschrikker
    Verkeerslicht
    Koptelefoon
    Oliebol
    Champagnefles
    Slee
    Kerstkrans
    Vuurpijl
    Schildpad
    Kameel
    Octopus
    Egel
    Giraffe
    Pinguïn
    Vleermuis
    Slak
    Krokodil
    Kwal
    Flamingo
    Zeepaardje
    Vlieg
    Kangoeroe
    Eiffeltoren
    Piramide
    Vrijheidsbeeld
    Camping
    Zwembad
    Rotonde
    Woestijn
    Vliegveld
    Bioscoop
    Kasteel
    Boerderij
    Vulkaan
    Dracula
    Sinterklaas
    Zeemeermin
    Cowboy
    Astronaut
    Clown
    Piraat
    Robin Hood
    Frankenstein
    Roodkapje
    Mickey Mouse
    Shrek
    Nijntje
    Batman
    Harry Potter
    Pinokkio
    SpongeBob
    Donald Trump
    Elton John
    Vincent van Gogh
    Albert Einstein
    Mona Lisa
    Darth Vader
    Pikachu
    Dolly Parton
    Napoleon
    Scheve toren van Pisa
    Big Ben
    Stonehenge
    Route 66
    Molen
    Bakfiets
    Caravan
    Achtbaan
    Reuzenrad
    Trampoline
    Drumstel
    Accordeon
    Skilift
    Elfstedentocht
    Barbecue
    Hamburger
    Frikandel speciaal
    Tompouce
    Stroopwafel
    Eenhoorn
    Robotstofzuiger
    Selfiestick
    Flitspaal
    Laadpaal`),
  ban: lines(`
    Napoleon | Frankrijk, keizer, klein, Waterloo
    Cleopatra | Egypte, koningin, slang, neus
    Albert Einstein | relativiteit, genie, haar, natuurkunde
    Vincent van Gogh | oor, schilder, zonnebloemen, sterrennacht
    Willem van Oranje | Delft, vader, vaderland, Wilhelmus
    Elvis Presley | rock, king, Graceland, heupen
    Madonna | zangeres, pop, Like a Virgin, Maria
    Johan Cruijff | voetbal, Ajax, nummer 14, Barcelona
    Max Verstappen | racen, Formule 1, Red Bull, auto
    Leonardo da Vinci | Mona Lisa, schilder, uitvinder, Italië
    Charlie Chaplin | stomme film, snor, bolhoed, wandelstok
    Marilyn Monroe | blond, jurk, actrice, diamanten
    Columbus | Amerika, ontdekken, schip, 1492
    Julius Caesar | Rome, keizer, Brutus, salade
    Robin Hood | pijl, boog, rijk, arm
    Sherlock Holmes | detective, Watson, pijp, Londen
    Tarzan | jungle, Jane, liaan, aap
    Assepoester | schoen, bal, prins, pompoen
    Pinokkio | neus, liegen, hout, pop
    James Bond | 007, spion, martini, Engels
    Amsterdam | hoofdstad, grachten, Ajax, fietsen
    Parijs | Frankrijk, Eiffeltoren, liefde, stad
    New York | Vrijheidsbeeld, Amerika, appel, Manhattan
    Venetië | gondel, water, Italië, kanaal
    Efteling | pretpark, sprookjes, Kaatsheuvel, attractie
    Noordpool | ijs, koud, ijsbeer, kerstman
    Maastricht | Vrijthof, Limburg, André Rieu, vlaai
    Schiphol | vliegtuig, luchthaven, koffer, Amsterdam
    Oktoberfest | bier, Duitsland, München, lederhosen
    Strand | zand, zee, zon, handdoek
    Tandarts | tanden, boor, gebit, stoel
    Bruiloft | trouwen, bruid, ring, taart
    Vakantie | reizen, vrij, zon, koffer
    File | auto, stilstaan, snelweg, druk
    Verjaardag | taart, jaar, cadeau, kaarsjes
    Wekker | tijd, slapen, opstaan, alarm
    Regenboog | kleuren, regen, zon, lucht
    Sneeuwpop | wit, winter, wortel, koud
    Vuurwerk | knal, oud en nieuw, pijl, lucht
    Champagne | bubbels, fles, kurk, proosten
    Goede voornemens | januari, stoppen, sporten, beloven
    Kater | alcohol, hoofdpijn, drinken, kat
    Karaoke | zingen, microfoon, tekst, liedje
    Carnaval | verkleden, optocht, Limburg, feest
    Pannenkoek | meel, ei, stroop, bakken
    Friet | aardappel, mayonaise, vet, snack
    Koffie | drinken, cafeïne, kopje, zwart
    Spook | wit, boe, laken, eng
    Droom | slapen, nacht, bed, wakker
    Vlinder | rups, vleugels, insect, buik
    Dieet | afvallen, eten, gewicht, lijn
    Wifi | internet, wachtwoord, draadloos, verbinding
    Afstandsbediening | tv, knop, batterij, zender
    Lift | omhoog, verdieping, trap, gebouw
    Zwaartekracht | vallen, aarde, Newton, appel
    Vriendschap | maat, samen, vertrouwen, kameraad
    Jaloezie | afgunst, raam, groen, relatie
    Democratie | stemmen, verkiezingen, volk, land
    Inflatie | duur, geld, prijzen, stijgen
    Geluk | klavertje, blij, pech, hoefijzer
    Lady Gaga | zangeres, Poker Face, pop, jurk
    Nelson Mandela | Zuid-Afrika, president, gevangenis, apartheid
    Rembrandt | schilder, Nachtwacht, Leiden, licht
    André Hazes | zanger, bier, hoed, Amsterdam
    Anky van Grunsven | paard, dressuur, goud, Olympisch
    Marco Borsato | zanger, Italiaans, Dromen, bedrog
    Steve Jobs | Apple, iPhone, computer, coltrui
    Bill Gates | Microsoft, computer, rijk, Windows
    Mozart | componist, Oostenrijk, piano, klassiek
    Usain Bolt | sprinten, Jamaica, snel, honderd meter
    Asterix | Galliër, Obelix, toverdrank, Romeinen
    Garfield | kat, lasagne, oranje, maandag
    Batman | vleermuis, Robin, Gotham, masker
    Dracula | vampier, bloed, tanden, Transsylvanië
    Frankenstein | monster, bouten, wetenschapper, groen
    Friends | serie, zes, koffie, New York
    Titanic | schip, ijsberg, zinken, Jack
    Netflix | serie, film, kijken, abonnement
    Sahara | woestijn, zand, Afrika, droog
    IJsland | geiser, vulkaan, eiland, Reykjavik
    Las Vegas | gokken, casino, Amerika, woestijn
    Rome | Italië, Colosseum, paus, stad
    Texel | eiland, schapen, boot, Wadden
    Giethoorn | boot, dorp, water, bruggetjes
    Deltawerken | water, Zeeland, dam, storm
    Elfstedentocht | schaatsen, Friesland, ijs, kou
    Koningsdag | oranje, vrijmarkt, april, Willem-Alexander
    Sinterklaas | mijter, pakjes, stoomboot, december
    Elfje | klein, vleugels, oren, sprookje
    Uitverkoop | korting, kopen, solden, winkel
    Hooikoorts | niezen, pollen, gras, neus
    Puberteit | tiener, puistjes, hormonen, groeien
    Muggenbult | jeuk, prikken, insect, krabben
    Podcast | luisteren, aflevering, praten, opname
    Influencer | Instagram, volgers, reclame, bekend
    Blind date | onbekend, afspraak, liefde, koppelen
    Escaperoom | puzzel, kamer, uur, ontsnappen
    Zwarte gat | ruimte, ster, licht, zuigen
    Fossiel | dinosaurus, steen, oud, bot
    Horoscoop | sterren, sterrenbeeld, toekomst, voorspellen`).map((x) => {
    const [word, no] = x.split(' | ');
    return [word, no.split(', ')];
  }),
};
