// Uitgebreide uitleg per spelsoort, achter de i-knop.
import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import { MODES } from './game.js';

const TIMELINE = 'Leg het kaartje vóór, tussen of na de kaarten die er al liggen: sleep het, of tik de plek aan. Heeft een kaart op tafel hetzelfde jaar, dan is de plek ervoor en erna allebei goed. Tussen twee kaarten uit hetzelfde jaar kun je niets leggen.';
const SHARE = 'Met de spelcode bovenaan spelen andere toestellen mee, of tonen ze het scorebord op een tv of tablet.';
const STOP = 'Stoppen? Tik op Menu. Je kunt later verder spelen, of het spel beëindigen; dan stopt het voor iedereen en wordt het verwijderd.';
const SOUND = 'Onder de QR-code kies je hoe je het nummer hoort: QR-code scannen, of een fragment van ongeveer 30 seconden in de browser. Elk toestel onthoudt zijn eigen keuze.';
const UNDO = 'Verkeerd getikt? Met Ongedaan rechtsboven ga je een stap terug.';

const RULES = {
  timeline: {
    goal: 'Leg als eerste 10 kaarten op de juiste plek in je eigen tijdlijn. Bij de start kun je ook een ander aantal kiezen.',
    parts: [
      ['Voorbereiding', ['Iedereen krijgt van de app één open kaart en 2 tokens.', 'Spelen in teams kan ook: vul dan teamnamen in.']],
      [
        'Zo gaat een beurt',
        [
          'Laat de QR-code scannen of speel het fragment af, zodat je het nummer hoort.',
          TIMELINE,
          'Ligt je kaartje? Dan mogen de anderen HITSTER roepen (zie hieronder).',
          'Draai de kaart om. Goed: hij blijft in je tijdlijn. Fout: de kaart is weg, tenzij iemand hem met een token steelt.',
          'Daarna is de volgende speler aan de beurt.',
        ],
      ],
      [
        'Een token verdienen',
        [
          'Noem in je eigen beurt de titel én de artiest, voordat de kaart omgaat. Klopt het allebei, dan krijg je 1 token, ook als je kaart verkeerd ligt.',
          'De app kan dat niet horen: tik bij de uitslag zelf aan dat het goed was.',
          'Je hebt nooit meer dan 5 tokens.',
        ],
      ],
      [
        'Een token gebruiken',
        [
          'Nummer overslaan (1 token): in je eigen beurt neem je een andere kaart.',
          'HITSTER roepen (1 token): denk je dat een ander zijn kaart verkeerd legt? Roep HITSTER vóór het omdraaien en zet je token op de plek in zijn tijdlijn waar de kaart volgens jou hoort. Lag hij fout en heb jij het goed, dan steel je de kaart voor je eigen tijdlijn.',
          'Wie het eerst roept, zet het eerst. Op elke plek mag maar één token. Had de speler het zelf goed, dan houdt hij de kaart. Een ingezet token ben je altijd kwijt.',
          'Kaart kopen (3 tokens): je krijgt de volgende kaart van de stapel meteen op de juiste plek, zonder te raden. Dat mag altijd, ook buiten je beurt. Daarna sla je je eerstvolgende beurt over.',
        ],
      ],
      ['Handig om te weten', ['Werkt het nummer niet, tik dan op Nummer werkt niet? Je krijgt gratis een andere kaart. Ook als er geen jaartal bekend is, kost dat geen token.', 'Zijn jullie het niet eens met de uitslag? Kies dan Uitslag aanpassen.', SOUND, UNDO, SHARE, STOP]],
    ],
  },
  mic: {
    goal: 'Leg als eerste team 8 kaarten op de juiste plek in jullie tijdlijn. Een ander aantal kiezen kan ook.',
    parts: [
      ['Voorbereiding', ['Verdeel jullie in 2 tot 6 teams. Elk team krijgt één open kaart.', 'Kies of je een echte Flying Mic gebruikt of de virtuele in de app.']],
      [
        'Zo gaat een ronde',
        [
          'Laat de QR-code scannen (of speel het fragment af) en luister mee met alle teams.',
          'Herkent iemand het nummer? Gooi dan de microfoon. Bij de virtuele kiest de app een team en een kleur; bij de echte geven jullie zelf aan wie hem ving en welke kleur hij kreeg.',
          'Dat team doet de opdracht van de kleur, hardop of op de eigen telefoon. De spelleider ziet het antwoord en beslist. Twijfel je? Houd Antwoord bekijken ingedrukt.',
          'Opdracht fout? Dan mag het volgende team dezelfde opdracht proberen.',
          'Opdracht goed? Dan zien jullie de titel en artiest, en mag het team de kaart leggen, op de eigen telefoon of bij de spelleider. ' + TIMELINE,
          'Ligt de kaart verkeerd, dan is hij weg. Er is geen tweede kans.',
        ],
      ],
      ['De kleuren', ['Roze: noem de titel.', 'Blauw: noem de artiest of groep. Bij een samenwerking is de hoofdartiest genoeg.', 'Groen: is het een soloartiest of een groep?', 'Geel: zing een stukje tekst of neurie de melodie. De andere teams stemmen op hun telefoon of het goed was; de spelleider beslist.']],
      ['Handig om te weten', ['Meedoen met je telefoon: de spelleider tikt bovenaan op de spelcode, jij scant hem, tikt op Meespelen en kiest je team. Eén telefoon per team is genoeg.', 'Herkent niemand het nummer? Dan pakt de app een andere kaart.', SOUND, UNDO, SHARE, STOP]],
    ],
  },
  generations: {
    goal: 'Leg als eerste team 10 kaarten op de juiste plek in jullie tijdlijn, met alleen muziek uit jullie eigen tijd. Een ander aantal kiezen kan ook.',
    parts: [
      [
        'Voorbereiding',
        [
          'Verdeel jullie in 2 tot 6 teams en kies per team een tijdperk: Vinyl Classics (vóór 1985), Cassette & CD Hits (1985 t/m 2005) of Streaming Era (na 2005).',
          'Teams mogen hetzelfde tijdperk kiezen. Een tijdperk met te weinig kaarten in deze editie kun je niet kiezen.',
          'Elk team krijgt één open kaart uit zijn eigen tijdperk.',
        ],
      ],
      [
        'Zo gaat een beurt',
        ['Laat de QR-code scannen of speel het fragment af. Het nummer komt altijd uit het tijdperk van het team aan de beurt.', TIMELINE, 'Goed: de kaart is van jullie.', 'Fout: de kaart blijft dicht. Een ander team mag het alleen proberen als het hetzelfde tijdperk heeft.', 'Daarna is het volgende team aan de beurt.'],
      ],
      ['Handig om te weten', ['Omdat alle kaarten uit een korte periode komen, liggen de jaren dicht bij elkaar.', SOUND, UNDO, SHARE, STOP]],
    ],
  },
  bingo: {
    goal: 'Heb als eerste een volle rij, kolom of diagonaal op je bingokaart.',
    parts: [
      ['Voorbereiding', ['Kies Beginner of Expert. Iedereen krijgt een eigen bingokaart met 25 vakjes in vijf kleuren.', 'Iedereen op zijn eigen telefoon: je hebt geen extra toestel nodig. Wie aan de discobal draait, speelt de muziek af en bedient die ronde, en vult zelf ook een antwoord in.', 'Met een gedeeld toestel: een tablet of laptop op tafel bedient het spel. Meedoen op je eigen telefoon, op dat toestel of op papier kan allebei.', 'Scan na Start de QR-code om mee te doen, kies Meespelen en tik op je naam. Sta je er niet bij, dan voeg je jezelf toe.']],
      [
        'Zo gaat een ronde',
        [
          'De speler aan de beurt draait aan de discobal. De kleur bepaalt de vraag.',
          'Speel het fragment af: de klok van 25 seconden start dan vanzelf. Scan je de QR-code, start de klok dan zelf met de knop.',
          'Iedereen antwoordt tegelijk: op zijn eigen telefoon, op het toestel van de spelleider of op papier.',
          'Zijn de 25 seconden om, dan kan niemand nog een antwoord geven of wijzigen.', 'Tik op Toon antwoord. De app kijkt de ingevulde antwoorden na; wie het spel bedient, kan dat aanpassen.',
          'Had je het goed, dan krijg je een kruisje in een vakje van die kleur. Wie het spel bedient, kan een ander vakje kiezen.',
        ],
      ],
      ['Vragen voor Beginner', ['Is het een soloartiest of een groep?', 'Is het nummer van vóór 2000?', 'Uit welk decennium komt het?', 'Uit welk jaar komt het? Je mag er 4 jaar naast zitten.', 'Uit welk jaar komt het? Je mag er 2 jaar naast zitten.', 'Raad je bij een van de laatste twee precies het goede jaar, dan mag je ook een kruisje van een ander wissen.']],
      ['Vragen voor Expert', ['Wat is de titel?', 'Wie is de artiest of groep?', 'Uit welk decennium komt het?', 'Uit welk jaar komt het? Je mag er 3 jaar naast zitten.', 'Uit welk jaar komt het precies?']],
      ['Gelijke stand', ['Hebben er meer spelers tegelijk een volle lijn, dan spelen alleen zij verder. Wie als enige een vraag goed heeft, wint.']],
      ['Handig om te weten', ['Weet de app niet zeker of het een soloartiest of groep is, dan beslissen jullie samen.', SOUND, UNDO, SHARE, STOP]],
    ],
  },
  guess: {
    goal: 'Haal als eerste 10 punten door nummers te herkennen. Een ander aantal kiezen kan ook.',
    parts: [
      ['Zo gaat een beurt', ['Laat de QR-code scannen of speel het fragment af, zodat je het nummer hoort.', 'De speler aan de beurt noemt de titel en de artiest.', 'Tik op Toon kaartje om het antwoord te zien.', 'Tik op Geraden voor 1 punt, of op Niet geraden. Daarna is de volgende speler aan de beurt.']],
      ['Handig om te weten', ['Spreek vooraf af of alleen de titel of alleen de artiest ook telt. De app geeft geen halve punten.', 'Bij deze spelsoort speelt het jaartal geen rol.', SOUND, UNDO, SHARE, STOP]],
    ],
  },
  beat: {
    goal: 'Win als eerste 5 rondes door steeds het kaartje te spelen dat volgens de jury het best bij het nummer past. Een ander aantal kiezen kan ook.',
    parts: [
      ['Voorbereiding', ['Je speelt met 3 tot 10 spelers. Iedereen krijgt van de app 7 kaartjes met een uitspraak over muziek.', 'Iedereen op zijn eigen telefoon: je hebt geen extra toestel nodig. De jury speelt de muziek af en bedient de ronde.', 'Met een gedeeld toestel: een tablet of laptop op tafel speelt de muziek. Wie geen telefoon heeft, kiest daar via Kies hier.', 'Na Start zie je de QR-code om mee te doen. Scan die met je telefoon, kies Meespelen en tik op je naam. Sta je er niet bij, dan voeg je jezelf toe; dat kan ook als het spel al bezig is.']],
      [
        'Zo gaat een ronde',
        [
          'Eén speler is de jury. Die kiest zelf geen kaartje.',
          'De jury (of het gedeelde toestel) speelt het fragment af. De QR-code scannen of een nummer uit je eigen afspeellijst starten kan ook.',
          'De anderen spelen elk het kaartje dat het best, of het grappigst, bij het nummer past.',
          'De jury tikt op Toon de kaartjes en leest ze voor. Je ziet nog niet van wie ze zijn.',
          'De jury tikt het beste kaartje aan. De speler van dat kaartje krijgt 1 punt.',
          'Na Volgende ronde krijgt iedereen een nieuw kaartje en is de volgende speler de jury.',
        ],
      ],
      ['Handig om te weten', ['Past het nummer nergens bij? Kies dan Ander nummer.', 'Doet iemand even niet mee? Met Toon alvast speel je de ronde zonder diegene.', 'Is de telefoon van de jury leeg? Tik op Jury reageert niet, dan neemt de volgende speler het over.', 'Is het geen oud en nieuw? Zet die kaartjes bij het instellen uit.', SHARE, STOP]],
    ],
  },
  who: {
    goal: 'Raad met ja/nee-vragen als eerste wie of wat je bent.',
    parts: [
      ['Voorbereiding', ['Speel met 2 tot 10 spelers, elk op een eigen telefoon.', 'Kies waar de kaartjes uit komen: bekende Nederlanders, wereldsterren, voorwerpen of eigen kaartjes. Meer soorten door elkaar mag ook.', 'Na Beginnen krijgt iedereen een kaartje. Je ziet dat van de anderen, maar niet dat van jezelf.']],
      [
        'Zo gaat een beurt',
        [
          'Stel hardop een vraag waar de anderen ja of nee op kunnen zeggen, zoals: ben ik een man?',
          'Was het antwoord ja, tik dan op Ja en stel nog een vraag. Bij Nee is de volgende speler aan de beurt.',
          'Denk je dat je het weet? Tik op Ik weet het en zeg het hardop. Een ander tikt op Goed of Fout.',
          'Fout geraden? Dan is de volgende speler aan de beurt.',
          'De ronde is klaar als er nog maar één speler zoekt.',
        ],
      ],
      ['Tijdrace', ['Kies bij het instellen voor Tijdrace en hoeveel minuten elke speler krijgt.', 'Eén speler raadt. De anderen zien op hun telefoon steeds hetzelfde kaartje en omschrijven het, zonder de naam of een deel ervan te zeggen. Vragen stellen mag ook.', 'Goed geraden? Tik op Goed, dan komt meteen het volgende kaartje. Kom je er niet uit, tik dan op Pas.', 'Elk goed kaartje is 1 punt. Wie na één beurt per speler de meeste heeft, wint. Wie gelijk bovenaan staat, krijgt nog een beurt.']],
      ['Punten en hints', ['Wie het als eerste raadt krijgt 3 punten, de tweede 2 en daarna steeds 1.', 'Kom je er niet uit, neem dan een hint. Je kunt er twee nemen en elke hint kost 1 punt. Je houdt altijd minstens 1 punt over.', 'Wie na de laatste ronde de meeste punten heeft, wint. Bij een gelijke stand speel je een extra ronde.']],
      ['Goed om te weten', ['Kent iemand het kaartje niet? Bij elke andere speler staat de knop Ander kaartje.', 'Op het scorebord staat een kaartje pas als het geraden is, dus dat mag gewoon op de tv.', SHARE, STOP]],
    ],
  },
  sound: {
    goal: 'Raad zo snel mogelijk welk geluid je hoort. Hoe minder je ervan nodig hebt, hoe meer punten.',
    parts: [
      ['Voorbereiding', ['Speel met minstens 2 spelers, elk op een eigen telefoon.', 'Zet het scorebord op een tv, laptop of tablet en tik daar op "Geluid via dit scherm". Dan hoort iedereen hetzelfde.', 'Zonder groot scherm speelt de telefoon van de spelleider het geluid.']],
      [
        'Zo gaat een ronde',
        [
          'Eén speler is spelleider. Die ziet het antwoord en raadt deze ronde niet mee.',
          'De spelleider speelt het geluid af. Je hoort eerst maar één seconde.',
          'Typ op je telefoon wat het is, of tik op Geen idee.',
          'De spelleider kijkt de antwoorden na. "Blikje cola" kan ook goed zijn voor een blikje dat opengaat: de spelleider beslist.',
          'Weet niemand het? Dan hoor je een langer stuk, daarna alles met een hint, en als laatste nog een duidelijke hint.',
          'Daarna is de volgende speler spelleider.',
        ],
      ],
      ['Punten', ['Goed na 1 seconde: 4 punten.', 'Goed na 2,5 seconde: 3 punten.', 'Goed na de eerste hint: 2 punten.', 'Goed na de tweede hint: 1 punt.', 'Hebben meer spelers het goed, dan krijgen ze allemaal punten.']],
      ['Met Het Geluid thuiseditie', ['Kies bij het instellen voor de thuiseditie. Je speelt dan met geluid 1 tot en met 200 uit de doos van Qmusic.', 'De spelleider opent het geluid op zijn telefoon, of scant de QR-code op het grote scherm. Daar staat ook het antwoord.', 'Meteen goed is 3 punten, na de eerste hint 2 en na de tweede hint 1. De spelleider typt de hints, bijvoorbeeld van het kaartje.', 'Ben je bij het starten aangemeld als beheerder, dan onthoudt de app de antwoorden. Antwoorden en hints vooraf invullen kan ook, bij het instellen.']],
      ['Eigen geluiden', ['Voeg bij het instellen zelf opgenomen geluiden toe, met het antwoord en twee hints.', 'Ze worden bewaard, dus je kunt ze vooraf klaarzetten.']],
      ['Goed om te weten', ['De geluiden komen van Freesound, via ESC-50. Alle makers staan in /geluiden/bronnen.txt.', SHARE, STOP]],
    ],
  },
  party: {
    goal: 'Haal als eerste team alle 5 de kleuren en win daarna de eindopdracht.',
    parts: [
      ['Voorbereiding', ['Speel met 2 tot 4 teams van minstens 2 spelers. Elk team heeft één telefoon.', 'Zet het speelbord op een tv, laptop of tablet waar iedereen het ziet. Teams scannen de QR-code op het bord.', 'De app loot welk team begint.']],
      [
        'Zo gaat een beurt',
        [
          'Gooi de dobbelsteen en kies naar welk vakje je loopt. Teruglopen in dezelfde worp mag niet, en door het midden ook niet.',
          'De kleur van het vakje bepaalt de opdracht. Je hebt 30 seconden.',
          'Een geheime kaart lees je door hem ingedrukt te houden. Zo leest de rest van je team niet mee.',
          'De andere teams zien de kaart ook en tikken op Goed of Fout. Houd die telefoon uit het zicht.',
          'Goed? Dan gooi je nog een keer. Fout? Dan is het volgende team aan de beurt.',
          'Laat elke keer iemand anders van je team de opdracht doen.',
        ],
      ],
      ['De opdrachten', ['Samen zeggen: twee teamleden tellen tot drie en zeggen tegelijk hetzelfde antwoord. Eén poging.', 'Uitbeelden: met gebaren en geluiden, zonder te praten.', 'Weetvraag: overleggen mag, je geeft één antwoord.', 'Tekenen: op de telefoon of op papier. Geen letters, cijfers, woorden of gebaren.', 'Niet zeggen: omschrijf het woord zonder de vier verboden woorden of een deel van het woord.']],
      ['Het bord', ['Het speelbord is 3D: sleep om het te draaien, knijp of scrol om te zoomen. Hapert het of werkt het niet, tik dan op 2D.', 'De grote vakjes rond het midden zijn de hoofdvakjes. Daar verdien je de kleur. Je moet er precies op uitkomen.', 'In het korte spel levert elke goede opdracht een kleur op, op welk vakje je ook staat.', 'Op een dobbelsteen gooi je meteen nog een keer.', 'Op één vakje kan maar één team staan.']],
      ['Eindopdracht', ['Heb je alle 5 de kleuren, dan sta je in het midden. De andere teams kiezen de soort opdracht.', 'Goed? Dan heb je gewonnen. Fout? Dan probeer je het de volgende beurt opnieuw.', SHARE, STOP]],
    ],
  },
  risk: {
    goal: 'Pak in 3 rondes de meeste kaarten. Elke kaart is 1 punt, de 99 is 3 punten. Dit is een digitale versie van het kaartspel I\'m Gonna Risk It.',
    parts: [
      ['Voorbereiding', ['Je speelt met 2 tot 5 spelers of teams, elk op één eigen telefoon. Muziek is niet nodig.', 'Er zijn 50 kaarten: alle oneven getallen van 1 tot en met 99. Elke ronde speel je met 16 daarvan.', 'Na Start zie je de QR-code om mee te doen. Scan die, kies Meespelen en tik op je naam of voeg jezelf toe.']],
      [
        'Jouw beurt',
        [
          'Speel op zeker: pak een kaart die open op een aflegplek ligt. Of durf: draai een onbekende kaart om.',
          'Elke kaart die je pakt, moet hoger zijn dan je vorige kaart van deze ronde.',
          'Een omgedraaide kaart mag je houden of wegleggen. Is hij te laag, dan moet je hem wegleggen.',
          'Wegleggen doe je eerst op een lege plek. Zijn alle drie de plekken bezet, dan kies je zelf een stapel. Zo kun je een kaart voor de anderen blokkeren.',
        ],
      ],
      ['Speciale kaarten', ['11 en 69: de speelrichting draait om. Met 2 spelers merk je daar niets van.', '19 en 61: kies zelf of de kaart als 19 of als 61 telt.', '41 en 51: je moet ook de volgende kaart van de stapel pakken, wat het ook is. Dat wordt je nieuwe hoogste kaart, ook als hij lager is.', '99: telt voor 3 punten.', 'De kracht werkt zodra je de kaart pakt.']],
      ['Einde van een ronde', ['Is de stapel op, dan is de ronde klaar. Je punten blijven staan en iedereen begint weer laag.', 'De kaarten op de aflegplekken blijven liggen.', 'Wie de minste kaarten pakte, begint. Bij gelijk is dat degene met de laagste kaart.']],
      ['Einde van het spel', ['Na 3 rondes zijn er 2 kaarten niet gebruikt. Wie de minste kaarten heeft, mag raden welke dat zijn. Goed geraden kaarten krijg je erbij.', 'De meeste punten wint. Bij gelijk wint de hoogste kaart.', SHARE, STOP]],
    ],
  },
  top: {
    goal: 'Haal als eerste 40 punten met je kennis van de Top 2000 van NPO Radio 2. Een ander aantal kiezen kan ook.',
    parts: [
      ['Voorbereiding', ['Je speelt met 2 tot 10 spelers of teams, elk op één eigen telefoon. Een extra toestel is niet nodig.', 'Na Start zie je de QR-code om mee te doen. Scan die, kies Meespelen en tik op je naam of voeg jezelf toe.']],
      [
        'Zo gaat een ronde',
        [
          'Eén speler speelt het nummer af op zijn telefoon en raadt zelf ook mee.',
          'Iedereen heeft 60 seconden voor vier antwoorden: artiest, titel, decennium en of het nummer in de Top 100 staat.',
          'Niet alles weten mag: verstuur wat je hebt. Is de tijd om, dan gaat vanzelf mee wat er staat.',
          'De app kijkt na. Elk goed antwoord is 1 punt en een tikfoutje mag. Wie de muziek speelde, kan artiest en titel nog aanpassen.',
          'Dan volgt een stelling: waar of niet waar? Goed is 1 punt.',
          'Daarna speelt de volgende de muziek.',
        ],
      ],
      ['Eindspurt', ['Heeft iemand driekwart van de punten, bijvoorbeeld 30 van de 40, dan telt voor iedereen alles dubbel.', 'Staan er aan het eind meer gelijk bovenaan, dan speel je nog een ronde.']],
      ['Handig om te weten', ['Het gaat om de lijst van 2026, met de jaartallen van Hitster. Is er geen Hitster-kaart, dan geldt het jaartal van NPO Radio 2. Speel je met de QR-code, dan staat erboven of het een Hitster-code of een Spotify-code is.', 'Reageert de speler met de muziek niet? Tik onderaan op reageert niet, dan neemt de volgende het over.', SHARE, STOP]],
    ],
  },
  near: {
    goal: 'Haal als eerste 10 punten door het jaartal van elk nummer zo goed mogelijk te raden. Een ander aantal kiezen kan ook.',
    parts: [
      ['Voorbereiding', ['Je speelt met 2 tot 10 spelers, ieder op zijn eigen telefoon. Een extra toestel is niet nodig.', 'Na Start zie je de QR-code om mee te doen. Scan die, kies Meespelen en tik op je naam of voeg jezelf toe.']],
      [
        'Zo gaat een ronde',
        [
          'Eén speler speelt het nummer af op zijn telefoon en raadt zelf ook mee.',
          'Vanaf dat moment heeft iedereen 25 seconden om een jaartal in te vullen. Je ziet elkaars antwoord nog niet.',
          'Toon het jaar laat alle antwoorden zien.',
          'Het dichtst bij: 1 punt. Precies goed: 2 punten.',
          'Daarna speelt de volgende speler de muziek.',
        ],
      ],
      ['Gelijk?', ['Zitten meer spelers er even ver naast, dan krijgen ze allemaal het punt. Te vroeg of te laat maakt niet uit.', 'Komen meer spelers tegelijk aan het doel, dan wint de hoogste score. Is die ook gelijk, dan spelen alleen zij een beslissingsronde.']],
      ['Handig om te weten', ['Reageert de speler met de muziek niet? Tik onderaan op reageert niet, dan neemt de volgende het over.', 'Is er geen jaartal bekend? Kies dan Ander nummer.', SHARE, STOP]],
    ],
  },
  buzz: {
    goal: 'Haal als eerste 10 punten door nummers sneller te herkennen dan de rest. Een ander aantal kiezen kan ook.',
    parts: [
      ['Voorbereiding', ['Je speelt met 3 tot 10 spelers, ieder op zijn eigen telefoon. Een extra toestel is niet nodig.', 'Na Start zie je de QR-code om mee te doen. Scan die, kies Meespelen en tik op je naam of voeg jezelf toe.']],
      [
        'Zo gaat een ronde',
        [
          'Eén speler is de quizmaster. Die speelt het nummer af en raadt zelf niet mee.',
          'Weet je het? Druk dan op de grote knop. De eerste die drukt mag antwoorden en de muziek stopt.',
          'Zeg hardop de titel en de artiest. De quizmaster ziet het goede antwoord.',
          'Eén van de twee goed: 1 punt. Allebei goed: 2 punten.',
          'Fout: 1 punt eraf (nooit onder nul) en je doet deze ronde niet meer mee. De anderen mogen weer drukken.',
          'Daarna is de volgende speler quizmaster.',
        ],
      ],
      ['Handig om te weten', ['Gelijk drukken kan niet: de server kijkt wie het eerst binnen was. Traag wifi kan een fractie van een seconde schelen.', 'Weet niemand het? De quizmaster tikt op Niemand weet het.', 'Speel je de muziek via de QR-code, zet dan zelf de knoppen aan en de muziek stil.', 'Verkeerd getikt? De quizmaster kan het met Ongedaan terugdraaien.', SHARE, STOP]],
    ],
  },
  hitster: {
    goal: 'Luister naar een nummer en raad uit welk jaar het komt. Leg je kaart op de juiste plek in je tijdlijn.',
    parts: [
      ['Zo gaat het', ['Kies je editie: de doos met kaarten die je hebt, of de Top 2000.', 'Kies een spelvorm en vul de spelers of teams in.', 'Speel het nummer af met de QR-code of met het fragment op het scherm.', 'Raad, draai de kaart om en houd de score bij in de app.']],
      ['De spelvormen', ['timeline', 'mic', 'generations', 'bingo', 'near', 'buzz', 'guess', 'free'].map((m) => `${MODES[m].name}: ${MODES[m].text}`)],
      ['Goed om te weten', ['Bij elke spelvorm vind je met de i-knop de volledige spelregels.']],
    ],
  },
  karaoke: {
    goal: 'Zing mee met het liedje en haal zoveel mogelijk punten.',
    parts: [
      ['Zo gaat het', ['Karaoke is een eigen app en opent in een nieuw tabblad. Zet die op het grote scherm.', 'Gebruik je telefoon als microfoon.', 'Kies een liedje en zing de tekst op het scherm mee. Hoe zuiverder je zingt, hoe meer punten.']],
    ],
  },
  free: {
    goal: 'Er is geen winnaar: je krijgt willekeurige kaarten en speelt met je eigen regels, bijvoorbeeld naast het echte spel.',
    parts: [
      ['Zo werkt het', ['Laat de QR-code scannen of speel het fragment af, zodat je het nummer hoort.', 'Tik op Toon kaartje voor de artiest, het jaar en de titel.', 'Ga verder met Volgende kaart, of kies Overslaan.', 'Elke kaart komt één keer langs. Met Schudden begin je opnieuw met de hele stapel.']],
      ['Handig om te weten', ['De app houdt geen spelers of punten bij, en je kunt dit spel niet delen met een spelcode.']],
    ],
  },
};

/** i-knop die de uitleg van een spelsoort opent. */
/** Uitleg op het startscherm voor spellen die zelf geen spelvorm zijn. */
const TITLES = { hitster: 'Hitster', karaoke: 'Karaoke' };
const titleOf = (mode) => TITLES[mode] ?? MODES[mode].name;

export function InfoButton({ mode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="info" aria-label={`Uitleg van ${titleOf(mode)}`} onClick={() => setOpen(true)}>
        i
      </button>
      {open && createPortal(<Rules mode={mode} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function Rules({ mode, onClose }) {
  const { goal, parts } = RULES[mode];
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', esc);
      document.body.style.overflow = '';
    };
  }, []);
  return (
    <div className="overlay rules-overlay" role="dialog" aria-modal="true" aria-label={`Uitleg van ${titleOf(mode)}`} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="rules">
        <div className="rules-text">
          <h2>{titleOf(mode)}</h2>
          <h3>Doel van het spel</h3>
          <p>{goal}</p>
          {parts.map(([title, items]) => {
            const List = title.startsWith('Zo ') ? 'ol' : 'ul';
            return (
              <section key={title}>
                <h3>{title}</h3>
                <List>
                  {items.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </List>
              </section>
            );
          })}
        </div>
        <button type="button" className="primary" onClick={onClose} autoFocus>
          Sluiten
        </button>
      </div>
    </div>
  );
}
