// Eigen kaartjes voor Alles uit de kast. Aanvullen mag: één regel per kaartje, achteraan.
// same = onderwerp, act en draw = wat je uitbeeldt of tekent, quiz = [vraag, antwoord], ban = [woord, vier verboden woorden].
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
    Een cadeau dat niemand wil`),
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
    Michael Jackson`),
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
    In welk land staat de toren van Pisa? | Italië`),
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
    Roodkapje`),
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
    Geluk | klavertje, blij, pech, hoefijzer`).map((x) => {
    const [word, no] = x.split(' | ');
    return [word, no.split(', ')];
  }),
};
