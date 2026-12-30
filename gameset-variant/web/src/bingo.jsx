// Onderdelen van Bingo: de bingokaart, de discobal, de klok en het nakijken.
import { useEffect, useState } from 'react';
import { CHOICES, DECADES, LEVELS, SECONDS, answering, catsOf, chooseCell, chooseErase, inputOf, lineOf, showAnswer, toggleExact, toggleRight, validAnswer } from './bingo.js';

/** Bingokaart. pickable(i) bepaalt welke vakjes je mag aantikken. */
export function BingoCard({ game, player, chosen = null, erased = [], pickable, onPick, label }) {
  const cats = catsOf(game);
  const crosses = chosen === null ? player.crosses : [...player.crosses, chosen];
  const line = lineOf(crosses.filter((c) => !erased.includes(c))) || [];
  return (
    <div className="bingo-card" role="group" aria-label={label || `Bingokaart van ${player.name}`}>
      {player.card.map((key, i) => {
        const crossed = crosses.includes(i) && !erased.includes(i);
        const can = !!pickable?.(i);
        const cls = `cell ${crossed ? 'crossed' : ''} ${i === chosen ? 'chosen' : ''} ${erased.includes(i) ? 'erased' : ''} ${line.includes(i) ? 'line' : ''} ${can ? 'can' : ''}`;
        const body = crossed ? '✕' : cats[key].short;
        const text = `Rij ${Math.floor(i / 5) + 1}, vakje ${(i % 5) + 1}: ${cats[key].name}${crossed ? ', kruisje' : ''}`;
        return onPick ? (
          <button key={i} type="button" className={cls} style={{ '--c': cats[key].css }} disabled={!can} aria-label={text} aria-pressed={i === chosen || erased.includes(i)} onClick={() => onPick(i)}>
            {body}
          </button>
        ) : (
          <span key={i} className={cls} style={{ '--c': cats[key].css }} role="img" aria-label={text}>
            {body}
          </span>
        );
      })}
    </div>
  );
}

export function DiscoBall({ spinning }) {
  const rows = [-60, -36, -12, 12, 36, 60];
  return (
    <svg className={`disco ${spinning ? 'spinning' : ''}`} viewBox="-100 -120 200 220" aria-hidden>
      <path d="M0-120V-80" stroke="#8d8da3" strokeWidth="4" />
      <circle r="80" fill="#c9c9d6" />
      <g className="tiles">
        {rows.map((y, r) =>
          Array.from({ length: 7 }, (_, c) => {
            const half = Math.sqrt(80 * 80 - y * y) - 4;
            const x0 = half * Math.sin(((c - 3.5) / 3.5) * (Math.PI / 2));
            const x1 = half * Math.sin(((c - 2.5) / 3.5) * (Math.PI / 2));
            return <rect key={`${r}${c}`} className={`t${(r * 2 + c) % 5}`} x={x0 + 1} y={y - 10} width={Math.max(1, x1 - x0 - 2)} height="20" rx="2" />;
          }),
        )}
      </g>
    </svg>
  );
}

/** Zijn de 25 seconden om? Dan kan niemand meer een antwoord geven of wijzigen. */
export function useTimeUp(startedAt, seconds = SECONDS) {
  const late = () => !!startedAt && Date.now() >= startedAt + seconds * 1000;
  const [up, setUp] = useState(late);
  useEffect(() => {
    setUp(late());
    if (!startedAt) return undefined;
    // Steeds kijken in plaats van één wekker: die kan stilvallen als het scherm uitgaat.
    const t = setInterval(() => setUp(late()), 250);
    return () => clearInterval(t);
  }, [startedAt]);
  return up && late();
}

/** Aftellen; loopt op elk toestel op de eigen klok. */
export function Countdown({ startedAt, seconds = SECONDS }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 200);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, Math.min(seconds, seconds - (Date.now() - startedAt) / 1000));
  const css = left > 10 ? '#22e08a' : left > 5 ? '#ffd23f' : '#ff8080';
  return (
    <div className="countdown" role="timer">
      <strong style={{ color: css }}>{left <= 0 ? 'Tijd is om!' : seconds > 60 ? `${Math.floor(Math.ceil(left) / 60)}:${String(Math.ceil(left) % 60).padStart(2, '0')}` : Math.ceil(left)}</strong>
      <i>
        <b style={{ width: `${(left / seconds) * 100}%`, background: css }} />
      </i>
    </div>
  );
}

export function BingoTask({ cat, answer }) {
  return (
    <div className="task" style={{ background: cat.css }}>
      <span>{cat.name}</span>
      <strong>{answer ?? cat.task}</strong>
      {!answer && cat.hint && <small>{cat.hint}</small>}
    </div>
  );
}

/** Legenda: welke kleur is welke vraag. */
export function BingoLegend({ level }) {
  return (
    <ul className="bingo-legend">
      {Object.entries(LEVELS[level].cats).map(([k, c]) => (
        <li key={k}>
          <i style={{ background: c.css }}>{c.short}</i>
          {c.name}
        </li>
      ))}
    </ul>
  );
}

/** Invulveld bij een vraag. Pas na de knop telt het antwoord. */
export function AnswerForm({ catKey, cat, initial = '', button = 'OK', label, onSend, busy }) {
  const [value, setValue] = useState(initial);
  const kind = inputOf(catKey, cat);
  const ready = validAnswer(catKey, cat, value) && !busy;
  return (
    <form
      className={`answer ${kind}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onSend(value.trim());
      }}
    >
      {kind === 'choice' && (
        <div role="group" aria-label={label}>
          {Object.entries(CHOICES[catKey]).map(([k, text]) => (
            <button key={k} type="button" aria-pressed={value === k} onClick={() => setValue(k)}>
              {text}
            </button>
          ))}
        </div>
      )}
      {kind === 'decade' && (
        <select value={value} aria-label={label} onChange={(e) => setValue(e.target.value)}>
          <option value="">Decennium</option>
          {DECADES.map((d) => (
            <option key={d} value={d}>
              {d} t/m {d + 9}
            </option>
          ))}
        </select>
      )}
      {kind === 'year' && (
        <input type="text" inputMode="numeric" maxLength={4} placeholder="Jaartal" aria-label={label} autoComplete="off" value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))} />
      )}
      {kind === 'text' && (
        <input type="text" maxLength={80} placeholder={cat.name} aria-label={label} autoComplete="off" autoCorrect="off" spellCheck={false} value={value} onChange={(e) => setValue(e.target.value)} />
      )}
      <button type="submit" className="send" disabled={!ready}>
        {ready || busy || button === 'OK' ? button : { choice: 'Kies eerst een antwoord', decade: 'Kies eerst een decennium', year: 'Vul eerst 4 cijfers in', text: 'Vul eerst je antwoord in' }[kind]}
      </button>
    </form>
  );
}

/** Bij de spelleider: antwoorden invullen, zonder dat anderen ze later nog zien staan. */
export function AnswerList({ game, answers, onType, closed }) {
  const [edit, setEdit] = useState(null);
  const cat = catsOf(game)[game.cat];
  const list = answering(game);
  return (
    <section className="answers" aria-label="Antwoorden invullen">
      <h2>
        Antwoorden: {Object.keys(answers).length} van {list.length} binnen
      </h2>
      {list.map((i) => (
        <div key={i} className="answer-row">
          <strong>{game.players[i].name}</strong>
          {answers[i] && (edit !== i || closed) ? (
            <span className="done">
              <span className="good">✓ ingevuld</span>
              {!closed && (
                <button type="button" className="link" onClick={() => setEdit(i)}>
                  Wijzig
                </button>
              )}
            </span>
          ) : closed ? (
            <span className="muted">geen antwoord</span>
          ) : (
            <AnswerForm
              catKey={game.cat}
              cat={cat}
              label={`Antwoord van ${game.players[i].name}`}
              onSend={(v) => {
                setEdit(null);
                onType(i, v);
              }}
            />
          )}
        </div>
      ))}
      {game.code && <p className="muted small">Liever op je eigen telefoon? Tik bovenaan op de code en laat iedereen de QR-code scannen. Op papier meedoen kan ook.</p>}
    </section>
  );
}

/** Nakijken: wie had het goed, en in welk vakje komt het kruisje? */
export function BingoMarks({ game, setGame, answers = {} }) {
  const bonus = catsOf(game)[game.cat].bonus && !game.duel && game.players.length > 1;
  const right = answering(game).filter((i) => i in game.right);
  return (
    <section className="place bingo-marks">
      <h2>Wie had het goed?</h2>
      <div className="bingo-names">
        {answering(game).map((i) => (
          <button key={i} type="button" aria-pressed={i in game.right} onClick={() => setGame((g) => toggleRight(g, i))}>
            {i in game.right && '✓ '}
            {game.players[i].name}
            {answers[i] && <small>{showAnswer(game.cat, answers[i])}</small>}
          </button>
        ))}
      </div>
      {!game.duel && right.length > 0 && (
        <>
          <p className="muted small">Het beste vakje is al gekozen. Tik op een ander vakje van dezelfde kleur om te wisselen.</p>
          <div className="bingo-cards">
            {right.map((i) => {
              const p = game.players[i];
              return (
                <div key={i} className="bingo-player">
                  <h3>{p.name}</h3>
                  {game.right[i] === null ? <p className="muted small">Geen vrij vakje meer in deze kleur.</p> : null}
                  <BingoCard
                    game={game}
                    player={p}
                    chosen={game.right[i]}
                    pickable={(c) => p.card[c] === game.cat && !p.crosses.includes(c)}
                    onPick={(c) => setGame((g) => chooseCell(g, i, c))}
                  />
                  {bonus && (
                    <button type="button" className="exact" aria-pressed={game.exact.includes(i)} onClick={() => setGame((g) => toggleExact(g, i))}>
                      {game.exact.includes(i) ? '✓ ' : ''}Precies het goede jaar
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
      {game.exact.map((i) => {
        const others = game.players.map((p, t) => ({ p, t })).filter(({ p, t }) => t !== i && p.crosses.length);
        return (
          <div key={i} className="bingo-erase">
            <h2>{game.players[i].name} mag een kruisje van een ander wissen</h2>
            {!others.length && <p className="muted small">Er zijn nog geen kruisjes om te wissen.</p>}
            <div className="bingo-cards">
              {others.map(({ p, t }) => (
                <div key={t} className="bingo-player">
                  <h3>{p.name}</h3>
                  <BingoCard
                    game={game}
                    player={p}
                    label={`Kruisje wissen bij ${p.name}`}
                    erased={game.erase[i]?.target === t ? [game.erase[i].cell] : []}
                    pickable={(c) => p.crosses.includes(c)}
                    onPick={(c) => setGame((g) => chooseErase(g, i, t, c))}
                  />
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}
