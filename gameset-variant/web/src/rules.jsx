// Uitgebreide uitleg per spelsoort, achter de i-knop.
import { useEffect, useState } from 'react';
import { MODES } from './game.js';

const TIMELINE = 'Leg het kaartje vóór, tussen of na de kaarten die er al liggen: sleep het, of tik de plek aan. Heeft een kaart op tafel hetzelfde jaar, dan is de plek ervoor en erna allebei goed.';
const SHARE = 'Met de spelcode bovenaan spelen andere toestellen mee, of tonen ze het scorebord op een tv of tablet.';
const UNDO = 'Verkeerd getikt? Met Ongedaan rechtsboven ga je een stap terug.';

const RULES = {
  timeline: {
    goal: 'Leg als eerste 10 kaarten op de juiste plek in je eigen tijdlijn. Bij de start kun je ook een ander aantal kiezen.',
    parts: [
      ['Voorbereiding', ['Iedereen krijgt van de app één open kaart en 2 tokens.', 'Spelen in teams kan ook: vul dan teamnamen in.']],
      [
        'Zo gaat een beurt',
        [
          'Laat de QR-code scannen, zodat het nummer gaat spelen.',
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
      ['Handig om te weten', ['Werkt de QR-code of het nummer niet, tik dan op QR-code werkt niet? Je krijgt gratis een andere kaart. Ook als er geen jaartal bekend is, kost dat geen token.', 'Zijn jullie het niet eens met de uitslag? Kies dan Uitslag aanpassen.', UNDO, SHARE]],
    ],
  },
  mic: {
    goal: 'Leg als eerste team 8 kaarten op de juiste plek in jullie tijdlijn. Een ander aantal kiezen kan ook.',
    parts: [
      ['Voorbereiding', ['Verdeel jullie in 2 tot 6 teams. Elk team krijgt één open kaart.', 'Kies of je een echte Flying Mic gebruikt of de virtuele in de app.']],
      [
        'Zo gaat een ronde',
        [
          'Laat de QR-code scannen en luister mee met alle teams.',
          'Herkent iemand het nummer? Gooi dan de microfoon. Bij de virtuele kiest de app een team en een kleur; bij de echte geven jullie zelf aan wie hem ving en welke kleur hij kreeg.',
          'Dat team doet de opdracht van de kleur. De spelleider houdt Antwoord bekijken ingedrukt om te controleren.',
          'Opdracht fout? Dan mag het volgende team dezelfde opdracht proberen.',
          'Opdracht goed? Dan zien jullie de titel en artiest, en mag het team de kaart leggen. ' + TIMELINE,
          'Ligt de kaart verkeerd, dan is hij weg. Er is geen tweede kans.',
        ],
      ],
      ['De kleuren', ['Roze: noem de titel.', 'Blauw: noem de artiest of groep. Bij een samenwerking is de hoofdartiest genoeg.', 'Groen: is het een soloartiest of een groep?', 'Geel: zing een stukje tekst of neurie de melodie.']],
      ['Handig om te weten', ['Herkent niemand het nummer? Dan pakt de app een andere kaart.', UNDO, SHARE]],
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
        ['Laat de QR-code scannen. Het nummer komt altijd uit het tijdperk van het team aan de beurt.', TIMELINE, 'Goed: de kaart is van jullie.', 'Fout: de kaart blijft dicht. Een ander team mag het alleen proberen als het hetzelfde tijdperk heeft.', 'Daarna is het volgende team aan de beurt.'],
      ],
      ['Handig om te weten', ['Omdat alle kaarten uit een korte periode komen, liggen de jaren dicht bij elkaar.', UNDO, SHARE]],
    ],
  },
  bingo: {
    goal: 'Heb als eerste een volle rij, kolom of diagonaal op je bingokaart.',
    parts: [
      ['Voorbereiding', ['Kies Beginner of Expert. Iedereen krijgt een eigen bingokaart met 25 vakjes in vijf kleuren.', 'Op je eigen telefoon meedoen? Scan de QR-code achter de spelcode, kies Meespelen en tik op je naam.']],
      [
        'Zo gaat een ronde',
        [
          'De speler aan de beurt draait aan de discobal. De kleur bepaalt de vraag.',
          'Laat de QR-code scannen en start de klok van 25 seconden.',
          'Iedereen antwoordt tegelijk: op zijn eigen telefoon, op het toestel van de spelleider of op papier.',
          'Tik op Toon antwoord. De app kijkt de ingevulde antwoorden na; de spelleider kan dat aanpassen.',
          'Had je het goed, dan krijg je een kruisje in een vakje van die kleur. De spelleider kan een ander vakje kiezen.',
        ],
      ],
      ['Vragen voor Beginner', ['Is het een soloartiest of een groep?', 'Is het nummer van vóór 2000?', 'Uit welk decennium komt het?', 'Uit welk jaar komt het? Je mag er 4 jaar naast zitten.', 'Uit welk jaar komt het? Je mag er 2 jaar naast zitten.', 'Raad je bij een van de laatste twee precies het goede jaar, dan mag je ook een kruisje van een ander wissen.']],
      ['Vragen voor Expert', ['Wat is de titel?', 'Wie is de artiest of groep?', 'Uit welk decennium komt het?', 'Uit welk jaar komt het? Je mag er 3 jaar naast zitten.', 'Uit welk jaar komt het precies?']],
      ['Gelijke stand', ['Hebben er meer spelers tegelijk een volle lijn, dan spelen alleen zij verder. Wie als enige een vraag goed heeft, wint.']],
      ['Handig om te weten', ['Weet de app niet zeker of het een soloartiest of groep is, dan beslissen jullie samen.', UNDO, SHARE]],
    ],
  },
  guess: {
    goal: 'Haal als eerste 10 punten door nummers te herkennen. Een ander aantal kiezen kan ook.',
    parts: [
      ['Zo gaat een beurt', ['Laat de QR-code scannen, zodat het nummer gaat spelen.', 'De speler aan de beurt noemt de titel en de artiest.', 'Tik op Toon kaartje om het antwoord te zien.', 'Tik op Geraden voor 1 punt, of op Niet geraden. Daarna is de volgende speler aan de beurt.']],
      ['Handig om te weten', ['Spreek vooraf af of alleen de titel of alleen de artiest ook telt. De app geeft geen halve punten.', 'Bij deze spelsoort speelt het jaartal geen rol.', UNDO, SHARE]],
    ],
  },
  free: {
    goal: 'Er is geen winnaar: je krijgt willekeurige kaarten en speelt met je eigen regels, bijvoorbeeld naast het echte spel.',
    parts: [
      ['Zo werkt het', ['Laat de QR-code scannen, zodat het nummer gaat spelen.', 'Tik op Toon kaartje voor de artiest, het jaar en de titel.', 'Ga verder met Volgende kaart, of kies Overslaan.', 'Elke kaart komt één keer langs. Met Schudden begin je opnieuw met de hele stapel.']],
      ['Handig om te weten', ['De app houdt geen spelers of punten bij, en je kunt dit spel niet delen met een spelcode.']],
    ],
  },
};

/** i-knop die de uitleg van een spelsoort opent. */
export function InfoButton({ mode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="info" aria-label={`Uitleg van ${MODES[mode].name}`} onClick={() => setOpen(true)}>
        i
      </button>
      {open && <Rules mode={mode} onClose={() => setOpen(false)} />}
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
    <div className="overlay rules-overlay" role="dialog" aria-modal="true" aria-label={`Uitleg van ${MODES[mode].name}`} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="rules">
        <div className="rules-text">
          <h2>{MODES[mode].name}</h2>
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
