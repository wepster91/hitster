// Kaartjes voor Wie ben ik?: 'naam | omschrijving'. De omschrijving helpt de andere spelers bij het
// antwoorden en is de eerste hint. Nieuwe kaartjes altijd achteraan: spellen onthouden het nummer.
const cards = (text) => text.trim().split('\n').map((l) => l.trim().split(' | '));

export const WHO_CATS = {
  nl: { name: 'Bekende Nederlanders', icon: '🧡', question: 'Wie ben ik?', css: '#ffa64d' },
  world: { name: 'Wereldsterren', icon: '🌍', question: 'Wie ben ik?', css: '#8fc4ff' },
  thing: { name: 'Voorwerpen', icon: '📦', question: 'Wat ben ik?', css: '#9be8a8' },
  own: { name: 'Eigen kaartjes', icon: '✎', question: 'Wie of wat ben ik?', css: '#ffd23f' },
};

export const WHO = {
  nl: cards(`
    Koning Willem-Alexander | koning
    Koningin Máxima | koningin
    Prinses Beatrix | lid van het koningshuis
    Mark Rutte | politicus
    André Rieu | violist
    André Hazes | volkszanger
    Guus Meeuwis | zanger
    Frans Bauer | volkszanger
    Jan Smit | zanger uit Volendam
    Nick & Simon | zangduo uit Volendam
    Anouk | zangeres
    Ilse DeLange | zangeres
    Trijntje Oosterhuis | zangeres
    Davina Michelle | zangeres
    Duncan Laurence | zanger
    Joost Klein | zanger
    Snelle | zanger en rapper
    Suzan & Freek | zangduo
    Maan | zangeres
    Roxeanne Hazes | zangeres
    Gerard Joling | zanger
    Gordon | zanger en presentator
    René Froger | zanger
    Lee Towers | zanger uit Rotterdam
    Willeke Alberti | zangeres en actrice
    Corry Konings | zangeres
    Rob de Nijs | zanger
    Boudewijn de Groot | zanger
    Henny Vrienten | zanger van Doe Maar
    Anita Meyer | zangeres
    Glennis Grace | zangeres
    Edsilia Rombley | zangeres en presentatrice
    Tiësto | dj
    Armin van Buuren | dj
    Martin Garrix | dj
    Afrojack | dj
    Barry Hay | zanger van Golden Earring
    Johan Cruijff | voetballer
    Marco van Basten | voetballer
    Ruud Gullit | voetballer
    Virgil van Dijk | voetballer
    Arjen Robben | voetballer
    Wesley Sneijder | voetballer
    Robin van Persie | voetballer
    Edwin van der Sar | keeper
    Louis van Gaal | voetbaltrainer
    Lieke Martens | voetbalster
    Vivianne Miedema | voetbalster
    Johan Derksen | voetbalkenner op tv
    René van der Gijp | voetballer en tv-persoonlijkheid
    Wilfred Genee | presentator
    Max Verstappen | autocoureur
    Jos Verstappen | autocoureur
    Sven Kramer | schaatser
    Ireen Wüst | schaatsster
    Jutta Leerdam | schaatsster
    Sifan Hassan | hardloopster
    Femke Bol | atlete
    Dafne Schippers | atlete
    Epke Zonderland | turner
    Ranomi Kromowidjojo | zwemster
    Pieter van den Hoogenband | zwemmer
    Anky van Grunsven | ruiter
    Raymond van Barneveld | darter
    Michael van Gerwen | darter
    Mathieu van der Poel | wielrenner
    Joop Zoetemelk | wielrenner
    Tom Dumoulin | wielrenner
    Rico Verhoeven | kickbokser
    Erica Terpstra | zwemster en politica
    Linda de Mol | presentatrice
    John de Mol | televisiemaker
    Carlo Boszhard | presentator
    Irene Moors | presentatrice
    Chantal Janzen | actrice en presentatrice
    Wendy van Dijk | presentatrice
    Beau van Erven Dorens | presentator
    Arjen Lubach | presentator en cabaretier
    Eva Jinek | presentatrice
    Matthijs van Nieuwkerk | presentator
    Ivo Niehe | presentator
    Robert ten Brink | presentator
    Caroline Tensen | presentatrice
    Art Rooijakkers | presentator
    Rob Geus | tv-kok en keurmeester
    Peter R. de Vries | misdaadverslaggever
    Freek Vonk | bioloog op tv
    André Kuipers | astronaut
    Paul de Leeuw | presentator en zanger
    Jochem Myjer | cabaretier
    Youp van 't Hek | cabaretier
    Najib Amhali | cabaretier
    Bert Visscher | cabaretier
    Brigitte Kaandorp | cabaretière
    Herman Finkers | cabaretier
    Tineke Schouten | cabaretière
    André van Duin | komiek en presentator
    Carice van Houten | actrice
    Halina Reijn | actrice en regisseur
    Rutger Hauer | acteur
    Famke Janssen | actrice
    Michiel Huisman | acteur en zanger
    Georgina Verbaan | actrice
    Bridget Maasland | presentatrice
    Doutzen Kroes | model
    Patricia Paay | zangeres
    Patty Brard | tv-persoonlijkheid
    Enzo Knol | vlogger
    Dylan Haegens | youtuber
    NikkieTutorials | youtuber over make-up
    Viktor & Rolf | modeontwerpers
    Dick Bruna | tekenaar en schrijver
    Annie M.G. Schmidt | schrijfster
    Anne Frank | schreef een dagboek
    Rembrandt van Rijn | schilder
    Vincent van Gogh | schilder
    Johannes Vermeer | schilder
    Michiel de Ruyter | admiraal
    Willem van Oranje | Vader des Vaderlands
    Ome Willem | figuur uit een kinderprogramma
    Swiebertje | figuur uit een oude tv-serie
    Bassie | clown
    Adriaan | acrobaat
    Dirk Kuijt | voetballer
  `),
  world: cards(`
    Michael Jackson | zanger
    Madonna | zangeres
    Elvis Presley | zanger
    Freddie Mercury | zanger van Queen
    Beyoncé | zangeres
    Rihanna | zangeres
    Taylor Swift | zangeres
    Adele | zangeres
    Lady Gaga | zangeres
    Britney Spears | zangeres
    Justin Bieber | zanger
    Ed Sheeran | zanger
    Bruno Mars | zanger
    Harry Styles | zanger
    Shakira | zangeres
    Ariana Grande | zangeres
    Billie Eilish | zangeres
    Dua Lipa | zangeres
    Katy Perry | zangeres
    Miley Cyrus | zangeres en actrice
    Whitney Houston | zangeres
    Tina Turner | zangeres
    Celine Dion | zangeres
    Cher | zangeres en actrice
    Dolly Parton | countryzangeres
    Amy Winehouse | zangeres
    Elton John | zanger
    David Bowie | zanger
    Prince | zanger
    Bob Marley | reggaezanger
    John Lennon | muzikant van The Beatles
    Paul McCartney | muzikant van The Beatles
    Mick Jagger | zanger van The Rolling Stones
    Bruce Springsteen | zanger
    Jon Bon Jovi | rockzanger
    Kurt Cobain | zanger van Nirvana
    Bono | zanger van U2
    Robbie Williams | zanger
    Eminem | rapper
    Snoop Dogg | rapper
    Luciano Pavarotti | operazanger
    Andrea Bocelli | zanger
    David Guetta | dj
    Leonardo DiCaprio | acteur
    Brad Pitt | acteur
    Angelina Jolie | actrice
    Tom Cruise | acteur
    Tom Hanks | acteur
    Johnny Depp | acteur
    Will Smith | acteur en rapper
    George Clooney | acteur
    Julia Roberts | actrice
    Jennifer Aniston | actrice
    Emma Watson | actrice
    Daniel Radcliffe | acteur
    Daniel Craig | acteur
    Arnold Schwarzenegger | acteur en politicus
    Sylvester Stallone | acteur
    Dwayne Johnson | acteur en worstelaar
    Morgan Freeman | acteur
    Meryl Streep | actrice
    Robin Williams | acteur en komiek
    Jim Carrey | acteur en komiek
    Rowan Atkinson | acteur, bekend als Mr. Bean
    Charlie Chaplin | acteur in stomme films
    Marilyn Monroe | actrice
    Audrey Hepburn | actrice
    Bruce Lee | acteur en vechtsporter
    Jackie Chan | acteur en vechtsporter
    Steven Spielberg | filmregisseur
    Walt Disney | maker van tekenfilms
    Oprah Winfrey | presentatrice
    Kim Kardashian | realityster
    Paris Hilton | realityster
    Gordon Ramsay | kok
    Jamie Oliver | kok
    Lionel Messi | voetballer
    Cristiano Ronaldo | voetballer
    Diego Maradona | voetballer
    Pelé | voetballer
    David Beckham | voetballer
    Zinédine Zidane | voetballer
    Kylian Mbappé | voetballer
    Lewis Hamilton | autocoureur
    Michael Schumacher | autocoureur
    Roger Federer | tennisser
    Rafael Nadal | tennisser
    Serena Williams | tennisster
    Tiger Woods | golfer
    Michael Jordan | basketballer
    Usain Bolt | hardloper
    Michael Phelps | zwemmer
    Muhammad Ali | bokser
    Mike Tyson | bokser
    Lance Armstrong | wielrenner
    Barack Obama | politicus
    Donald Trump | politicus en zakenman
    John F. Kennedy | president
    Nelson Mandela | president en vrijheidsstrijder
    Koningin Elizabeth II | koningin
    Prinses Diana | prinses
    Moeder Teresa | hielp de armen
    Mahatma Gandhi | vrijheidsstrijder
    Martin Luther King | streed voor gelijke rechten
    Winston Churchill | politicus
    Napoleon Bonaparte | keizer en generaal
    Cleopatra | koningin van Egypte
    Julius Caesar | Romeins leider
    Albert Einstein | natuurkundige
    Isaac Newton | natuurkundige
    Stephen Hawking | natuurkundige
    Marie Curie | natuurkundige en scheikundige
    Neil Armstrong | astronaut
    Leonardo da Vinci | kunstenaar en uitvinder
    Pablo Picasso | schilder
    Salvador Dalí | schilder
    Wolfgang Amadeus Mozart | componist
    Ludwig van Beethoven | componist
    William Shakespeare | schrijver
    J.K. Rowling | schrijfster
    Steve Jobs | oprichter van een computerbedrijf
    Bill Gates | oprichter van een computerbedrijf
    Elon Musk | ondernemer
    Mark Zuckerberg | oprichter van een sociaal netwerk
    Christoffel Columbus | ontdekkingsreiziger
  `),
  thing: cards(`
    Stofzuiger | ding in huis
    Wasmachine | ding in huis
    Koelkast | ding in de keuken
    Magnetron | ding in de keuken
    Broodrooster | ding in de keuken
    Waterkoker | ding in de keuken
    Koffiezetapparaat | ding in de keuken
    Koekenpan | ding in de keuken
    Kaasschaaf | ding in de keuken
    Blikopener | ding in de keuken
    Kurkentrekker | ding in de keuken
    Vergiet | ding in de keuken
    Garde | ding in de keuken
    Vork | ding op tafel
    Zoutvaatje | ding op tafel
    Rietje | hoort bij drinken
    Wijnglas | hoort bij drinken
    Tandenborstel | ding in de badkamer
    Wc-rol | ding in de badkamer
    Haardroger | ding in de badkamer
    Zeep | ding in de badkamer
    Scheermes | ding in de badkamer
    Badeend | ding in de badkamer
    Weegschaal | ding in huis
    Spiegel | ding in huis
    Wekker | ding in de slaapkamer
    Kussen | ding in de slaapkamer
    Matras | ding in de slaapkamer
    Kapstok | ding in de gang
    Paraplu | neem je mee naar buiten
    Sleutelbos | neem je mee naar buiten
    Portemonnee | neem je mee naar buiten
    Zonnebril | iets om te dragen
    Horloge | iets om te dragen
    Trouwring | iets om te dragen
    Stropdas | iets om te dragen
    Bikini | iets om te dragen
    Slippers | iets om te dragen
    Hoge hakken | iets om te dragen
    Sjaal | iets om te dragen
    Rits | zit aan kleding
    Knoop | zit aan kleding
    Rugzak | iets om te dragen
    Koffer | hoort bij reizen
    Paspoort | hoort bij reizen
    Tent | hoort bij kamperen
    Slaapzak | hoort bij kamperen
    Luchtbed | hoort bij kamperen
    Caravan | hoort bij kamperen
    Barbecue | staat in de tuin
    Grasmaaier | staat in de tuin
    Gieter | staat in de tuin
    Tuinkabouter | staat in de tuin
    Trampoline | staat in de tuin
    Kruiwagen | staat in de tuin
    Hark | gereedschap
    Hamer | gereedschap
    Schroevendraaier | gereedschap
    Boormachine | gereedschap
    Ladder | gereedschap
    Rolmaat | gereedschap
    Plakband | ligt in een la
    Schaar | ligt in een la
    Batterij | ligt in een la
    Kaars | ding in huis
    Lamp | ding in huis
    Televisie | ding in de woonkamer
    Afstandsbediening | ding in de woonkamer
    Bankstel | ding in de woonkamer
    Laptop | elektronica
    Smartphone | elektronica
    Koptelefoon | elektronica
    Oplader | elektronica
    Fototoestel | elektronica
    Robotstofzuiger | elektronica
    Fiets | vervoer
    Fietsbel | onderdeel van iets
    Auto | vervoer
    Bus | vervoer
    Vliegtuig | vervoer
    Zeilboot | vervoer
    Step | vervoer
    Winkelwagen | staat bij de supermarkt
    Flitspaal | staat langs de weg
    Verkeerslicht | staat langs de weg
    Lantaarnpaal | staat langs de weg
    Brievenbus | staat op straat
    Molen | gebouw
    Bal | speelgoed
    Knuffelbeer | speelgoed
    Dobbelsteen | hoort bij spelletjes
    Kaartspel | hoort bij spelletjes
    Vlieger | speelgoed
    Glijbaan | staat in de speeltuin
    Schommel | staat in de speeltuin
    Piano | muziekinstrument
    Gitaar | muziekinstrument
    Trompet | muziekinstrument
    Drumstel | muziekinstrument
    Microfoon | hoort bij muziek
    Schaatsen | hoort bij sport
    Tennisracket | hoort bij sport
    Bowlingbal | hoort bij sport
    Fluitje | hoort bij sport
    Potlood | hoort bij school
    Gum | hoort bij school
    Boek | hoort bij school
    Schoolbord | hoort bij school
    Nietmachine | ding op kantoor
    Rekenmachine | ding op kantoor
    Kerstboom | hoort bij een feest
    Ballon | hoort bij een feest
    Slinger | hoort bij een feest
    Vuurpijl | hoort bij een feest
    Champagnefles | hoort bij een feest
    Thermometer | meet iets
    Pleister | uit de EHBO-doos
    Rollator | hulpmiddel
    Kinderwagen | hoort bij een baby
    Luier | hoort bij een baby
    Speen | hoort bij een baby
  `),
};

/** Vragen om op gang te komen, als je niets weet te bedenken. */
export const IDEAS = {
  person: ['Ben ik een man?', 'Leef ik nog?', 'Ken je mij van muziek?', 'Ben ik een sporter?', 'Zie je mij op tv of in films?', 'Ben ik ouder dan 50?', 'Ben ik Nederlands?', 'Heb ik een bijnaam of artiestennaam?'],
  thing: ['Pas ik in een broekzak?', 'Sta ik in huis?', 'Heb ik stroom nodig?', 'Gebruik je mij elke dag?', 'Ben ik van hout?', 'Kun je mij dragen?', 'Maak ik geluid?', 'Ben ik duurder dan 50 euro?'],
};
